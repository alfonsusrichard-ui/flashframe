import { cookies } from 'next/headers';
import { createHash, randomUUID } from 'node:crypto';
import { sql } from './db';
import { COOKIE, USER_COOKIE, sessionClaims, signSession } from './jwt';

export const sessionCookie = role => role === 'admin' ? COOKIE : USER_COOKIE;
export const adminPrincipal = () => 'admin:' + createHash('sha256')
  .update(JSON.stringify([(process.env.ADMIN_EMAIL || '').trim().toLowerCase(), (process.env.ADMIN_PASSWORD_HASH || '').trim()])).digest('hex');
export const userPrincipal = uid => 'user:' + uid;
export const policy = (role, remember) => role === 'admin'
  ? {absolute: 8*3600, idle: 5*60, remember:false}
  : remember ? {absolute:30*86400, idle:30*86400, remember:true}
  : {absolute:8*3600, idle:15*60, remember:false};
export const cookieOptions = role => ({httpOnly:true, secure:process.env.NODE_ENV === 'production', sameSite:role==='admin'?'strict':'lax', path:'/'});

export async function readSession(role, touch = false) {
  const claims = await sessionClaims(cookies().get(sessionCookie(role))?.value, role);
  if (!claims) return null;
  const principal = role === 'admin' ? adminPrincipal() : userPrincipal(claims.uid);
  const rows = touch==='away'
    ? await sql`update auth_sessions set idle_expires_at=case when remember then idle_expires_at else least(idle_expires_at, now()+make_interval(secs=>case when role='admin' then 30 else 300 end)) end
       where id=${claims.sid} and principal=${principal} and role=${role} and expires_at>now() and idle_expires_at>now() returning *`
    : touch
    ? await sql`update auth_sessions set idle_expires_at=least(expires_at, now()+make_interval(secs=>case when role='admin' then 300 when remember then 2592000 else 900 end))
       where id=${claims.sid} and principal=${principal} and role=${role} and expires_at>now() and idle_expires_at>now() returning *`
    : await sql`select * from auth_sessions where id=${claims.sid} and principal=${principal} and role=${role} and expires_at>now() and idle_expires_at>now()`;
  return rows[0] || null;
}
export const publicSession = row => row ? {remember:row.remember, idleUntil:new Date(row.idle_expires_at).getTime(), expiresAt:new Date(row.expires_at).getTime(), createdAt:new Date(row.created_at).getTime(), serverNow:Date.now()} : null;

export async function revokeSession(role) {
  const claims = await sessionClaims(cookies().get(sessionCookie(role))?.value, role);
  if (claims) await sql`delete from auth_sessions where id=${claims.sid} and role=${role}`;
}
export async function startSession(res, role, uid = null, remember = false, tx = sql) {
  const p = policy(role, remember === true);
  const sid = randomUUID();
  const principal = role === 'admin' ? adminPrincipal() : userPrincipal(uid);
  const old = await sessionClaims(cookies().get(sessionCookie(role))?.value, role);
  if (old) await tx`delete from auth_sessions where id=${old.sid} and role=${role}`;
  await tx`delete from auth_sessions where expires_at<=now() or idle_expires_at<=now()`;
  const [row] = await tx`insert into auth_sessions(id,principal,role,user_id,remember,expires_at,idle_expires_at)
    values(${sid},${principal},${role},${uid},${p.remember},now()+make_interval(secs=>${p.absolute}),now()+make_interval(secs=>${p.idle})) returning *`;
  const token = await signSession({role,uid:uid??undefined,sid,seconds:p.absolute});
  res.cookies.set(sessionCookie(role),token,{...cookieOptions(role),...(p.remember ? {maxAge:p.absolute} : {})});
  return row;
}
export function clearSessionCookie(res,role) {
  res.cookies.set(sessionCookie(role),'',{...cookieOptions(role),maxAge:0});
  return res;
}
// Tolak POST dari situs lain. Origin browser harus sama dengan host aplikasi.
export function sameOrigin(req) {
  if (req.headers.get('sec-fetch-site') === 'cross-site') return false;
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(req.url).origin; } catch { return false; }
}
