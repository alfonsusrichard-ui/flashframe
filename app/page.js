import { getStoreData, getMaintenance, sql } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { getCurrentUser } from '@/lib/user';
import Store from '@/components/Store';
import Maintenance from '@/components/Maintenance';
export const dynamic = 'force-dynamic';
export default async function Home() {
  const [mt, adm] = await Promise.all([getMaintenance(), isAdmin()]);
  if (mt.on && !adm) return <Maintenance msg={mt.msg} wa={mt.wa} />;
  const d = await getStoreData();
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  d.banners = d.banners.filter(b => b.active && (!b.starts_at || b.starts_at <= today) && (!b.ends_at || b.ends_at >= today));
  d.testi = [...d.reviews.filter(r => r.approved).map(r => ({ id: 'r' + r.id, name: r.name, product: r.product, rating: r.rating, text: r.text })), ...d.testi];
  d.flash = d.promos.find(p=>p.active && p.code.startsWith('FLASH') && p.ends_at && (!p.starts_at || p.starts_at<=today) && p.ends_at>=today); if(d.flash) d.flash={code:d.flash.code,ends_at:d.flash.ends_at+'T23:59:59+07:00'};
  const verified = await sql`select r.id,r.name,r.rating,r.text,o.product_id from reviews r join orders o on o.id=r.order_id where r.approved=true and o.status='done' and o.product_id is not null order by r.created_at desc`;
  d.products = d.products.map(p=>{const rows=verified.filter(r=>r.product_id===p.id);return {...p,reviewCount:rows.length,reviewAverage:rows.length?(rows.reduce((a,r)=>a+r.rating,0)/rows.length).toFixed(1):null,productReviews:rows.slice(0,5).map(({id,name,rating,text})=>({id,name,rating,text}))}});
  delete d.reviews; delete d.promos;
  d.bank = ''; d.qris = null; d.paynote = '';
  d.user = await getCurrentUser();
  return (<>{mt.on && adm && <div className="mbar">Mode maintenance AKTIF. Pengunjung melihat halaman maintenance, hanya kamu yang melihat website normal.</div>}<Store data={d} /></>);
}
