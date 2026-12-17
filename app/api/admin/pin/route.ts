import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/adminAuth";
import { pinSource, setPin } from "@/lib/pin";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!(await isAdmin(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ source: await pinSource() }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request) {
  if (!(await isAdmin(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const pin = String(b.pin ?? "");
  if (!/^\d{4,8}$/.test(pin)) return NextResponse.json({ error: "PIN harus 4 sampai 8 angka." }, { status: 400 });
  try { await setPin(pin); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 503 }); }
  return NextResponse.json({ ok: true });
}
