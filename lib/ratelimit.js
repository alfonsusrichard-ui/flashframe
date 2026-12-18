import { sql } from './db';
export function clientKey(req, extra) { const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'ip'; return `${ip}|${String(extra || '').trim().toLowerCase()}`; }
export async function blocked(k, max = 8, mins = 15) {
  try {
    await sql`delete from login_attempts where at < now() - interval '1 day'`;
    const [r] = await sql`select count(*)::int as c from login_attempts where k=${k} and at > now() - make_interval(mins => ${mins}::int)`;
    return r.c >= max;
  } catch { return false; }
}
export async function fail(k) { try { await sql`insert into login_attempts(k) values(${k})`; } catch {} }
export async function clear(k) { try { await sql`delete from login_attempts where k=${k}`; } catch {} }
