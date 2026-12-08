import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/adminAuth";
import { setSettings } from "@/lib/redis";

export const runtime = "nodejs";

export async function PUT(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const price = Number(b.price);
  if (typeof b.paymentEnabled !== "boolean" || !Number.isFinite(price) || price < 0 || price > 10_000_000) return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  try { await setSettings({ paymentEnabled: b.paymentEnabled, price: Math.round(price) }); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 503 }); }
  return NextResponse.json({ ok: true });
}
