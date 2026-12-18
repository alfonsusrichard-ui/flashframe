import {notifyChat} from './push';
import { sql } from './db';
import { NextResponse } from 'next/server';
export const reply = (data,status=200) => NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export function sameOrigin(req){const origin=req.headers.get('origin');return origin===new URL(req.url).origin;}
export async function messages(uid,role,before){
 const rows=await sql`select id::text,sender,body,created_at,read_at from chat_messages where user_id=${uid} and (${before}::bigint is null or id < ${before}::bigint) order by id desc limit 50`;
 const [thread]=await sql`select closed from chat_threads where user_id=${uid}`;
 return {messages:rows.reverse(),closed:!!thread?.closed};
}
export async function action(req,uid,role,data){
 if(!sameOrigin(req))return reply({error:'Origin tidak valid'},403);
 if(data.action==='read'){
  if(!/^\d{1,18}$/.test(String(data.through)))return reply({error:'ID tidak valid'},400);
  await sql`update chat_messages set read_at=now() where user_id=${uid} and sender<>${role} and read_at is null and id<=${String(data.through)}::bigint`;
  return reply({ok:true});
 }
 if(data.action==='close' && role==='admin'){await sql`update chat_threads set closed=true where user_id=${uid}`;return reply({ok:true});}
 const body=typeof data.body==='string'?data.body.trim():'';
 if(!body||body.length>2000)return reply({error:'Pesan harus 1–2000 karakter'},400);
 const result=await sql.begin(async tx=>{
  await tx`select pg_advisory_xact_lock(${uid}::bigint)`;
  const [count]=await tx`select count(*)::int as n from chat_messages where user_id=${uid} and sender=${role} and created_at>now()-interval '1 minute'`;
  if(count.n>=12)return false;
  await tx`insert into chat_threads(user_id) values(${uid}) on conflict(user_id) do update set closed=false,updated_at=now()`;
  await tx`insert into chat_messages(user_id,sender,body) values(${uid},${role},${body})`;
  return true;
 });
 if(result)await notifyChat(uid,role).catch(e=>console.error("Notification failed",e.code||e.message));
 return result?reply({ok:true}):reply({error:'Terlalu banyak pesan. Coba lagi sebentar.'},429);
}
export function cursor(req){const v=new URL(req.url).searchParams.get('before');return v&&/^\d{1,18}$/.test(v)?v:null;}
