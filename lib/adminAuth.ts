import { createHmac, timingSafeEqual, randomBytes, scryptSync } from "crypto";

import { redis } from "./redis";

export const COOKIE = "ff_admin";
const sig = (s: string) => createHmac("sha256", "ff-admin-v1:" + (process.env.ADMIN_PASSWORD || "")).update(s).digest("hex");
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

type Credential = { salt: string; hash: string; version: string };
async function credential() { return redis ? await redis.get<Credential>("ff:admin:credential") : null; }
export async function passwordOk(p: string) {
  if (!process.env.ADMIN_PASSWORD || p.length > 256) return false;
  const c = await credential();
  return c ? same(scryptSync(p, c.salt, 64).toString("hex"), c.hash) : same(p, process.env.ADMIN_PASSWORD);
}
export async function changePassword(p: string) {
  if (!redis) throw new Error("Redis belum terhubung.");
  const salt = randomBytes(32).toString("hex");
  await redis.set("ff:admin:credential", { salt, hash: scryptSync(p, salt, 64).toString("hex"), version: randomBytes(32).toString("hex") });
}

export type AdminSession = { id: string; agent: string; ip: string; created: number; last: number; expires: number; version: string };
const sessionKey = "ff:admin:sessions";
export async function makeToken(req: Request, hours = 8) {
  if (!redis) throw new Error("Redis belum terhubung");
  const id = randomBytes(32).toString("hex"), now = Date.now();
  const row: AdminSession = {id, agent:(req.headers.get("user-agent") || "Unknown").slice(0,300), ip:clientIp(req), created:now,last:now,expires:now+hours*3600000,version:(await credential())?.version || ""};
  await redis.hset(sessionKey,{[id]:row});
  return `${id}.${sig(id)}`;
}
export async function currentSession(req: Request) {
  if (!redis || !process.env.ADMIN_PASSWORD) return null;
  const m = (req.headers.get("cookie") || "").match(/(?:^|; )ff_admin=([a-f0-9]{64})\.([a-f0-9]{64})(?:;|$)/);
  if (!m || !same(m[2],sig(m[1]))) return null;
  const row = await redis.hget<AdminSession>(sessionKey,m[1]);
  if (!row || row.expires <= Date.now() || row.version !== ((await credential())?.version || "")) return null;
  return row;
}
export async function isAdmin(req: Request) { return !!await currentSession(req); }
export async function listSessions() {
  if (!redis) return [];
  const rows = Object.values(await redis.hgetall<Record<string,AdminSession>>(sessionKey) || {});
  const version = (await credential())?.version || "";
  const expired = rows.filter(r=>r.expires<=Date.now() || r.version!==version);
  if(expired.length) await redis.hdel(sessionKey,...expired.map(r=>r.id));
  return rows.filter(r=>r.expires>Date.now() && r.version===version);
}
export async function revokeSession(id:string) { if(redis) await redis.hdel(sessionKey,id); }
export async function touchSession(row:AdminSession) {
  if(redis) await redis.eval("local v=redis.call('HGET',KEYS[1],ARGV[1]); if v then local r=cjson.decode(v); r.last=tonumber(ARGV[2]); redis.call('HSET',KEYS[1],ARGV[1],cjson.encode(r)); end",[sessionKey],[row.id,Date.now()]);
}

export const clientIp = (req: Request) => (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";

/** Token a cashier device keeps so payments confirmed offline can be synced later. Valid for a week. */
export function makeOfflineToken(hours = 168) { const exp = String(Date.now() + hours * 3600_000); return `${exp}.${sig("off:" + exp)}`; }
export function checkOfflineToken(t: unknown) {
  if (typeof t !== "string" || !process.env.ADMIN_PASSWORD) return false;
  const [exp, s] = t.split(".");
  return !!exp && !!s && Number(exp) > Date.now() && same(s, sig("off:" + exp));
}
export const sinceOk = (t: unknown) => { const n = Number(t); return Number.isFinite(n) && n <= Date.now() && n > Date.now() - 7 * 86400_000 ? n : Date.now(); };
