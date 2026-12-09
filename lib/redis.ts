import { Redis } from "@upstash/redis";
import { isTheme } from "./themes";

// Works with the env names injected by the Vercel Marketplace (KV_*) or by Upstash directly (UPSTASH_*).
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
export const redis = url && token ? new Redis({ url, token }) : null;

export type Settings = { paymentEnabled: boolean; price: number; price8: number; theme: string; countdown: number };
export type TplMeta = { id: string; name: string; url: string; w: number; h: number; slots: number[][]; enabled: boolean; createdAt: number };

const envSettings = (): Settings => ({ paymentEnabled: process.env.NEXT_PUBLIC_PAYMENT_ENABLED === "true", price: Number(process.env.NEXT_PUBLIC_PRICE || 0), price8: Number(process.env.NEXT_PUBLIC_PRICE8 || 0), theme: "default", countdown: 3 });

export async function getSettings(): Promise<Settings> {
  const d = envSettings();
  if (!redis) return d;
  try {
    const s = await redis.get<Partial<Settings>>("ff:settings");
    return { paymentEnabled: typeof s?.paymentEnabled === "boolean" ? s.paymentEnabled : d.paymentEnabled, price: typeof s?.price === "number" ? s.price : d.price, price8: typeof s?.price8 === "number" ? s.price8 : d.price8, theme: isTheme(s?.theme) ? s.theme : d.theme, countdown: typeof s?.countdown === "number" && s.countdown >= 1 && s.countdown <= 10 ? Math.round(s.countdown) : d.countdown };
  } catch { return d; }
}
export async function setSettings(s: Settings) {
  if (!redis) throw new Error("Redis belum terhubung.");
  await redis.set("ff:settings", s);
}

/** Date key in WIB (UTC+7). */
export const dayKey = (t = Date.now()) => new Date(t + 7 * 3600_000).toISOString().slice(0, 10);

export async function bump(field: string, by = 1, tpl?: string) {
  if (!redis) return;
  try {
    const p = redis.pipeline();
    p.hincrby(`ff:day:${dayKey()}`, field, by);
    if (tpl) p.hincrby("ff:tpl", tpl, 1);
    await p.exec();
  } catch {}
}

export async function getTemplates(): Promise<TplMeta[]> {
  if (!redis) return [];
  try { return (await redis.get<TplMeta[]>("ff:templates")) || []; } catch { return []; }
}
export async function saveTemplates(t: TplMeta[]) {
  if (!redis) throw new Error("Redis belum terhubung.");
  await redis.set("ff:templates", t);
}

export async function getStats(days: number) {
  if (!redis) return null;
  const keys = Array.from({ length: days }, (_, i) => dayKey(Date.now() - i * 86400_000));
  const p = redis.pipeline();
  keys.forEach((k) => p.hgetall(`ff:day:${k}`));
  p.hgetall("ff:tpl");
  const res = (await p.exec()) as (Record<string, string | number> | null)[];
  const num = (r: Record<string, string | number> | null) => Object.fromEntries(Object.entries(r || {}).map(([k, v]) => [k, Number(v)]));
  return { days: keys.map((date, i) => ({ date, ...num(res[i]) })), tpl: num(res[keys.length]) as Record<string, number> };
}
