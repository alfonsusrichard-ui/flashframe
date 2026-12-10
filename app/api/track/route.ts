import { NextResponse } from "next/server";
import { bump } from "@/lib/redis";
import { sinceOk } from "@/lib/adminAuth";

export const runtime = "nodejs";
const EVENTS = new Set(["session", "png", "jpg", "print", "qr"]);

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  if (!EVENTS.has(b.e)) return NextResponse.json({ error: "bad event" }, { status: 400 });
  const tpl = typeof b.tpl === "string" && /^[\w:-]{1,40}$/.test(b.tpl) && b.e !== "session" ? b.tpl : undefined;
  await bump(b.e, 1, tpl, sinceOk(b.ts)); // ts: events queued while the booth was offline keep their original day
  return NextResponse.json({ ok: true });
}
