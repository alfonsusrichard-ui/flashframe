import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
// Statistik penjualan (diagregasi di database). Parameter: days (7/30/90) dan product (nama layanan, opsional).
export async function GET(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const u = new URL(req.url), q = +u.searchParams.get('days');
  const days = [7, 30, 90].includes(q) ? q : 30, product = (u.searchParams.get('product') || '').slice(0, 120);
  const pf = product ? sql`and product_name = ${product}` : sql``;
  const ok = sql`status in ('paid','done')`, day = sql`to_char((coalesce(paid_at, created_at) at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD')`;
  const since = sql`created_at >= now() - make_interval(days => ${days}::int)`;
  try {
    const [daily, status, byProduct, byProductDaily, topPlans, hours, prev] = await Promise.all([
      sql`select ${day} as d, count(*)::int as total, (count(*) filter (where ${ok}))::int as paid, coalesce(sum(amount) filter (where ${ok}), 0)::float8 as rev from orders where ${since} ${pf} group by 1 order by 1`,
      sql`select status, count(*)::int as n, coalesce(sum(amount), 0)::float8 as rev from orders where ${since} ${pf} group by 1`,
      sql`select product_name as name, count(*)::int as total, (count(*) filter (where ${ok}))::int as paid, coalesce(sum(amount) filter (where ${ok}), 0)::float8 as rev from orders where ${since} group by 1 order by rev desc`,
      sql`select product_name as name, ${day} as d, coalesce(sum(amount) filter (where ${ok}), 0)::float8 as rev from orders where ${since} group by 1, 2 order by 2`,
      sql`select product_name, plan, (count(*) filter (where ${ok}))::int as paid, coalesce(sum(amount) filter (where ${ok}), 0)::float8 as rev from orders where ${since} ${pf} group by 1, 2 having count(*) filter (where ${ok}) > 0 order by rev desc limit 8`,
      sql`select extract(hour from (created_at at time zone 'Asia/Jakarta'))::int as h, count(*)::int as n from orders where ${since} ${pf} group by 1`,
      sql`select count(*)::int as total, (count(*) filter (where ${ok}))::int as paid, coalesce(sum(amount) filter (where ${ok}), 0)::float8 as rev from orders where created_at >= now() - make_interval(days => ${days * 2}::int) and created_at < now() - make_interval(days => ${days}::int) ${pf}`,
    ]);
    return NextResponse.json({ days, product, daily, status, byProduct, byProductDaily, topPlans, hours, prev: prev[0] || { total: 0, paid: 0, rev: 0 } });
  } catch (e) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}
