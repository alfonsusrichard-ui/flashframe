import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { startSession, sameOrigin } from '@/lib/session';
import { clientKey, blocked, fail } from '@/lib/ratelimit';
const bad = (m, s = 400) => NextResponse.json({ error: m }, { status: s });
export async function POST(req) {
  if (!sameOrigin(req)) return NextResponse.json({error:'Permintaan tidak valid.'},{status:403});
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || '').trim().slice(0, 60), email = String(b.email || '').trim().toLowerCase().slice(0, 120), pw = String(b.password || ''), wa = String(b.wa || '').replace(/\D/g, '').slice(0, 16);
  if (name.length < 2) return bad('Nama minimal 2 karakter.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Email tidak valid.');
  if (pw.length < 8 || pw.length > 72) return bad('Password minimal 8 karakter.');
  const k = 'reg|' + clientKey(req);
  if (await blocked(k, 10, 60)) return bad('Terlalu banyak pendaftaran dari jaringan ini. Coba lagi nanti.', 429);
  await fail(k);
  try {
    const [u] = await sql`insert into users(email,name,wa,pass_hash) values(${email},${name},${wa || null},${bcrypt.hashSync(pw, 10)}) returning id`;
    const res = NextResponse.json({ ok: true });
    await startSession(res, 'user', u.id, false);
    return res;
  } catch (e) { return String(e.code) === '23505' ? bad('Email sudah terdaftar. Silakan masuk.', 409) : bad('Gagal mendaftar, coba lagi.', 500); }
}
