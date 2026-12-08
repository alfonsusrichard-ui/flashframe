import { NextResponse } from "next/server";
import { getSettings } from "@/lib/redis";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(await getSettings(), { headers: { "Cache-Control": "no-store" } });
}
