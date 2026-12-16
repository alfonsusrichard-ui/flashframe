import { getInstagram } from "@/lib/redis";
export const runtime = "nodejs";
export async function GET() {
  try { const s = await getInstagram(); if (!s.url) return new Response("Not found", { status: 404 });
    const r = await fetch(s.url, { cache: "no-store" }); if (!r.ok) return new Response("Not found", { status: 404 });
    return new Response(await r.arrayBuffer(), { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
  } catch { return new Response("Unavailable", { status: 503 }); }
}
