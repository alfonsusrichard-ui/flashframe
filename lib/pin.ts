import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { redis } from "./redis";

type PinRec = { salt: string; hash: string };
const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

/** Where the cashier PIN comes from: the dashboard (stored hashed in Redis), the STAFF_PIN env, or nowhere. */
export async function pinSource(): Promise<"dashboard" | "env" | "none"> {
  try { if (redis && (await redis.get<PinRec>("ff:pin"))) return "dashboard"; } catch {}
  return process.env.STAFF_PIN ? "env" : "none";
}

export async function setPin(pin: string) {
  if (!redis) throw new Error("Redis belum terhubung.");
  const salt = randomBytes(16).toString("hex");
  await redis.set("ff:pin", { salt, hash: scryptSync(pin, salt, 32).toString("hex") });
}

/** true / false, or null when no PIN is configured anywhere. */
export async function checkPin(pin: string): Promise<boolean | null> {
  try {
    const rec = redis ? await redis.get<PinRec>("ff:pin") : null;
    if (rec) return same(scryptSync(pin, rec.salt, 32), Buffer.from(rec.hash, "hex"));
  } catch {}
  const env = process.env.STAFF_PIN;
  return env ? same(Buffer.from(pin), Buffer.from(env)) : null;
}
