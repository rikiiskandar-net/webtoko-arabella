import { NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { getAuthSession } from "@/lib/auth";
import { createPrivateRoomToken, getPrivateRoomSession, PRIVATE_ROOM_COOKIE, privateRoomCookieOptions } from "@/lib/privateRoomAuth";

export const dynamic = "force-dynamic";
const PIN_PATTERN = /^\d{4,6}$/;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function clientIp(req) {
  return req.headers.get("x-real-ip")?.trim()
    || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "unknown";
}

function ipKey(req) {
  return crypto.createHash("sha256")
    .update(`${process.env.AUTH_SECRET || "private-room"}:${clientIp(req)}`)
    .digest("hex");
}

async function recordFailure(req) {
  const key = ipKey(req);
  const now = new Date();
  const current = await prisma.privateRoomPinAttempt.findUnique({ where: { ipHash: key } });
  let attempts = 1;
  if (!current || now.getTime() - current.windowStartedAt.getTime() >= WINDOW_MS) {
    await prisma.privateRoomPinAttempt.upsert({
      where: { ipHash: key },
      create: { ipHash: key, attempts: 1, windowStartedAt: now },
      update: { attempts: 1, windowStartedAt: now, lockedUntil: null },
    });
  } else {
    attempts = current.attempts + 1;
    const lockedUntil = attempts >= MAX_ATTEMPTS ? new Date(now.getTime() + WINDOW_MS) : null;
    await prisma.privateRoomPinAttempt.update({
      where: { ipHash: key },
      data: { attempts, lockedUntil },
    });
  }
  return attempts >= MAX_ATTEMPTS;
}

async function writeLog(req, admin, status) {
  const ua = req.headers.get("user-agent") || "";
  const browser = /Edg\//i.test(ua) ? "Edge" : /Firefox\//i.test(ua) ? "Firefox" : /Chrome\//i.test(ua) ? "Chrome" : /Safari\//i.test(ua) ? "Safari" : "Unknown";
  const os = /Windows/i.test(ua) ? "Windows" : /Android/i.test(ua) ? "Android" : /iPhone|iPad|iOS/i.test(ua) ? "iOS" : /Mac OS X/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : "Unknown";
  const deviceType = /Mobile|Android|iPhone|iPad/i.test(ua) ? "Mobile" : "Desktop";
  await prisma.privateRoomAccessLog.create({
    data: {
      adminId: String(admin.id || ""),
      username: String(admin.username || admin.email || admin.name || "admin"),
      adminName: String(admin.name || "Admin"),
      ipAddress: clientIp(req),
      browser, os, deviceType, userAgent: ua.slice(0, 500), status,
      sessionId: crypto.createHash("sha256").update(`${admin.id}-${Date.now()}`).digest("hex").slice(0, 16),
    },
  });
}

export async function GET() {
  try {
    const admin = await getAuthSession();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const pin = await prisma.privateRoomPin.findUnique({ where: { id: "global" }, select: { id: true } });
    const unlocked = Boolean(await getPrivateRoomSession());
    return NextResponse.json({ configured: Boolean(pin), unlocked, canManage: admin.role === "superadmin" });
  } catch (error) {
    console.error("PrivateRoom PIN status error:", error?.message || "Unknown");
    return NextResponse.json({ error: "Gagal memeriksa status PIN" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const admin = await getAuthSession();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");

    if (action === "lock") {
      await writeLog(req, admin, "LOGOUT");
      const response = NextResponse.json({ success: true });
      response.cookies.set(PRIVATE_ROOM_COOKIE, "", { ...privateRoomCookieOptions, maxAge: 0 });
      return response;
    }

    if (action === "setup") {
      if (admin.role !== "superadmin") return NextResponse.json({ error: "Hanya superadmin yang dapat menginisialisasi PIN bersama." }, { status: 403 });
      if (!PIN_PATTERN.test(String(body.pin || ""))) return NextResponse.json({ error: "PIN harus 4–6 digit angka." }, { status: 400 });
      const existing = await prisma.privateRoomPin.findUnique({ where: { id: "global" } });
      if (existing) return NextResponse.json({ error: "PIN sudah dibuat. Gunakan fitur ubah PIN." }, { status: 409 });
      const createdPin = await prisma.privateRoomPin.create({
        data: { id: "global", pinHash: await bcrypt.hash(body.pin, 12), updatedBy: String(admin.id) },
      });
      const token = await createPrivateRoomToken(admin, createdPin.updatedAt);
      await writeLog(req, admin, "SUCCESS");
      const response = NextResponse.json({ success: true });
      response.cookies.set(PRIVATE_ROOM_COOKIE, token, privateRoomCookieOptions);
      return response;
    }

    if (action === "verify") {
      const pinRecord = await prisma.privateRoomPin.findUnique({ where: { id: "global" } });
      if (!pinRecord) return NextResponse.json({ error: "PIN belum diinisialisasi oleh superadmin." }, { status: 409 });
      const key = ipKey(req);
      const attempt = await prisma.privateRoomPinAttempt.findUnique({ where: { ipHash: key } });
      const now = new Date();
      if (attempt?.lockedUntil && attempt.lockedUntil > now) {
        return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi setelah 15 menit." }, { status: 429 });
      }
      const valid = await bcrypt.compare(String(body.pin || ""), pinRecord.pinHash);
      if (!valid) {
        const locked = await recordFailure(req);
        await writeLog(req, admin, "FAILED");
        return NextResponse.json({ error: locked ? "Terlalu banyak percobaan. Akses dikunci sementara." : "PIN tidak valid." }, { status: locked ? 429 : 401 });
      }
      await prisma.privateRoomPinAttempt.deleteMany({ where: { ipHash: key } });
      const token = await createPrivateRoomToken(admin, pinRecord.updatedAt);
      await writeLog(req, admin, "SUCCESS");
      const response = NextResponse.json({ success: true });
      response.cookies.set(PRIVATE_ROOM_COOKIE, token, privateRoomCookieOptions);
      return response;
    }

    if (action === "change") {
      if (!(await getPrivateRoomSession())) return NextResponse.json({ error: "Buka PrivateRoom terlebih dahulu." }, { status: 403 });
      if (admin.role !== "superadmin") return NextResponse.json({ error: "Hanya superadmin yang dapat mengubah PIN bersama." }, { status: 403 });
      if (!PIN_PATTERN.test(String(body.newPin || ""))) return NextResponse.json({ error: "PIN baru harus 4–6 digit angka." }, { status: 400 });
      if (body.newPin !== body.confirmPin) return NextResponse.json({ error: "Konfirmasi PIN baru tidak cocok." }, { status: 400 });
      const current = await prisma.privateRoomPin.findUnique({ where: { id: "global" } });
      if (!current || !(await bcrypt.compare(String(body.oldPin || ""), current.pinHash))) {
        return NextResponse.json({ error: "PIN lama tidak sesuai." }, { status: 401 });
      }
      const updatedPin = await prisma.privateRoomPin.update({
        where: { id: "global" },
        data: { pinHash: await bcrypt.hash(body.newPin, 12), updatedBy: String(admin.id) },
      });
      await prisma.privateRoomPinAttempt.deleteMany({});
      const token = await createPrivateRoomToken(admin, updatedPin.updatedAt);
      const response = NextResponse.json({ success: true });
      response.cookies.set(PRIVATE_ROOM_COOKIE, token, privateRoomCookieOptions);
      return response;
    }

    return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  } catch (error) {
    console.error("PrivateRoom PIN action error:", error?.message || "Unknown");
    return NextResponse.json({ error: "Gagal memproses PIN PrivateRoom." }, { status: 500 });
  }
}
