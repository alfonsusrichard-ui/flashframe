import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { put, del } from "@vercel/blob";
import { isAdmin } from "@/lib/adminAuth";
import { getQris, setQris, redis } from "@/lib/redis";

export const runtime = "nodejs";
const deny = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });
const bad = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function GET(req: Request) {
  if (!(await isAdmin(req))) return deny();
  const q = await getQris();
  return NextResponse.json({ v: q?.v ?? 0 }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  if (!(await isAdmin(req))) return deny();
  if (!redis) return bad("Redis belum terhubung.", 503);
  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return bad("File tidak ditemukan.");
    if (file.size > 3 * 1024 * 1024) return bad("File terlalu besar (maks 3 MB).");
    const buf = Buffer.from(await file.arrayBuffer());
    const png = buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])), jpg = buf[0] === 0xff && buf[1] === 0xd8;
    if (!png && !jpg) return bad("Harus berformat PNG atau JPG.");
    const type = png ? "image/png" : "image/jpeg";
    const old = await getQris();
    const blob = await put(`qris/${randomBytes(6).toString("hex")}.${png ? "png" : "jpg"}`, buf, { access: "public", contentType: type, addRandomSuffix: false });
    await setQris({ url: blob.url, type, v: Date.now() });
    if (old) { try { await del(old.url); } catch {} }
    return NextResponse.json({ ok: true });
  } catch (e) { console.error("qris upload", e); return bad("Upload gagal.", 500); }
}

export async function DELETE(req: Request) {
  if (!(await isAdmin(req))) return deny();
  const old = await getQris();
  if (old) { await setQris(null); try { await del(old.url); } catch {} }
  return NextResponse.json({ ok: true });
}
