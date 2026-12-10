import { NextResponse } from "next/server";
import { getQris, getSettings } from "@/lib/redis";

export const runtime = "nodejs";

export async function GET() {
  const [s, q] = await Promise.all([getSettings(), getQris()]);
  return NextResponse.json({ ...s, qrisV: q?.v ?? 0 }, { headers: { "Cache-Control": "no-store" } });
}
