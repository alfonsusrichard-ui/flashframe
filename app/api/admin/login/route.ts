import { NextResponse } from "next/server";
import { COOKIE, makeToken, passwordOk, clientIp, currentSession, revokeSession } from "@/lib/adminAuth";
import { blocked, fail, clear } from "@/lib/redis";

export const runtime = "nodejs";
const opts = { httpOnly: true, sameSite: "strict" as const, secure: process.env.NODE_ENV === "production", path: "/" };

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  if (!process.env.ADMIN_PASSWORD) return NextResponse.json({ error: "ADMIN_PASSWORD belum diatur di server." }, { status: 500 });
  const key = `ff:adminfail:${clientIp(req)}`;
  if (await blocked(key, 10)) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." }, { status: 429 });
  if (!(await passwordOk(String(b.password ?? "")))) {
    await fail(key, 900);
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ error: "Password salah." }, { status: 401 });
  }
  await clear(key);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await makeToken(req, 8), { ...opts, maxAge: 8 * 3600 });
  return res;
}

export async function DELETE(req: Request) {
  const row = await currentSession(req); if(row) await revokeSession(row.id);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, "", { ...opts, maxAge: 0 });
  return res;
}
