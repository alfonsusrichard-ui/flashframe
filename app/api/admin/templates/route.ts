import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { put, del } from "@vercel/blob";
import { isAdmin } from "@/lib/adminAuth";
import { getTemplates, saveTemplates, redis, TplMeta } from "@/lib/redis";

export const runtime = "nodejs";
const deny = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });
const bad = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function GET(req: Request) {
  if (!(await isAdmin(req))) return deny();
  return NextResponse.json({ connected: !!redis, templates: await getTemplates() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  if (!(await isAdmin(req))) return deny();
  if (!redis) return bad("Redis belum terhubung.", 503);
  try {
    const f = await req.formData();
    const file = f.get("file"), name = String(f.get("name") || "").trim().slice(0, 40);
    const w = Number(f.get("w")), h = Number(f.get("h"));
    let slots: unknown; try { slots = JSON.parse(String(f.get("slots"))); } catch { slots = null; }
    if (!(file instanceof File) || !name) return bad("Nama dan file wajib diisi.");
    if (file.size > 4 * 1024 * 1024) return bad("File terlalu besar (maks 4 MB).");
    const buf = Buffer.from(await file.arrayBuffer());
    if (!buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return bad("Harus berformat PNG.");
    if (!(w >= 100 && w <= 8000 && h >= 100 && h <= 12000)) return bad("Ukuran gambar tidak valid.");
    const ok = Array.isArray(slots) && slots.length >= 1 && slots.length <= 8 && slots.every((s) => Array.isArray(s) && s.length === 4 && s.every((n) => typeof n === "number" && n >= 0 && n <= 1));
    if (!ok) return bad("Jendela foto tidak terdeteksi (1 sampai 8 jendela).");
    const id = randomBytes(6).toString("hex");
    const blob = await put(`templates/${id}.png`, buf, { access: "public", contentType: "image/png", addRandomSuffix: false });
    const list = await getTemplates();
    const meta: TplMeta = { id, name, url: blob.url, w, h, slots: slots as number[][], enabled: true, createdAt: Date.now() };
    await saveTemplates([...list, meta]);
    return NextResponse.json({ ok: true, id });
  } catch (e) { console.error("template upload", e); return bad("Upload gagal.", 500); }
}

export async function PATCH(req: Request) {
  if (!(await isAdmin(req))) return deny();
  const b = await req.json().catch(() => ({}));
  const list = await getTemplates();
  const t = list.find((x) => x.id === b.id);
  if (!t) return bad("Template tidak ditemukan.", 404);
  if (typeof b.enabled === "boolean") t.enabled = b.enabled;
  if (typeof b.name === "string" && b.name.trim()) t.name = b.name.trim().slice(0, 40);
  await saveTemplates(list);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!(await isAdmin(req))) return deny();
  const id = new URL(req.url).searchParams.get("id");
  const list = await getTemplates();
  const t = list.find((x) => x.id === id);
  if (!t) return bad("Template tidak ditemukan.", 404);
  await saveTemplates(list.filter((x) => x.id !== id));
  try { await del(t.url); } catch {}
  return NextResponse.json({ ok: true });
}
