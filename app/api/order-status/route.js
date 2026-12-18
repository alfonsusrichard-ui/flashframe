import { NextResponse } from 'next/server';
import { sql, expireOrders } from '@/lib/db';
const norm = v => { let d = String(v || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '62' + d.slice(1); return d; };
const L = {
  pending: ['Menunggu pembayaran', 'Selesaikan pembayaran agar pesanan diproses.'],
  verifying: ['Menunggu verifikasi admin', 'Admin sedang mencocokkan pembayaranmu. Mohon tunggu, diproses pada jam operasional.'],
  paid: ['Dibayar, sedang diproses', 'Pembayaran sudah diterima. Admin sedang menyiapkan pesananmu dan akan menghubungi lewat WhatsApp.'],
  done: ['Selesai, sudah dikirim', 'Pesananmu sudah diproses. Silakan cek WhatsApp atau email kamu.'],
  failed: ['Pembayaran gagal', 'Silakan lakukan pemesanan ulang.'],
  expired: ['Kedaluwarsa', 'Batas waktu pembayaran habis, silakan pesan ulang.'],
  cancelled: ['Dibatalkan', 'Pesanan dibatalkan. Hubungi admin jika ada pertanyaan.'] };
export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  if (Array.isArray(body.items)) {
    await expireOrders().catch(() => {});
    const items = body.items.slice(0, 20).map(x => ({ id: String(x?.id || '').trim().toUpperCase(), wa: x?.wa }));
    const rows = items.length ? await sql`select * from orders where id in ${sql(items.map(i => i.id))}` : [];
    const out = {};
    for (const o of rows) { const it = items.find(i => i.id === o.id); if (it && norm(o.customer_wa) === norm(it.wa)) out[o.id] = { status: o.status, label: (L[o.status] || [o.status])[0] }; }
    return NextResponse.json({ items: out });
  }
  const { id, wa } = body;
  await expireOrders().catch(() => {});
  const [o] = await sql`select * from orders where id=${String(id || '').trim().toUpperCase()}`;
  if (!o || norm(o.customer_wa) !== norm(wa)) {
    await new Promise(r => setTimeout(r, 500));
    return NextResponse.json({ error: 'Pesanan tidak ditemukan. Periksa ID pesanan dan nomor WhatsApp.' }, { status: 404 });
  }
  const [label, note] = L[o.status] || [o.status, ''];
  let reviewed = false;
  try { const [rv] = await sql`select 1 as x from reviews where order_id=${o.id}`; reviewed = !!rv; } catch {}
  return NextResponse.json({ product: o.product_name, plan: o.plan, amount: o.amount, status: o.status, label, note, reviewed });
}
