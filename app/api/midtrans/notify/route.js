import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { validSignature } from '@/lib/midtrans';
import { notifyAdmin, rp } from '@/lib/notify';
import { mailOrder } from '@/lib/mail';
export async function POST(req) {
  const n = await req.json().catch(() => null);
  if (!n || !validSignature(n)) return NextResponse.json({ error: 'invalid signature' }, { status: 403 });
  const [o] = await sql`select * from orders where id=${n.order_id}`;
  if (!o) return NextResponse.json({ ok: true });
  if (Math.round(parseFloat(n.gross_amount)) !== o.amount) return NextResponse.json({ error: 'amount mismatch' }, { status: 400 });
  const t = n.transaction_status; let st = 'pending';
  if (t === 'settlement' || (t === 'capture' && n.fraud_status === 'accept')) st = 'paid';
  else if (['deny', 'cancel', 'failure'].includes(t)) st = 'failed';
  else if (t === 'expire') st = 'expired';
  if (o.status === 'paid' || o.status === 'done') return NextResponse.json({ ok: true });
  const changed = await sql.begin(async tx => {
    if (o.user_id) await tx`select id from users where id=${o.user_id} for update`;
    const [fresh] = await tx`select * from orders where id=${o.id} for update`;
    if (!fresh || ['paid','done'].includes(fresh.status) || fresh.status === st) return false;
    if (['failed','expired','cancelled'].includes(fresh.status)) return st === 'paid' ? 'late' : false;
    await tx`update orders set status=${st}, paid_at=${st === 'paid' ? new Date() : null} where id=${o.id}`;
    if (st === 'paid' && o.product_id) await tx`update products set stock=stock-1 where id=${o.product_id} and stock is not null and stock>0`;
    return true;
  });
  if (changed === 'late') { await notifyAdmin(`Pembayaran terlambat perlu rekonsiliasi manual: ${o.id}`); return NextResponse.json({error:'late payment requires review'},{status:409}); }
  if (!changed) return NextResponse.json({ok:true});
  if (st === 'paid') await notifyAdmin(`✅ Dibayar via Midtrans\n${o.id}\n${o.product_name} - ${o.plan}\n${rp(o.amount)}\n${o.customer_name} · ${o.customer_wa}${o.account_info ? '\n' + o.account_info : ''}`);
  if (st === 'paid') await mailOrder('paid', o, new URL(req.url).origin);
  return NextResponse.json({ ok: true });
}
