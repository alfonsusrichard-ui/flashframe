import { SignJWT, jwtVerify } from 'jose';
const key = () => {
  const value = process.env.AUTH_SECRET || '';
  if (value.length < 32) throw new Error('AUTH_SECRET minimal 32 karakter');
  return new TextEncoder().encode(value);
};
export const COOKIE = 'alf_session';
export const USER_COOKIE = 'alf_user';
const issuer = 'alfonstore-v3.5';
export function signSession({role, uid, sid, seconds}) {
  return new SignJWT({role, uid, sid}).setProtectedHeader({alg:'HS256'}).setIssuer(issuer)
    .setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+seconds).sign(key());
}
export async function sessionClaims(token, role) {
  if (!token) return null;
  try {
    const {payload} = await jwtVerify(token, key(), {issuer, algorithms:['HS256']});
    if (payload.role !== role || !/^[0-9a-f-]{36}$/i.test(payload.sid || '')) return null;
    if (role === 'user' && (!Number.isSafeInteger(payload.uid) || payload.uid < 1)) return null;
    return payload;
  } catch { return null; }
}
// Middleware Edge hanya memvalidasi token. Setiap route/admin page wajib cek DB melalui isAdmin().
export async function verify(token) { return !!(await sessionClaims(token,'admin')); }
