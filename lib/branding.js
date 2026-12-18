import {sql} from './db';
export async function branding(){const rows=await sql`select key,value from settings where key in ('logo','favicon')`;return Object.fromEntries(rows.map(r=>[r.key,r.value?.id||null]));}
export const iconUrl=(id,size,admin=false)=>id?`/api/branding/icon/${size}?v=${id}`:`/${admin?'admin-':''}icon-${size===192?192:512}.png`;
