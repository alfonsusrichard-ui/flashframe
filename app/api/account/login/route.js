import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { startSession, sameOrigin } from '@/lib/session';
import { clientKey, blocked, fail, clear } from '@/lib/ratelimit';
const DUMMY = bcrypt.hashSync('dummy-password', 10);
export async function POST(req) {
  if (!sameOrigin(req)) return NextResponse.json({error:'Permintaan tidak valid.'},{status:403});
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
  const k = 'user|' + clientKey(req, email);
  if (await blocked(k)) return NextResponse.json({ error: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.' }, { status: 429 });
  const [u] = await sql`select id, pass_hash from users where email=${email}`;
  const ok = bcrypt.compareSync(pw, u?.pass_hash || DUMMY) && !!u;
  if (!ok) { await fail(k); await new Promise(r => setTimeout(r, 600)); return NextResponse.json({ error: 'Email atau password salah.' }, { status: 401 }); }
  await clear(k);
  const res = NextResponse.json({ ok: true });
  await startSession(res, 'user', u.id, b.remember === true);
  return res;
}
