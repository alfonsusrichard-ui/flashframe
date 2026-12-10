import { getQris } from "@/lib/redis";

export const runtime = "nodejs";

// Same-origin proxy for the QRIS image uploaded in /admin. The ?v= version makes it cacheable.
export async function GET(req: Request) {
  const q = await getQris();
  if (!q) return new Response("Not found", { status: 404 });
  const r = await fetch(q.url);
  if (!r.ok) return new Response("Not found", { status: 404 });
  const versioned = new URL(req.url).searchParams.has("v");
  return new Response(await r.arrayBuffer(), { headers: { "Content-Type": q.type, "Cache-Control": versioned ? "public, max-age=31536000, immutable" : "no-store" } });
}
