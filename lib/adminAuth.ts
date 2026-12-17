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

export async function makeToken(hours = 8) { const exp = String(Date.now() + hours * 3600_000); const c = await credential(); return `${exp}.${sig(exp + (c?.version || ""))}`; }

export async function isAdmin(req: Request) {
  if (!process.env.ADMIN_PASSWORD) return false;
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`));
  if (!m) return false;
  const [exp, s] = decodeURIComponent(m[1]).split(".");
  return !!exp && !!s && Number(exp) > Date.now() && same(s, sig(exp + ((await credential())?.version || "")));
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
