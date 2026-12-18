export const rp = n => 'Rp' + Number(n).toLocaleString('id-ID');
const clean = s => String(s || '').trim().replace(/^["']|["']$/g, '').trim();
// Mengirim ke Telegram dan mengembalikan penyebab kegagalan (untuk tombol tes di dashboard).
export async function notifyAdminDetail(text) {
  const token = clean(process.env.TELEGRAM_BOT_TOKEN), chats = (process.env.TELEGRAM_CHAT_ID || '').split(',').map(clean).filter(Boolean);
  if (!token || !chats.length) return { ok: false, error: 'TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID belum terisi di Vercel.' };
  try {
    const errs = [];
    for (const chat_id of chats) {
      const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id, text, disable_web_page_preview: true }), signal: AbortSignal.timeout(5000) });
      if (!r.ok) { const d = await r.json().catch(() => ({})); errs.push(`chat ${chat_id}: ${d.description || 'HTTP ' + r.status}`); }
    }
    return errs.length ? { ok: false, error: 'Telegram menolak: ' + errs.join(' | ') } : { ok: true };
  } catch (e) { return { ok: false, error: 'Tidak bisa menghubungi Telegram (' + (e.name || 'error') + ').' }; }
}
// Notifikasi pesanan: tidak pernah melempar error supaya pemesanan tidak terganggu.
export async function notifyAdmin(text) { return (await notifyAdminDetail(text)).ok; }
