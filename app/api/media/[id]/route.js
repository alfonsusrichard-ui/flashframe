import { sql } from '@/lib/db';
export async function GET(_req, { params }) {
  const id = parseInt(params.id, 10);
  if (!id) return new Response('Not found', { status: 404 });
  const [m] = await sql`select mime,data from media where id=${id}`;
  if (!m) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(m.data, 'base64'), { headers: { 'Content-Type': m.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
}
