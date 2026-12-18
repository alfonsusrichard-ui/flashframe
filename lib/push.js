import webpush from 'web-push';
import {sql} from './db';
export function configured(){return !!(process.env.VAPID_PUBLIC_KEY&&process.env.VAPID_PRIVATE_KEY&&process.env.VAPID_SUBJECT);}
export async function notifyChat(uid,role){
 const owner=role==='user'?'admin':`user:${uid}`;
 const title=role==='user'?'Pesan pelanggan baru':'Balasan Alfonstore Support';
 const url=role==='user'?`/admin/chat?user=${uid}`:'/chat';
 await sql`insert into chat_notifications(owner,title,url) values(${owner},${title},${url})`;
 if(!configured())return;
 webpush.setVapidDetails(process.env.VAPID_SUBJECT,process.env.VAPID_PUBLIC_KEY,process.env.VAPID_PRIVATE_KEY);
 const devices=await sql`select id,subscription from push_devices where owner=${owner} limit 20`;
 await Promise.allSettled(devices.map(async d=>{try{await webpush.sendNotification(d.subscription,JSON.stringify({title,body:'Buka Alfonstore untuk membaca pesan.',url}),{TTL:3600,timeout:5000});}catch(e){if([404,410].includes(e.statusCode))await sql`delete from push_devices where id=${d.id}`;else console.error('Push delivery failed',e.statusCode||'network');}}));
}
