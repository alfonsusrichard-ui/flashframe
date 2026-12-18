import postgres from 'postgres';
export const sql = globalThis._sql || (globalThis._sql = postgres(process.env.DATABASE_URL, { ssl: 'require', max: 1 }));
export async function getStoreData() {
  const [products, testi, st, banners, reviews, promos] = await Promise.all([
    sql`select * from products order by sort, id`,
    sql`select * from testimonials order by id desc`,
    sql`select * from settings`,
    sql`select id,title,subtitle,link,image_id,active,to_char(starts_at,'YYYY-MM-DD') as starts_at,to_char(ends_at,'YYYY-MM-DD') as ends_at from banners order by sort, id`.catch(() => []),
    sql`select id,order_id,name,product,rating,text,approved,created_at from reviews order by created_at desc limit 200`.catch(() => []),
    sql`select p.id,p.code,p.member_only,p.kind,p.value,p.min_amount,p.max_uses,p.active,to_char(p.starts_at,'YYYY-MM-DD') as starts_at,to_char(p.ends_at,'YYYY-MM-DD') as ends_at,(select count(*)::int from orders o where o.promo_code=p.code and o.status not in ('expired','failed','cancelled')) as used from promos p order by p.id desc`.catch(() => [])]);
  const s = Object.fromEntries(st.map(r => [r.key, r.value]));
  return JSON.parse(JSON.stringify({ products, testi, banners, reviews, promos, banner: s.banner || '', wa: s.wa || '', pay: s.pay || [], logo: s.logo?.id || null, favicon: s.favicon?.id || null, tawk: typeof s.tawk === 'string' ? s.tawk : '', paymode: s.paymode || 'manual', maintenance: { on: !!s.maintenance?.on, msg: s.maintenance?.msg || '' }, bank: typeof s.bank === 'string' ? s.bank : '', qris: s.qrisimg?.id || null, payexp: s.payexp?.m || 120, paynote: typeof s.paynote === 'string' ? s.paynote : '' }));
}

export async function getExpiryMinutes() {
  const [r] = await sql`select (value->>'m')::int as m from settings where key='payexp'`;
  return Math.min(1440, Math.max(10, r?.m || 120));
}
export async function expireOrders() {
  const m = await getExpiryMinutes();
  await sql`update orders set status='expired' where status='pending' and method='manual' and created_at < now() - make_interval(mins => ${m}::int)`;
}

export async function getMaintenance() {
  try {
    const st = await sql`select key, value from settings where key in ('maintenance','wa')`;
    const S = Object.fromEntries(st.map(r => [r.key, r.value]));
    return { on: !!S.maintenance?.on, msg: S.maintenance?.msg || '', wa: typeof S.wa === 'string' ? S.wa : '' };
  } catch { return { on: false, msg: '', wa: '' }; }
}
