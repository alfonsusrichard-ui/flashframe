import {sql} from '@/lib/db';
import {notFound} from 'next/navigation';
export const dynamic='force-dynamic';
async function product(id){if(!/^\d{1,9}$/.test(id))return null;const [p]=await sql`select id,name,description from products where id=${Number(id)} and available=true`;return p;}
export async function generateMetadata({params}){const p=await product(params.id);return p?{title:p.name+' – Alfonstore',description:p.description,openGraph:{title:p.name,description:p.description,url:'/produk/'+p.id}}:{robots:{index:false}};}
export default async function Page({params}){const p=await product(params.id);if(!p)notFound();return <main className="w" style={{padding:32}}><h1>{p.name}</h1><p>{p.description}</p><a className="btn" href={'/?product='+p.id}>Lihat paket dan pesan</a></main>;}
