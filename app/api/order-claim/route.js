import { NextResponse } from 'next/server';
import { sql, expireOrders } from '@/lib/db';
import { notifyAdmin, rp } from '@/lib/notify';
const norm = v => { let d = String(v || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '62' + d.slice(1); return d; };
export async function POST(req) {
  const { id, wa } = await req.json().catch(() => ({}));
  await expireOrders().catch(() => {});
  const [o] = await sql`select * from orders where id=${String(id || '').trim().toUpperCase()}`;
  if (!o || norm(o.customer_wa) !== norm(wa)) return NextResponse.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
  if (o.status === 'expired') return NextResponse.json({ error: 'Pesanan sudah kedaluwarsa. Silakan buat pesanan baru.' }, { status: 400 });
  if (o.status === 'pending') {
    await sql`update orders set status='verifying' where id=${o.id}`;
    await notifyAdmin(`💰 Pelanggan klaim SUDAH BAYAR\n${o.id}\n${o.product_name} - ${o.plan}\nCek mutasi: ${rp(o.amount)}\n${o.customer_name} · ${o.customer_wa}${o.account_info ? '\n' + o.account_info : ''}\nTerima di: ${new URL(req.url).origin}/admin`);
  }
  return NextResponse.json({ ok: true });
}
