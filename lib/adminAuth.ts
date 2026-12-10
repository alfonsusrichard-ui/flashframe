import { createHmac, timingSafeEqual } from "crypto";

export const COOKIE = "ff_admin";
const sig = (s: string) => createHmac("sha256", "ff-admin-v1:" + (process.env.ADMIN_PASSWORD || "")).update(s).digest("hex");
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

export const passwordOk = (p: string) => !!process.env.ADMIN_PASSWORD && same(p, process.env.ADMIN_PASSWORD);
export function makeToken(hours = 8) { const exp = String(Date.now() + hours * 3600_000); return `${exp}.${sig(exp)}`; }

export function isAdmin(req: Request) {
  if (!process.env.ADMIN_PASSWORD) return false;
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`));
  if (!m) return false;
  const [exp, s] = decodeURIComponent(m[1]).split(".");
  return !!exp && !!s && Number(exp) > Date.now() && same(s, sig(exp));
}

export const clientIp = (req: Request) => (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
