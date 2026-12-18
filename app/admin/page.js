import { redirect } from 'next/navigation';
import { isAdmin } from '@/lib/auth';
import { sql, getStoreData, expireOrders } from '@/lib/db';
import { rules, summary } from '@/lib/loyalty';
import Admin from '@/components/Admin';
import { getLegalAll } from '@/lib/legal';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin – AlfonStore', robots: { index: false, follow: false } };
export default async function Page() {
  if (!(await isAdmin())) redirect('/admin/login');
  await expireOrders().catch(() => {});
  const data = await getStoreData();
  const orders = JSON.parse(JSON.stringify(await sql`select * from orders order by created_at desc limit 500`));
  data.tgOn = !!(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
  data.mailOn = !!((process.env.RESEND_API_KEY || '').trim() && (process.env.MAIL_FROM || '').trim());
  data.loyalty = await rules(sql);
  data.legal = await getLegalAll().catch(() => ({}));
  let users = [];
  try { users = JSON.parse(JSON.stringify(await sql`select u.id,u.email,u.name,u.wa,u.created_at,(select count(*)::int from orders o where o.user_id=u.id) as orders from users u order by u.created_at desc limit 200`)); } catch {}
  users = await Promise.all(users.map(async u => ({...u,...await summary(sql,u.id)})));
  return <><Admin data={data} orders={orders} users={users} /></>;
}
