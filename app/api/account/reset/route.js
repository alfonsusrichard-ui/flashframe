import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { sameOrigin } from '@/lib/session';
export async function POST(req) {
  if (!sameOrigin(req)) return NextResponse.json({error:'Permintaan tidak valid.'},{status:403});
  const b = await req.json().catch(() => ({}));
  const pw = String(b.password || '');
  if (pw.length < 8 || pw.length > 72) return NextResponse.json({ error: 'Password minimal 8 karakter.' }, { status: 400 });
  const hash = crypto.createHash('sha256').update(String(b.token || '')).digest('hex');
  const reset = await sql.begin(async tx=>{
    const [r] = await tx`delete from password_resets where token_hash=${hash} and used=false and expires_at > now() returning user_id`;
    if (!r) return false;
    await tx`update users set pass_hash=${bcrypt.hashSync(pw, 10)} where id=${r.user_id}`;
    await tx`delete from password_resets where user_id=${r.user_id}`;
    await tx`delete from auth_sessions where user_id=${r.user_id}`;
    await tx`delete from auth_passkeys where user_id=${r.user_id}`;
    return true;
  });
  if (!reset) return NextResponse.json({error:'Link tidak valid atau sudah kedaluwarsa. Minta link baru.'},{status:400});
  return NextResponse.json({ok:true});
}
