import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { getAuthSession } from "@/lib/auth";
import prisma from "@/lib/prisma";

export const PRIVATE_ROOM_COOKIE = "private_room_token";
const TOKEN_TTL_SECONDS = 60 * 60 * 8;

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) {
    throw new Error("AUTH_SECRET must be configured with at least 32 characters");
  }
  return new TextEncoder().encode(value);
}

export async function createPrivateRoomToken(admin, pinUpdatedAt) {
  return new SignJWT({ adminId: String(admin.id), scope: "private-room", pinVersion: new Date(pinUpdatedAt).toISOString() })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(admin.id))
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(secret());
}

export async function getPrivateRoomSession() {
  const admin = await getAuthSession();
  if (!admin?.id) return null;
  try {
    const store = await cookies();
    const token = store.get(PRIVATE_ROOM_COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (payload.scope !== "private-room" || payload.adminId !== String(admin.id)) return null;
    const currentPin = await prisma.privateRoomPin.findUnique({ where: { id: "global" }, select: { updatedAt: true } });
    if (!currentPin || payload.pinVersion !== currentPin.updatedAt.toISOString()) return null;
    return admin;
  } catch {
    return null;
  }
}

export const privateRoomCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/",
  maxAge: TOKEN_TTL_SECONDS,
};
