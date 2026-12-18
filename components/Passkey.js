'use client';
import { useEffect,useState } from 'react';
import { startRegistration,startAuthentication,browserSupportsWebAuthn } from '@simplewebauthn/browser';

async function call(role,action,body={}) {
  const r=await fetch('/api/security/passkey',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({role,action,...body})});
  const data=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(data.error||'Layanan passkey belum tersedia.');
  return data;
}
function message(e){return e?.name==='NotAllowedError'||e?.name==='AbortError'?'Proses passkey dibatalkan atau kedaluwarsa. Coba lagi.':e?.message||'Passkey tidak tersedia.';}
export function RememberMe({checked,onChange}) {
  return <label className="security-remember"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><span><b>Ingat saya selama 30 hari</b><small>Tetap masuk di perangkat pribadi ini. Logout otomatis 15 menit tidak berlaku jika dipilih.</small></span></label>;
}
export function PasskeyLogin({role='user',remember=false,disabled=false,onBusy}) {
  const [supported,setSupported]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{setSupported(browserSupportsWebAuthn())},[]);
  if(!supported)return null;
  async function login(){
    setError('');setBusy(true);onBusy?.(true);
    try{const {options}=await call(role,'login-options',{remember});const response=await startAuthentication({optionsJSON:options});await call(role,'login-verify',{response});location.replace(role==='admin'?'/admin':'/akun');}
    catch(e){setError(message(e));}finally{setBusy(false);onBusy?.(false);}
  }
  return <div className="security-login"><div className="security-divider"><span>atau</span></div><button type="button" className="btn o security-passkey-button" disabled={disabled||busy} onClick={login}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="8" cy="8" r="5"/><path d="m11.5 11.5 9 9m-4-4 3-3m-6 0 3-3"/></svg>{busy?'Memverifikasi…':'Masuk dengan passkey'}</button><small>Sidik jari, pengenalan wajah, PIN perangkat, atau security key.</small>{error&&<p className="msg" role="alert">{error}</p>}</div>;
}
export function PasskeySettings({role='user'}) {
  const [supported,setSupported]=useState(false),[keys,setKeys]=useState([]),[password,setPassword]=useState(''),[label,setLabel]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[ok,setOk]=useState('');
  async function load(){const d=await call(role,'list');setKeys(d.keys);}
  useEffect(()=>{setSupported(browserSupportsWebAuthn());load().catch(e=>setError(message(e)))},[role]);
  async function run(fn,text){setError('');setOk('');setBusy(true);try{await fn();setPassword('');setOk(text);await load();}catch(e){setError(message(e))}finally{setBusy(false);}}
  function add(){run(async()=>{const {options}=await call(role,'register-options',{password});const response=await startRegistration({optionsJSON:options});await call(role,'register-verify',{response,label});setLabel('');},'Passkey berhasil ditambahkan.');}
  function remove(id){if(!confirm('Hapus passkey ini dari akun Alfonstore?'))return;run(()=>call(role,'delete',{id,password}),'Passkey berhasil dihapus.');}
  return <div className="box security-panel"><div className="security-header"><span className="security-symbol">✦</span><div><h3>Passkey</h3><p>Masuk lebih cepat tanpa mengetik password.</p></div></div>
    <p>Data sidik jari atau wajah tetap dikelola perangkat. Alfonstore hanya menyimpan kunci publik.</p>
    <label>Konfirmasi password akun</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" placeholder="Masukkan password untuk mengelola passkey"/>
    <label>Nama passkey (opsional)</label><input value={label} maxLength={60} onChange={e=>setLabel(e.target.value)} placeholder="Contoh: HP pribadi"/>
    <button className="btn" type="button" disabled={!password||busy||!supported} onClick={add}>{busy?'Memproses…':'+ Tambahkan passkey'}</button>
    {!supported&&<p className="msg">Browser/perangkat ini belum mendukung passkey. Password tetap dapat digunakan.</p>}
    {error&&<p className="msg" role="alert">{error}</p>}{ok&&<p role="status" style={{color:'var(--o)'}}>{ok}</p>}
    <h4>Passkey terdaftar ({keys.length})</h4>{keys.length===0?<p>Belum ada passkey terdaftar.</p>:keys.map(k=><div className="security-key" key={k.id}><div><b>{k.label}</b><small>Ditambahkan {new Date(k.created_at).toLocaleDateString('id-ID')}</small><small>{k.last_used_at?'Terakhir dipakai '+new Date(k.last_used_at).toLocaleDateString('id-ID'):'Belum digunakan'}</small></div><button className="btn g s" type="button" disabled={!password||busy} onClick={()=>remove(k.id)}>Hapus</button></div>)}
    <small>Menghapus passkey di sini mencegah login berikutnya dengan kunci tersebut. Login password tetap tersedia.</small>
  </div>;
}
export function SessionInfo({role='user'}) {
  const [session,setSession]=useState(null),[err,setErr]=useState('');
  useEffect(()=>{fetch('/api/security/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role,action:'status'}),cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('Status sesi tidak tersedia.');setSession(await r.json())}).catch(e=>setErr(e.message))},[role]);
  return <div className="box security-panel"><h3>Keamanan sesi</h3><p>{role==='admin'?'Logout otomatis setelah 5 menit tanpa aktivitas atau 30 detik meninggalkan tab (saat browser mengizinkan). Sesi maksimal 8 jam.':session?.remember?'Ingat saya aktif. Kamu tetap masuk sampai batas 30 hari atau hingga memilih Keluar.':'Sesi biasa logout setelah 15 menit tanpa aktivitas atau 5 menit meninggalkan tab (saat browser mengizinkan). Sesi maksimal 8 jam.'}</p>{session&&<small>Batas akhir sesi: {new Date(session.expiresAt).toLocaleString('id-ID')}</small>}{err&&<p className="msg">{err}</p>}</div>;
}
