import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getPrivateRoomSession } from "@/lib/privateRoomAuth";

export const dynamic = "force-dynamic";

function parseUserAgent(ua = "") {
  let browser = "Unknown";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";

  let os = "Unknown";
  if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X/i.test(ua)) os = "macOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iOS/i.test(ua)) os = "iOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  const deviceType = /Mobile|Android|iPhone|iPad/i.test(ua) ? "Mobile" : "Desktop";
  return { browser, os, deviceType };
}

function getClientIp(req) {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return "127.0.0.1";
}

export async function GET(req) {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status") || "ALL";
    const adminFilter = searchParams.get("admin") || "ALL";
    const dateFilter = searchParams.get("date") || "";
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const pageSize = 15;

    const where = {};
    if (status !== "ALL") where.status = status;
    if (adminFilter !== "ALL") where.username = adminFilter;
    if (dateFilter) {
      const start = new Date(`${dateFilter}T00:00:00+07:00`);
      const end = new Date(`${dateFilter}T23:59:59+07:00`);
      if (!isNaN(start.getTime())) {
        where.createdAt = { gte: start, lte: end };
      }
    }
    if (search) {
      where.OR = [
        { adminName: { contains: search, mode: "insensitive" } },
        { username: { contains: search, mode: "insensitive" } },
        { ipAddress: { contains: search, mode: "insensitive" } },
        { browser: { contains: search, mode: "insensitive" } },
      ];
    }

    const [logs, totalCount, allStatsLogs] = await Promise.all([
      prisma.privateRoomAccessLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.privateRoomAccessLog.count({ where }),
      prisma.privateRoomAccessLog.findMany({
        select: { status: true, ipAddress: true, createdAt: true, username: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const todayStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    const totalLogin = allStatsLogs.length;
    const failedLogin = allStatsLogs.filter((l) => l.status === "FAILED").length;
    const todayLogin = allStatsLogs.filter(
      (l) => new Date(l.createdAt).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) === todayStr
    ).length;
    const uniqueIps = new Set(allStatsLogs.map((l) => l.ipAddress)).size;
    const lastLogin = allStatsLogs[0]?.createdAt || null;
    const admins = Array.from(new Set(allStatsLogs.map((l) => l.username)));

    return NextResponse.json({
      canManageLogs: session.role === "superadmin",
      logs,
      totalCount,
      page,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      admins,
      stats: { totalLogin, todayLogin, failedLogin, lastLogin, uniqueIps },
    });
  } catch (error) {
    console.error("AccessLog GET error:", error?.message || "Unknown");
    return NextResponse.json({ error: "Gagal memuat log aktivitas" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const rawStatus = String(body.status || "SUCCESS").toUpperCase();
    const status = ["SUCCESS", "FAILED", "LOGOUT"].includes(rawStatus) ? rawStatus : "SUCCESS";

    const ua = req.headers.get("user-agent") || "";
    const { browser, os, deviceType } = parseUserAgent(ua);
    const ipAddress = getClientIp(req);
    const safeSessionId = crypto
      .createHash("sha256")
      .update(`${session.id || session.email || "admin"}-${Date.now()}`)
      .digest("hex")
      .slice(0, 16);

    const record = await prisma.privateRoomAccessLog.create({
      data: {
        adminId: String(session.id || ""),
        username: String(session.email || session.username || session.name || "admin"),
        adminName: String(session.name || "Admin"),
        ipAddress,
        browser,
        os,
        deviceType,
        userAgent: ua.slice(0, 500),
        status,
        sessionId: safeSessionId,
      },
    });

    return NextResponse.json(record, { status: 201 });
  } catch (error) {
    console.error("AccessLog POST error:", error?.message || "Unknown");
    return NextResponse.json({ error: "Gagal mencatat log" }, { status: 500 });
  }
}


export async function DELETE(req) {
  try {
    const session = await getPrivateRoomSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (session.role !== "superadmin") {
      return NextResponse.json({ error: "Hanya Superadmin yang dapat menghapus log." }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    if (body.action === "delete-one") {
      const id = String(body.id || "").trim();
      if (!id) return NextResponse.json({ error: "ID log tidak valid." }, { status: 400 });
      const result = await prisma.privateRoomAccessLog.deleteMany({ where: { id } });
      if (!result.count) return NextResponse.json({ error: "Log tidak ditemukan." }, { status: 404 });
      return NextResponse.json({ success: true, deletedCount: result.count });
    }

    if (body.action === "delete-older-than") {
      const days = Number(body.days);
      if (![30, 60, 90, 180, 365].includes(days)) {
        return NextResponse.json({ error: "Rentang penghapusan tidak valid." }, { status: 400 });
      }
      const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      const result = await prisma.privateRoomAccessLog.deleteMany({
        where: { createdAt: { lt: cutoff } },
      });
      return NextResponse.json({ success: true, deletedCount: result.count, cutoff });
    }

    return NextResponse.json({ error: "Aksi penghapusan tidak dikenal." }, { status: 400 });
  } catch (error) {
    console.error("AccessLog DELETE error:", error?.message || "Unknown");
    return NextResponse.json({ error: "Gagal menghapus log aktivitas." }, { status: 500 });
  }
}
