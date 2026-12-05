import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getPrivateRoomSession } from "@/lib/privateRoomAuth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let dbConnected = false;
    let latencyMs = null;
    let dbSizeMB = null;

    try {
      const start = Date.now();
      await prisma.$queryRawUnsafe("SELECT 1");
      latencyMs = Date.now() - start;
      dbConnected = true;

      const dbSizeResult = await prisma.$queryRawUnsafe(
        "SELECT pg_database_size(current_database()) as size_bytes;"
      );
      if (dbSizeResult?.[0]?.size_bytes != null) {
        dbSizeMB = Number((Number(dbSizeResult[0].size_bytes) / 1024 / 1024).toFixed(2));
      }
    } catch {
      dbConnected = false;
    }

    return NextResponse.json({
      dbConnected,
      latencyMs,
      dbSizeMB,
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "production",
      region: process.env.VERCEL_REGION || "sin1",
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Telemetry error:", error);
    return NextResponse.json({ error: "Failed to fetch telemetry" }, { status: 500 });
  }
}
