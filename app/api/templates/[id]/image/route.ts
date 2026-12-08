import { getTemplates } from "@/lib/redis";

export const runtime = "nodejs";

// Same-origin proxy so the canvas is never tainted by a cross-origin image.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = (await getTemplates()).find((x) => x.id === id);
  if (!t) return new Response("Not found", { status: 404 });
  const r = await fetch(t.url);
  if (!r.ok) return new Response("Not found", { status: 404 });
  return new Response(await r.arrayBuffer(), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable" } });
}
