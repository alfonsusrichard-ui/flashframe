import { NextResponse } from 'next/server';
import { revokeSession, clearSessionCookie, sameOrigin } from '@/lib/session';
export async function POST(req) {
  if (!sameOrigin(req)) return NextResponse.json({error:'Permintaan tidak valid.'},{status:403});
  await revokeSession('admin');
  return clearSessionCookie(NextResponse.json({ok:true}),'admin');
}
