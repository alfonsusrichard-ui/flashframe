import { NextResponse } from 'next/server';
import { sql, expireOrders, getExpiryMinutes, getMaintenance } from '@/lib/db';
import { currentUserId } from '@/lib/user';
import { cookies } from 'next/headers';
import { USER_COOKIE } from '@/lib/jwt';
import { notifyAdmin, rp } from '@/lib/notify';
import { createSnap } from '@/lib/midtrans';
import { evalPromo } from '@/lib/promo';
import { balance, rules } from '@/lib/loyalty';
import { mailOrder } from '@/lib/mail';
export async function POST(req) {
  try {
    if ((await getMaintenance()).on) return NextResponse.json({ error: 'Website sedang maintenance. Silakan coba lagi nanti.' }, { status: 503 });
    const uid = await currentUserId();
    if (!uid && cookies().get(USER_COOKIE)?.value) return NextResponse.json({error:'Sesi berakhir. Muat ulang halaman atau masuk kembali sebelum memesan.'},{status:401});
    const { productId, planIndex, name, wa, email, promo, extra, points } = await req.json();
    const em = String(email || '').trim().slice(0, 120);
    const n = String(name || '').trim().slice(0, 60), w = String(wa || '').replace(/\D/g, '').slice(0, 16);
    if (n.length < 2 || w.length < 9) return NextResponse.json({ error: 'Nama dan nomor WhatsApp wajib diisi.' }, { status: 400 });
    const [p] = await sql`select * from products where id=${+productId}`;
    const plan = p?.plans?.[+planIndex];
    if (!p || !p.available || !plan) return NextResponse.json({ error: 'Produk tidak tersedia.' }, { status: 400 });
    if (p.stock != null && p.stock <= 0) return NextResponse.json({ error: 'Maaf, stok produk ini sedang habis.' }, { status: 400 });
    if (p.need_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return NextResponse.json({ error: 'Email wajib diisi dengan benar untuk produk ini.' }, { status: 400 });
    let acc = null;
    if (p.kind === 'topup' && (p.extra_fields || []).length) {
      const vals = (Array.isArray(extra) ? extra : []).map(v => String(v || '').trim()), labels = p.extra_fields;
      for (let k = 0; k < labels.length; k++) if (!/^[A-Za-z0-9._\-]{2,40}$/.test(vals[k] || '')) return NextResponse.json({ error: `${labels[k]} belum diisi dengan benar.` }, { status: 400 });
      acc = labels.map((lb, k) => `${lb}: ${vals[k]}`).join(' | ');
    }
    const price = Math.round(Number(plan.p)), pr = await evalPromo(promo, price, w, uid);
    if (!pr.ok) return NextResponse.json({ error: pr.error }, { status: 400 });
    const {step,value} = await rules(sql);
    const redeem = Number(points || 0);
    if (redeem && (redeem < 10 || price < 20000 || redeem * value > Math.floor(price * 0.1))) return NextResponse.json({error:'Penukaran minimal 10 poin, subtotal Rp20.000, dan potongan maksimal 10%.'},{status:400});
    if (!Number.isSafeInteger(redeem) || redeem < 0 || redeem > Math.floor((price-pr.discount-1000)/value) && redeem > 0 || (redeem && !uid)) return NextResponse.json({error:'Jumlah poin tidak valid.'},{status:400});
    const insertOrder = async (id, amount, method, code) => sql.begin(async tx => {
      if (uid) {
        const [u] = await tx`select id from users where id=${uid} for update`;
        if(pr.code==='WELCOME'){const [{c}]=await tx`select count(*)::int as c from orders where user_id=${uid} and status not in ('failed','expired','cancelled')`;if(c)throw new Error('Voucher hanya untuk pesanan pertama.');}
        if (!u || redeem > await balance(tx,uid)) throw new Error('Saldo poin tidak mencukupi.');
      }
      await tx`insert into orders(id,product_id,product_name,plan,amount,customer_name,customer_wa,customer_email,method,unique_code,user_id,promo_code,discount,account_info,points_used,loyalty_eligible,earn_step,point_value) values(${id},${p.id},${p.name},${plan.d},${amount},${n},${w},${em || null},${method},${code},${uid},${pr.code},${pr.discount},${acc},${redeem},${!!uid},${step},${value})`;
    });
    const [pm] = await sql`select value from settings where key='paymode'`;
    if ((pm?.value ?? 'manual') === 'manual') {
      await expireOrders();
      const [{ c: mine }] = await sql`select count(*)::int as c from orders where customer_wa=${w} and status in ('pending','verifying')`;
      if (mine >= 3) return NextResponse.json({ error: 'Kamu masih punya pesanan yang belum selesai. Selesaikan atau tunggu kedaluwarsa dulu.' }, { status: 400 });
      if (p.stock != null) {
        const [{ c: held }] = await sql`select count(*)::int as c from orders where product_id=${p.id} and status in ('pending','verifying')`;
        if (p.stock - held <= 0) return NextResponse.json({ error: 'Stok sedang habis atau sedang dipesan pelanggan lain. Coba lagi nanti.' }, { status: 400 });
      }
      const base = price - pr.discount - redeem * value;
      const used = new Set((await sql`select amount from orders where status in ('pending','verifying')`).map(r => r.amount));
      let code = 0;
      for (let i = 0; i < 80 && !code; i++) { const c = 1 + Math.floor(Math.random() * (base < 20000 ? 99 : 999)); if (!used.has(base + c)) code = c; }
      if (!code) return NextResponse.json({ error: 'Sistem sedang ramai, coba lagi sebentar.' }, { status: 503 });
      const total = base + code, oid = 'ALF-' + Date.now() + '-' + Math.floor(Math.random() * 1000), mins = await getExpiryMinutes();
      await insertOrder(oid,total,'manual',code);
      await notifyAdmin(`🛒 Pesanan baru (menunggu bayar)\n${oid}\n${p.name} - ${plan.d}\nTotal: ${rp(total)}\n${n} · ${w}${acc ? '\n' + acc : ''}`);
      await mailOrder('created', { id: oid, amount: total, customer_email: em || null, user_id: uid, product_name: p.name, plan: plan.d }, new URL(req.url).origin);
      const st = await sql`select key, value from settings where key in ('bank','qrisimg','paynote')`;
      const S = Object.fromEntries(st.map(r => [r.key, r.value]));
      return NextResponse.json({ manual: true, orderId: oid, amount: total, code, expiresAt: Date.now() + mins * 60000, bank: typeof S.bank === 'string' ? S.bank : '', qris: S.qrisimg?.id || null, note: typeof S.paynote === 'string' ? S.paynote : '' });
    }
    const amount = price - pr.discount - redeem * value; // harga SELALU dari database, bukan dari browser
    const id = 'ALF-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    await insertOrder(id,amount,'midtrans',null);
    let token; try { token = await createSnap({
      transaction_details: { order_id: id, gross_amount: amount },
      item_details: [{ id: String(p.id), price: amount, quantity: 1, name: `${p.name} - ${plan.d}`.slice(0, 50) }],
      customer_details: { first_name: n, phone: w, ...(em ? { email: em } : {}) } });
    } catch(e) { await sql`update orders set status='failed' where id=${id} and status='pending'`; throw e; }
    return NextResponse.json({ token, orderId: id, amount });
  } catch (e) { return NextResponse.json({ error: e.message || 'Gagal membuat transaksi.' }, { status: 500 }); }
}
