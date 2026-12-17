import { normalizePro } from "@/lib/pro";
import { NextResponse } from "next/server";
import { getQris, getSettings, getInstagram, redis } from "@/lib/redis";

export const runtime = "nodejs";

export async function GET() {
  const [s, q, ig] = await Promise.all([getSettings(), getQris(), getInstagram()]);
  return NextResponse.json({ ...s, pro: normalizePro(redis ? await redis.get("ff:pro") : null), qrisV: q?.v ?? 0, instagramEnabled: ig.enabled, instagramV: ig.v }, { headers: { "Cache-Control": "no-store" } });
}
