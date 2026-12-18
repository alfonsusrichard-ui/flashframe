import {sql} from '@/lib/db';
import {isAdmin} from '@/lib/auth';
import {currentUserId} from '@/lib/user';
import {reply,sameOrigin} from '@/lib/chat';
import webpush from 'web-push';
import {configured} from '@/lib/push';
export const dynamic='force-dynamic';
async function owner(req){if(new URL(req.url).searchParams.get('admin')==='1')return await isAdmin()?'admin':null;const id=await currentUserId();return id?`user:${id}`:null;}
export async function GET(req){const o=await owner(req);if(!o)return reply({error:'Masuk dahulu'},401);return reply({key:configured()?process.env.VAPID_PUBLIC_KEY:null,items:await sql`select id::text,title,url,created_at,read_at from chat_notifications where owner=${o} order by id desc limit 50`,devices:await sql`select id::text,created_at from push_devices where owner=${o} order by id desc`});}
export async function POST(req){const o=await owner(req);if(!o)return reply({error:'Masuk dahulu'},401);if(!sameOrigin(req))return reply({error:'Origin tidak valid'},403);const d=await req.json().catch(()=>null);if(!d)return reply({error:'Data tidak valid'},400);
 if(d.action==='read'){await sql`update chat_notifications set read_at=now() where owner=${o} and read_at is null`;return reply({ok:true});}
 if(d.action==='remove'&&/^\d{1,18}$/.test(String(d.id))){await sql`delete from push_devices where owner=${o} and id=${String(d.id)}::bigint`;return reply({ok:true});}
 if(d.action==='test'){
 if(o!=='admin'||!configured())return reply({error:'Push admin belum dikonfigurasi'},403);
 if(typeof d.endpoint!=='string'||d.endpoint.length>2048)return reply({error:'Perangkat tidak valid'},400);
 const [device]=await sql`select subscription from push_devices where owner=${o} and endpoint=${d.endpoint}`;
 if(!device)return reply({error:'Perangkat belum terdaftar'},404);
 try{webpush.setVapidDetails(process.env.VAPID_SUBJECT,process.env.VAPID_PUBLIC_KEY,process.env.VAPID_PRIVATE_KEY);await webpush.sendNotification(device.subscription,JSON.stringify({title:'Tes Alfonstore Admin',body:'Notifikasi perangkat berfungsi.',url:'/admin/chat'}),{TTL:60,timeout:5000});return reply({ok:true});}catch(e){return reply({error:'Pengiriman push gagal ('+(e.statusCode||'network')+').'},502);}
 }
 const s=d.subscription;let u;try{u=new URL(s.endpoint);}catch{return reply({error:'Endpoint tidak valid'},400);}
 const allowed=['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','notify.windows.com'];
 if(d.action!=='subscribe'||u.protocol!=='https:'||u.port||u.username||u.password||!allowed.some(h=>u.hostname===h||u.hostname.endsWith('.'+h))||s.endpoint.length>2048||!/^[-_A-Za-z0-9]{87}$/.test(s.keys?.p256dh||'')||!/^[-_A-Za-z0-9]{22}$/.test(s.keys?.auth||''))return reply({error:'Subscription tidak valid'},400);
 await sql`insert into push_devices(owner,endpoint,subscription) values(${o},${s.endpoint},${sql.json({endpoint:s.endpoint,keys:s.keys})}) on conflict(endpoint) do update set owner=excluded.owner,subscription=excluded.subscription`;return reply({ok:true});}
