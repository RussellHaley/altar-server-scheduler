import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1 FROM "UserAccount" LIMIT 1`;
    return NextResponse.json({
      status: "ok",
      service: "scheduler",
      revision: process.env.APP_REVISION || null,
    }, { headers });
  } catch {
    return NextResponse.json({ status: "unavailable" }, { status: 503, headers });
  }
}
