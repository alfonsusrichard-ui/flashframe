import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { currentUserId } from '@/lib/user';
import { clearSessionCookie, sameOrigin } from '@/lib/session';
export async function POST(req) {
  if (!sameOrigin(req)) return NextResponse.json({error:'Permintaan tidak valid.'},{status:403});
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: 'Silakan masuk dulu.' }, { status: 401 });
  const { old, next } = await req.json().catch(() => ({}));
  const [u] = await sql`select pass_hash from users where id=${uid}`;
  if (!u || !bcrypt.compareSync(String(old || ''), u.pass_hash)) return NextResponse.json({ error: 'Password lama salah.' }, { status: 400 });
  const n = String(next || '');
  if (n.length < 8 || n.length > 72) return NextResponse.json({ error: 'Password baru minimal 8 karakter.' }, { status: 400 });
  await sql.begin(async tx=>{
    await tx`update users set pass_hash=${bcrypt.hashSync(n, 10)} where id=${uid}`;
    await tx`delete from auth_sessions where user_id=${uid}`;
  });
  return clearSessionCookie(NextResponse.json({ ok: true }), 'user');
}
