import { NextResponse } from "next/server";
import { checkOfflineToken, sinceOk } from "@/lib/adminAuth";
import { bump, getSettings } from "@/lib/redis";

export const runtime = "nodejs";

// Payments confirmed on a booth while it was offline. The token was issued by a successful online PIN check.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  if (!checkOfflineToken(b.token)) return NextResponse.json({ error: "Token tidak valid atau kedaluwarsa." }, { status: 401 });
  const events: { method?: string; pkg?: string; ts?: number }[] = Array.isArray(b.events) ? b.events.slice(0, 200) : [];
  const s = await getSettings();
  for (const e of events) {
    const when = sinceOk(e.ts), double = e.pkg === "double" && s.price8 > 0, amount = double ? s.price8 : s.price;
    await bump(e.method === "qris" ? "qris" : "tunai", 1, undefined, when);
    if (double) await bump("double", 1, undefined, when);
    if (amount > 0) await bump("revenue", amount, undefined, when);
  }
  return NextResponse.json({ ok: true, n: events.length });
}
