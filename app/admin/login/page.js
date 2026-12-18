'use client';
import Brand from '@/components/Brand';
import { useState,useEffect } from 'react';
import { PasskeyLogin } from '@/components/Passkey';
export default function Login() {
  const [e, setE] = useState(''), [p, setP] = useState(''), [err, setErr] = useState('');
  const [busy,setBusy]=useState(false),[passkeyBusy,setPasskeyBusy]=useState(false);
  useEffect(()=>{if(new URLSearchParams(location.search).get('session')==='expired')setErr('Sesi berakhir. Silakan masuk kembali.');},[]);
  async function go(ev) {
    ev.preventDefault(); setErr(''); setBusy(true);
    try {
    const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: p }) });
    if (r.ok) location.href = '/admin'; else setErr((await r.json()).error || 'Gagal masuk.');
    } catch {setErr('Tidak dapat terhubung. Coba lagi.');}finally{setBusy(false);}
  }
  return (<div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--cr)', padding: 16 }}>
    <form onSubmit={go} className="box" style={{ width: 360, maxWidth: '100%' }}><div className="logo" style={{ marginBottom: 12 }}><Brand/> Admin</div>
      <label>Email</label><input type="email" value={e} onChange={x => setE(x.target.value)} required autoComplete="username" />
      <label>Password</label><input type="password" value={p} onChange={x => setP(x.target.value)} required autoComplete="current-password" />
      {err && <div className="msg">{err}</div>}<button className="btn" disabled={busy||passkeyBusy} style={{ width: '100%', marginTop: 14 }}>{busy?'Memproses…':'Masuk'}</button><PasskeyLogin role="admin" disabled={busy} onBusy={setPasskeyBusy}/></form></div>);
}
