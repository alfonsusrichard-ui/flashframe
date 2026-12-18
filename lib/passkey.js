import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { sql } from './db';
import { adminPrincipal } from './session';

export function passkeyConfig() {
  const u=new URL(process.env.WEBAUTHN_ORIGIN || 'https://alfonstore.web.id');
  if ((u.protocol!=='https:' && !(u.protocol==='http:' && u.hostname==='localhost')) || u.pathname!=='/' || u.search || u.hash || u.username || u.password) throw new Error('WEBAUTHN_ORIGIN tidak valid');
  // Gunakan host persis agar preview/subdomain tidak bisa meminta passkey produksi.
  return {origin:u.origin,rpID:u.hostname,rpName:'Alfonstore'};
}
export const userHandle = principal => new Uint8Array(createHash('sha256').update(principal).digest());
export const handleString = principal => Buffer.from(userHandle(principal)).toString('base64url');
export async function checkPassword(session,password) {
  if (typeof password!=='string' || password.length>200 || !password) return false;
  if (session.role==='admin') return session.principal===adminPrincipal() && bcrypt.compare(password,(process.env.ADMIN_PASSWORD_HASH||'').trim());
  const [u]=await sql`select pass_hash from users where id=${session.user_id}`;
  return !!u && bcrypt.compare(password,u.pass_hash);
}
