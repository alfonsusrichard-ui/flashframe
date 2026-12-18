import { NextResponse } from 'next/server';
import { COOKIE, verify } from '@/lib/jwt';
export async function middleware(req) {
  const p = req.nextUrl.pathname;
  if (p === '/admin/login' || p === '/api/admin/login') return NextResponse.next();
  const t = req.cookies.get(COOKIE)?.value;
  if (t && (await verify(t))) return NextResponse.next();
  if (p.startsWith('/api/')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.redirect(new URL('/admin/login', req.url));
}
export const config = { matcher: ['/admin/:path*', '/api/admin/:path*'] };
