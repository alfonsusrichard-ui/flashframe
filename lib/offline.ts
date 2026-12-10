/** Browser-only helpers so the booth keeps working without internet: PIN check on the device and a queue that syncs later. */
const VK = "ff_verifier", QK = "ff_queue";
type Verifier = { salt: string; hash: string; iter: number; token: string; exp: number };
export type Ev = { k: "pay"; method: "qris" | "tunai"; pkg: "single" | "double"; ts: number } | { k: "track"; e: string; tpl?: string; ts: number };

const read = <T,>(key: string, d: T): T => { try { const s = localStorage.getItem(key); return s ? (JSON.parse(s) as T) : d; } catch { return d; } };
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };

export const saveVerifier = (v: Verifier) => write(VK, v);
export const queueSize = () => read<Ev[]>(QK, []).length;
export function enqueue(ev: Ev) { write(QK, [...read<Ev[]>(QK, []), ev].slice(-500)); }

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (h: string) => new Uint8Array((h.match(/.{2}/g) || []).map((x) => parseInt(x, 16)));

/** true / false, or null when this device has no valid PIN verifier (confirm one payment while online first). */
export async function verifyOffline(pin: string): Promise<boolean | null> {
  const v = read<Verifier | null>(VK, null);
  if (!v || v.exp < Date.now()) return null;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unhex(v.salt), iterations: v.iter }, key, 256);
  return hex(bits) === v.hash;
}

const post = (url: string, body: unknown) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Sends everything queued while offline. Items that fail stay queued for the next try. */
export async function flush(): Promise<void> {
  const q = read<Ev[]>(QK, []);
  if (!q.length || !navigator.onLine) return;
  const left: Ev[] = [], pays: Extract<Ev, { k: "pay" }>[] = [];
  for (const ev of q) {
    if (ev.k === "pay") { pays.push(ev); continue; }
    try { const r = await post("/api/track", { e: ev.e, tpl: ev.tpl, ts: ev.ts }); if (r.status >= 500) left.push(ev); } catch { left.push(ev); }
  }
  if (pays.length) {
    const v = read<Verifier | null>(VK, null);
    try {
      if (!v || v.exp < Date.now()) throw new Error("no token");
      const r = await post("/api/staff/sync", { token: v.token, events: pays.map(({ method, pkg, ts }) => ({ method, pkg, ts })) });
      if (!r.ok) throw new Error("rejected");
    } catch { left.push(...pays); }
  }
  write(QK, left);
}
