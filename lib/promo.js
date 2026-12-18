import { sql } from './db';
import { rp } from './notify';
// Menghitung diskon di server (harga selalu dari database). Mengembalikan { ok, discount, code } atau { ok:false, error }.
export async function evalPromo(codeRaw, price, wa, uid) {
  const code = String(codeRaw || '').trim().toUpperCase();
  if (!code) return { ok: true, discount: 0, code: null };
  const [p] = await sql`select id, member_only, kind, value, min_amount, max_uses, active, to_char(starts_at,'YYYY-MM-DD') as s, to_char(ends_at,'YYYY-MM-DD') as e from promos where code=${code}`;
  if (!p || !p.active) return { ok: false, error: 'Kode promo tidak valid.' };
  if (p.member_only && !uid) return {ok:false,error:'Kode khusus member. Silakan masuk.'};
  if(code==='WELCOME'){if(!uid)return {ok:false,error:'Masuk untuk voucher pertama.'};const [{c}]=await sql`select count(*)::int as c from orders where user_id=${uid} and status not in ('failed','expired','cancelled')`;if(c)return {ok:false,error:'Voucher hanya untuk pesanan pertama.'};}
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  if (p.s && p.s > today) return { ok: false, error: 'Kode promo belum berlaku.' };
  if (p.e && p.e < today) return { ok: false, error: 'Kode promo sudah berakhir.' };
  if (price < (p.min_amount || 0)) return { ok: false, error: `Minimal pembelian ${rp(p.min_amount)} untuk kode ini.` };
  if (p.max_uses) {
    const [{ c }] = await sql`select count(*)::int as c from orders where promo_code=${code} and status not in ('expired','failed','cancelled')`;
    if (c >= p.max_uses) return { ok: false, error: 'Kuota kode promo sudah habis.' };
  }
  const w = String(wa || '').replace(/\D/g, '');
  if (w.length >= 9) {
    const [{ c }] = await sql`select count(*)::int as c from orders where promo_code=${code} and status not in ('expired','failed','cancelled') and right(customer_wa, 9) = right(${w}, 9)`;
    if (c > 0) return { ok: false, error: 'Kode ini sudah pernah dipakai dengan nomor WhatsApp tersebut.' };
  }
  let d = p.kind === 'fixed' ? Number(p.value) : Math.floor(price * Number(p.value) / 100);
  d = Math.max(0, Math.min(d, price - 1000)); // total akhir minimal Rp1.000
  return { ok: true, discount: d, code };
}
