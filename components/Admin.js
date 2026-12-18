'use client';
import Brand from '@/components/Brand';
import InstallApp from './InstallApp';
import { PasskeySettings,SessionInfo } from './Passkey';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Stats from './Stats';
import { CountUp, Spark } from './Charts';
const rp = n => 'Rp' + Number(n).toLocaleString('id-ID');
const ST = ['pending', 'verifying', 'paid', 'done', 'failed', 'expired', 'cancelled'];
const SL = { pending: 'pending (menunggu bayar)', verifying: 'verifying (klaim sudah bayar)', paid: 'paid (belum dikirim)', done: 'done (sudah dikirim)', failed: 'failed', expired: 'expired', cancelled: 'cancelled' };
const SLS = { pending: 'Menunggu bayar', verifying: 'Perlu dicek', paid: 'Perlu dikirim', done: 'Selesai', failed: 'Gagal', expired: 'Kedaluwarsa', cancelled: 'Dibatalkan' };
const NAV = [
  ['Utama', [['Ringkasan', '📊'], ['Pesanan', '🧾'], ['Produk', '📦'], ['Pelanggan', '👥']]],
  ['Pemasaran', [['Loyalty', '🎁'], ['Kode Promo', '🏷️'], ['Branding & Promo', '🖼️'], ['Testimoni', '⭐']]],
  ['Pengaturan', [['Pembayaran', '💳'], ['Banner & WA', '💬'], ['Chat & Notifikasi', '🔔'], ['Halaman Kebijakan', '📄'], ['Keamanan', '🔐']]],
  ['Laporan', [['Statistik', '📈']]],
];
export default function Admin({ data, orders, users }) {
  const r = useRouter(), [tab, setTab] = useState('Ringkasan'), [msg, setMsg] = useState(''), [menu, setMenu] = useState(false), [openP, setOpenP] = useState(null), [imp, setImp] = useState({ text: '', margin: 0, flat: 0, round: 0 });
  const [prods, setProds] = useState(data.products.map(p => ({ ...p, _f: p.features.join(', '), _x: (p.extra_fields || []).join(', '), _p: p.plans.map(x => `${x.d}|${x.p}`).join('\n') })));
  const [banner, setBanner] = useState(data.banner), [wa, setWa] = useState(data.wa), [pay, setPay] = useState(data.pay), [nt, setNt] = useState({ name: '', product: '', rating: 5, text: '' });
  async function call(res, body, ok = 'Tersimpan ✓') {
    const x = await fetch('/api/admin/' + res, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (x.status === 401) { location.href = '/admin/login'; return false; }
    setMsg(x.ok ? ok : 'Gagal: ' + (await x.json()).error); if (x.ok) r.refresh(); return x.ok;
  }
  const [logo, setLogo] = useState(data.logo || null), [tawk, setTawk] = useState(data.tawk || ''), [bns, setBns] = useState(data.banners || []);
  const [favicon,setFavicon]=useState(data.favicon||null), [brandBusy,setBrandBusy]=useState(false);
  async function changeIcon(file){setBrandBusy(true);try{const img=await createImageBitmap(file);const ids=[];try{for(const size of [192,512]){const c=document.createElement("canvas");c.width=c.height=size;const ctx=c.getContext("2d"),scale=Math.min(size/img.width,size/img.height),w=img.width*scale,h=img.height*scale;ctx.drawImage(img,(size-w)/2,(size-h)/2,w,h);const res=await fetch("/api/admin/upload",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dataUrl:c.toDataURL("image/png")})});const d=await res.json();if(!res.ok)throw Error(d.error);ids.push(d.id);}}finally{img.close();}if(await call("settings",{key:"favicon",value:{id:ids[0],large:ids[1]}},"Ikon tersimpan ✓"))setFavicon(ids[0]);}catch(e){setMsg("Gagal: "+e.message);}finally{setBrandBusy(false);}}
  const [oq, setOq] = useState(''), [ofl, setOfl] = useState('semua');
  const [paymode, setPaymode] = useState(data.paymode || 'manual'), [bank, setBank] = useState(data.bank || ''), [qris, setQris] = useState(data.qris || null), [payexp, setPayexp] = useState(data.payexp || 120), [paynote, setPaynote] = useState(data.paynote || '');
  const verifCount = orders.filter(o => o.status === 'verifying').length;
  const [maint, setMaint] = useState(data.maintenance || { on: false, msg: '' });
  const [pms, setPms] = useState(data.promos || []), [lg, setLg] = useState(data.legal || {}), [mailTo, setMailTo] = useState('');
  const [loyalty,setLoyalty] = useState(data.loyalty);
  const upm = (i, k, v) => setPms(pms.map((x, j) => j === i ? { ...x, [k]: v } : x));
  async function psave(i) {
    const x = await fetch('/api/admin/promos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ promo: pms[i] }) });
    const d = await x.json(); if (!x.ok) return setMsg('Gagal: ' + d.error);
    if (d.id) upm(i, 'id', d.id); setMsg('Promo tersimpan ✓'); r.refresh();
  }
  async function toggleMaint() {
    const next = { ...maint, on: !maint.on };
    if (next.on && !confirm('Aktifkan mode maintenance? Pengunjung akan melihat halaman "We are maintenance" dan tidak bisa memesan. Kamu tetap bisa membuka website normal.')) return;
    setMaint(next);
    await call('settings', { key: 'maintenance', value: next }, next.on ? 'Maintenance AKTIF' : 'Maintenance dimatikan, website kembali normal ✓');
  }
  const lastAct = useRef(Date.now());
  useEffect(() => {
    // Perbarui otomatis tiap 30 detik, tetapi berhenti jika tab tidak dipakai 5 menit agar database bisa tidur (hemat kuota Neon).
    const IDLE = 300000, ev = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'];
    const mark = () => { const idle = Date.now() - lastAct.current > IDLE; lastAct.current = Date.now(); if (idle) r.refresh(); };
    ev.forEach(e => window.addEventListener(e, mark, { passive: true }));
    const t = setInterval(() => { if (!document.hidden && Date.now() - lastAct.current < IDLE) r.refresh(); }, 30000);
    return () => { clearInterval(t); ev.forEach(e => window.removeEventListener(e, mark)); };
  }, [r]);
  const seen = useRef(null);
  useEffect(() => {
    const cur = new Map(orders.map(o => [o.id, o.status]));
    if (seen.current) {
      const nw = orders.filter(o => !seen.current.has(o.id)), cl = orders.filter(o => o.status === 'verifying' && seen.current.get(o.id) === 'pending');
      if (nw.length || cl.length) { setMsg(cl.length ? `💰 ${cl.length} pelanggan klaim sudah bayar, cek mutasi!` : `🛒 ${nw.length} pesanan baru masuk`); beep(); }
    }
    seen.current = cur;
    document.title = (verifCount ? `(${verifCount}) ` : '') + 'Admin – AlfonStore';
  }, [orders]);
  const shown = orders.filter(o => (ofl === 'semua' || (ofl === 'gagal' ? ['failed', 'expired', 'cancelled'].includes(o.status) : o.status === ofl)) && (!oq || [o.id, o.customer_name, o.customer_wa, o.customer_email, o.product_name].join(' ').toLowerCase().includes(oq.toLowerCase())));
  const ub = (i, k, v) => setBns(bns.map((b, j) => j === i ? { ...b, [k]: v } : b));
  async function upload(file, max, mime) {
    try {
      const dataUrl = await shrink(file, max, mime);
      const x = await fetch('/api/admin/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dataUrl }) });
      const d = await x.json(); if (!x.ok) throw new Error(d.error); return d.id;
    } catch (e) { setMsg('Gagal upload: ' + e.message); return null; }
  }
  async function bsave(i) {
    const x = await fetch('/api/admin/banners', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ banner: bns[i] }) });
    const d = await x.json(); if (!x.ok) return setMsg('Gagal: ' + d.error);
    if (d.id) ub(i, 'id', d.id); setMsg('Banner tersimpan ✓'); r.refresh();
  }
  const up = (i, k, v) => setProds(prods.map((p, j) => j === i ? { ...p, [k]: v } : p));
  const save = async (p, i) => {
    const x = await fetch('/api/admin/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product: { ...p, extra_fields: (p._x || '').split(',').map(s => s.trim()).filter(Boolean), features: p._f.split(',').map(s => s.trim()).filter(Boolean), plans: p._p.split('\n').filter(Boolean).map(l => { const [d, pr] = l.split('|'); return { d: d.trim(), p: +pr }; }) } }) });
    const d = await x.json(); if (!x.ok) return setMsg('Gagal: ' + d.error);
    if (d.id) up(i, 'id', d.id); setMsg('Tersimpan ✓'); r.refresh();
  };
  const paid = orders.filter(o => o.status === 'paid' || o.status === 'done'), rev = paid.reduce((a, o) => a + o.amount, 0), by = {};
  paid.forEach(o => by[o.product_name] = (by[o.product_name] || 0) + 1);
  const dkey = v => v ? new Date(v).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }) : '';
  const today = dkey(Date.now()), mon = today.slice(0, 7), okOrders = orders.filter(o => o.status === 'paid' || o.status === 'done');
  const oToday = okOrders.filter(o => dkey(o.paid_at || o.created_at) === today), oMonth = okOrders.filter(o => dkey(o.paid_at || o.created_at).startsWith(mon));
  const sumOf = arr => arr.reduce((s, o) => s + o.amount, 0), cnt = s => orders.filter(o => o.status === s).length;
  const todo = orders.filter(o => o.status === 'verifying' || o.status === 'paid').slice(0, 10), lowStock = (data.products || []).filter(p => p.stock != null && p.stock <= 5);
  const last7 = Array.from({ length: 7 }, (_, k) => { const dk = dkey(Date.now() - (6 - k) * 864e5); return sumOf(okOrders.filter(o => dkey(o.paid_at || o.created_at) === dk)); });
  const go = (t, flt) => { if (flt) setOfl(flt); setTab(t); };
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 4500); return () => clearTimeout(t); }, [msg]);
  function addProd(topup) {
    setProds([...prods, topup
      ? { name: 'Mobile Legends', kind: 'topup', badge: '', color: '#1c7ed6', letter: '🎮', available: false, description: 'Top up diamond Mobile Legends, proses cepat.', activation: 'Diamond dikirim ke akun setelah pembayaran diverifikasi.', stock: '', need_email: false, _x: 'User ID, Zone ID', _f: '', _p: '' }
      : { name: 'Produk Baru', kind: 'app', badge: '', color: '#FF791F', letter: '★', available: true, description: '', activation: '', stock: '', need_email: false, _x: '', _f: '', _p: '1 Bulan|10000' }]);
    setOpenP('n' + prods.length);
  }
  function doImport(i) {
    const strip = [prods[i].name, prods[i].name.replace(/s$/i, '')].filter(Boolean), out = [];
    for (const raw of String(imp.text).split('\n')) {
      const line = raw.replace(/[\u2060\u200b\u00a0\u2022]/g, ' ').replace(/\s+/g, ' ').trim();
      let k = line.lastIndexOf('='); if (k < 0) k = line.lastIndexOf('|'); if (k < 0) continue;
      let label = line.slice(0, k).trim(); const base = parseInt(line.slice(k + 1).replace(/[^\d]/g, ''), 10);
      if (!label || !base) continue;
      const orig = label;
      for (const w of strip) label = label.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '');
      label = label.replace(/\s+/g, ' ').replace(/^[-–:\s]+|[-–:\s]+$/g, '').trim() || orig;
      let price = base * (1 + (+imp.margin || 0) / 100) + (+imp.flat || 0);
      price = +imp.round > 0 ? Math.ceil(price / +imp.round) * +imp.round : Math.round(price);
      out.push(`${label.replace(/\|/g, '/')}|${price}`);
    }
    if (!out.length) return setMsg('Gagal: tidak ada baris harga yang terbaca. Format: Nama paket = Rp8.600');
    up(i, '_p', out.join('\n')); setMsg(`${out.length} paket diimpor. Periksa daftarnya lalu klik Simpan.`);
  }
  const acts = o => <>{(o.status === 'pending' || o.status === 'verifying') && <button className="btn s" onClick={() => confirm(`Pastikan ${rp(o.amount)} sudah masuk ke rekening/e-wallet kamu. Terima pembayaran?`) && call('orders', { id: o.id, status: 'paid' })}>✓ Terima bayar</button>}{o.status === 'paid' && <button className="btn s" onClick={() => call('orders', { id: o.id, status: 'done' })}>✓ Sudah dikirim</button>}</>;
  useEffect(()=>{if(new URLSearchParams(location.search).get('tab')==='orders')setTab('Pesanan');},[]);
  return (<div className="adm">
    {menu && <div className="adm-bd" onClick={() => setMenu(false)} />}
    <aside className={'adm-side' + (menu ? ' open' : '')}>
      <div className="adm-brand"><div className="mark">A</div><div><Brand/><span>Dashboard admin</span></div></div>
      {NAV.map(([g, items]) => <div key={g}><div className="adm-grp">{g}</div>{items.map(([t, ic]) => <button key={t} className={'adm-nav' + (t === tab ? ' on' : '')} onClick={() => { setTab(t); setMenu(false); }}><i className="ic">{ic}</i>{t}{t === 'Pesanan' && verifCount > 0 && <em>{verifCount}</em>}</button>)}</div>)}
    </aside>
    <div className="adm-main">
      <div className="adm-top"><button className="adm-burger" onClick={() => setMenu(!menu)}>☰</button><div className="adm-title"><h2>{tab}</h2><small>{new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })}</small></div>
        <div className="adm-actions"><InstallApp admin/><a className="btn o s" href="/" target="_blank">Lihat website</a>
          <button className="btn s" style={maint.on ? { background: '#c92a2a' } : { background: '#eee', color: '#292929' }} onClick={toggleMaint}>{maint.on ? '🔧 Maintenance AKTIF' : '🔧 Maintenance'}</button>
          <button className="btn g s" onClick={async () => { await fetch('/api/admin/logout', { method: 'POST' }); location.href = '/admin/login'; }}>Keluar</button></div></div>
    {tab === 'Keamanan' && <><SessionInfo role="admin"/><PasskeySettings role="admin"/></>}
    {tab === 'Ringkasan' && <div className="stag">
      <div className="hero-a">
        <div className="hero-txt"><small>Halo, Admin 👋</small>
          <h3>{verifCount ? `${verifCount} pembayaran menunggu kamu cek` : cnt('paid') ? `${cnt('paid')} pesanan siap dikirim` : 'Semua beres, tidak ada antrean'}</h3>
          <div className="hero-n"><span>Pendapatan hari ini</span><b><CountUp value={sumOf(oToday)} prefix="Rp" /></b><em>{oToday.length} pesanan lunas · bulan ini <CountUp value={sumOf(oMonth)} prefix="Rp" /></em></div>
          <div className="hero-b"><button className="btn s" onClick={() => go('Pesanan', verifCount ? 'verifying' : 'paid')}>Buka antrean →</button><button className="btn s" onClick={() => setTab('Statistik')}>Lihat statistik</button></div></div>
        <div className="hero-spark"><Spark data={last7} w={320} h={120} light /><small>Pendapatan 7 hari terakhir</small></div></div>
      <div className="cards">
        <div className={'card click c1' + (verifCount ? ' hot' : '')} onClick={() => go('Pesanan', 'verifying')}><i className="ci">🔎</i><small>Perlu dicek</small><b><CountUp value={verifCount} /></b><span>klaim sudah bayar</span></div>
        <div className="card click c2" onClick={() => go('Pesanan', 'paid')}><i className="ci">📦</i><small>Perlu dikirim</small><b><CountUp value={cnt('paid')} /></b><span>sudah dibayar</span></div>
        <div className="card click c3" onClick={() => go('Pesanan', 'pending')}><i className="ci">⏳</i><small>Menunggu bayar</small><b><CountUp value={cnt('pending')} /></b><span>belum transfer</span></div>
        <div className="card c4"><i className="ci">🧾</i><small>Lunas hari ini</small><b><CountUp value={oToday.length} /></b><span>{rp(sumOf(oToday))}</span></div>
      </div>
      <div className="box"><b>Perlu tindakan</b>
        {todo.length === 0 && <p className="muted" style={{ margin: '8px 0 0' }}>Tidak ada pesanan yang perlu ditangani. 🎉</p>}
        {todo.map(o => <div className="todo" key={o.id}><div style={{ minWidth: 0 }}><b>{o.product_name} – {o.plan}</b><div className="muted">{o.customer_name} · <a href={`https://wa.me/${o.customer_wa.replace(/^0/, '62')}`} target="_blank" style={{ color: 'var(--o)' }}>{o.customer_wa}</a> · <b>{rp(o.amount)}</b></div>{o.account_info && <div className="acc">{o.account_info}</div>}</div>
          <div className="todo-r"><span className={'pill ' + o.status}>{SLS[o.status]}</span>{acts(o)}</div></div>)}</div>
      {lowStock.length > 0 && <div className="box"><b>Stok menipis</b>{lowStock.map(p => <div key={p.id} className="todo"><span>{p.name}</span><span className="pill failed">sisa {p.stock}</span></div>)}</div>}
    </div>}
    {tab === 'Produk' && <>
      <div className="bar"><span className="muted">{prods.length} produk</span><div><button className="btn s" onClick={() => addProd(false)}>+ Aplikasi / Layanan</button> <button className="btn o s" onClick={() => addProd(true)}>+ Top Up Game</button></div></div>
      {prods.map((p, i) => { const key = p.id || 'n' + i, open = openP === key, pl = (p._p || '').split('\n').filter(Boolean).map(l => +l.split('|')[1] || 0), lo = pl.length ? Math.min(...pl) : 0, hi = pl.length ? Math.max(...pl) : 0, top = p.kind === 'topup';
        return (<div className="box prod" key={key}>
          <div className="prow" onClick={() => setOpenP(open ? null : key)}>
            <div className="lg sm" style={{ background: p.color }}>{p.letter}</div>
            <div className="pinfo"><b>{p.name}</b><small>{top ? 'Top Up Game' : 'Aplikasi'} · {pl.length} paket{pl.length ? ` · ${rp(lo)}${hi !== lo ? ' – ' + rp(hi) : ''}` : ''}{p.stock !== '' && p.stock != null ? ` · stok ${p.stock}` : ''}{!p.id ? ' · belum disimpan' : ''}</small></div>
            <span className={'pill ' + (p.available ? 'done' : 'failed')}>{p.available ? 'Tersedia' : 'Habis / disembunyikan'}</span><span className="chev">{open ? '▲' : '▼'}</span></div>
          {open && <div className="pform">
            <div className="fg"><div><label>Nama</label><input value={p.name} onChange={e => up(i, 'name', e.target.value)} /></div>
              <div><label>Jenis</label><select value={p.kind || 'app'} onChange={e => up(i, 'kind', e.target.value)}><option value="app">Aplikasi / Layanan</option><option value="topup">Top Up Game</option></select></div>
              <div><label>Badge</label><input value={p.badge} onChange={e => up(i, 'badge', e.target.value)} placeholder="BEST SELLER" /></div>
              <div><label>Status</label><select value={p.available ? 1 : 0} onChange={e => up(i, 'available', e.target.value === '1')}><option value="1">Tersedia</option><option value="0">Habis / sembunyikan</option></select></div></div>
            <label>Deskripsi</label><textarea rows="2" value={p.description} onChange={e => up(i, 'description', e.target.value)} />
            {top ? <><label>Data akun yang diminta dari pembeli (pisahkan koma, maks. 4)</label><input value={p._x ?? ''} onChange={e => up(i, '_x', e.target.value)} placeholder="User ID, Zone ID" /></> : <><label>Fitur (pisahkan koma)</label><input value={p._f} onChange={e => up(i, '_f', e.target.value)} /></>}
            <label>{top ? 'Informasi pengiriman' : 'Informasi aktivasi'}</label><input value={p.activation} onChange={e => up(i, 'activation', e.target.value)} />
            <div className="fg"><div><label>Sisa stok (kosong = tak terbatas)</label><input type="number" min="0" value={p.stock ?? ''} onChange={e => up(i, 'stock', e.target.value)} /></div>
              <div><label>Email pelanggan</label><select value={p.need_email ? 1 : 0} onChange={e => up(i, 'need_email', e.target.value === '1')}><option value="0">Tidak perlu</option><option value="1">Wajib diisi</option></select></div>
              <div><label>Warna</label><input type="color" value={p.color} onChange={e => up(i, 'color', e.target.value)} /></div>
              <div><label>Ikon / inisial</label><input value={p.letter} onChange={e => up(i, 'letter', e.target.value)} /></div></div>
            <label>{top ? 'Nominal' : 'Paket'} (satu per baris: Nama|Harga) · {pl.length} item</label><textarea rows={top ? 10 : 3} value={p._p} onChange={e => up(i, '_p', e.target.value)} placeholder={'86 Diamond|29500'} />
            <details className="imp"><summary>📥 Impor daftar harga dari suplier (tempel teks)</summary>
              <textarea rows="6" placeholder={'18 Diamond Mobile Legends = Rp8.600\n86 Diamond Mobile Legends = Rp29.418'} value={imp.text} onChange={e => setImp({ ...imp, text: e.target.value })} />
              <div className="fg"><div><label>Tambah margin (%)</label><input type="number" min="0" step="0.5" value={imp.margin} onChange={e => setImp({ ...imp, margin: e.target.value })} /></div><div><label>Tambah biaya tetap (Rp)</label><input type="number" min="0" value={imp.flat} onChange={e => setImp({ ...imp, flat: e.target.value })} /></div>
                <div><label>Pembulatan ke atas</label><select value={imp.round} onChange={e => setImp({ ...imp, round: e.target.value })}><option value="0">Tidak</option><option value="100">Rp100</option><option value="500">Rp500</option><option value="1000">Rp1.000</option></select></div></div>
              <button className="btn o s" style={{ marginTop: 8 }} onClick={() => doImport(i)}>Terapkan ke kolom nominal</button>
              <p className="muted" style={{ margin: '6px 0 0' }}>Isi kolom nominal akan diganti. Nama produk otomatis dibuang dari nama paket. Harga final = harga suplier + margin + biaya tetap, lalu dibulatkan.</p></details>
            <div className="row" style={{ marginTop: 12 }}><button className="btn s" onClick={() => save(p, i)}>Simpan produk</button><button className="btn g s" onClick={async () => { if (!confirm('Hapus produk ini?')) return; if (p.id) { const x = await fetch('/api/admin/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', id: p.id }) }); if (!x.ok) return setMsg('Gagal menghapus'); r.refresh(); setMsg('Produk dihapus'); } setProds(prods.filter((_, j) => j !== i)); setOpenP(null); }}>Hapus</button></div>
          </div>}
        </div>); })}
    </>}
    {tab === 'Pesanan' && <>
      <div className="row" style={{ marginBottom: 10 }}><input placeholder="Cari ID pesanan, nama, WhatsApp, atau email" value={oq} onChange={e => setOq(e.target.value)} />
        <select value={ofl} onChange={e => setOfl(e.target.value)}><option value="semua">Semua status</option><option value="verifying">Perlu dicek (klaim sudah bayar)</option><option value="pending">Menunggu pembayaran</option><option value="paid">Sudah dibayar, belum dikirim</option><option value="done">Selesai (sudah dikirim)</option><option value="gagal">Gagal / kedaluwarsa / batal</option></select></div>
      <div className="tbl"><table><thead><tr><th>ID Pesanan</th><th>Tanggal</th><th>Pelanggan</th><th>Produk</th><th>Total transfer</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
        {shown.map(o => <tr key={o.id} style={o.status === 'verifying' ? { background: '#fff3e0' } : undefined}><td><code style={{ fontSize: 12 }}>{o.id}</code></td><td>{new Date(o.created_at).toLocaleString('id-ID')}</td>
          <td>{o.customer_name}<br /><a href={`https://wa.me/${o.customer_wa.replace(/^0/, '62')}`} target="_blank" style={{ color: 'var(--o)' }}>{o.customer_wa}</a>{o.customer_email && <><br />{o.customer_email}</>}</td>
          <td>{o.product_name} – {o.plan}{o.account_info && <div className="acc">{o.account_info} <button className="cp" onClick={() => { navigator.clipboard?.writeText(o.account_info); setMsg('Data akun disalin ✓'); }}>salin</button></div>}</td><td><b>{rp(o.amount)}</b>{o.unique_code ? <div style={{ fontSize: 11, color: 'var(--mut)' }}>kode unik {o.unique_code}</div> : null}</td>
          <td><span className={'pill ' + o.status}>{SLS[o.status]}</span><br /><select className="mini" value={o.status} onChange={e => call('orders', { id: o.id, status: e.target.value })}>{ST.map(s => <option key={s} value={s}>{SL[s]}</option>)}</select></td>
          <td style={{ whiteSpace: 'nowrap' }}>{(o.status === 'pending' || o.status === 'verifying') && <button className="btn s" onClick={() => confirm(`Pastikan ${rp(o.amount)} sudah masuk ke rekening/e-wallet kamu. Terima pembayaran?`) && call('orders', { id: o.id, status: 'paid' })}>✓ Terima bayar</button>}{o.status === 'paid' && <button className="btn s" onClick={() => call('orders', { id: o.id, status: 'done' })}>✓ Sudah dikirim</button>} <button className="btn g s" onClick={() => confirm('Hapus pesanan ini?') && call('orders', { action: 'delete', id: o.id })}>✕</button></td></tr>)}
        {!shown.length && <tr><td colSpan="7">Tidak ada pesanan.</td></tr>}</tbody></table></div>
      <p style={{ fontSize: 12, color: 'var(--mut)' }}>Cara verifikasi: cocokkan total transfer <b>persis sampai 3 digit terakhir</b> dengan mutasi rekening atau e-wallet kamu. Jangan percaya screenshot bukti bayar. Stok berkurang 1 saat pesanan menjadi paid atau done.</p></>}
    {tab === 'Loyalty' && <div className="box"><b>Pengaturan Alfonstore Points</b><p>Aturan perolehan berlaku untuk pesanan baru. Nilai tukar berlaku untuk checkout baru, termasuk saldo lama.</p><label>Nominal per poin (Rp)</label><input type="number" min="1000" value={loyalty.step} onChange={e=>setLoyalty({...loyalty,step:e.target.value})}/><label>Nilai tukar per poin (Rp)</label><input type="number" min="1" value={loyalty.value} onChange={e=>setLoyalty({...loyalty,value:e.target.value})}/><button className="btn" onClick={()=>call('settings',{key:'loyalty',value:loyalty})}>Simpan aturan</button><p>Gold: Rp250.000 · Platinum: Rp1.000.000 (total belanja member lunas).</p></div>}
    {tab === 'Pelanggan'  && <>
      <div className="tbl"><table><thead><tr><th>Nama</th><th>Email</th><th>WhatsApp</th><th>Pesanan</th><th>Poin / Level</th><th>Daftar</th><th></th></tr></thead><tbody>
        {(users || []).map(u => <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.wa ? <a href={`https://wa.me/${u.wa.replace(/^0/, '62')}`} target="_blank" style={{ color: 'var(--o)' }}>{u.wa}</a> : '-'}</td><td>{u.orders}</td><td>{u.points} / {u.level}</td><td>{new Date(u.created_at).toLocaleDateString('id-ID')}</td>
          <td><button className="btn g s" onClick={async () => { if (!confirm(`Reset password ${u.email}?`)) return; const x = await fetch('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reset', id: u.id }) }); const d = await x.json(); if (!x.ok) return setMsg('Gagal: ' + d.error); prompt('Password sementara (salin lalu kirim ke pelanggan lewat WhatsApp, minta diganti setelah masuk):', d.temp); }}>Reset password</button></td></tr>)}
        {!(users || []).length && <tr><td colSpan="7">Belum ada pelanggan yang mendaftar.</td></tr>}</tbody></table></div>
      <p style={{ fontSize: 12, color: 'var(--mut)' }}>Pelanggan lupa password? Klik Reset password, lalu kirim password sementaranya lewat WhatsApp.</p></>}
    {tab === 'Testimoni' && <>{(data.reviews || []).length > 0 && <div className="box" style={{ marginBottom: 14 }}><b>Ulasan dari pembeli</b><p style={{ fontSize: 12, color: 'var(--mut)', margin: '2px 0 8px' }}>Ulasan baru perlu disetujui sebelum tampil di website.</p>
      {data.reviews.map(rv => <div key={rv.id} style={{ borderTop: '1px solid var(--bd)', padding: '8px 0' }}><b>{rv.name}</b> – {rv.product} {'★'.repeat(rv.rating)} <span style={{ fontSize: 11, color: rv.approved ? '#2b8a3e' : '#d9480f' }}>{rv.approved ? 'tampil' : 'menunggu persetujuan'}</span><p style={{ margin: '4px 0' }}>{rv.text}</p>
        <div className="row"><button className="btn s" onClick={() => call('reviews', { id: rv.id, approved: !rv.approved })}>{rv.approved ? 'Sembunyikan' : 'Setujui dan tampilkan'}</button><button className="btn g s" onClick={() => confirm('Hapus ulasan?') && call('reviews', { action: 'delete', id: rv.id })}>Hapus</button></div></div>)}</div>}{data.testi.map(t => <div className="box" style={{ marginBottom: 10 }} key={t.id}><b>{t.name}</b> – {t.product} {'★'.repeat(t.rating)}<p>{t.text}</p><button className="btn g s" onClick={() => call('testimonials', { action: 'delete', id: t.id })}>Hapus</button></div>)}
      <div className="box"><b>Tambah testimoni asli</b><div className="row"><input placeholder="Nama" value={nt.name} onChange={e => setNt({ ...nt, name: e.target.value })} /><input placeholder="Produk" value={nt.product} onChange={e => setNt({ ...nt, product: e.target.value })} /><input type="number" min="1" max="5" value={nt.rating} onChange={e => setNt({ ...nt, rating: e.target.value })} /></div>
        <textarea rows="2" placeholder="Ulasan" value={nt.text} onChange={e => setNt({ ...nt, text: e.target.value })} style={{ margin: '8px 0' }} /><button className="btn s" onClick={async () => (await call('testimonials', { item: nt })) && setNt({ name: '', product: '', rating: 5, text: '' })}>Tambah</button></div></>}
    {tab === 'Banner & WA' && <div className="box"><label>Banner promosi</label><input value={banner} onChange={e => setBanner(e.target.value)} /><label>Nomor WhatsApp (62xxx)</label><input value={wa} onChange={e => setWa(e.target.value.replace(/\D/g, ''))} />
      <label>Pesan saat maintenance (opsional)</label><input value={maint.msg} onChange={e => setMaint({ ...maint, msg: e.target.value })} placeholder="Sedang perbaikan sistem, kembali pukul 21.00 WIB" />
      <button className="btn s" style={{ marginTop: 12 }} onClick={async () => { await call('settings', { key: 'banner', value: banner }); await call('settings', { key: 'wa', value: wa }); await call('settings', { key: 'maintenance', value: maint }, 'Tersimpan ✓'); }}>Simpan</button></div>}
    {tab === 'Pembayaran' && <>
      <div className="box" style={{ marginBottom: 14 }}><b>Mode pembayaran</b>
        <select style={{ marginTop: 8 }} value={paymode} onChange={e => { setPaymode(e.target.value); call('settings', { key: 'paymode', value: e.target.value }); }}><option value="manual">Manual (transfer / QRIS, dikonfirmasi admin)</option><option value="midtrans">Otomatis (Midtrans)</option></select>
        <p style={{ fontSize: 12, color: 'var(--mut)' }}>Pilih Midtrans hanya setelah akun Production disetujui dan metode pembayarannya aktif.</p></div>
      <div className="box" style={{ marginBottom: 14 }}><b>Pengaturan pembayaran manual</b>
        <label>Gambar QRIS</label>{qris && <img src={`/api/media/${qris}`} alt="QRIS" style={{ height: 140, display: 'block', marginBottom: 6 }} />}
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const id = await upload(f, 1000, 'image/png'); if (id) { setQris(id); await call('settings', { key: 'qrisimg', value: { id } }, 'QRIS tersimpan ✓'); } }} />
        {qris && <button className="btn g s" style={{ marginTop: 6 }} onClick={async () => { setQris(null); await call('settings', { key: 'qrisimg', value: { id: null } }, 'QRIS dihapus'); }}>Hapus QRIS</button>}
        <label>Rekening / e-wallet (satu per baris, mis. BCA 1234567890 a.n. Nama)</label><textarea rows="4" value={bank} onChange={e => setBank(e.target.value)} />
        <div className="row"><div><label>Batas waktu bayar (menit)</label><input type="number" min="10" max="1440" value={payexp} onChange={e => setPayexp(e.target.value)} /></div><div><label>Catatan untuk pelanggan (mis. jam operasional)</label><input value={paynote} onChange={e => setPaynote(e.target.value)} placeholder="Pesanan diproses 08.00–22.00 WIB" /></div></div>
        <button className="btn s" style={{ marginTop: 12 }} onClick={async () => { await call('settings', { key: 'bank', value: bank }); await call('settings', { key: 'payexp', value: { m: Math.min(1440, Math.max(10, parseInt(payexp, 10) || 120)) } }); await call('settings', { key: 'paynote', value: paynote }, 'Pengaturan pembayaran tersimpan ✓'); }}>Simpan</button></div>
          <div className="box"><b>Label metode di website</b><br />{pay.map((x, i) => <div className="row" style={{ marginBottom: 8 }} key={i}><input value={x.n} onChange={e => setPay(pay.map((y, j) => j === i ? { ...y, n: e.target.value } : y))} /><select value={x.on ? 1 : 0} onChange={e => setPay(pay.map((y, j) => j === i ? { ...y, on: e.target.value === '1' } : y))}><option value="1">Tampil</option><option value="0">Sembunyi</option></select></div>)}
      <button className="btn o s" onClick={() => setPay([...pay, { n: 'Metode baru', on: true }])}>+ Metode</button> <button className="btn s" onClick={() => call('settings', { key: 'pay', value: pay })}>Simpan</button>
      <p style={{ fontSize: 12, color: 'var(--mut)' }}>Ini hanya label di website. Metode yang benar-benar bisa dipakai pelanggan diatur di dashboard Midtrans.</p></div>
    </>}
    {tab === 'Branding & Promo' && <>
      <div className="box" style={{marginBottom:14}}><h3>Favicon & ikon aplikasi</h3><p>Gunakan gambar persegi PNG, JPG atau WebP. Ikon berlaku untuk tab browser, PWA pelanggan, PWA admin dan notifikasi.</p><img src={favicon?`/api/media/${favicon}`:'/icon-192.png'} alt="Preview ikon" style={{width:64,height:64,objectFit:'contain',borderRadius:12}}/><input type="file" accept="image/png,image/jpeg,image/webp" disabled={brandBusy} onChange={e=>{const f=e.target.files[0];e.target.value='';if(f)changeIcon(f)}}/>{brandBusy&&<p>Menyimpan ikon...</p>}{favicon&&<button className="btn g s" disabled={brandBusy} onClick={async()=>{if(await call('settings',{key:'favicon',value:{id:null,large:null}},'Ikon default dipulihkan'))setFavicon(null)}}>Reset ikon</button>}<p>Ikon aplikasi yang sudah terinstal mungkin perlu diperbarui atau diinstal ulang.</p></div>
      <div className="box" style={{ marginBottom: 14 }}><b>Logo website (PNG)</b>
        <div style={{ margin: '10px 0' }}>{logo ? <img src={`/api/media/${logo}`} alt="logo" style={{ height: 48 }} /> : <span style={{ color: 'var(--mut)', fontSize: 13 }}>Belum ada logo, website memakai teks ALFONSTORE.</span>}</div>
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const id = await upload(f, 400, 'image/png'); if (id) { if(await call('settings', { key: 'logo', value: { id } }, 'Logo diganti ✓'))setLogo(id); } }} />
        {logo && <button className="btn g s" style={{ marginTop: 8 }} onClick={async () => { if(await call('settings', { key: 'logo', value: { id: null } }, 'Logo dihapus'))setLogo(null); }}>Hapus logo</button>}
        <p style={{ fontSize: 12, color: 'var(--mut)' }}>Disarankan PNG transparan. Otomatis dikecilkan ke lebar 400px.</p></div>
      <b>Banner promo</b><p style={{ fontSize: 12, color: 'var(--mut)', marginTop: 2 }}>Atur tanggal mulai dan berakhir untuk promo mingguan. Banner tampil otomatis hanya di rentang tanggal itu. Ukuran gambar ideal 1400×450 (rasio seragam di HP dan desktop). Kosongkan judul dan teks tambahan untuk mode gambar saja tanpa overlay hitam atau label tanggal.</p>
      {bns.map((b, i) => <div className="box" style={{ marginBottom: 14 }} key={b.id || 'n' + i}>
        {b.image_id && <img src={`/api/media/${b.image_id}`} alt="" style={{ width: '100%', aspectRatio: '1400 / 450', objectFit: 'contain', borderRadius: 12, marginBottom: 8 }} />}
        <label>Gambar banner (opsional)</label><input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const id = await upload(f, 1400, 'image/jpeg'); if (id) ub(i, 'image_id', id); }} />
        <label>Judul (opsional)</label><input value={b.title || ''} onChange={e => ub(i, 'title', e.target.value)} />
        <label>Teks tambahan (opsional)</label><input value={b.subtitle || ''} onChange={e => ub(i, 'subtitle', e.target.value)} />
        <label>Link saat diklik (opsional, mulai dengan https:// atau #katalog)</label><input value={b.link} onChange={e => ub(i, 'link', e.target.value)} />
        <div className="row"><div><label>Mulai</label><input type="date" value={b.starts_at || ''} onChange={e => ub(i, 'starts_at', e.target.value)} /></div><div><label>Berakhir</label><input type="date" value={b.ends_at || ''} onChange={e => ub(i, 'ends_at', e.target.value)} /></div>
          <div><label>Status</label><select value={b.active ? 1 : 0} onChange={e => ub(i, 'active', e.target.value === '1')}><option value="1">Aktif</option><option value="0">Nonaktif</option></select></div></div>
        <div className="row" style={{ marginTop: 10 }}><button className="btn s" onClick={() => bsave(i)}>Simpan banner</button>
          <button className="btn g s" onClick={async () => { if (!confirm('Hapus banner?')) return; if (b.id) await call('banners', { action: 'delete', id: b.id }); setBns(bns.filter((_, j) => j !== i)); }}>Hapus</button></div></div>)}
      <button className="btn" onClick={() => setBns([...bns, { title: 'Promo Minggu Ini', subtitle: '', link: '', image_id: null, starts_at: '', ends_at: '', active: true }])}>+ Tambah banner</button></>}
    {tab === 'Chat & Notifikasi' && <><div className="box"><b>Alfonstore Native Chat</b><p>Balas pesan pelanggan melalui inbox internal.</p><a className="btn s" href="/admin/chat">Buka Inbox</a></div>
      <div className="box" style={{ marginTop: 14 }}><b>Notifikasi pesanan (Telegram)</b>
        <p style={{ fontSize: 13, color: data.tgOn ? '#2b8a3e' : 'var(--mut)' }}>{data.tgOn ? '✓ Terhubung. Kamu akan dapat notifikasi di HP saat ada pesanan baru dan saat pelanggan klik "Saya sudah bayar".' : 'Belum aktif. Isi TELEGRAM_BOT_TOKEN dan TELEGRAM_CHAT_ID di Vercel (Settings → Environment Variables), lalu Redeploy.'}</p>
        <button className="btn s" onClick={async () => { const x = await fetch('/api/admin/notifytest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); const d = await x.json(); setMsg(x.ok ? 'Notifikasi tes terkirim, cek Telegram kamu ✓' : 'Gagal: ' + d.error); }}>Kirim notifikasi tes</button></div>
      <div className="box" style={{ marginTop: 14 }}><b>Email otomatis (Resend)</b>
        <p style={{ fontSize: 13, color: data.mailOn ? '#2b8a3e' : 'var(--mut)' }}>{data.mailOn ? '✓ Terhubung. Pelanggan menerima email konfirmasi dan link atur ulang password.' : 'Belum aktif. Isi RESEND_API_KEY dan MAIL_FROM di Vercel (Settings → Environment Variables), lalu Redeploy.'}</p>
        <div className="row"><input type="email" placeholder="Kirim email tes ke…" value={mailTo} onChange={e => setMailTo(e.target.value)} /><button className="btn s" style={{ flex: '0 0 auto' }} onClick={async () => { const x = await fetch('/api/admin/mailtest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: mailTo }) }); const d = await x.json(); setMsg(x.ok ? 'Email tes terkirim ✓' : 'Gagal: ' + d.error); }}>Kirim email tes</button></div></div></>}
    {tab === 'Kode Promo' && <>
      <p style={{ fontSize: 12, color: 'var(--mut)' }}>Buat kode diskon untuk kampanye. Satu kode hanya bisa dipakai sekali per nomor WhatsApp. Pemakaian dihitung dari pesanan yang belum kedaluwarsa, gagal, atau batal.</p>
      {pms.map((x, i) => <div className="box" style={{ marginBottom: 12 }} key={x.id || 'n' + i}>
        <div className="row"><div><label>Kode</label><input value={x.code} onChange={e => upm(i, 'code', e.target.value.toUpperCase())} placeholder="HEMAT10" /></div>
          <div><label>Jenis</label><select value={x.kind} onChange={e => upm(i, 'kind', e.target.value)}><option value="percent">Persen (%)</option><option value="fixed">Nominal (Rp)</option></select></div>
          <div><label>Nilai</label><input type="number" min="0" value={x.value} onChange={e => upm(i, 'value', e.target.value)} /></div></div>
        <div className="row"><div><label>Minimal belanja (Rp)</label><input type="number" min="0" value={x.min_amount ?? 0} onChange={e => upm(i, 'min_amount', e.target.value)} /></div>
          <div><label>Kuota (kosong = tak terbatas)</label><input type="number" min="1" value={x.max_uses ?? ''} onChange={e => upm(i, 'max_uses', e.target.value)} /></div>
          <div><label>Status</label><select value={x.active ? 1 : 0} onChange={e => upm(i, 'active', e.target.value === '1')}><option value="1">Aktif</option><option value="0">Nonaktif</option></select></div></div>
        <div className="row"><div><label>Mulai</label><input type="date" value={x.starts_at || ''} onChange={e => upm(i, 'starts_at', e.target.value)} /></div><div><label>Berakhir</label><input type="date" value={x.ends_at || ''} onChange={e => upm(i, 'ends_at', e.target.value)} /></div></div>
        <label><input type="checkbox" checked={!!x.member_only} onChange={e=>upm(i,'member_only',e.target.checked)}/> Khusus member</label>
        {x.id && <p style={{ fontSize: 12, color: 'var(--mut)' }}>Terpakai: {x.used || 0}{x.max_uses ? ` dari ${x.max_uses}` : ''}</p>}
        <div className="row" style={{ marginTop: 8 }}><button className="btn s" onClick={() => psave(i)}>Simpan</button>
          <button className="btn g s" onClick={async () => { if (!confirm('Hapus kode promo?')) return; if (x.id) await call('promos', { action: 'delete', id: x.id }); setPms(pms.filter((_, j) => j !== i)); }}>Hapus</button></div></div>)}
      <button className="btn" onClick={() => setPms([...pms, { code: '', kind: 'percent', value: 10, min_amount: 0, max_uses: '', starts_at: '', ends_at: '', active: true }])}>+ Tambah kode promo</button></>}
    {tab === 'Halaman Kebijakan' && <>
      <p style={{ fontSize: 12, color: 'var(--mut)' }}>Teks bawaan hanyalah template. Sesuaikan dengan kondisi usahamu dan pertimbangkan konsultasi ke ahli hukum. Baris berawalan "## " menjadi judul bagian dan baris berawalan "- " menjadi poin. Kosongkan lalu Simpan untuk kembali ke teks bawaan (muat ulang halaman setelahnya).</p>
      {[['legal_terms', 'Syarat dan Ketentuan', '/kebijakan/syarat-ketentuan'], ['legal_privacy', 'Kebijakan Privasi', '/kebijakan/kebijakan-privasi'], ['legal_refund', 'Kebijakan Pengembalian', '/kebijakan/pengembalian']].map(([k, t, u]) => <div className="box" style={{ marginBottom: 14 }} key={k}>
        <b>{t}</b> <a href={u} target="_blank" style={{ color: 'var(--o)', fontSize: 12 }}>lihat halaman</a>
        <textarea rows="12" value={lg[k] ?? ''} onChange={e => setLg({ ...lg, [k]: e.target.value })} style={{ marginTop: 8 }} />
        <button className="btn s" style={{ marginTop: 8 }} onClick={() => call('settings', { key: k, value: lg[k] || '' }, 'Halaman tersimpan ✓')}>Simpan</button></div>)}</>}
    {tab === 'Statistik' && <>
      <Stats products={data.products || []} />
      <div className="box" style={{ marginTop: 14 }}><b>Cadangan data</b><p style={{ fontSize: 12, color: 'var(--mut)' }}>Unduh berkala (misalnya seminggu sekali) dan simpan di tempat aman. File berisi data pelanggan, jangan dibagikan.</p><div className="row"><a className="btn s" href="/api/admin/export?type=json">⬇ Cadangan lengkap (JSON)</a><a className="btn o s" href="/api/admin/export?type=orders">⬇ Pesanan (CSV)</a></div></div>
    </>}
    </div>
    {msg && <div className={'toast' + (/^Gagal/.test(msg) ? ' err' : '')} onClick={() => setMsg('')}>{msg}</div>}
  </div>);
}

function shrink(file, max, mime) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const sc = Math.min(1, max / img.width), c = document.createElement('canvas');
      c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
      const x = c.getContext('2d'); if (mime === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
      x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL(mime, 0.85));
    };
    img.onerror = () => rej(new Error('File gambar tidak valid')); img.src = url;
  });
}

function beep() {
  try { const C = window.AudioContext || window.webkitAudioContext, c = new C(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = 0.2; o.start(); o.stop(c.currentTime + 0.3); } catch {}
}
