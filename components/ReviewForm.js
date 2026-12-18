'use client';
import { useState } from 'react';
export default function ReviewForm({ id, wa }) {
  const [open, setOpen] = useState(false), [rating, setRating] = useState(5), [text, setText] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  async function kirim() {
    setMsg(''); setBusy(true);
    try {
      const r = await fetch('/api/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, wa, rating, text }) });
      const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Gagal'); setDone(true);
    } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  }
  if (done) return <div className="ordbox">Terima kasih! Ulasanmu akan tampil setelah disetujui admin.</div>;
  if (!open) return <button className="btn o s" style={{ marginTop: 8 }} onClick={() => setOpen(true)}>⭐ Tulis ulasan</button>;
  return (<div className="ordbox"><label>Rating</label><select value={rating} onChange={e => setRating(+e.target.value)}>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{'★'.repeat(n)}</option>)}</select>
    <label>Ulasan (minimal 10 karakter)</label><textarea rows="3" value={text} onChange={e => setText(e.target.value)} />
    {msg && <div className="msg">{msg}</div>}<button className="btn s" style={{ marginTop: 8 }} disabled={busy} onClick={kirim}>{busy ? 'Mengirim…' : 'Kirim ulasan'}</button></div>);
}
