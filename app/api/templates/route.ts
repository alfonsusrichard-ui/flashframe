import { NextResponse } from "next/server";
import { getTemplates } from "@/lib/redis";

export const runtime = "nodejs";

export async function GET() {
  const t = (await getTemplates()).filter((x) => x.enabled).map(({ id, name, w, h, slots }) => ({ id, name, w, h, slots }));
  return NextResponse.json({ templates: t }, { headers: { "Cache-Control": "no-store" } });
}
