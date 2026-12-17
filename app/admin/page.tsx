"use client";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { TPL, TplKey } from "@/lib/render";
import { chromaKey, detectSlots, fit } from "@/lib/slots";
import { SessionCard, ResetStats } from "@/components/SecurityCenter";
import { Analytics, CameraTools, OfflineCenter } from "@/components/AdminExperience";
import ProAdmin from "@/components/ProAdmin";
import { proDefaults, normalizePro } from "@/lib/pro";
import { THEMES } from "@/lib/themes";

type Day = { date: string } & Record<string, number | string>;
type Stats = { connected: boolean; days?: Day[]; tpl?: Record<string, number> };
type Meta = { id: string; name: string; w: number; h: number; slots: number[][]; enabled: boolean };

const menuIcons: Record<string,string> = {stat:"▥",tpl:"▧",payment:"▤",instagram:"◎",camera:"◉",branding:"✦",kiosk:"▣",sound:"♫",appearance:"✧",analytics:"▥",history:"◷",offline:"⌁",security:"◇"};
const card = "rounded-2xl border border-white/10 bg-white/5 p-5";
const btn = "rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold transition hover:border-violet-300 disabled:cursor-not-allowed disabled:opacity-40";
const pri = "rounded-xl bg-violet-300 px-4 py-2.5 text-sm font-extrabold text-neutral-950 transition hover:brightness-110 disabled:opacity-40";
const input = "w-full rounded-lg border border-white/15 bg-white/5 p-2.5 text-white";
const rp = (n: number) => "Rp " + (n || 0).toLocaleString("id-ID");

async function api(url: string, init?: RequestInit) {
  const r = await fetch(url, init), j = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error("401");
  if (!r.ok) throw new Error(j.error || "Permintaan gagal.");
  return j;
}

export default function Admin() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [loginBusy,setLoginBusy]=useState(false);
  const [showPassword,setShowPassword]=useState(false);
  const [menuOpen,setMenuOpen]=useState(false);
  const [pro,setPro]=useState(proDefaults);
  useEffect(()=>{fetch("/api/settings",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(j=>{if(j?.pro)setPro(normalizePro(j.pro));}).catch(()=>{});},[]);
  const [themeBusy,setThemeBusy]=useState(false);
  const [context,setContext]=useState<{x:number;y:number}|null>(null);
  const contextRef=useRef<HTMLDivElement>(null);
  const contextOrigin=useRef<HTMLElement|null>(null);
  useEffect(()=>{if(!context)return;contextRef.current?.querySelector("button")?.focus();const close=(e:KeyboardEvent)=>{if(e.key==="Escape"){setContext(null);contextOrigin.current?.focus();}if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const items=Array.from(contextRef.current?.querySelectorAll("button")||[]);const i=items.indexOf(document.activeElement as HTMLButtonElement);items[(i+(e.key==="ArrowDown"?1:-1)+items.length)%items.length]?.focus();}};const outside=(e:PointerEvent)=>{if(!contextRef.current?.contains(e.target as Node))setContext(null);};const hide=()=>setContext(null);window.addEventListener("keydown",close);window.addEventListener("pointerdown",outside);window.addEventListener("resize",hide);return()=>{window.removeEventListener("keydown",close);window.removeEventListener("pointerdown",outside);window.removeEventListener("resize",hide);};},[context]);
  const openContext=(e:MouseEvent<HTMLElement>)=>{if(!pro.adminContext||e.shiftKey||(e.target as HTMLElement).closest("input,textarea,select,[contenteditable],a,video,img")||window.getSelection()?.toString())return;e.preventDefault();contextOrigin.current=document.activeElement as HTMLElement;setContext({x:Math.max(8,Math.min(e.clientX,window.innerWidth-252)),y:Math.max(8,Math.min(e.clientY,window.innerHeight-340))});};
  useEffect(()=>{if(!authed)return;const refresh=()=>fetch("/api/admin/pro",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(j=>{if(j)setPro(normalizePro(j.pro));}).catch(()=>{});refresh();window.addEventListener("ff-brand-updated",refresh);return()=>window.removeEventListener("ff-brand-updated",refresh);},[authed]);
  useEffect(()=>{if(!menuOpen)return;const close=(e:KeyboardEvent)=>{if(e.key==="Escape")setMenuOpen(false);};document.addEventListener("keydown",close);return()=>document.removeEventListener("keydown",close);},[menuOpen]);
  const [category, setCategory] = useState("payment");
  const [tab, setTab] = useState<"stat" | "analytics" | "set" | "tpl">("stat");
  const [days, setDays] = useState(7);
  const [stats, setStats] = useState<Stats | null>(null);
  const [tpls, setTpls] = useState<Meta[]>([]);
  const [cfg, setCfg] = useState({ singleEnabled: true, paymentEnabled: false, price: 0, price8: 0, theme: "default", countdown: 3 });
  const [priceStr, setPriceStr] = useState("0");
  const [price8Str, setPrice8Str] = useState("0");
  const [msg, setMsg] = useState("");
  const toast = (t: string) => { setMsg(t); setTimeout(() => setMsg(""), 3500); };

  const load = useCallback(async () => {
    try {
      const [s, t] = await Promise.all([api(`/api/admin/stats?days=${days}`), api("/api/admin/templates")]);
      setStats(s); setTpls(t.templates || []); setAuthed(true);
    } catch (e) { if ((e as Error).message === "401") { setAuthed(false); return; } setAuthed(true); toast((e as Error).message); }
    const c = await fetch("/api/settings", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
    if (c) { setCfg({ singleEnabled: c.singleEnabled !== false, paymentEnabled: !!c.paymentEnabled, price: Number(c.price) || 0, price8: Number(c.price8) || 0, theme: String(c.theme || "default"), countdown: Number(c.countdown) || 3 }); setPriceStr(String(c.price || 0)); setPrice8Str(String(c.price8 || 0)); }
  }, [days]);
  useEffect(() => { load(); }, [load]);

  const login = async () => {
    if(loginBusy || !pw)return;
    setLoginBusy(true); setErr("");
    try { await api("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) }); setPw(""); await load(); }
    catch (e) { setErr((e as Error).message === "401" ? "Password salah." : (e as Error).message); }
    finally {setLoginBusy(false);}
  };
  useEffect(()=>{if(!authed)return;const ping=()=>fetch("/api/admin/sessions",{cache:"no-store"}).then(r=>{if(r.status===401)setAuthed(false);}).catch(()=>{});ping();const timer=setInterval(ping,30000);return()=>clearInterval(timer);},[authed]);
  const logout = async () => { await fetch("/api/admin/login", { method: "DELETE" }); setAuthed(false); };
  const saveCfg = async (next: typeof cfg) => {
    try { await api("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) }); setCfg(next); toast("Pengaturan disimpan."); return true; }
    catch (e) { toast((e as Error).message); return false; }
  };
  const saveAppearance=async (patch:Partial<typeof proDefaults>)=>{setThemeBusy(true);try{const latest=await api("/api/admin/pro");const j=await api("/api/admin/pro",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({...latest.pro,...patch})});setPro(normalizePro(j.pro));}catch(e){toast((e as Error).message);}finally{setThemeBusy(false);}};
  const changeAdminTheme=(mode:string)=>saveAppearance({adminTheme:mode});
  const activeTheme=THEMES.find(t=>t.id===cfg.theme)||THEMES[0];
  const pickTheme = async (id: string) => { await saveCfg({ ...cfg, theme: id }); };

  const sum = (k: string) => (stats?.days || []).reduce((a, d) => a + (Number(d[k]) || 0), 0);
  const nameOf = (k: string) => (k.startsWith("ext:") ? tpls.find((t) => "ext:" + t.id === k)?.name ?? k : TPL[k as TplKey]?.n ?? k);

  if (authed === null) return <main className="p-10 text-neutral-400">Memuat…</main>;
  if (!authed) return (
    <main className="ff-login" data-login-theme={pro.adminTheme}>
      <section className="ff-login-art">
        <div className="ff-login-brand">{pro.brandLogo?<img src={pro.brandLogo} alt="Logo FlashFrame"/>:<span>FF</span>}<div>FlashFrame<small>BY CINEFLAMMA</small></div></div>
        <div className="ff-login-artcopy"><span className="ff-login-kicker">CREATIVE BOOTH WORKSPACE</span><h1>Every moment.<br/>Beautifully captured.</h1><p>Kelola photobooth, personalisasi pengalaman pengunjung, dan pantau performa event dalam satu workspace.</p></div>
        <div className="ff-login-strips" aria-hidden="true">{[0,1].map(i=><div key={i}>{[0,1,2].map(j=><span key={j}><svg viewBox="0 0 80 55"><circle cx="58" cy="15" r="7" fill="currentColor" opacity=".65"/><path d="M0 55 25 20 43 42 56 28 80 55Z" fill="currentColor" opacity=".55"/></svg></span>)}<small>FLASHFRAME</small></div>)}</div>
        <footer>FlashFrame Studio · Admin Workspace</footer>
      </section>
      <section className="ff-login-side"><a className="ff-login-back" href="/">← Kembali ke photobooth</a>
        <form className="ff-login-form" onSubmit={e=>{e.preventDefault();void login();}}>
          <div className="ff-login-lock" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg></div>
          <span className="ff-login-kicker">ADMIN ACCESS</span><h2>Selamat datang kembali.</h2><p>Masukkan password admin untuk mengakses dashboard FlashFrame.</p>
          <label htmlFor="ff-login-password">Password admin</label><div className="ff-login-field"><input id="ff-login-password" type={showPassword?"text":"password"} autoComplete="current-password" value={pw} onChange={e=>setPw(e.target.value)} placeholder="Masukkan password" required disabled={loginBusy}/><button type="button" aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)}>{showPassword?"Sembunyikan":"Lihat"}</button></div>
          {err&&<p className="ff-login-error" role="alert">{err}</p>}
          <button className="ff-login-submit" type="submit" disabled={!pw||loginBusy}>{loginBusy?"Memverifikasi…":"Masuk ke dashboard"}<span aria-hidden="true">→</span></button>
          <div className="ff-login-note">Akses khusus administrator. Sesi dikelola oleh server.</div>
        </form><footer>© {new Date().getFullYear()} FlashFrame by Cineflamma</footer>
      </section>
    </main>
  );

  return (
    <main className="ff-admin" data-admin-theme={pro.adminTheme==="sync"?"dark":pro.adminTheme} data-admin-motion={pro.adminMotion} data-admin-glass={pro.adminGlass} data-admin-sync={pro.adminTheme==="sync"} style={pro.adminTheme==="sync"?({"--ff-sync-bg":activeTheme.bg,"--ff-sync-accent":activeTheme.accent} as React.CSSProperties):undefined} onContextMenu={openContext}>
      <div className="ff-mobile-menu"><b>FlashFrame <small>Admin Studio</small></b><button className="ff-hamburger" aria-label={menuOpen?"Tutup menu":"Buka menu"} aria-expanded={menuOpen} aria-controls="ff-admin-drawer" onClick={()=>setMenuOpen(v=>!v)}><span/><span/><span/></button></div><button className={`ff-drawer-backdrop ${menuOpen?"is-open":""}`} aria-label="Tutup menu" tabIndex={menuOpen?0:-1} onClick={()=>setMenuOpen(false)}/><aside id="ff-admin-drawer" className={`ff-admin-side ${menuOpen?"ff-menu-open":""}`}><div className="ff-admin-brand">{pro.brandLogo?<img src={pro.brandLogo} alt="Logo FlashFrame" className="h-10 w-10 object-contain"/>:<span>FF</span>}<div>FlashFrame<small>ADMIN WORKSPACE</small></div></div><div className="ff-admin-profile"><span>A</span><div><b>Administrator</b><small>Cloud workspace</small></div></div><label className="ff-admin-theme">Tampilan<select value={pro.adminTheme} disabled={themeBusy} onChange={e=>changeAdminTheme(e.target.value)}><option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option><option value="sync">Ikuti booth</option></select></label>
      <div className="ff-nav-label">WORKSPACE</div><nav className="ff-admin-nav">{([ ["stat","Ringkasan"], ["analytics","Statistik"], ["tpl","Template"] ] as const).map(([k,l])=><button key={k} aria-current={tab===k?"page":undefined} onClick={()=>{setTab(k);setMenuOpen(false);}}><span className="ff-nav-icon">{menuIcons[k]}</span>{l}</button>)}</nav>
      {([ ["OPERASIONAL",[["payment","Pembayaran"],["instagram","Instagram"],["camera","Kamera"],["kiosk","Kiosk & Sesi"]]],["PERSONALISASI",[["branding","Tema & Branding"],["sound","Suara & Animasi"],["appearance","Tampilan Admin"]]],["SISTEM",[["offline","Mode Offline"],["security","Keamanan"]]]] as [string,string[][]][]).map(([group,items])=><div className="ff-nav-group" key={group as string}><div className="ff-nav-label">{group as string}</div><nav className="ff-settings-nav" aria-label={group as string}>{(items as string[][]).map(([id,label])=><button key={id} aria-pressed={tab==="set"&&category===id} onClick={()=>{setTab("set");setCategory(id);setMenuOpen(false);}}><span className="ff-nav-icon">{menuIcons[id]}</span>{label}</button>)}</nav></div>)}<div className="ff-admin-sidefoot"><a href="/" className={btn}>Buka photobooth</a><button className={btn} onClick={logout}>Keluar</button></div></aside><div className="ff-admin-content" key={tab+":"+(tab==="set"?category:"")}>      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold">{tab === "stat" ? "Ringkasan dashboard" : tab === "analytics" ? "Statistik photobooth" : tab === "set" ? ({payment:"Pembayaran",instagram:"Instagram",camera:"Kamera",branding:"Tema & Branding",kiosk:"Kiosk & Sesi",sound:"Suara & Animasi",appearance:"Tampilan Admin",offline:"Mode Offline",security:"Keamanan"} as Record<string,string>)[category] : "Manajemen template"}</h1><p className="text-sm text-neutral-400">{new Intl.DateTimeFormat("id-ID",{dateStyle:"full",timeZone:"Asia/Jakarta"}).format(new Date())} · FlashFrame by Cineflamma</p></div>
        <div className="flex gap-2"><button className={btn} onClick={e=>{const r=e.currentTarget.getBoundingClientRect();contextOrigin.current=e.currentTarget;setContext({x:Math.max(8,Math.min(r.left,window.innerWidth-252)),y:Math.max(8,Math.min(r.bottom+6,window.innerHeight-340))});}}>Menu cepat</button><a href="/" className={btn}>Lihat situs</a><button className={btn} onClick={logout}>Keluar</button></div>
      </header>


      {(tab === "stat" || tab === "analytics") && (
        <section className="ff-enter mt-6 space-y-5">
          {stats && !stats.connected && <div className={card + " text-sm text-amber-200"}>Redis belum terhubung, jadi statistik tidak tersimpan. Sambungkan Upstash Redis lewat Vercel Marketplace lalu redeploy.</div>}
          {tab === "stat" && <><div className="ff-admin-hero"><div className="ff-hero-copy"><span className="ff-hero-kicker">FLASHFRAME / CONTROL CENTER</span><h2>Selamat datang, Admin!</h2><p>Pendapatan tercatat hari ini</p><strong>{stats?.connected ? rp(Number(stats.days?.[0]?.revenue)||0) : "—"}</strong><p>{stats?.connected ? Number(stats.days?.[0]?.session)||0 : "—"} sesi foto hari ini · {cfg.paymentEnabled?"Pembayaran aktif":"Free Mode"}</p><div className="ff-hero-actions"><a href="/">Buka photobooth ↗</a><button onClick={()=>{setTab("set");setCategory("kiosk");}}>Atur kiosk</button></div></div><div className="ff-hero-chart"><span>Tren pendapatan · {days} hari</span>{stats?.connected && stats.days?.length ? <svg viewBox="0 0 320 100" role="img" aria-label="Grafik pendapatan harian"><path d="M0 95H320 M0 50H320" stroke="white" strokeOpacity=".22" fill="none"/><polyline points={[...stats.days].reverse().map((d,i,a)=>`${i*320/Math.max(1,a.length-1)},${95-85*Math.max(0,Number(d.revenue)||0)/Math.max(1,...a.map(v=>Number(v.revenue)||0))}`).join(" ")} fill="none" stroke="white" strokeWidth="3" strokeLinejoin="round"/></svg>:<p>Data belum tersedia</p>}<small>{stats?.connected?"Statistik dari Redis":"Menunggu data server"}</small></div></div>
          <div className="ff-admin-quick"><div><b>Pengaturan booth</b><p>Kelola pengalaman pengunjung dari satu tempat.</p></div><div>{[["branding","Tema"],["payment","Pembayaran"],["camera","Kamera"],["instagram","Instagram"]].map(([id,label])=><button key={id} onClick={()=>{setTab("set");setCategory(id);}}><span>{menuIcons[id]}</span>{label}</button>)}</div></div>
          </>}<div className="flex gap-2">{[7, 30, 90].map((d) => <button key={d} onClick={() => setDays(d)} className={`${btn} ${days === d ? "!bg-violet-300 !text-neutral-950" : ""}`}>{d} hari</button>)}</div>
          {tab === "stat" && <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[["Sesi foto", sum("session")], ["Pendapatan", rp(sum("revenue"))], ["Bayar QRIS", sum("qris")], ["Bayar tunai", sum("tunai")], ["Paket 2 strip", sum("double")], ["Download PNG", sum("png")], ["Download JPG", sum("jpg")], ["Cetak", sum("print")], ["QR dibuat", sum("qr")]].map(([l, v]) => <div key={l} className={card+" ff-stat-card"}><span className="ff-stat-icon">{l==="Pendapatan"?"Rp":l==="Cetak"?"▤":l==="Sesi foto"?"◉":"▧"}</span><p className="text-xs text-neutral-400">{l}</p><p className="mt-2 text-2xl font-extrabold">{stats?.connected?v:"—"}</p></div>)}
          </div>}
          {tab === "analytics" && <><Analytics rows={stats?.days||[]} templates={stats?.tpl||{}} nameOf={nameOf} connected={!!stats?.connected}/>
          <ResetStats onReset={load}/>
          </>}
        </section>
      )}


      {tab === "set" && category !== "security" && <ProAdmin category={category} />}
      {tab === "set" && category === "security" && <><PasswordCard onSaved={()=>{setAuthed(false);setErr("Password diubah. Masuk kembali.");}} /><SessionCard /></>}
      {tab === "set" && category === "payment" && (
        <section className={card + " ff-enter mt-6"}>
          <b>Pembayaran</b>
          <label className="mt-4 flex items-center gap-3"><input type="checkbox" className="h-5 w-5" checked={cfg.paymentEnabled} onChange={(e) => saveCfg({ ...cfg, paymentEnabled: e.target.checked })} /> <span>Wajib bayar sebelum foto ({cfg.paymentEnabled ? "aktif" : "nonaktif"})</span></label>
          <label className="mt-5 flex items-center gap-3"><input type="checkbox" checked={cfg.singleEnabled} onChange={e => saveCfg({ ...cfg, singleEnabled: e.target.checked })} /> Tampilkan paket 4 foto</label>
          <p className="mt-2 text-xs text-neutral-400">Untuk menghapus paket 4 foto, simpan harga paket 8 foto terlebih dahulu, lalu nonaktifkan opsi ini.</p>
          <label className="mt-5 block text-sm text-neutral-400">Harga 1 strip, 4 foto (Rp)
            <input className={input + " mt-1"} inputMode="numeric" value={priceStr} onChange={(e) => setPriceStr(e.target.value.replace(/\D/g, ""))} /></label>
          <label className="mt-4 block text-sm text-neutral-400">Harga paket 2 strip, 8 foto, cetak 4R (Rp). Isi 0 untuk menyembunyikan paket ini.
            <input className={input + " mt-1"} inputMode="numeric" value={price8Str} onChange={(e) => setPrice8Str(e.target.value.replace(/\D/g, ""))} /></label>
          <button className={pri + " mt-4"} onClick={() => saveCfg({ ...cfg, price: Number(priceStr) || 0, price8: Number(price8Str) || 0 })}>Simpan harga</button>
          <p className="mt-4 text-xs text-neutral-400">Perubahan berlaku untuk sesi berikutnya setelah halaman photobooth dimuat ulang. PIN petugas diatur lewat variabel STAFF_PIN di Vercel.</p>
        </section>
      )}

      {tab === "set" && category === "appearance" && <section className={card+" ff-enter mt-5 ff-appearance"}><h2 className="text-xl font-bold">Appearance & Performance</h2><p>Pengaturan cloud untuk seluruh dashboard admin.</p><label>Tema dashboard<select disabled={themeBusy} value={pro.adminTheme} onChange={e=>changeAdminTheme(e.target.value)}><option value="sync">Ikuti tema FlashFrame</option><option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option></select></label><label>Kualitas animasi<select disabled={themeBusy} value={pro.adminMotion} onChange={e=>saveAppearance({adminMotion:e.target.value})}><option value="full">Full</option><option value="lite">Lite</option><option value="off">Off</option></select></label><label><input type="checkbox" disabled={themeBusy} checked={pro.adminGlass} onChange={e=>saveAppearance({adminGlass:e.target.checked})}/> Liquid Glass</label><label><input type="checkbox" disabled={themeBusy} checked={pro.adminContext} onChange={e=>saveAppearance({adminContext:e.target.checked})}/> Custom klik kanan</label><p>Shift + klik kanan membuka menu browser. Preferensi reduce motion perangkat tetap dihormati.</p></section>}
      {tab === "set" && category === "camera" && (
        <section className={card + " ff-enter mt-5"}>
          <b>Timer capture</b>
          <p className="mt-1 text-sm text-neutral-400">Hitung mundur sebelum tiap foto diambil, dalam detik.</p>
          <div className="mt-3 flex flex-wrap gap-2">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <button key={n} onClick={() => saveCfg({ ...cfg, countdown: n })} className={`${btn} !px-3.5 ${cfg.countdown === n ? "!border-transparent !bg-violet-300 !text-neutral-950" : ""}`}>{n}</button>)}</div>
        </section>
      )}
      {tab === "set" && category === "camera" && <CameraTools countdown={cfg.countdown}/>}
      {tab === "set" && category === "branding" && (
        <section className={card + " ff-enter mt-5"}>
          <b>Tema website</b>
          <p className="mt-1 text-sm text-neutral-400">Klik untuk mengganti. Pengunjung melihat tema baru saat memuat ulang halaman. Template photobooth Natal ikut muncul selama tema Natal aktif.</p>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-5">{THEMES.map((t) => (
            <button key={t.id} onClick={() => pickTheme(t.id)} className={`rounded-xl border p-3 text-left transition ${cfg.theme === t.id ? "border-violet-300" : "border-white/15"}`}>
              <span className="block h-12 rounded-lg" style={{ background: `linear-gradient(135deg, ${t.bg}, ${t.accent})` }} />
              <span className="mt-2 block text-sm font-semibold">{t.name}</span>
              {t.snow && <span className="text-xs text-neutral-400">dengan salju</span>}
            </button>))}</div>
        </section>
      )}
      {tab === "set" && ["instagram","payment"].includes(category) && (
        <div className="ff-enter mt-5 grid gap-5 md:grid-cols-2">
          {category === "instagram" && <InstagramCard onMsg={toast} />}
          {category === "payment" && <><QrisCard onMsg={toast} /><PinCard onMsg={toast} /></>}
        </div>
      )}
      {tab === "set" && category === "offline" && <OfflineCenter/>}
      {tab === "tpl" && (
        <section className="ff-enter mt-6 space-y-5">
          <Uploader onSaved={() => { toast("Template ditambahkan."); load(); }} onError={toast} />
          <div className={card}>
            <b>Koleksi template Canva ({tpls.length})</b>
            {!tpls.length && <p className="mt-2 text-sm text-neutral-400">Belum ada template dari Canva.</p>}
            <ul className="mt-3 space-y-2">{tpls.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                <span>{t.name} <span className="text-xs text-neutral-400">· {(t.slots.length > 4 || t.h/t.w<2.2) ? "Khusus 4R" : "Reguler"} · {t.slots.length} jendela · {t.w}x{t.h}px</span></span>
                <span className="flex gap-2">
                  <button className={btn} onClick={() => api("/api/admin/templates", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: t.id, enabled: !t.enabled }) }).then(load).catch((e) => toast(e.message))}>{t.enabled ? "Nonaktifkan" : "Aktifkan"}</button>
                  <button className={btn} onClick={() => confirm(`Hapus template "${t.name}"?`) && api(`/api/admin/templates?id=${t.id}`, { method: "DELETE" }).then(load).catch((e) => toast(e.message))}>Hapus</button>
                </span>
              </li>))}</ul>
          </div>
        </section>
      )}
      {msg && <div className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2 rounded-xl bg-white px-4 py-2.5 text-sm text-neutral-950">{msg}</div>}
    </div>{context&&<div ref={contextRef} className="ff-context" role="group" aria-label="Navigasi cepat" style={{left:context.x,top:context.y}}><small>FLASHFRAME · QUICK ACTIONS</small>{[["Ringkasan","stat",""],["Statistik","analytics",""],["Template","tpl",""],["Kamera","set","camera"],["Tema & Branding","set","branding"],["Tampilan Admin","set","appearance"],["Keamanan","set","security"]].map(([label,t,c])=><button key={label} onClick={()=>{setTab(t as typeof tab);if(c)setCategory(c);setMenuOpen(false);setContext(null);}}>{label}<span>↗</span></button>)}<button onClick={()=>{setContext(null);void load();}}>Muat ulang data <span>↻</span></button></div>}</main>
  );
}

function Uploader({ onSaved, onError }: { onSaved: () => void; onError: (m: string) => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [useKey, setUseKey] = useState(true);
  const [key, setKey] = useState("#ff00ff");
  const [tol, setTol] = useState(70);
  const [name, setName] = useState("");
  const [out, setOut] = useState<{ c: HTMLCanvasElement; slots: number[][] } | null>(null);
  const [busy, setBusy] = useState(false);
  const pv = useRef<HTMLCanvasElement>(null);

  const onFile = (f?: File) => { if (!f) return; const im = new Image(); im.onload = () => setImg(im); im.onerror = () => onError("File gambar tidak bisa dibaca."); im.src = URL.createObjectURL(f); if (!name) setName(f.name.replace(/\.[^.]+$/, "").slice(0, 40)); };

  useEffect(() => {
    if (!img) return;
    const t = setTimeout(() => { const c = fit(chromaKey(img, useKey ? key : "", tol)); setOut({ c, slots: detectSlots(c) }); }, 150);
    return () => clearTimeout(t);
  }, [img, useKey, key, tol]);

  useEffect(() => {
    if (!out || !pv.current) return;
    const s = 260 / out.c.width, c = pv.current; c.width = 260; c.height = Math.round(out.c.height * s);
    const x = c.getContext("2d")!; x.clearRect(0, 0, c.width, c.height); x.fillStyle = "#3b82f6"; out.slots.forEach(([a, b, w, h]) => x.fillRect(a * c.width, b * c.height, w * c.width, h * c.height));
    x.drawImage(out.c, 0, 0, c.width, c.height);
    x.fillStyle = "#fff"; x.strokeStyle = "#000"; x.font = "bold 16px sans-serif"; x.textAlign = "center";
    out.slots.forEach(([a, b, w, h], i) => { const cx = (a + w / 2) * c.width, cy = (b + h / 2) * c.height + 6; x.lineWidth = 3; x.strokeText(String(i + 1), cx, cy); x.fillText(String(i + 1), cx, cy); });
  }, [out]);

  const save = async () => {
    if (!out || !name.trim()) return;
    setBusy(true);
    try {
      const blob = await new Promise<Blob>((ok, no) => out.c.toBlob((b) => (b ? ok(b) : no(new Error("Gagal membuat PNG."))), "image/png"));
      if (blob.size > 4 * 1024 * 1024) throw new Error("PNG hasil olahan lebih dari 4 MB. Perkecil ukuran desain di Canva.");
      const fd = new FormData(); fd.append("file", blob, "template.png"); fd.append("name", name.trim()); fd.append("w", String(out.c.width)); fd.append("h", String(out.c.height)); fd.append("slots", JSON.stringify(out.slots));
      await api("/api/admin/templates", { method: "POST", body: fd });
      setImg(null); setOut(null); setName(""); onSaved();
    } catch (e) { onError((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className={card}>
      <b>Tambah template dari Canva</b>
      <p className="mt-1 text-sm text-neutral-400">Di Canva, buat desain reguler 1200 x 3600 px dengan 4 jendela, atau desain khusus 1200 x 1800 px (4R) dengan tepat 8 jendela foto. Isi tiap jendela dengan warna solid magenta (#FF00FF), lalu unduh sebagai PNG. Jendela dideteksi otomatis.</p>
      <input type="file" accept="image/png" className="mt-4 block text-sm" onChange={(e) => onFile(e.target.files?.[0])} />
      {img && (
        <div className="mt-4 grid gap-5 md:grid-cols-[280px_1fr]">
          <canvas ref={pv} className="rounded border border-white/10 bg-[repeating-conic-gradient(#222_0_25%,#333_0_50%)] [background-size:16px_16px]" />
          <div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={useKey} onChange={(e) => setUseKey(e.target.checked)} /> Jendela berwarna solid (hapus warna ini)</label>
            {useKey && <div className="mt-3 flex items-center gap-3 text-sm text-neutral-400">Warna <input type="color" value={key} onChange={(e) => setKey(e.target.value)} className="h-8 w-11 rounded border border-white/15 bg-transparent" /> Toleransi <input type="range" min={10} max={160} value={tol} onChange={(e) => setTol(+e.target.value)} className="accent-violet-300" /> {tol}</div>}
            <p className={`mt-3 text-sm ${out && out.slots.length ? "text-emerald-300" : "text-amber-200"}`}>{out ? (out.slots.length ? `${out.slots.length} jendela foto terdeteksi (angka biru di pratinjau).` : "Belum ada jendela terdeteksi. Cek warna dan toleransi.") : "Memproses…"}</p>
            {out && Math.abs(out.c.height / out.c.width - (out.slots.length>4?1.5:3)) > 0.05 && <p className="mt-1 text-xs text-amber-200">Rasio gambar {(out.c.height / out.c.width).toFixed(2)} : 1. Ukuran ideal {out.slots.length>4 ? "1200 x 1800 px (4R utuh)" : "1200 x 3600 px (strip)"}.</p>}
            <label className="mt-4 block text-sm text-neutral-400">Nama template<input className={input + " mt-1"} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <button className={pri + " mt-4"} disabled={busy || !out || (out.slots.length<1 || out.slots.length>8) || !name.trim()} onClick={save}>{busy ? "Menyimpan…" : "Simpan template"}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function QrisCard({ onMsg }: { onMsg: (m: string) => void }) {
  const [v, setV] = useState(0); // version of the uploaded image, 0 = none
  const [blob, setBlob] = useState<Blob | null>(null);
  const [prev, setPrev] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(() => { api("/api/admin/qris").then((j) => setV(Number(j.v) || 0)).catch(() => {}); }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const pick = (f?: File) => {
    if (!f) return;
    const im = new Image();
    im.onload = () => {
      const s = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
      c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
      c.toBlob((b) => { if (!b) return onMsg("Gambar tidak bisa diproses."); setBlob(b); setPrev(URL.createObjectURL(b)); }, "image/png");
    };
    im.onerror = () => onMsg("File gambar tidak bisa dibaca.");
    im.src = URL.createObjectURL(f);
  };
  const save = async () => {
    if (!blob) return;
    setBusy(true);
    try { const fd = new FormData(); fd.append("file", blob, "qris.png"); await api("/api/admin/qris", { method: "POST", body: fd }); setBlob(null); setPrev(""); refresh(); onMsg("QRIS diperbarui."); }
    catch (e) { onMsg((e as Error).message); } finally { setBusy(false); }
  };
  const remove = async () => { try { await api("/api/admin/qris", { method: "DELETE" }); refresh(); onMsg("QRIS dihapus."); } catch (e) { onMsg((e as Error).message); } };

  return (
    <section className={card}>
      <b>Gambar QRIS</b>
      <p className="mt-1 text-sm text-neutral-400">Gambar yang tampil di layar pembayaran. Pakai QRIS merchant milik Anda sendiri.</p>
      <div className="mt-3 flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {prev ? <img src={prev} alt="QRIS baru" className="h-36 w-36 rounded-lg bg-white object-contain p-1" /> : v ? <img src={`/api/qris?v=${v}`} alt="QRIS aktif" className="h-36 w-36 rounded-lg bg-white object-contain p-1" /> : <div className="flex h-36 w-36 items-center justify-center rounded-lg border border-dashed border-white/20 p-2 text-center text-xs text-neutral-400">Belum ada gambar. Memakai /qris.png bila ada.</div>}
        <div className="text-sm text-neutral-300">{prev ? "Pratinjau gambar baru. Simpan untuk menerapkannya." : v ? "Gambar aktif." : ""}</div>
      </div>
      <input type="file" accept="image/png,image/jpeg" className="mt-4 block text-sm" onChange={(e) => pick(e.target.files?.[0])} />
      <div className="mt-3 flex gap-2">
        <button className={pri} disabled={!blob || busy} onClick={save}>{busy ? "Menyimpan…" : "Simpan QRIS"}</button>
        {v > 0 && !prev && <button className={btn} onClick={() => confirm("Hapus gambar QRIS?") && remove()}>Hapus</button>}
      </div>
    </section>
  );
}

function PinCard({ onMsg }: { onMsg: (m: string) => void }) {
  const [src, setSrc] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { api("/api/admin/pin").then((j) => setSrc(j.source)).catch(() => {}); }, []);
  const save = async () => {
    if (!/^\d{4,8}$/.test(pin)) return onMsg("PIN harus 4 sampai 8 angka.");
    if (pin !== pin2) return onMsg("Konfirmasi PIN tidak sama.");
    setBusy(true);
    try { await api("/api/admin/pin", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }) }); setSrc("dashboard"); setPin(""); setPin2(""); onMsg("PIN petugas disimpan."); }
    catch (e) { onMsg((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <section className={card}>
      <b>PIN petugas</b>
      <p className="mt-1 text-sm text-neutral-400">PIN yang dimasukkan petugas setelah menerima pembayaran. Disimpan terenkripsi (hash), jadi tidak bisa dilihat lagi.</p>
      <p className="mt-3 text-sm">{src === "dashboard" ? <span className="text-emerald-300">PIN dari dashboard aktif.</span> : src === "env" ? <span className="text-amber-200">Memakai PIN dari variabel STAFF_PIN. Atur PIN di sini untuk menggantinya.</span> : src === "none" ? <span className="text-red-300">Belum ada PIN. Pembayaran tidak bisa dikonfirmasi.</span> : null}</p>
      <label className="mt-4 block text-sm text-neutral-400">PIN baru (4 sampai 8 angka)
        <input type="password" inputMode="numeric" autoComplete="new-password" className={input + " mt-1"} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))} /></label>
      <label className="mt-3 block text-sm text-neutral-400">Ulangi PIN
        <input type="password" inputMode="numeric" autoComplete="new-password" className={input + " mt-1"} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, "").slice(0, 8))} /></label>
      <button className={pri + " mt-4"} disabled={busy || !pin || !pin2} onClick={save}>{busy ? "Menyimpan…" : "Simpan PIN"}</button>
      <p className="mt-3 text-xs text-neutral-400">Setelah 8 kali salah dari satu jaringan, PIN dikunci selama 5 menit.</p>
    </section>
  );
}

function InstagramCard({ onMsg }: { onMsg: (m: string) => void }) {
  const [cfg, setCfg] = useState<{ enabled: boolean; v: number } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = async () => setCfg(await api("/api/admin/instagram"));
  useEffect(() => { refresh().catch(() => {}); }, []);
  const run = async (init: RequestInit) => { setBusy(true); try { await api("/api/admin/instagram", init); await refresh(); setFile(null); onMsg("Instagram diperbarui."); } catch (e) { onMsg((e as Error).message); } finally { setBusy(false); } };
  return <><section className={card}>
    <b>Follow Instagram sebelum foto</b>
    <p className="mt-2 text-sm text-neutral-400">Konfirmasi mandiri tanpa PIN. Tidak memverifikasi follow secara otomatis.</p>
    {cfg?.v ? <img src={`/api/instagram?v=${cfg.v}`} alt="Preview QR Instagram" className="my-4 w-40 rounded-xl bg-white p-2" /> : <p className="my-4 text-sm text-neutral-400">Belum ada QR Instagram.</p>}
    <input type="file" accept="image/png" disabled={busy} className="block max-w-full text-sm" onChange={e => setFile(e.target.files?.[0] || null)} />
    <button className={pri + " mt-3"} disabled={!file || busy} onClick={() => { if (!file) return; const fd = new FormData(); fd.append("file", file); run({ method: "POST", body: fd }); }}>Upload QR PNG</button>
    <label className="mt-5 flex items-center gap-3"><input type="checkbox" checked={!!cfg?.enabled} disabled={!cfg?.v || busy} onChange={e => run({ method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: e.target.checked }) })} /> Wajib follow Instagram</label>
    <p className="mt-2 text-xs text-neutral-400">Maksimal 1 MB. Nonaktifkan pembayaran untuk sesi tanpa PIN. Muat ulang photobooth setelah mengubah pengaturan.</p>
  </section><section className="ff51-panel"><h3>Preview pengunjung</h3><small>{cfg?.enabled ? "Aktif sebelum sesi foto" : "Nonaktif — preview saja"}</small><div className="ff51-ig"><strong>Follow Instagram</strong><p>Scan QR dengan kamera HP, lalu konfirmasi untuk melanjutkan.</p>{cfg?.v ? <img src={`/api/instagram?v=${cfg.v}`} alt="QR pengunjung"/> : <p>Upload QR terlebih dahulu.</p>}<span className="ff51-button">Saya sudah follow</span></div><small>Konfirmasi mandiri, bukan verifikasi otomatis oleh Instagram.</small></section></>;
}

function PasswordCard({onSaved}:{onSaved:()=>void}) {
 const [current,setCurrent]=useState(""); const [next,setNext]=useState(""); const [confirm,setConfirm]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
 return <section className={card+" mt-6"}><h2 className="text-lg font-bold">Ubah password admin</h2><p className="mt-2 text-sm text-neutral-400">Password minimal 12 karakter. Semua sesi admin lama akan berakhir.</p><form className="mt-6 grid gap-4 md:grid-cols-2" onSubmit={async e=>{e.preventDefault();setBusy(true);setError("");try{await api("/api/admin/password",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({current,next,confirm})});onSaved();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}><label className="md:col-span-2">Password lama<input required type="password" autoComplete="current-password" className={input+" mt-2"} value={current} onChange={e=>setCurrent(e.target.value)}/></label><label>Password baru<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" className={input+" mt-2"} value={next} onChange={e=>setNext(e.target.value)}/></label><label>Konfirmasi password<input required type="password" autoComplete="new-password" className={input+" mt-2"} value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>{error&&<p role="alert" className="text-red-300 md:col-span-2">{error}</p>}<div><button className={pri} disabled={busy||next.length<12||next!==confirm}>Simpan password</button></div></form></section>;
}
