import { NextResponse } from 'next/server';
import { readSession, publicSession, revokeSession, clearSessionCookie, sameOrigin } from '@/lib/session';
export const dynamic = 'force-dynamic';
const out = (data,status=200) => NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req) {
  if (!sameOrigin(req)) return out({error:'Permintaan tidak valid.'},403);
  const b=await req.json().catch(()=>({}));
  if (!['admin','user'].includes(b.role) || !['status','activity','away','logout'].includes(b.action)) return out({error:'Permintaan tidak valid.'},400);
  if (b.action==='logout') {
    const row=await readSession(b.role);
    if(row && publicSession(row).createdAt!==b.createdAt) return out({error:'Sesi telah berubah.'},409);
    await revokeSession(b.role);
    return clearSessionCookie(out({ok:true}),b.role);
  }
  const existing=await readSession(b.role);
  const row=['activity','away'].includes(b.action) && existing && publicSession(existing).createdAt===b.createdAt ? await readSession(b.role,b.action==='away'?'away':true) : existing;
  if (!row) return clearSessionCookie(out({error:'Sesi berakhir.'},401),b.role);
  return out(publicSession(row));
}
