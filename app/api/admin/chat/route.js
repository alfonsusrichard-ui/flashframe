import { isAdmin } from '@/lib/auth';
import { sql } from '@/lib/db';
import { reply,messages,action,cursor } from '@/lib/chat';
export const dynamic='force-dynamic';
export const revalidate=0;
export const fetchCache='force-no-store';
export async function GET(req){if(!await isAdmin())return reply({error:'Unauthorized'},401);const id=new URL(req.url).searchParams.get('user');if(id){if(!/^\d{1,10}$/.test(id)||Number(id)>2147483647)return reply({error:'ID tidak valid'},400);return reply(await messages(Number(id),'admin',cursor(req)));}return reply({threads:await sql`select t.user_id,t.closed,u.name,t.updated_at,(select body from chat_messages where user_id=t.user_id order by id desc limit 1) as preview,(select count(*)::int from chat_messages where user_id=t.user_id and sender='user' and read_at is null) as unread from chat_threads t join users u on u.id=t.user_id order by t.updated_at desc limit 200`});}
export async function POST(req){if(!await isAdmin())return reply({error:'Unauthorized'},401);const d=await req.json().catch(()=>null);if(!d||!Number.isInteger(d.user)||d.user<1||d.user>2147483647)return reply({error:'ID tidak valid'},400);const [t]=await sql`select user_id from chat_threads where user_id=${d.user}`;if(!t)return reply({error:'Percakapan tidak ditemukan'},404);return action(req,d.user,'admin',d);}
