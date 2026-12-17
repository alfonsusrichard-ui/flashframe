import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/adminAuth";
import { getSettings, setSettings } from "@/lib/redis";
import { isTheme } from "@/lib/themes";

export const runtime = "nodejs";

export async function PUT(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const price = Number(b.price), price8 = Number(b.price8 ?? 0);
  const okP = (n: number) => Number.isFinite(n) && n >= 0 && n <= 10_000_000;
  if (typeof b.paymentEnabled !== "boolean" || !okP(price) || !okP(price8)) return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  const cur = await getSettings();
  const theme = b.theme === undefined ? cur.theme : b.theme, countdown = b.countdown === undefined ? cur.countdown : Number(b.countdown);
  if (!isTheme(theme) || !Number.isInteger(countdown) || countdown < 1 || countdown > 10) return NextResponse.json({ error: "Tema atau timer tidak valid." }, { status: 400 });
  const singleEnabled = b.singleEnabled === undefined ? cur.singleEnabled : b.singleEnabled;
  if (typeof singleEnabled !== "boolean" || (!singleEnabled && price8 <= 0)) return NextResponse.json({ error: "Aktifkan minimal satu paket. Harga 8 foto harus lebih dari 0 jika paket 4 foto dihapus." }, { status: 400 });
  try { await setSettings({ ocrEnabled: typeof b.ocrEnabled === "boolean" ? b.ocrEnabled : cur.ocrEnabled, singleEnabled, paymentEnabled: b.paymentEnabled, price: Math.round(price), price8: Math.round(price8), theme, countdown }); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 503 }); }
  return NextResponse.json({ ok: true });
}
