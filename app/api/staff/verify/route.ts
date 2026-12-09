import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { bump, getSettings } from "@/lib/redis";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const real = process.env.STAFF_PIN || "";
  if (!real) return NextResponse.json({ error: "PIN petugas belum diatur di server." }, { status: 500 });
  const a = Buffer.from(String(body.pin ?? "")), b = Buffer.from(real);
  const ok = a.length === b.length && timingSafeEqual(a, b);
  if (!ok) {
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return NextResponse.json({ error: "PIN salah." }, { status: 401 });
  }
  const method = body.method === "qris" ? "qris" : "tunai";
  const double = body.pkg === "double";
  const s = await getSettings();
  if (double && s.price8 <= 0) return NextResponse.json({ error: "Paket 2 strip belum tersedia." }, { status: 400 });
  const amount = double ? s.price8 : s.price;
  await bump(method);
  if (double) await bump("double");
  if (amount > 0) await bump("revenue", amount);
  return NextResponse.json({ ok: true });
}
