import { NextResponse } from "next/server";
import { COOKIE, makeToken, passwordOk } from "@/lib/adminAuth";

export const runtime = "nodejs";
const opts = { httpOnly: true, sameSite: "strict" as const, secure: process.env.NODE_ENV === "production", path: "/" };

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  if (!process.env.ADMIN_PASSWORD) return NextResponse.json({ error: "ADMIN_PASSWORD belum diatur di server." }, { status: 500 });
  if (!passwordOk(String(b.password ?? ""))) {
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ error: "Password salah." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, makeToken(8), { ...opts, maxAge: 8 * 3600 });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, "", { ...opts, maxAge: 0 });
  return res;
}
