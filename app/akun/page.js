import { sql, getMaintenance } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { getCurrentUser } from '@/lib/user';
import Account from '@/components/Account';
import Maintenance from '@/components/Maintenance';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Akun – AlfonStore' };
export default async function Page() {
  const [mt, adm, user] = await Promise.all([getMaintenance(), isAdmin(), getCurrentUser()]);
  if (mt.on && !adm) return <Maintenance msg={mt.msg} wa={mt.wa} />;
  let orders = [];
  if (user) orders = JSON.parse(JSON.stringify(await sql`select o.id,o.product_id,o.product_name,o.plan,o.amount,o.unique_code,o.points_used,o.loyalty_eligible,o.earn_step,o.point_value,o.status,o.created_at,exists(select 1 from reviews r where r.order_id=o.id) as reviewed from orders o where o.user_id=${user.id} order by o.created_at desc limit 100`));
  let vouchers = [], paidCount = 0;
  if (user) {
    const [counts] = await sql`select count(*) filter (where status in ('paid','done'))::int as paid, count(*) filter (where status not in ('failed','expired','cancelled'))::int as used from orders where user_id=${user.id}`;
    paidCount = counts.paid;
    // Only advertise explicitly public campaign codes; never expose private promo codes.
    vouchers = JSON.parse(JSON.stringify(await sql`select code,kind,value,min_amount,to_char(ends_at,'YYYY-MM-DD') as ends_at from promos p where active and (code='WELCOME' or code like 'FLASH%') and (starts_at is null or starts_at <= (now() at time zone 'Asia/Jakarta')::date) and (ends_at is null or ends_at >= (now() at time zone 'Asia/Jakarta')::date) and (max_uses is null or max_uses > (select count(*) from orders o where o.promo_code=p.code and o.status not in ('failed','expired','cancelled'))) and (code <> 'WELCOME' or ${counts.used} = 0) order by code`));
  }
  return <Account user={user} orders={orders} vouchers={vouchers} paidCount={paidCount} />;
}
