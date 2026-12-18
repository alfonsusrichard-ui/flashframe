import { summary, rules } from './loyalty';
import { sql } from './db';
import { readSession } from './session';
export async function currentUserId() { return (await readSession('user'))?.user_id || null; }
export async function getCurrentUser() {
  try {
    const uid = await currentUserId(); if (!uid) return null;
    const [u] = await sql`select id,email,name,wa,username,avatar from users where id=${uid}`;
    return u ? JSON.parse(JSON.stringify({...u, ...await summary(sql, uid), loyalty: await rules(sql)})) : null;
  } catch { return null; }
}
