'use client';
import Brand from '@/components/Brand';
import { useState } from 'react';
export default function ResetForm({ token }) {
  const [pw, setPw] = useState(''), [err, setErr] = useState(''), [done, setDone] = useState(false), [busy, setBusy] = useState(false);
  async function go(e) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const r = await fetch('/api/account/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password: pw }) });
      const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Gagal'); setDone(true);
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  return (<div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--cr)', padding: 16 }}>
    <div className="box" style={{ width: 380, maxWidth: '100%' }}><div className="logo" style={{ marginBottom: 12 }}><Brand/></div>
      {done ? <><p>Password berhasil diganti ✓</p><a className="btn" href="/akun">Masuk</a></> :
        <form onSubmit={go}><label>Password baru (minimal 8 karakter)</label><input type="password" value={pw} onChange={e => setPw(e.target.value)} required autoComplete="new-password" />
          {err && <div className="msg">{err}</div>}<button className="btn" style={{ width: '100%', marginTop: 14 }} disabled={busy || !token}>{busy ? 'Memproses…' : 'Simpan password'}</button></form>}
    </div></div>);
}
