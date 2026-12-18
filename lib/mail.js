import { sql } from './db';
import { rp } from './notify';
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function mailLayout(title, body, btn) {
  return `<div style="font-family:Arial,sans-serif;background:#FFFAF6;padding:24px"><div style="max-width:520px;margin:auto;background:#fff;border:1px solid #f1dccb;border-radius:16px;overflow:hidden"><div style="background:#FF791F;color:#fff;padding:16px 24px;font-size:20px;font-weight:bold">ALFONSTORE</div><div style="padding:24px;color:#292929;font-size:14px;line-height:1.6"><h2 style="margin:0 0 12px;font-size:18px">${esc(title)}</h2>${body}${btn ? `<p style="margin-top:20px"><a href="${esc(btn.href)}" style="background:#FF791F;color:#fff;padding:10px 20px;border-radius:999px;text-decoration:none;font-weight:bold">${esc(btn.label)}</a></p>` : ''}</div><div style="padding:12px 24px;background:#FFF3EA;color:#6b6b6b;font-size:12px">AlfonStore · Digital Products and Premium Apps · Yogyakarta</div></div></div>`;
}
// Mengirim email lewat Resend. Tidak pernah melempar error.
export async function sendMail({ to, subject, html }) {
  const key = (process.env.RESEND_API_KEY || '').trim(), from = (process.env.MAIL_FROM || '').trim();
  if (!key || !from) return { ok: false, error: 'Email belum aktif: isi RESEND_API_KEY dan MAIL_FROM di Vercel.' };
  if (!to) return { ok: false, error: 'Alamat tujuan kosong.' };
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to: [to], subject, html }), signal: AbortSignal.timeout(4000) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); return { ok: false, error: d.message || 'HTTP ' + r.status }; }
    return { ok: true };
  } catch { return { ok: false, error: 'Tidak bisa menghubungi layanan email.' }; }
}
export async function mailOrder(kind, o, origin) {
  try {
    let to = o.customer_email;
    if (!to && o.user_id) { const [u] = await sql`select email from users where id=${o.user_id}`; to = u?.email; }
    if (!to) return { ok: false };
    const T = {
      created: ['Pesanan diterima, menunggu pembayaran', `Terima kasih sudah memesan. Transfer <b>${rp(o.amount)}</b> dengan nominal persis seperti ini sebelum pesanan kedaluwarsa.`],
      paid: ['Pembayaran diterima', 'Pembayaranmu sudah kami terima. Pesanan sedang diproses dan akan dikirim lewat WhatsApp atau email.'],
      done: ['Pesananmu sudah dikirim', 'Pesananmu sudah selesai diproses. Silakan cek WhatsApp atau emailmu. Jika ada kendala, hubungi kami.'] }[kind];
    if (!T) return { ok: false };
    const body = `<p>${T[1]}</p><table style="border-collapse:collapse;font-size:13px"><tr><td style="padding:2px 12px 2px 0;color:#6b6b6b">ID pesanan</td><td><b>${esc(o.id)}</b></td></tr><tr><td style="padding:2px 12px 2px 0;color:#6b6b6b">Produk</td><td>${esc(o.product_name)} – ${esc(o.plan)}</td></tr><tr><td style="padding:2px 12px 2px 0;color:#6b6b6b">Total</td><td>${rp(o.amount)}</td></tr></table>`;
    return await sendMail({ to, subject: `${T[0]} – ${o.id}`, html: mailLayout(T[0], body, { href: origin, label: 'Buka AlfonStore' }) });
  } catch { return { ok: false }; }
}
export const mailReset = (to, link) => sendMail({ to, subject: 'Atur ulang password AlfonStore', html: mailLayout('Atur ulang password', '<p>Kami menerima permintaan untuk mengatur ulang password akunmu. Link ini berlaku 30 menit. Abaikan email ini jika bukan kamu yang meminta.</p>', { href: link, label: 'Atur password baru' }) });
