import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { currentUserId } from '@/lib/user';
import { notifyAdmin } from '@/lib/notify';
const norm = v => { let d = String(v || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '62' + d.slice(1); return d; };
const bad = (m, s = 400) => NextResponse.json({ error: m }, { status: s });
export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  const uid = await currentUserId().catch(() => null);
  const [o] = await sql`select * from orders where id=${String(b.id || '').trim().toUpperCase()}`;
  const owner = o && ((uid && o.user_id === uid) || (b.wa && norm(o.customer_wa) === norm(b.wa)));
  if (!owner) return bad('Pesanan tidak ditemukan.', 404);
  if (o.status !== 'done') return bad('Ulasan bisa ditulis setelah pesanan selesai.');
  const rating = Math.min(5, Math.max(1, parseInt(b.rating, 10) || 5)), text = String(b.text || '').trim().slice(0, 500);
  if (text.length < 10) return bad('Ulasan minimal 10 karakter.');
  const parts = String(o.customer_name || 'Pelanggan').trim().split(/\s+/), name = parts[0] + (parts[1] ? ' ' + parts[1][0].toUpperCase() + '.' : '');
  try { await sql`insert into reviews(order_id,name,product,rating,text) values(${o.id},${name},${o.product_name},${rating},${text})`; }
  catch (e) { return String(e.code) === '23505' ? bad('Kamu sudah menulis ulasan untuk pesanan ini.', 409) : bad('Gagal menyimpan ulasan.', 500); }
  await notifyAdmin(`⭐ Ulasan baru menunggu persetujuan\n${o.product_name} · ${'★'.repeat(rating)}\n${text.slice(0, 120)}`);
  return NextResponse.json({ ok: true });
}
