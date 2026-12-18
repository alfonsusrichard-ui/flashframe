import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { currentUserId } from '@/lib/user';
const norm = v => { let d = String(v || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '62' + d.slice(1); return d; };
export async function POST(req) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: 'Silakan masuk dulu.' }, { status: 401 });
  const { id, wa } = await req.json().catch(() => ({}));
  const [o] = await sql`select * from orders where id=${String(id || '').trim().toUpperCase()}`;
  if (!o || norm(o.customer_wa) !== norm(wa)) { await new Promise(r => setTimeout(r, 500)); return NextResponse.json({ error: 'Pesanan tidak ditemukan. Periksa ID dan nomor WhatsApp.' }, { status: 404 }); }
  if (o.user_id && o.user_id !== uid) return NextResponse.json({ error: 'Pesanan ini sudah terhubung ke akun lain.' }, { status: 409 });
  await sql`update orders set user_id=${uid} where id=${o.id}`;
  return NextResponse.json({ ok: true });
}
