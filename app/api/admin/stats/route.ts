import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/adminAuth";
import { getStats } from "@/lib/redis";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!(await isAdmin(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const d = Number(new URL(req.url).searchParams.get("days"));
  const s = await getStats(d === 30 ? 30 : 7);
  return NextResponse.json(s ? { connected: true, ...s } : { connected: false }, { headers: { "Cache-Control": "no-store" } });
}
