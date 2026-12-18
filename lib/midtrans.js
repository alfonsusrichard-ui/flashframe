import crypto from 'crypto';
const prod = process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION === 'true';
const base = prod ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com';
export async function createSnap(payload) {
  const auth = Buffer.from(process.env.MIDTRANS_SERVER_KEY + ':').toString('base64');
  const r = await fetch(`${base}/snap/v1/transactions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Basic ${auth}` },
    body: JSON.stringify(payload) });
  const d = await r.json();
  if (!r.ok) throw new Error((d.error_messages || ['Midtrans error']).join(', '));
  return d.token;
}
export function validSignature(n) {
  const raw = n.order_id + n.status_code + n.gross_amount + process.env.MIDTRANS_SERVER_KEY;
  const mine = crypto.createHash('sha512').update(raw).digest('hex');
  const a = Buffer.from(mine), b = Buffer.from(String(n.signature_key || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
