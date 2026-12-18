import { NextResponse } from 'next/server';
import { currentUserId } from '@/lib/user';
import { sql } from '@/lib/db';
import { evalPromo } from '@/lib/promo';
import { clientKey, blocked, fail } from '@/lib/ratelimit';
export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  const k = 'promo|' + clientKey(req);
  if (await blocked(k, 20, 15)) return NextResponse.json({ ok: false, error: 'Terlalu banyak percobaan kode. Coba lagi nanti.' });
  const [p] = await sql`select * from products where id=${+b.productId}`;
  const plan = p?.plans?.[+b.planIndex];
  if (!plan) return NextResponse.json({ ok: false, error: 'Produk tidak ditemukan.' });
  const price = Math.round(Number(plan.p)), r = await evalPromo(b.code, price, b.wa, await currentUserId());
  if (!r.ok) { await fail(k); return NextResponse.json({ ok: false, error: r.error }); }
  if (!r.code) return NextResponse.json({ ok: false, error: 'Masukkan kode promo.' });
  return NextResponse.json({ ok: true, discount: r.discount, final: price - r.discount });
}
