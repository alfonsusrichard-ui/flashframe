import { sql } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
export async function GET(req) {
  if (!(await isAdmin())) return new Response('Unauthorized', { status: 401 });
  const type = new URL(req.url).searchParams.get('type'), stamp = new Date().toISOString().slice(0, 10);
  if (type === 'orders') {
    const rows = await sql`select id,created_at,status,method,product_name,plan,amount,unique_code,promo_code,discount,customer_name,customer_wa,customer_email,account_info,paid_at from orders order by created_at desc`;
    const cols = ['id', 'created_at', 'status', 'method', 'product_name', 'plan', 'amount', 'unique_code', 'promo_code', 'discount', 'customer_name', 'customer_wa', 'customer_email', 'account_info', 'paid_at'];
    const q = v => { let s = v instanceof Date ? v.toISOString() : String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const csv = [cols.join(','), ...rows.map(r => cols.map(c => q(r[c])).join(','))].join('\n');
    return new Response('\ufeff' + csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="pesanan-${stamp}.csv"` } });
  }
  const t = async q => { try { return await q; } catch { return []; } };
  const data = {
    exported_at: new Date().toISOString(),
    products: await t(sql`select * from products order by id`), orders: await t(sql`select * from orders order by created_at desc`),
    users: await t(sql`select id,email,name,wa,created_at from users order by id`), testimonials: await t(sql`select * from testimonials order by id`),
    reviews: await t(sql`select * from reviews order by id`), banners: await t(sql`select id,title,subtitle,link,starts_at,ends_at,active from banners order by id`),
    promos: await t(sql`select * from promos order by id`), settings: await t(sql`select * from settings order by key`) };
  return new Response(JSON.stringify(data, null, 2), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="alfonstore-backup-${stamp}.json"` } });
}
