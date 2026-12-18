'use client';
import Brand from '@/components/Brand';
import { useState, useEffect } from 'react';
import BottomNav from "./BottomNav";
import InstallApp from "./InstallApp";
import ReviewForm from './ReviewForm';
const rp = n => 'Rp' + Number(n).toLocaleString('id-ID');
const WHY = [['💸', 'Harga Bersahabat', 'Harga menarik untuk semua kalangan.'], ['🛒', 'Proses Pemesanan Mudah', 'Bayar online atau pesan lewat WhatsApp.'], ['⚡', 'Fast Response', 'Admin merespons cepat.'], ['😊', 'Pelayanan Ramah', 'Kami siap membantu dengan ramah.']];
export default function Store({ data }) {
  const { products, testi, banner, wa, pay, logo, tawk, banners, paymode, user } = data;
  const [sel, setSel] = useState(null), [plan, setPlan] = useState({}), [f, setF] = useState({ name: user?.name || '', wa: user?.wa || '', email: user?.email || '' }), [ord, setOrd] = useState(''), [man, setMan] = useState(null), [promo, setPromo] = useState(''), [pv, setPv] = useState(null), [extra, setExtra] = useState({}), [trkOpen, setTrkOpen] = useState(false), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const [menu,setMenu] = useState(false), [points,setPoints] = useState(0);
  useEffect(()=>{if(!menu)return;const old=document.body.style.overflow;document.body.style.overflow="hidden";const close=e=>{if(e.key==="Escape")setMenu(false);};window.addEventListener("keydown",close);return()=>{document.body.style.overflow=old;window.removeEventListener("keydown",close);};},[menu]);
  const link = t => `https://wa.me/${wa}?text=${encodeURIComponent(t)}`;
  const pi = p => plan[p.id] || 0;
  const habis = p => !p.available || p.stock === 0;
  const [recent,setRecent]=useState([]);
  useEffect(()=>{try{const a=JSON.parse(localStorage.getItem('alf-recent')||'[]');if(Array.isArray(a))setRecent(a);}catch{}},[]);
  const [query,setQuery]=useState(''), [favorites,setFavorites]=useState([]), [onlyFav,setOnlyFav]=useState(false), [clock,setClock]=useState(0);
  useEffect(()=>{try{setFavorites(JSON.parse(localStorage.getItem('alf-favorites')||'[]'));}catch{} const params=new URLSearchParams(location.search); if(params.get('wishlist')==='1')setOnlyFav(true); const id=Number(params.get('product')); const p=products.find(x=>x.id===id); if(p&&!habis(p)&&p.plans.length){openP(p);const again=params.get('again');if(again!==null){const index=p.plans.findIndex(x=>x.d===again);if(index>=0)setPlan(old=>({...old,[p.id]:index}));else setMsg('Paket lama tidak tersedia. Pilih paket terbaru.');}} else if(params.has('product')){setQuery('');location.hash='katalog';} setClock(Date.now()); const t=setInterval(()=>setClock(Date.now()),1000); return ()=>clearInterval(t);},[]);
  const toggleFav=id=>{const next=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];setFavorites(next);localStorage.setItem('alf-favorites',JSON.stringify(next));};
  const share=async p=>{const url=location.origin+'/produk/'+p.id;try{if(navigator.share) await navigator.share({title:p.name,url});else await navigator.clipboard.writeText(url);}catch{}};
  const filtered=products.filter(p=>(!onlyFav||favorites.includes(p.id))&&[p.name,p.description,...p.plans.map(x=>x.d)].join(' ').toLowerCase().includes(query.toLowerCase()));
  const apps=filtered.filter(p=>p.kind!=='topup'), tops=filtered.filter(p=>p.kind==='topup');
  const openP = p => { setRecent(old=>{const next=[p.id,...old.filter(id=>id!==p.id)].slice(0,8);try{localStorage.setItem('alf-recent',JSON.stringify(next))}catch{}return next}); setSel(p); setPoints(0); setMsg(''); setOrd(''); setPromo(''); setPv(null); setExtra({}); };
  async function cekPromo(p) {
    try {
      const r = await fetch('/api/promo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: promo, productId: p.id, planIndex: pi(p), wa: f.wa }) });
      setPv(await r.json());
    } catch { setPv({ ok: false, error: 'Gagal memeriksa kode.' }); }
  }
  async function bayar(p) {
    if (!navigator.onLine) {setMsg('Koneksi terputus. Sambungkan internet untuk memesan.');return;}
    if (p.kind === 'topup' && plan[p.id] === undefined) { setMsg('Pilih nominal terlebih dulu.'); return; }
    setMsg(''); setBusy(true);
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId: p.id, planIndex: pi(p), name: f.name, wa: f.wa, email: f.email, promo: promo.trim(), points, extra: (p.extra_fields || []).map((_, k) => String(extra[k] || '').trim()) }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error); setOrd(d.orderId);
      saveOrder({ id: d.orderId, wa: f.wa, product: p.name, plan: p.plans[pi(p)]?.d, amount: d.amount ?? p.plans[pi(p)]?.p, at: Date.now() });
      if (d.manual) { setMan({ ...d, wa: f.wa, product: `${p.name} - ${p.plans[pi(p)]?.d}` }); setSel(null); return; }
      if (!window.snap) throw new Error('Pembayaran belum siap, muat ulang halaman.');
      window.snap.pay(d.token, {
        onSuccess: () => setMsg('✓ Pembayaran berhasil! Admin akan memproses pesananmu lewat WhatsApp.'),
        onPending: () => setMsg('Menunggu pembayaran. Selesaikan sesuai instruksi yang ditampilkan.'),
        onError: () => setMsg('Pembayaran gagal. Silakan coba lagi.'), onClose: () => setMsg('Pembayaran belum diselesaikan.') });
    } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  }
  const card = p => (<div key={p.id} className={'box pc ' + (habis(p) ? 'off' : '')}>
        <div className="product-head"><div className="lg" style={{background:p.color}}>{p.letter}</div><div className="product-tools">{p.badge && <span className="bd">{p.badge}</span>}<div className="product-actions"><button type="button" aria-label="Simpan produk" aria-pressed={favorites.includes(p.id)} onClick={()=>toggleFav(p.id)}>{favorites.includes(p.id)?'♥':'♡'}</button><button type="button" aria-label="Bagikan produk" onClick={()=>share(p)}>↗</button></div></div></div><b>{p.name}</b><div className="product-rating">{p.reviewCount ? `★ ${p.reviewAverage} (${p.reviewCount} ulasan)` : "Belum ada ulasan"}</div><p>{p.description}</p>
        {p.kind !== 'topup' && <select value={pi(p)} onChange={e => setPlan({ ...plan, [p.id]: +e.target.value })}>{p.plans.map((x, j) => <option key={j} value={j}>{x.d}</option>)}</select>}
        <div className="pr">{p.kind === 'topup' ? (p.plans.length ? 'Mulai ' + rp(Math.min(...p.plans.map(x => x.p))) : '-') : p.plans[pi(p)] ? rp(p.plans[pi(p)].p) : '-'}</div>
        {p.stock != null && <div className={'stk' + (p.stock <= 5 ? ' low' : '')}>{p.stock > 5 ? `Sisa stok: ${p.stock}` : p.stock > 0 ? `Tinggal ${p.stock}!` : 'Stok habis'}</div>}
        {p.kind === 'topup' ? <div className="row"><button className="btn s" disabled={habis(p)} onClick={() => openP(p)}>{habis(p) ? 'Stok Habis' : 'Pilih Nominal'}</button></div> : <div className="row"><button className="btn o s" onClick={() => openP(p)}>Detail Produk</button><button className="btn s" disabled={habis(p)} onClick={() => openP(p)}>{habis(p) ? 'Stok Habis' : 'Pesan Sekarang'}</button></div>}</div>);
  return (<>
    <div className="store-bottom-space"/><BottomNav active={onlyFav?'favorites':'home'} hidden={!!(menu||sel||man||trkOpen)} onCatalog={()=>{setOnlyFav(false);location.hash='katalog'}} onFavorites={()=>{setOnlyFav(true);location.hash='katalog'}} onOrders={()=>setTrkOpen(true)}/>
    <nav><div className="w"><a className="logo" href="#top"><Brand/></a>
      <button className="mobile-menu" aria-label="Menu navigasi" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? "✕" : "☰"}</button><div className={"m desktop-links"} onClick={() => setMenu(false)}><a href="#top">Beranda</a><a href="#katalog">Katalog Produk</a>{tops.length > 0 && <a href="#topup">Top Up Game</a>}<a href="#cara">Cara Pemesanan</a><a href="#faq">FAQ</a><a href="#" onClick={e => { e.preventDefault(); setTrkOpen(true); }}>Cek Pesanan</a><a href="/akun">{user ? 'Akun Saya' : 'Masuk / Daftar'}</a><a href="#kontak">Hubungi Kami</a></div>
      <a className="btn" href={link('Halo AlfonStore, saya ingin bertanya.')} target="_blank" rel="noopener">WhatsApp</a></div></nav>
    {menu && <><button className="shop-backdrop" aria-label="Tutup menu" onClick={()=>setMenu(false)}/><aside className="shop-drawer" aria-label="Menu navigasi"><div className="drawer-head"><b>ALFON<span>STORE</span></b><button onClick={()=>setMenu(false)} aria-label="Tutup menu">×</button></div><div className="drawer-profile"><b>{user?user.name:'Selamat datang!'}</b><small>{user?`${user.points} poin · Member`:'Masuk untuk menikmati reward'}</small><a className="btn s" href="/akun">{user?'Akun Saya':'Masuk / Daftar'}</a></div><small>MENU UTAMA</small>{[['⌂','Beranda','#top'],['▦','Katalog Produk','#katalog'],...(products.some(p=>p.kind==='topup')?[['◇','Top Up Game','#topup']]:[]),['♡','Wishlist','#katalog'],['◎','Cara Pemesanan','#cara'],['?','FAQ','#faq'],['✉','Hubungi Kami','#kontak']].map(([icon,label,url])=><a key={label} href={url} onClick={()=>{if(label==='Wishlist')setOnlyFav(true);if(label==='Katalog Produk')setOnlyFav(false);setMenu(false);}}><span>{icon}</span>{label}</a>)}<button className="drawer-link" onClick={()=>{setMenu(false);setTrkOpen(true);}}>▤　Cek Pesanan</button><small>APLIKASI</small><InstallApp/><a href="/akun#pengaturan">⚙　Pengaturan</a><a href={link('Halo AlfonStore, saya ingin bertanya.')} target="_blank" rel="noopener">WhatsApp</a></aside></>}
    <div className="w member-banner"><div><b>{user ? `Halo, ${user.name}!` : "Gabung AlfonStore Member"}</b><p>{user ? `Saldo ${user.points} poin` : "Dapatkan poin dari transaksi dan tukarkan dengan diskon."}</p></div><a className="btn" href="/akun">{user ? "Akun Saya" : "Daftar / Masuk"}</a></div>
    <header className="hero" id="top"><div className="w"><div>
      {banner && <span className="bn">{banner}</span>}
      <h1>SEMUA KEBUTUHAN DIGITALMU ADA DI <span>ALFONSTORE!</span></h1>
      <p>Temukan berbagai aplikasi premium favoritmu dengan harga menarik dan proses pemesanan yang mudah.</p>
      <div className="row" style={{ maxWidth: 360 }}><a className="btn o" href="#katalog">Lihat Katalog</a><a className="btn" href="#katalog">Pesan Sekarang</a></div></div>
      <div className="art"><div style={{ background: '#E62117', left: '2%', top: 10, transform: 'rotate(-8deg)' }}>YouTube<br />Premium</div><div style={{ background: '#7D2AE8', left: '34%', top: 90, transform: 'rotate(4deg)' }}>Canva<br />Pro</div><div style={{ background: '#1DB954', left: '64%', top: 10, transform: 'rotate(9deg)' }}>Spotify<br />Premium</div></div></div></header>
    {banners.length > 0 && <Promo banners={banners} />}
    <section><div className="w"><div className="g4">{WHY.map(w => <div className="box" key={w[1]}><div className="ic">{w[0]}</div><b>{w[1]}</b><p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--mut)' }}>{w[2]}</p></div>)}</div></div></section>
    {data.flash && clock>0 && clock<Date.parse(data.flash.ends_at) && <div className="w member-banner"><div><b>Flash Sale · {data.flash.code}</b><p>Berakhir dalam {Math.ceil((Date.parse(data.flash.ends_at)-clock)/1000)} detik. Gunakan kode saat checkout.</p></div></div>}
    <section id="katalog" className="store-surface"><div className="w"><h2>PRODUK DIGITAL <span>ALFONSTORE</span></h2><div className="catalog-tools"><input aria-label="Cari produk" placeholder="Cari produk atau paket..." value={query} onChange={e=>setQuery(e.target.value)}/><button className="btn o s" aria-pressed={onlyFav} onClick={()=>setOnlyFav(!onlyFav)}>{onlyFav?'Semua produk':'♡ Wishlist'}</button></div>{!filtered.length&&<p>Produk tidak ditemukan.</p>}<div className="g3">
      {apps.map(card)}
    </div></div></section>
    {tops.length > 0 && <section id="topup"><div className="w"><h2>TOP UP <span>GAME</span></h2><div className="g3">{tops.map(card)}</div></div></section>}
    {!onlyFav&&!query&&recent.some(id=>products.some(p=>p.id===id))&&<section><div className="w"><div className="recent-title"><h2>TERAKHIR <span>DILIHAT</span></h2><button className="btn o s" onClick={()=>{setRecent([]);try{localStorage.removeItem("alf-recent")}catch{}}}>Hapus riwayat</button></div><div className="recent-list">{recent.map(id=>products.find(p=>p.id===id)).filter(Boolean).map(p=><button className="box recent-item" key={p.id} onClick={()=>openP(p)}><span className="lg" style={{background:p.color}}>{p.letter}</span><b>{p.name}</b></button>)}</div></div></section>}
    <section className="steps" id="cara"><div className="w"><h2>CARA PESAN DI <span>ALFONSTORE</span></h2><div className="g3">
      {[['01', 'PILIH PAKET', 'Pilih produk dan paket yang kamu inginkan.'], ['02', 'ISI DATA & BAYAR', 'Isi nama dan WhatsApp, lalu bayar lewat QRIS, e-wallet, atau transfer bank.'], ['03', 'TERIMA KONFIRMASI', 'Pembayaran terkonfirmasi otomatis, admin melanjutkan aktivasi lewat WhatsApp.']].map(s => <div className="box" key={s[0]}><div className="n">{s[0]}</div><b>{s[1]}</b><p>{s[2]}</p></div>)}</div></div></section>
    <section><div className="w"><h2>METODE <span>PEMBAYARAN</span></h2><div className="pay">{pay.filter(x => x.on).map(x => <span key={x.n}>{x.n}</span>)}</div></div></section>
    <section className="store-surface"><div className="w"><h2>TESTIMONI <span>PELANGGAN</span></h2>{testi.length ? <div className="g3">{testi.map(t => <div className="box" key={t.id}><div className="star">{'★'.repeat(t.rating)}{'☆'.repeat(5 - t.rating)}</div><p>“{t.text}”</p><b>{t.name}</b><div style={{ fontSize: 12, color: 'var(--o)' }}>{t.product}</div></div>)}</div> : <p style={{ textAlign: 'center', color: 'var(--mut)' }}>Testimoni pelanggan akan tampil di sini.</p>}</div></section>
    <section id="faq"><div className="w" style={{ maxWidth: 760 }}><h2>FAQ</h2>
      {[['Apakah produk legal?', 'Ya. Aktivasi mengikuti ketentuan masing-masing platform.'], ['Berapa lama prosesnya?', 'Setelah pembayaran terkonfirmasi, admin memproses lewat WhatsApp.'], ['Bagaimana jika ada kendala?', 'Hubungi kami via WhatsApp.']].map(q => <details className="box" style={{ marginBottom: 12 }} key={q[0]}><summary><b>{q[0]}</b></summary><p>{q[1]}</p></details>)}</div></section>
    <footer id="kontak"><div className="w"><div><div className="logo"><Brand/></div><p>Digital Products & Premium Apps</p><p>📍 Yogyakarta</p></div>
      <div><b>Navigasi</b><br /><a href="#katalog">Katalog</a><br /><a href="#cara">Cara Pesan</a><br /><a href="#faq">FAQ</a><br /><a href="#" onClick={e => { e.preventDefault(); setTrkOpen(true); }}>Cek Pesanan</a><br /><a href="/akun">{user ? 'Akun Saya' : 'Masuk / Daftar'}</a></div>
      <div><b>Kontak</b><br /><a href={link('Halo AlfonStore')} target="_blank" rel="noopener">WhatsApp</a><br /><a href="https://instagram.com/alfonstoreofficial" target="_blank" rel="noopener">@alfonstoreofficial</a><br /><a href="/kebijakan/syarat-ketentuan">Syarat dan Ketentuan</a><br /><a href="/kebijakan/kebijakan-privasi">Kebijakan Privasi</a><br /><a href="/kebijakan/pengembalian">Kebijakan Pengembalian</a></div></div>
      <div className="w" style={{ marginTop: 20, color: 'var(--mut)', fontSize: 12 }}>© AlfonStore. All rights reserved.</div></footer>
    {man && <ManualPay man={man} link={link} onClose={() => setMan(null)} />}
    {trkOpen && <TrackModal onClose={() => setTrkOpen(false)} />}
    <a className="wafab" href="/chat">💬 Chat Alfonstore</a>
    {sel && <div className="modal" onClick={() => setSel(null)}><div className="md" onClick={e => e.stopPropagation()}>
      <button className="x" onClick={() => setSel(null)}>×</button>
      <div className="lg" style={{ background: sel.color, marginBottom: 10 }}>{sel.letter}</div><h2 style={{ textAlign: 'left', margin: '0 0 6px' }}>{sel.name}</h2><p>{sel.description}</p><div className="product-rating">{sel.reviewCount ? `★ ${sel.reviewAverage} · ${sel.reviewCount} ulasan pembeli` : "Belum ada ulasan pembeli"}</div>{sel.productReviews?.map(r=><div className="ordbox" key={r.id}><b>{r.name} · {r.rating}/5 ★</b><p>{r.text}</p></div>)}
      {sel.features.length > 0 && <><b>Fitur</b><ul>{sel.features.map(x => <li key={x}>{x}</li>)}</ul></>}
      {sel.kind === 'topup' ? <><label>Pilih nominal</label><div className="nom">{sel.plans.map((x, j) => <button key={j} type="button" className={'nb' + (plan[sel.id] === j ? ' on' : '')} onClick={() => { setPlan({ ...plan, [sel.id]: j }); setPv(null); }}><b>{x.d}</b><span>{rp(x.p)}</span></button>)}</div>
        {plan[sel.id] !== undefined && sel.plans[plan[sel.id]] && <div className="pr" style={{ marginTop: 8 }}>{sel.plans[plan[sel.id]].d} · {rp(sel.plans[plan[sel.id]].p)}</div>}</> : <>
      <label>Pilih durasi</label><select value={pi(sel)} onChange={e => { setPlan({ ...plan, [sel.id]: +e.target.value }); setPv(null); }}>{sel.plans.map((x, j) => <option key={j} value={j}>{x.d} – {rp(x.p)}</option>)}</select></>}
      <b style={{ display: 'block', marginTop: 12 }}>{sel.kind === 'topup' ? 'Informasi pengiriman' : 'Informasi aktivasi'}</b><p style={{ fontSize: 13, color: 'var(--mut)', marginTop: 4 }}>{sel.activation}</p>
      {sel.kind === 'topup' && (sel.extra_fields || []).length > 0 && <div className="ordbox"><b>Data akun game</b>{sel.extra_fields.map((lb, k) => <div key={k}><label>{lb}</label><input value={extra[k] || ''} onChange={e => setExtra({ ...extra, [k]: e.target.value })} placeholder={lb} /></div>)}<p style={{ fontSize: 12, color: 'var(--mut)', margin: '8px 0 0' }}>Periksa kembali data akun kamu. Kesalahan pengisian menjadi tanggung jawab pembeli.</p></div>}
      <label>Nama</label><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Nama kamu" />
      <label>Nomor WhatsApp</label><input value={f.wa} onChange={e => setF({ ...f, wa: e.target.value })} placeholder="08xxxxxxxxxx" inputMode="tel" />
      {sel.need_email && <><label>Email (untuk aktivasi)</label><input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} placeholder="email@kamu.com" /></>}
      <label>Kode promo (opsional)</label><div className="row"><input value={promo} onChange={e => { setPromo(e.target.value); setPv(null); }} placeholder="Masukkan kode" /><button className="btn o s" style={{ flex: '0 0 auto' }} onClick={() => cekPromo(sel)}>Terapkan</button></div>
      {pv && <div className="msg" style={pv.ok ? { color: '#2b8a3e' } : undefined}>{pv.ok ? `Hemat ${rp(pv.discount)}. Total ${rp(pv.final)}` : pv.error}</div>}
      {user && <><label>Gunakan poin (1 poin = {rp(user.loyalty.value)})</label><input type="number" min="0" max={user.points} value={points} onChange={e => setPoints(Number(e.target.value))}/><p>Minimal 10 poin, subtotal Rp20.000, maksimal potongan 10%. Saldo: {user.points} poin · Diskon poin: {rp(points*user.loyalty.value)}. Total dikonfirmasi server.</p></>}
      {ord && <div className="ordbox">ID Pesanan kamu: <b>{ord}</b><br />Simpan ID ini untuk cek status pesanan. <a style={{ color: 'var(--o)', fontWeight: 600 }} target="_blank" rel="noopener" href={link(`Halo AlfonStore, saya sudah memesan. ID pesanan: ${ord}`)}>Kirim ke WhatsApp admin</a></div>}
      {msg && <div className="msg">{msg}</div>}
      <p style={{ fontSize: 11, color: 'var(--mut)', margin: '10px 0 0' }}>Dengan memesan, kamu menyetujui <a href="/kebijakan/syarat-ketentuan" target="_blank" style={{ color: 'var(--o)' }}>Syarat dan Ketentuan</a> serta <a href="/kebijakan/pengembalian" target="_blank" style={{ color: 'var(--o)' }}>Kebijakan Pengembalian</a>.</p>
      <div className="row" style={{ marginTop: 14 }}><button className="btn" disabled={busy || habis(sel)} onClick={() => bayar(sel)}>{busy ? 'Memproses…' : paymode === 'midtrans' ? 'Bayar Sekarang' : 'Pesan & Lihat Cara Bayar'}</button>
        <a className="btn o" target="_blank" rel="noopener" href={link(`Halo AlfonStore, saya tertarik: ${sel.name} - ${sel.plans[pi(sel)]?.d}`)}>Tanya via WhatsApp</a></div></div></div>}
  </>);
}

function Promo({ banners }) {
  const [i, setI] = useState(0);
  const [motion,setMotion]=useState(false);
  useEffect(()=>{const mq=window.matchMedia("(prefers-reduced-motion: reduce)");const sync=()=>setMotion(!mq.matches&&document.documentElement.dataset.motion!=="off");sync();mq.addEventListener("change",sync);window.addEventListener("alf-motion",sync);return()=>{mq.removeEventListener("change",sync);window.removeEventListener("alf-motion",sync)}},[]);
  useEffect(() => { if (document.documentElement.dataset.dataSaver==='on' || !motion || banners.length < 2) return; const t = setInterval(() => setI(x => (x + 1) % banners.length), 5000); return () => clearInterval(t); }, [banners.length,motion]);
  const k = i % banners.length, b = banners[k];
  const left = b.ends_at ? Math.ceil((new Date(b.ends_at + 'T23:59:59+07:00') - Date.now()) / 864e5) : null;
  const ext = (b.link || '').startsWith('http');
  const Tag = b.link ? 'a' : 'div';
  const hasText = Boolean((b.title || '').trim() || (b.subtitle || '').trim());
  return (<section style={{ padding: '24px 0 0' }}><div className="w"><div className="promo">
    <Tag className={`promo-slide ${hasText ? "has-text" : "no-text"} ${b.image_id ? "has-image" : ""}`} aria-label={b.link ? (b.title || "Lihat promo") : undefined} href={b.link || undefined} target={ext ? '_blank' : undefined} rel={ext ? 'noopener' : undefined} style={b.image_id ? { backgroundImage: `url(/api/media/${b.image_id})` } : undefined}>
      {hasText && <div className="promo-txt">{b.title && <h3>{b.title}</h3>}{b.subtitle && <p>{b.subtitle}</p>}{left !== null && left >= 0 && <span className="promo-tag">{left === 0 ? 'Berakhir hari ini' : `Berakhir ${left} hari lagi`}</span>}</div>}</Tag>
    {banners.length > 1 && <div className="dots">{banners.map((_, j) => <button key={j} aria-label={`Banner ${j + 1}`} className={j === k ? 'on' : ''} onClick={() => setI(j)} />)}</div>}
  </div></div></section>);
}

function TrackModal({ onClose }) {
  const [id, setId] = useState(''), [wa, setWa] = useState(''), [res, setRes] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [hist, setHist] = useState([]), [sts, setSts] = useState(null);
  useEffect(() => {
    const l = loadOrders(); setHist(l);
    if (!l.length) return;
    fetch('/api/order-status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: l.map(({ id, wa }) => ({ id, wa })) }) })
      .then(r => r.json()).then(d => setSts(d.items || {})).catch(() => setSts({}));
  }, []);
  async function cek() {
    setErr(''); setRes(null); setBusy(true);
    try {
      const r = await fetch('/api/order-status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, wa }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error); setRes(d);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }
  return (<div className="modal" onClick={onClose}><div className="md" onClick={e => e.stopPropagation()}>
    <button className="x" onClick={onClose}>×</button><h2 style={{ textAlign: 'left', margin: '0 0 6px' }}>Cek Pesanan</h2>
    {hist.length > 0 && <div style={{ margin: '10px 0' }}><b style={{ fontSize: 13 }}>Riwayat pesanan di perangkat ini</b>
      {hist.map(o => <div className="ordbox" key={o.id} style={{ marginTop: 6 }}><b>{o.product} – {o.plan}</b> · {rp(o.amount)}<br /><span style={{ color: 'var(--mut)', fontSize: 12 }}>{o.id} · {new Date(o.at).toLocaleDateString('id-ID')}</span><br /><b style={{ color: 'var(--o)' }}>{sts === null ? 'Memuat…' : sts[o.id]?.label || 'Tidak ditemukan'}</b></div>)}
      <button className="btn g s" style={{ marginTop: 6 }} onClick={() => { try { localStorage.removeItem(ORDER_KEY); } catch {} setHist([]); }}>Hapus riwayat</button></div>}
    <p style={{ fontSize: 13, color: 'var(--mut)' }}>Atau cari dengan ID pesanan dan nomor WhatsApp yang dipakai saat memesan.</p>
    <label>ID Pesanan</label><input value={id} onChange={e => setId(e.target.value)} placeholder="ALF-..." />
    <label>Nomor WhatsApp</label><input value={wa} onChange={e => setWa(e.target.value)} placeholder="08xxxxxxxxxx" inputMode="tel" />
    {err && <div className="msg">{err}</div>}
    {res && <div className="box" style={{ marginTop: 12 }}><b>{res.product} – {res.plan}</b><div>{rp(res.amount)}</div><div className="pr" style={{ fontSize: 16, marginTop: 6 }}>{res.label}</div><p style={{ fontSize: 12, color: 'var(--mut)', margin: '4px 0 0' }}>{res.note}</p></div>}
    {res && res.status === 'done' && !res.reviewed && <ReviewForm id={id} wa={wa} />}
    <button className="btn" style={{ width: '100%', marginTop: 14 }} disabled={busy || !id || !wa} onClick={cek}>{busy ? 'Memeriksa…' : 'Cek Status'}</button>
  </div></div>);
}

function ManualPay({ man, link, onClose }) {
  const [claimed, setClaimed] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false);
  const until = new Date(man.expiresAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
  async function claim() {
    setErr(''); setBusy(true);
    try {
      const r = await fetch('/api/order-claim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: man.orderId, wa: man.wa }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error); setClaimed(true);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }
  return (<div className="modal" onClick={onClose}><div className="md" onClick={e => e.stopPropagation()}>
    <button className="x" onClick={onClose}>×</button>
    <h2 style={{ textAlign: 'left', margin: '0 0 4px' }}>Instruksi Pembayaran</h2>
    <p style={{ fontSize: 13, color: 'var(--mut)', margin: 0 }}>{man.product}</p>
    <div className="ordbox">ID Pesanan: <b>{man.orderId}</b><br />Simpan ID ini untuk cek status pesanan.</div>
    <label>Total transfer</label><div className="amt">{rp(man.amount)}</div>
    <p style={{ fontSize: 12, margin: '4px 0 8px' }}>Transfer <b>tepat {rp(man.amount)}</b> (sudah termasuk kode unik {man.code}). Nominal harus sama persis supaya pembayaranmu dikenali.</p>
    <button className="btn o s" onClick={() => { navigator.clipboard?.writeText(String(man.amount)); setCopied(true); }}>{copied ? 'Tersalin ✓' : 'Salin nominal'}</button>
    {man.qris && <><label>Scan QRIS</label><img src={`/api/media/${man.qris}`} alt="QRIS" style={{ width: '100%', maxWidth: 300, borderRadius: 12 }} /></>}
    {man.bank && <><label>Transfer ke</label><div className="ordbox" style={{ whiteSpace: 'pre-wrap', marginTop: 0 }}>{man.bank}</div></>}
    <p style={{ fontSize: 13, marginTop: 10 }}>Bayar sebelum <b>{until} WIB</b>. Setelah itu pesanan otomatis kedaluwarsa.</p>
    {man.note && <p style={{ fontSize: 12, color: 'var(--mut)' }}>{man.note}</p>}
    {err && <div className="msg">{err}</div>}
    {!claimed ? <><p style={{ fontSize: 12, color: 'var(--mut)', marginBottom: 6 }}>Klik tombol ini setelah kamu transfer.</p><button className="btn" style={{ width: '100%' }} disabled={busy} onClick={claim}>{busy ? 'Memproses…' : 'Saya sudah bayar'}</button></>
      : <div className="ordbox"><b>Terima kasih!</b> Pesananmu menunggu verifikasi admin.<br /><a style={{ color: 'var(--o)', fontWeight: 600 }} target="_blank" rel="noopener" href={link(`Halo AlfonStore, saya sudah transfer.\nID pesanan: ${man.orderId}\nProduk: ${man.product}\nTotal: ${rp(man.amount)}`)}>Kirim konfirmasi ke WhatsApp admin</a></div>}
  </div></div>);
}

const ORDER_KEY = 'alf_orders';
function loadOrders() { try { return JSON.parse(localStorage.getItem(ORDER_KEY) || '[]'); } catch { return []; } }
function saveOrder(o) { try { const l = loadOrders().filter(x => x.id !== o.id); l.unshift(o); localStorage.setItem(ORDER_KEY, JSON.stringify(l.slice(0, 20))); } catch {} }
