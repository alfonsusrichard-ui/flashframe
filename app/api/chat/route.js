import { currentUserId } from '@/lib/user';
import { sql } from '@/lib/db';
import { reply,messages,action,cursor } from '@/lib/chat';
export const dynamic='force-dynamic';
export const revalidate=0;
export const fetchCache='force-no-store';
async function uid(){const id=await currentUserId();if(!id)return null;const [u]=await sql`select id from users where id=${id}`;return u?.id;}
export async function GET(req){const id=await uid();if(!id)return reply({error:'Masuk dahulu'},401);return reply(await messages(id,'user',cursor(req)));}
export async function POST(req){const id=await uid();if(!id)return reply({error:'Masuk dahulu'},401);const d=await req.json().catch(()=>null);if(!d||typeof d!=='object')return reply({error:'Data tidak valid'},400);return action(req,id,'user',d);}
