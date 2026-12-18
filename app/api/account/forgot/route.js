import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { sql } from '@/lib/db';
import { mailReset } from '@/lib/mail';
import { clientKey, blocked, fail } from '@/lib/ratelimit';
export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || '').trim().toLowerCase();
  const configured = !!((process.env.RESEND_API_KEY || '').trim() && (process.env.MAIL_FROM || '').trim());
  const k = 'forgot|' + clientKey(req);
  if (await blocked(k, 5, 60)) return NextResponse.json({ error: 'Terlalu banyak permintaan. Coba lagi nanti.' }, { status: 429 });
  await fail(k);
  if (configured && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    try {
      const [u] = await sql`select id from users where email=${email}`;
      if (u) {
        const token = crypto.randomBytes(32).toString('hex'), hash = crypto.createHash('sha256').update(token).digest('hex');
        await sql`delete from password_resets where user_id=${u.id}`;
        await sql`insert into password_resets(user_id,token_hash,expires_at) values(${u.id},${hash}, now() + interval '30 minutes')`;
        await mailReset(email, `${new URL(req.url).origin}/akun/reset?token=${token}`);
      }
    } catch {}
  }
  return NextResponse.json({ ok: true, configured });
}
