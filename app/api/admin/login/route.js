import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { startSession, sameOrigin } from '@/lib/session';
import { clientKey, blocked, fail, clear } from '@/lib/ratelimit';
const norm = s => String(s || '').trim().toLowerCase();
export async function POST(req) {
  if (!sameOrigin(req)) return NextResponse.json({error:'Permintaan tidak valid.'},{status:403});
  const { email, password } = await req.json().catch(() => ({}));
  const k = 'admin|' + clientKey(req, email);
  if (await blocked(k)) return NextResponse.json({ error: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.' }, { status: 429 });
  const ok = norm(email) === norm(process.env.ADMIN_EMAIL) && password && bcrypt.compareSync(password, (process.env.ADMIN_PASSWORD_HASH || '').trim());
  if (!ok) { await fail(k); await new Promise(r => setTimeout(r, 800)); return NextResponse.json({ error: 'Email atau password salah.' }, { status: 401 }); }
  await clear(k);
  const res = NextResponse.json({ ok: true });
  await startSession(res, 'admin');
  return res;
}
