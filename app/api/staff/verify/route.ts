import { NextResponse } from "next/server";
import { bump, getSettings, blocked, fail, clear } from "@/lib/redis";
import { checkPin } from "@/lib/pin";
import { clientIp, makeOfflineToken } from "@/lib/adminAuth";
import { pbkdf2Sync, randomBytes } from "crypto";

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
  if (!double && !s.singleEnabled) return NextResponse.json({ error: "Paket 4 foto dinonaktifkan." }, { status: 400 });
  if (double && s.price8 <= 0) return NextResponse.json({ error: "Paket 2 strip belum tersedia." }, { status: 400 });
  const amount = double ? s.price8 : s.price;
  await bump(method);
  if (double) await bump("double");
  if (amount > 0) await bump("revenue", amount);
  // Lets this device check the PIN again without internet (PBKDF2 verifier) and sync offline payments later.
  let offline = null;
  if (process.env.ADMIN_PASSWORD) {
    const salt = randomBytes(16).toString("hex"), iter = 150_000;
    offline = { salt, iter, hash: pbkdf2Sync(String(body.pin), Buffer.from(salt, "hex"), iter, 32, "sha256").toString("hex"), token: makeOfflineToken(168), exp: Date.now() + 168 * 3600_000 };
  }
  return NextResponse.json({ ok: true, offline });
}
