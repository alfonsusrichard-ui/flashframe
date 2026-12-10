import { NextResponse } from "next/server";
import { bump, getSettings, blocked, fail, clear } from "@/lib/redis";
import { checkPin } from "@/lib/pin";
import { clientIp } from "@/lib/adminAuth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const key = `ff:pinfail:${clientIp(req)}`;
  if (await blocked(key, 8)) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi dalam beberapa menit." }, { status: 429 });
  const ok = await checkPin(String(body.pin ?? ""));
  if (ok === null) return NextResponse.json({ error: "PIN petugas belum diatur. Atur di halaman admin." }, { status: 500 });
  if (!ok) {
    await fail(key, 300);
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return NextResponse.json({ error: "PIN salah." }, { status: 401 });
  }
  await clear(key);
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
