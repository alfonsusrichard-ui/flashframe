import { NextResponse } from "next/server";
import { put, del } from "@vercel/blob";
import { randomBytes } from "crypto";
import { isAdmin } from "@/lib/adminAuth";
import { getInstagram, setInstagram, redis } from "@/lib/redis";
export const runtime = "nodejs";
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
export async function GET(req: Request) {
  if (!(await isAdmin(req))) return bad("Unauthorized", 401);
  try { const { enabled, v } = await getInstagram(); return NextResponse.json({ enabled, v }, { headers: { "Cache-Control": "no-store" } }); } catch { return bad("Redis tidak tersedia.", 503); }
}
export async function PUT(req: Request) {
  if (!(await isAdmin(req))) return bad("Unauthorized", 401);
  try { const b = await req.json(); const old = await getInstagram();
    if (typeof b.enabled !== "boolean" || (b.enabled && !old.v)) return bad("Upload QR PNG terlebih dahulu.");
    await setInstagram({ ...old, enabled: b.enabled }); return NextResponse.json({ ok: true });
  } catch { return bad("Pengaturan gagal disimpan.", 503); }
}
export async function POST(req: Request) {
  if (!(await isAdmin(req))) return bad("Unauthorized", 401);
  if (!redis) return bad("Redis belum terhubung.", 503);
  try { const f = (await req.formData()).get("file");
    if (!(f instanceof File) || f.size > 1024 * 1024) return bad("Pilih PNG maksimal 1 MB.");
    const buf = Buffer.from(await f.arrayBuffer());
    if (!buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return bad("File harus PNG.");
    const old = await getInstagram();
    const blob = await put(`instagram/${randomBytes(12).toString("hex")}.png`, buf, { access: "public", contentType: "image/png", addRandomSuffix: false });
    try { await setInstagram({ ...old, url: blob.url, v: Date.now() }); } catch (e) { await del(blob.url).catch(() => {}); throw e; }
    if (old.url) await del(old.url).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch { return bad("Upload gagal.", 500); }
}
