"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { proDefaults, normalizePro, makeGif, saveFile } from "@/lib/pro";
import QRCode from "qrcode";
import { render, defaults, TPL, Opts, TplKey } from "@/lib/render";
import { renderExt, loadExtImage, ExtTpl } from "@/lib/renderExt";
import { renderSheet } from "@/lib/sheet";
import { photoZip } from "@/lib/photoZip";
import PaymentGate from "./PaymentGate";
import { enqueue, flush, queueSize } from "@/lib/offline";

type View = "home" | "instagram" | "pay" | "cap" | "edit" | "exp" | "thanks";
type ExtState = { t: ExtTpl; img: HTMLImageElement } | null;
type Slot = { o: Opts; ext: ExtState };
const PAPER: Record<string, [number, number]> = { "2x6": [2, 6], "4x6": [4, 6], A4: [8.27, 11.69] };
const SLIDERS: [keyof Opts, string, number, number][] = [["br", "Brightness", 60, 150], ["co", "Contrast", 60, 150], ["sa", "Saturation", 0, 200], ["wa", "Warmth", -100, 100], ["gap", "Jarak antar foto", 0, 60], ["bd", "Ukuran border", 0, 80]];
const btn = "rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 font-semibold transition hover:border-violet-300 disabled:cursor-not-allowed disabled:opacity-40";
const pri = "rounded-xl bg-violet-300 px-4 py-2.5 font-extrabold text-neutral-950 transition hover:brightness-110 disabled:opacity-40";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const toBlob = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Gagal membuat gambar."))), type, q));
const track = (e: string, tpl?: string, photos?: number, event?: string) => { fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ e, tpl, photos, event }), keepalive: true }).then(r=>{if(!r.ok)throw Error();}).catch(() => enqueue({ k: "track", e, tpl, photos, event, ts: Date.now() })); };

export default function Photobooth() {
  const [pro,setPro]=useState(proDefaults);
  const [filter,setFilter]=useState("none");
  const [device,setDevice]=useState("");
  const [gifBusy,setGifBusy]=useState(false);
  const [mark,setMark]=useState<HTMLImageElement|null>(null);
  const audio=useRef<AudioContext|null>(null);

  useEffect(()=>{document.documentElement.dataset.ffMotion=pro.motion?"on":"off"; if(!pro.watermark){setMark(null);return;} const im=new Image();im.onload=()=>setMark(im);im.src=pro.watermark;return()=>{im.onload=null;};},[pro.motion,pro.watermark]);
  const tone=(hz:number)=>{if(!pro.sound||!pro.volume)return;try{const a=audio.current ||= new AudioContext();void a.resume().catch(()=>{});const o=a.createOscillator(),g=a.createGain();o.frequency.value=hz;g.gain.setValueAtTime(Math.max(.002,pro.volume/100*.1),a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+.12);o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+.13);}catch{}};
  const [remaining,setRemaining]=useState(0);
  const [view, setView] = useState<View>("home");
  const [guide,setGuide]=useState<number|null>(null);
  const guideSteps = [
    ["Pilih template", "Gulir ke koleksi template dan pilih desain favoritmu. Hasilnya langsung terlihat di pratinjau."],
    ["Susun foto", "Tekan foto di galeri, lalu tekan tombol Slot tujuan. Pada template yang mendukungnya, kamu juga bisa menyeret foto ke frame. Foto cadangan tetap bisa digunakan."],
    ["Sesuaikan tampilan", "Buka Penyesuaian lanjutan jika ingin mengubah filter, warna atau posisi foto. Langkah ini opsional."],
    ["Simpan hasil", "Tekan Lanjut ke Export untuk mengunduh atau mencetak foto. Kamu bisa kembali mengedit jika diperlukan."]
  ];
  const [n, setN] = useState(4);
  const [photos, setPhotos] = useState<HTMLCanvasElement[]>([]);
  const [previewPhoto,setPreviewPhoto]=useState<number|null>(null);
  const [order,setOrder]=useState<number[]>([]);
  const [past,setPast]=useState<number[][]>([]), [future,setFuture]=useState<number[][]>([]);
  const [selected,setSelected]=useState<number|null>(null);
  const [target,setTarget]=useState(0);
  const [adjust,setAdjust]=useState<Record<number,{zoom:number;x:number;y:number;rotate:number}>>({});
  const arranged=useCallback(()=> (order.length===photos.length?order:photos.map((_,i)=>i)).map(i=>photos[i]),[order,photos]);
  const currentOrder=order.length===photos.length?order:photos.map((_,i)=>i);
  const changeOrder=(v:number[])=>{setPast(p=>[...p.slice(-29),currentOrder]);setFuture([]);setOrder(v);setQr(null);};
  const place=(slot:number,photo:number)=>{if(photo<0||photo>=photos.length||slot<0||slot>=photos.length)return;const v=[...currentOrder], old=v.indexOf(photo);[v[slot],v[old]]=[v[old],v[slot]];changeOrder(v);setTarget(slot);};
  const [res, setRes] = useState(2);
  const [count, setCount] = useState(0);
  const [flash, setFlash] = useState(false);
  const [busy, setBusy] = useState(false);
  const [camErr, setCamErr] = useState("");
  const [camReady, setCamReady] = useState(false);
  const [cams, setCams] = useState<MediaDeviceInfo[]>([]);
  const [msg, setMsg] = useState("");
  const [qr, setQr] = useState<{ url: string; img: string } | null>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [paper, setPaper] = useState("4x6");
  const [land, setLand] = useState(false);
  // runtime settings (admin dashboard) with env fallback until the fetch returns
  const [cfg, setCfg] = useState({ singleEnabled: true, paymentEnabled: process.env.NEXT_PUBLIC_PAYMENT_ENABLED === "true", price: Number(process.env.NEXT_PUBLIC_PRICE || 0), price8: Number(process.env.NEXT_PUBLIC_PRICE8 || 0), theme: "default", countdown: 3, qrisV: 0, instagramEnabled: false, instagramV: 0 });
  const [settingsReady, setSettingsReady] = useState(false);
  const [igLoaded, setIgLoaded] = useState(false);
  const [igSrc, setIgSrc] = useState("");
  const [exts, setExts] = useState<ExtTpl[]>([]);
  // One template slot per strip. In the 8-photo package each strip can have its own template.
  const [slots, setSlots] = useState<[Slot, Slot]>([{ o: defaults("classic"), ext: null }, { o: defaults("classic"), ext: null }]);
  const [whole, setWhole] = useState<ExtState>(null);
  const [search, setSearch] = useState("");
  const [diff, setDiff] = useState(false); // strip 2 uses its own template
  const [active, setActive] = useState<0 | 1>(0); // which strip the customize panel edits
  const idx = n === 8 && diff ? active : 0;
  const o = slots[idx].o, ext = n === 8 && whole ? whole : slots[idx].ext;
  const patch = (p: Partial<Slot>) => setSlots((s) => { const m: [Slot, Slot] = [s[0], s[1]]; m[idx] = { ...m[idx], ...p }; return m; });
  const setO = (v: Opts | ((p: Opts) => Opts)) => setSlots((s) => { const m: [Slot, Slot] = [s[0], s[1]]; m[idx] = { ...m[idx], o: typeof v === "function" ? v(m[idx].o) : v }; return m; });
  const setExt = (e: ExtState) => patch({ ext: e });
  const PAY_ON = cfg.paymentEnabled;
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0); // events waiting to sync after being offline
  useEffect(() => {
    const upd = () => { setOnline(navigator.onLine); setPending(queueSize()); };
    const back = () => { upd(); flush().then(upd); };
    upd(); if (navigator.onLine) flush().then(upd);
    window.addEventListener("online", back); window.addEventListener("offline", upd);
    return () => { window.removeEventListener("online", back); window.removeEventListener("offline", upd); };
  }, []);
  const sheet = n === 8; // 8 photos = one 4R sheet with two different strips
  const visibleKeys = (Object.keys(TPL) as TplKey[]).filter((k) => !TPL[k].xmas || cfg.theme !== "default"); // Christmas templates only while a Christmas theme is on
  const vid = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream | null>(null), cv = useRef<HTMLCanvasElement>(null);
  const captureArea = useRef<HTMLElement>(null);
  const [fullScreen, setFullScreen] = useState(false);
  useEffect(() => { const sync = () => setFullScreen(document.fullscreenElement === captureArea.current && !!captureArea.current); document.addEventListener("fullscreenchange", sync); return () => document.removeEventListener("fullscreenchange", sync); }, []);
  const toggleFullscreen = async () => { try { if (document.fullscreenElement === captureArea.current) await document.exitFullscreen(); else if (captureArea.current?.requestFullscreen) await captureArea.current.requestFullscreen(); else flash3("Fullscreen tidak didukung browser ini."); } catch { flash3("Fullscreen tidak tersedia."); } };
  const pageStyle = useRef<HTMLStyleElement | null>(null);

  const used = useCallback(() => (o.tpl === "custom" ? arranged().slice(0, Math.min(o.use, photos.length)) : arranged()), [o.tpl, o.use, photos,arranged]);
  const paint = useCallback((c: HTMLCanvasElement, sc: number) => { if (sheet && whole) renderExt(c, sc, arranged(), o, whole.t, whole.img,adjust); else if (sheet && photos.length >= 8) { const b = slots[diff ? 1 : 0]; renderSheet(c, sc, arranged(), slots[0].o, slots[0].ext, b.o, b.ext); } else if (ext) renderExt(c, sc, arranged(), o, ext.t, ext.img,adjust); else render(c, sc, used(), o); if(mark){const w=Math.min(c.width*.18,mark.width*sc),h=w*mark.height/mark.width;c.getContext("2d")!.drawImage(mark,c.width-w-12,c.height-h-12,w,h);} }, [sheet, whole, ext, photos, o, used, slots, diff,mark,arranged,adjust]);
  const final = (sc: number) => { const c = document.createElement("canvas"); paint(c, sc); return c; };
  const tplKey = ext ? "ext:" + ext.t.id : o.tpl;
  const flash3 = (t: string) => { setMsg(t); setTimeout(() => setMsg(""), 3500); };

  useEffect(() => {
    fetch("/api/templates", { cache: "no-store" }).then((r) => r.json()).then((j) => { const l: ExtTpl[] = j.templates || []; setExts(l); l.forEach((t) => loadExtImage(t).catch(() => {})); /* warm the cache for offline use */ }).catch(() => {});
  }, []);

  useEffect(()=>{if(view!=="home")return;const refresh=()=>{
    fetch("/api/settings", { cache: "no-store" }).then(r=>{if(!r.ok)throw Error();return r.json();}).then(s=>{setPro(normalizePro(s.pro));setCfg({ singleEnabled: s.singleEnabled !== false, paymentEnabled: !!s.paymentEnabled, price: Number(s.price) || 0, price8: Number(s.price8) || 0, theme: String(s.theme || "default"), countdown: Number(s.countdown) || 3, qrisV: Number(s.qrisV) || 0, instagramEnabled: !!s.instagramEnabled, instagramV: Number(s.instagramV) || 0 }); setSettingsReady(true); if (s.qrisV) new Image().src = `/api/qris?v=${s.qrisV}`; /* warm the cache for offline use */  }).catch(()=>{});
};refresh();const timer=window.setInterval(refresh,30000);window.addEventListener("online",refresh);return()=>{clearInterval(timer);window.removeEventListener("online",refresh);};},[view]);

  useEffect(() => {
    if (!cfg.instagramEnabled || !cfg.instagramV) { setIgSrc(""); return; }
    const url = `/api/instagram?v=${cfg.instagramV}`;
    let active = true;
    setIgSrc(url);
    fetch(url,{cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.blob();}).then(blob=>{const reader=new FileReader();reader.onload=()=>{if(active)setIgSrc(String(reader.result));};reader.readAsDataURL(blob);}).catch(()=>{});
    return () => { active = false; };
  }, [cfg.instagramEnabled, cfg.instagramV, online]);

  const stopCam = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setCamReady(false); };
  const openCam = useCallback(async (id?: string) => {
    stopCam(); setCamErr("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Browser tidak mendukung kamera (butuh HTTPS).");
      const s = await navigator.mediaDevices.getUserMedia({ video: { deviceId: id ? { exact: id } : undefined, facingMode: id ? undefined : "user", width: { ideal: 1920 }, height: { ideal: 1080 }, aspectRatio: { ideal: 16 / 9 } }, audio: false });
      stream.current = s; s.getVideoTracks().forEach(t=>t.addEventListener("ended",()=>{if(stream.current===s){setCamReady(false);setCamErr("Kamera terputus. Sambungkan kembali dan coba lagi.");}})); setDevice(s.getVideoTracks()[0]?.getSettings().deviceId || ""); if (vid.current) { vid.current.srcObject = s; await vid.current.play(); await wait(500); }
      setCams((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput")); setCamReady(true);
    } catch (e) {
      const err = e as Error;
      setCamErr(err.name === "NotAllowedError" ? "Akses kamera ditolak. Izinkan kamera di pengaturan browser, lalu coba lagi." : err.name === "NotFoundError" ? "Kamera tidak ditemukan." : `Kamera tidak dapat dibuka: ${err.message}`);
    }
  }, []);
  useEffect(() => { if (view === "cap") openCam(); else stopCam(); return stopCam; }, [view, openCam]);
  useEffect(() => { if (cv.current && photos.length && (view === "edit" || view === "exp")) paint(cv.current, 0.6); }, [view, photos, o, paint]);

  const grab = () => { const v = vid.current!, c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; const x=c.getContext("2d")!; x.filter=filter; x.drawImage(v, 0, 0); return c; };
  const shot = async () => { for (let k = cfg.countdown; k > 0; k--) { setCount(k); tone(660); await wait(1000); } setCount(0); if(!vid.current?.videoWidth || !stream.current?.getVideoTracks().some(t=>t.readyState==="live")) throw new Error("Kamera terputus"); const photo=grab(); tone(240); if(pro.flash){setFlash(true); setTimeout(() => setFlash(false), 340);} return photo; };
  const capture = async () => { if (busy || !camReady) return; tone(440); setBusy(true); try { let cur = photos.slice(); while (cur.length < n) { cur = [...cur, await shot()]; setPhotos(cur); await wait(600); } } catch(e) { setCount(0); setCamErr((e as Error).message); } finally { setBusy(false); } };
  const retake = async (i: number) => { if (busy || !camReady) return; setPreviewPhoto(null); setBusy(true); try { const c = await shot(); setPhotos((p) => p.map((x, k) => (k === i ? c : x))); } catch(e) { setCount(0); setCamErr((e as Error).message); } finally { setBusy(false); } };

  const set = <K extends keyof Opts>(k: K, v: Opts[K]) => setO((p) => ({ ...p, [k]: v }));
  const pickExt = async (t: ExtTpl) => { try { if(t.slots.length>photos.length){flash3("Jumlah foto tidak cukup.");return;} const img = await loadExtImage(t); setAdjust({});setTarget(0); if(sheet && (t.slots.length>4 || t.h/t.w<2.2)){setDiff(false);setActive(0);setWhole({t,img});} else {setWhole(null);setExt({ t, img });} } catch { flash3("Template gagal dimuat."); } };
  const downloadAll=async()=>{try{const blobs=await Promise.all(photos.map(p=>toBlob(p,"image/jpeg",.95))); const zip=await photoZip(blobs);saveFile(zip,"flashframe-originals.zip");}catch{flash3("Download foto gagal.");}};
  const download = async (fmt: "png" | "jpg") => {
    try {
      let c = final(res);
      if (fmt === "jpg") { const d = document.createElement("canvas"); d.width = c.width; d.height = c.height; const x = d.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, d.width, d.height); x.drawImage(c, 0, 0); c = d; }
      const blob = await toBlob(c, fmt === "png" ? "image/png" : "image/jpeg", 0.95);
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `flashframe-${Date.now()}.${fmt}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      track(fmt, tplKey);
    } catch (e) { flash3("Download gagal: " + (e as Error).message); }
  };
  const makeQR = async () => {
    setQrBusy(true); setQr(null);
    try {
      const c = final(2), d = document.createElement("canvas"); d.width = c.width; d.height = c.height; const x = d.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, d.width, d.height); x.drawImage(c, 0, 0);
      const fd = new FormData(); fd.append("file", await toBlob(d, "image/jpeg", 0.92), "flashframe.jpg");
      const r = await fetch("/api/upload", { method: "POST", body: fd }), j = await r.json();
      if (!r.ok) throw new Error(j.error || "Upload gagal.");
      setQr({ url: j.url, img: await QRCode.toDataURL(j.url, { width: 320, margin: 2 }) });
      track("qr", tplKey);
    } catch (e) { flash3("QR gagal: " + (e as Error).message); } finally { setQrBusy(false); }
  };
  const doPrint = () => {
    if (!pageStyle.current) { pageStyle.current = document.createElement("style"); document.head.append(pageStyle.current); }
    const sz = paper === "A4" ? "A4" : PAPER[paper].map((v) => v + "in").join(" ");
    pageStyle.current.textContent = `@page{size:${sz} ${land ? "landscape" : "portrait"};margin:0}`;
    track("print", tplKey);
    setTimeout(() => window.print(), 100);
  };
  const [pw, ph] = land ? [PAPER[paper][1], PAPER[paper][0]] : PAPER[paper];
  const next = (v: View) => { if (v !== "cap" && document.fullscreenElement === captureArea.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {}); if(v==="edit") {setQr(null); if(view==="cap") setGuide(0);} else setGuide(null); setView(v); window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  const reset=()=>{setPreviewPhoto(null);setPhotos([]);setOrder([]);setPast([]);setFuture([]);setAdjust({});setSelected(null);setTarget(0);setWhole(null);setSearch("");setQr(null);setIgLoaded(false);setPrintOpen(false);setFilter("none");setSlots([{o:defaults("classic"),ext:null},{o:defaults("classic"),ext:null}]);setDiff(false);setActive(0);next("home");};
  useEffect(()=>{setRemaining(0);if(view==="home"||busy||qrBusy||gifBusy||printOpen||view==="pay")return;const sec=view==="thanks"?pro.thanksSeconds:pro.idle;if(!sec)return;let deadline=Date.now()+sec*1000;const arm=()=>{deadline=Date.now()+sec*1000;setRemaining(0);};const t=setInterval(()=>{const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));setRemaining(left<=15||view==="thanks"?left:0);if(left===0){clearInterval(t);reset();}},250);window.addEventListener("pointerdown",arm);window.addEventListener("keydown",arm);return()=>{clearInterval(t);window.removeEventListener("pointerdown",arm);window.removeEventListener("keydown",arm);};},[view,busy,qrBusy,gifBusy,printOpen,pro.idle,pro.thanksSeconds]);
  const primaryCapture=()=>{if(busy)return;if(previewPhoto!==null){void retake(previewPhoto);return;}if(photos.length>=n){track("session",undefined,photos.length,pro.event);next("edit");return;}void capture();};
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.repeat||/INPUT|SELECT|TEXTAREA|BUTTON/.test((e.target as HTMLElement)?.tagName||""))return;if(view==="cap"&&!busy&&e.code==="Space"){e.preventDefault();primaryCapture();}if(view==="cap"&&e.key.toLowerCase()==="f")void toggleFullscreen();};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);});
  const gif=async(b:boolean)=>{setGifBusy(true);try{saveFile(await makeGif(photos,b),`flashframe-${b?"boomerang":"gif"}.gif`);}catch{flash3("GIF gagal dibuat.");}finally{setGifBusy(false);}};
  const steps: [View, string][] = [["cap", "1 Capture"], ["edit", "2 Customize"], ["exp", "3 Export"]];
  const si = steps.findIndex(([k]) => k === view);
  const sliders = ext ? SLIDERS.filter((s) => s[0] !== "gap" && s[0] !== "bd") : SLIDERS;

  return (
    <>
      <header className={`ff-client-header sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-neutral-950/70 px-5 py-3 backdrop-blur ${pro.kiosk && view === "home" ? "hidden" : ""}`}>
        <button disabled={busy} onClick={() => next("home")} className="flex items-center gap-2.5 text-left" aria-label="FlashFrame by Cineflamma">
          {pro.brandLogo ? <img src={pro.brandLogo} alt="Logo FlashFrame" className="h-10 w-10 object-contain"/> : <svg width="34" height="34" viewBox="0 0 34 34"><rect width="34" height="34" rx="9" style={{ fill: "var(--color-violet-300)" }} /><path d="M19.5 5 9 19h7l-2 10 11-15h-7z" style={{ fill: "var(--color-neutral-950)" }} /></svg>}
          <span><b className="block text-lg font-extrabold leading-none tracking-tight">FlashFrame</b><small className="mt-1 block text-[11px] tracking-widest text-neutral-400">by Cineflamma</small></span>
        </button>
        {online && <span className="text-xs text-green-300">Online</span>}{!online && <span className="rounded-full border border-amber-300/40 px-3 py-1 text-xs text-amber-200">Offline{pending ? ` · ${pending} menunggu sinkron` : ""}</span>}
        {si >= 0 && <nav className="flex gap-2 text-sm">{steps.map(([k, l], i) => <span key={k} className={`rounded-full border px-3 py-1 ${i === si ? "border-transparent bg-violet-300 font-bold text-neutral-950" : "border-white/15 text-neutral-400"} ${i !== si ? "max-sm:hidden" : ""}`}>{l}</span>)}</nav>}
      </header>

      {remaining>0 && view!=="thanks" && <div role="status" className="ff-idle-warning">Sesi berakhir dalam {remaining} detik. <button className={btn} onClick={()=>window.dispatchEvent(new Event("pointerdown"))}>Lanjutkan sesi</button></div>}
      <main className={view === "cap" ? "ff-client-main ff-client-capture w-full px-3 pb-6 pt-3 sm:px-5" : "ff-client-main mx-auto max-w-6xl px-5 pb-16 pt-6"}>
        {view === "home" && (
          <section className={`ff-enter ff-home py-14 text-center ${pro.kiosk?"ff-kiosk-home":""} ${pro.attract?"ff-attract":""}`} style={{"--event-accent":pro.color, backgroundImage:pro.kiosk&&pro.background?`linear-gradient(#09090bcc,#09090b99),url(${pro.background})`:undefined} as React.CSSProperties}>{pro.logo&&<img src={pro.logo} alt="Logo event" className="mx-auto mb-5 max-h-28"/>}{pro.event&&<h2 className="mb-4 text-2xl font-bold" style={{color:pro.color}}>{pro.event}</h2>}
            <div className="ff-client-kicker">FLASHFRAME · PHOTO EXPERIENCE</div><h1 className="mx-auto max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">{pro.kiosk?pro.welcome:"Capture the moment. Make it yours."}</h1>
            <p className="mx-auto my-6 max-w-xl text-lg leading-relaxed text-neutral-400">{pro.kiosk?"Sentuh tombol untuk memulai sesi foto.":"Photobooth digital di browser. Ambil foto dengan webcam, pilih template, edit, lalu cetak, unduh, atau bagikan lewat QR Code."}</p>
            <button className={pri + " rounded-full px-8 py-4 text-lg"} disabled={!settingsReady && online} onClick={() => { setIgLoaded(false); setN(4); setPreviewPhoto(null);setPhotos([]); next(cfg.instagramEnabled ? "instagram" : PAY_ON ? "pay" : "cap"); }}>{pro.attract?"Tap to Start":"Start Photobooth"}</button>
            {pro.kiosk && <p className="mt-6 text-sm text-neutral-400">{online?"Online":"Offline · unduhan lokal tersedia"} · FlashFrame by Cineflamma</p>}{!pro.kiosk && <div className="ff-client-collection"><div className="ff-client-sectionhead"><div><small>MAKE IT YOURS</small><h2>Temukan gaya fotomu</h2></div><span>Template collection</span></div><TemplateRow keys={visibleKeys} /></div>}
            {!pro.kiosk && <div className="mt-12 grid gap-3 text-left sm:grid-cols-2 lg:grid-cols-3">
              {[["Kamera langsung", "Countdown 3-2-1, flash, dan 3 atau 4 foto berurutan."], ["Editor live", "Brightness, contrast, saturation, warmth, filter, teks, tanggal."], ["PNG dan JPG", "Ekspor 1x sampai 3x dari Canvas, sudah digabung dengan template."], ["Print", "Preview untuk 2x6, 4x6, dan A4, portrait atau landscape."], ["QR Code", "Tautan unduhan unik di server, bisa dipindai dari ponsel."], ["Privasi", "File dihapus otomatis 24 jam setelah dibuat."]].map(([t, d]) => <div key={t} className="rounded-2xl border border-white/10 bg-white/5 p-5"><h3 className="font-bold">{t}</h3><p className="mt-1 text-sm text-neutral-400">{d}</p></div>)}
            </div>}
          </section>
        )}

        {view === "instagram" && (
          <section className="ff-enter ff-instagram mx-auto max-w-lg rounded-3xl border border-white/10 bg-white/5 p-8 text-center">
            <p className="text-sm font-bold uppercase tracking-widest text-violet-300">Before you capture</p>
            <h1 className="mt-3 text-3xl font-extrabold">Follow Instagram dulu!</h1>
            <p className="mt-3 text-neutral-400">Scan QR dengan HP, buka Instagram, lalu follow akun kami sebelum mulai foto.</p>
            {cfg.instagramV > 0 && <img src={igSrc || `/api/instagram?v=${cfg.instagramV}`} alt="QR Instagram" onLoad={() => setIgLoaded(true)} onError={() => setIgLoaded(false)} className="mx-auto my-6 w-64 max-w-full rounded-2xl bg-white p-3" />}
            {!igLoaded && <p className="my-3 text-sm text-amber-200">QR belum tersedia. Kembali dan coba lagi.</p>}
            <button disabled={!igLoaded} className={pri + " w-full"} onClick={() => next(PAY_ON ? "pay" : "cap")}>Saya Sudah Follow</button>
            <button className={btn + " mt-3 w-full"} onClick={() => next("home")}>Kembali</button>
          </section>
        )}
        {view === "pay" && <PaymentGate prices={{ single: cfg.price, double: cfg.price8, singleEnabled: cfg.singleEnabled }} qrisSrc={cfg.qrisV ? `/api/qris?v=${cfg.qrisV}` : "/qris.png"} onPaid={(_, p) => { setN(p === "double" ? 8 : 4); setPreviewPhoto(null);setPhotos([]); next("cap"); }} onBack={() => next("home")} />}

        {view === "cap" && (
          <section ref={captureArea} className="ff-capture ff-immersive">
            <div className="ff-immersive-stage">
              <div className="ff-camera relative overflow-hidden rounded-2xl border border-white/10 bg-black">
                <video ref={vid} style={{filter}} playsInline muted className="h-full w-full object-contain" />
                {previewPhoto!==null && photos[previewPhoto] && <div className="absolute inset-0 bg-black"><ThumbCanvas src={photos[previewPhoto]} contain /></div>}
                <span className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1 text-xs">{previewPhoto!==null?`PREVIEW · Foto ${previewPhoto+1}`:`LIVE · ${photos.length}/${n}`}</span>
                {previewPhoto!==null && <button className="absolute bottom-3 left-3 z-10 rounded-lg bg-black/80 px-4 py-2" onClick={()=>setPreviewPhoto(null)}>Kembali ke kamera</button>}
                <button className="absolute right-3 top-3 z-10 rounded-lg bg-black/70 px-3 py-2 text-sm" onClick={toggleFullscreen}>{fullScreen ? "Keluar fullscreen" : "⛶ Fullscreen"}</button>
                {count > 0 && <div key={count} className="ff-count absolute inset-0 flex items-center justify-center text-[clamp(80px,22vw,180px)] font-extrabold text-white drop-shadow-2xl">{count}</div>}
                {flash && <div className="ff-shutter pointer-events-none absolute inset-0 z-30 bg-white" />}
                {!camReady && previewPhoto===null && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-neutral-300">{camErr || <span className="ff-loading">Menyiapkan kamera. Izinkan akses kamera di dialog browser.</span>}{camErr && <button className={pri} onClick={() => openCam()}>Coba lagi</button>}</div>}
              </div>
              <div className="ff-immersive-toolbar">
                <div className="ff-immersive-options">
                  {!PAY_ON && [3, 4, 8].map((k) => <button key={k} disabled={busy} className={`${btn} ${n === k ? "!border-transparent !bg-violet-300 !text-neutral-950" : ""}`} onClick={() => { setPreviewPhoto(null); setN(k); setPhotos((p) => p.slice(0, k)); }}>{k === 8 ? "8 foto (2 strip)" : `${k} foto`}</button>)}
                  {PAY_ON && <span className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-neutral-300">{sheet ? "Paket 2 strip (8 foto)" : "Paket 1 strip (4 foto)"}</span>}
                  <select aria-label="Filter kamera" disabled={busy} value={filter} onChange={e=>setFilter(e.target.value)} className="rounded-xl bg-neutral-900 p-3">{[["none","Original"],["grayscale(1)","B&W"],["sepia(.65)","Vintage"],["saturate(1.4)","Vivid"],["sepia(.2) saturate(1.2)","Warm"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>{cams.length > 0 && <select value={device} disabled={busy} aria-label="Pilih kamera" className="rounded-xl border border-white/15 bg-neutral-900 px-3 py-2.5" onChange={(e) => openCam(e.target.value)}>{cams.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Kamera ${i + 1}`}</option>)}</select>}
                </div>
                <button className={`${pri} ff-immersive-shutter ${!busy&&previewPhoto===null&&photos.length>=n?"is-continue":""}`} disabled={busy || ((previewPhoto!==null || photos.length<n)&&!camReady)} onClick={primaryCapture}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{!busy&&previewPhoto===null&&photos.length>=n?<path d="M5 12h14m-6-6 6 6-6 6"/>:<><rect x="3" y="6" width="18" height="15" rx="3"/><path d="m8 6 2-3h4l2 3"/><circle cx="12" cy="13" r="4"/></>}</svg><span>{busy?"Taking photo…":previewPhoto!==null?"Retake":photos.length>=n?"Continue":"Capture"}</span></button>
                <button className={`${btn} ff-immersive-reset`} disabled={busy || !photos.length} onClick={()=>{setPreviewPhoto(null);setPhotos([]);}}>Retake semua</button>
              </div>
            </div>
            <div className="ff-immersive-gallery">
              <div className="ff-immersive-gallery-label"><b>Hasil foto ({photos.length}/{n})</b><span>{previewPhoto!==null?`Preview foto ${previewPhoto+1} · Retake untuk mengganti`:"Klik foto untuk preview / retake"}</span></div>
              <div className="ff-photo-row mt-3">
                {Array.from({ length: n }, (_, i) => <button key={i} type="button" disabled={busy||!photos[i]} aria-label={`Preview foto ${i+1}`} aria-pressed={previewPhoto===i} onClick={()=>setPreviewPhoto(previewPhoto===i?null:i)} className={`ff-photo-thumb relative aspect-video overflow-hidden rounded-lg border bg-white/5 ${previewPhoto===i?'border-violet-300 ring-2 ring-violet-300':'border-dashed border-white/20'}`}>{photos[i] && <ThumbCanvas src={photos[i]} />}<span className="absolute bottom-1 left-1 rounded bg-black/70 px-2 text-xs">Foto {i+1}</span></button>)}
              </div>

            </div>
          </section>
        )}

        {view === "thanks" && <section className="ff-enter ff-client-thanks py-24 text-center">{pro.logo&&<img src={pro.logo} alt="Logo event" className="mx-auto mb-6 max-h-28"/>}<div className="ff-client-success" aria-hidden="true">✓</div><h1 className="text-5xl font-bold">{pro.thanks}</h1><p className="my-5">{pro.event || "FlashFrame by Cineflamma"} · Kembali otomatis dalam {remaining || pro.thanksSeconds} detik.</p><button className={pri} onClick={reset}>Kembali sekarang</button></section>}
        {(view === "edit" || view === "exp") && (
          <section className="ff-enter ff-client-studio grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(300px,1fr)]"><div className="ff-client-sectionhead lg:col-span-2"><div><small>{view === "edit" ? "02 / CUSTOMIZE" : "03 / EXPORT"}</small><h2>{view === "edit" ? "Buat fotomu lebih personal" : "Kenanganmu sudah siap"}</h2></div><span>{view === "edit" ? "Creative studio" : "Save & share"}</span></div>
            <div className="sticky top-20 flex justify-center self-start rounded-2xl border border-white/10 bg-white/5 p-5"><div className="relative inline-flex"><canvas ref={cv} className="h-auto max-h-[74vh] max-w-full shadow-2xl" />{view==="edit" && (whole || (!sheet && ext)) && ext?.t.slots.map(([x,y,w,h],i)=><button key={i} title={`Slot ${i+1}`} aria-label={`Slot ${i+1}`} className={`absolute border ${target===i?"border-violet-400 border-2":"border-white/40"} hover:bg-violet-400/20`} style={{left:`${x*100}%`,top:`${y*100}%`,width:`${w*100}%`,height:`${h*100}%`}} onClick={()=>{setTarget(i);if(selected!==null)place(i,selected);}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const v=e.dataTransfer.getData("text/plain");if(/^\d+$/.test(v))place(i,Number(v));}}><span className="absolute left-1 top-1 rounded bg-black/60 px-1 text-xs text-white">{i+1}</span></button>)}</div></div>
            {view === "edit" ? (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                {sheet && !whole && (
                  <div className="mb-4 rounded-xl border border-white/10 bg-white/5 p-3">
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={diff} onChange={(e) => { const on = e.target.checked; setDiff(on); if (on) { setSlots((s) => [s[0], { ...s[0] }]); setActive(1); } else setActive(0); }} /> Template berbeda untuk tiap strip</label>
                    {diff && <div className="mt-3 grid grid-cols-2 gap-2">{([0, 1] as const).map((i) => <button key={i} onClick={() => setActive(i)} className={`${btn} !py-2 ${active === i ? "!bg-violet-300 !text-neutral-950" : ""}`}>Strip {i + 1} {i === 0 ? "(kiri)" : "(kanan)"}</button>)}</div>}
                    {diff && <p className="mt-2 text-xs text-neutral-400">Pilih strip, lalu atur template dan tampilannya. Pratinjau menampilkan kedua strip.</p>}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-extrabold">Template studio</h2><button className={btn} onClick={()=>setGuide(0)}>? Bantuan</button></div><div className="mt-3 rounded-xl border border-white/15 bg-white/5 p-3 text-sm"><b>Mulai dari sini</b><p className="mt-1">1. Pilih template · 2. Susun foto · 3. Lanjut ke Export</p><a href="#ff-templates" className="mt-2 inline-block underline">Lihat koleksi template ↓</a></div><div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3"><h3 className="font-bold">Susun foto</h3><p className="text-xs text-neutral-400">Tekan foto terlebih dahulu, lalu tekan tombol Slot di bawah galeri. Foto akan bertukar posisi. Kamu juga bisa menyeret foto ke tombol Slot.</p><div className="mt-3 grid grid-cols-4 gap-2">{photos.map((p,i)=><button key={i} draggable onDragStart={e=>e.dataTransfer.setData("text/plain",String(i))} onClick={()=>setSelected(i)} className={`rounded-lg border p-1 ${selected===i?"border-violet-300":"border-white/10"}`}><img src={p.toDataURL("image/jpeg",.45)} alt={`Foto ${i+1}`} className="aspect-[4/3] w-full rounded object-cover"/><span className="text-xs">Foto {i+1}{(whole||(!sheet&&ext))&&currentOrder.indexOf(i)>=(ext?.t.slots.length||0)?" · Cadangan":""}</span></button>)}</div><p className="mt-3 text-sm" role="status">{selected===null?"Pilih foto dari galeri di atas.":`Foto ${selected+1} dipilih. Sekarang tekan slot tujuan.`}</p><div className="mt-3 flex flex-wrap gap-2">{currentOrder.slice(0,whole||(!sheet&&ext)?ext?.t.slots.length:photos.length).map((v,i)=><button key={i} className={btn+" !px-2 !py-1 text-xs "+(selected!==null?"border-violet-300":"")} onClick={()=>{setTarget(i);if(selected!==null)place(i,selected);}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const v=e.dataTransfer.getData("text/plain");if(/^\d+$/.test(v))place(i,Number(v));}}>Slot {i+1}: F{v+1}</button>)}</div><div className="mt-3 flex flex-wrap gap-2"><button className={btn} onClick={()=>{changeOrder(photos.map((_,i)=>i));setAdjust({});}}>Isi otomatis / Reset</button><button className={btn} onClick={()=>{const v=[...currentOrder];for(let i=v.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[v[i],v[j]]=[v[j],v[i]];}changeOrder(v);}}>Acak</button><button className={btn} disabled={!past.length} onClick={()=>{setFuture(f=>[currentOrder,...f]);setOrder(past[past.length-1]);setPast(p=>p.slice(0,-1));setQr(null);}}>Batalkan</button><button className={btn} disabled={!future.length} onClick={()=>{setPast(p=>[...p,currentOrder]);setOrder(future[0]);setFuture(f=>f.slice(1));setQr(null);}}>Ulangi</button></div>{(whole||(!sheet&&ext))&&ext&&target<ext.t.slots.length&&<div className="mt-3"><b className="text-sm">Posisi slot {target+1}</b>{([['zoom',1,3,.05],['x',-1,1,.05],['y',-1,1,.05],['rotate',0,270,90]] as const).map(([k,min,max,step])=><label key={k} className="block text-xs mt-2">{k}<input type="range" className="w-full accent-violet-300" min={min} max={max} step={step} value={adjust[target]?.[k]??(k==='zoom'?1:0)} onChange={e=>{const value=+e.target.value;setAdjust(a=>({...a,[target]:{...(a[target] ?? {zoom:1,x:0,y:0,rotate:0}),[k]:value}}));setQr(null);}}/></label>)}</div>}</div>
                <input id="ff-templates" aria-label="Cari template" placeholder="Cari template…" value={search} onChange={e=>setSearch(e.target.value)} className="ff-search mt-3 w-full" />
                <p className="mt-4 mb-2 text-xs uppercase tracking-widest text-neutral-400">Koleksi template</p>
                <div className="ff-template-grid">{visibleKeys.filter(k=>!(sheet && k==="custom") && TPL[k].n.toLowerCase().includes(search.toLowerCase())).map(k=><button key={k} onClick={()=>{setWhole(null);setExt(null);setO({...defaults(k),text:o.text,date:o.date,use:o.use});}} className={`ff-template-tile ${!ext && o.tpl===k?"ff-selected":""}`}><span className="ff-template-icon">▤</span>{TPL[k].n}</button>)}{exts.filter(t=>t.slots.length<=photos.length && !(sheet && (t.slots.length>4 || t.h/t.w<2.2)) && t.name.toLowerCase().includes(search.toLowerCase())).map(t=><button key={t.id} onClick={()=>pickExt(t)} className={`ff-template-tile ${ext?.t.id===t.id?"ff-selected":""}`}><img loading="lazy" src={`/api/templates/${t.id}/image`} alt="" />{t.name}</button>)}</div>
                {sheet && <><p className="mt-5 mb-2 text-xs uppercase tracking-widest text-neutral-400">Template khusus · 4R / 5–8 slot</p><div className="ff-template-grid">{exts.filter(t=>(t.slots.length>4 || t.h/t.w<2.2) && t.slots.length<=photos.length && t.name.toLowerCase().includes(search.toLowerCase())).map(t=><button key={t.id} onClick={()=>pickExt(t)} className={`ff-template-tile ${whole?.t.id===t.id?"ff-selected":""}`}><img loading="lazy" src={`/api/templates/${t.id}/image`} alt="" />{t.name}</button>)}</div>{!exts.some(t=>(t.slots.length>4 || t.h/t.w<2.2) && t.slots.length<=photos.length)&&<p className="text-sm text-neutral-400">Belum ada desain 4R. Tambahkan melalui admin.</p>}</>}
                {ext && <p className="mt-3 text-xs text-neutral-300">{ext.t.slots.length} slot foto · {whole ? "Satu desain utuh" : "Template reguler"}</p>}
                <button className={btn+" mt-3"} onClick={()=>setO(p=>({...defaults(p.tpl),text:p.text,date:p.date,use:p.use}))}>Reset penyesuaian</button>
                {!ext && o.tpl === "custom" && <div className="mt-3 flex flex-wrap gap-2">{[2, 3, 4].map((k) => <button key={k} disabled={k > photos.length} onClick={() => set("use", k)} className={`${btn} !px-3 !py-1.5 ${o.use === k ? "!bg-violet-300 !text-neutral-950" : ""}`}>{k} foto</button>)}{(["v", "h"] as const).map((k) => <button key={k} onClick={() => set("or", k)} className={`${btn} !px-3 !py-1.5 ${o.or === k ? "!bg-violet-300 !text-neutral-950" : ""}`}>{k === "v" ? "Vertikal" : "Horizontal"}</button>)}</div>}
                <details className="mt-4 rounded-xl border border-white/15 p-3"><summary className="cursor-pointer font-semibold">Penyesuaian lanjutan (opsional)</summary><label className="mt-4 block text-sm text-neutral-400">Filter
                  <select className="mt-1 w-full rounded-lg border border-white/15 bg-neutral-900 p-2 text-white" value={o.filter} onChange={(e) => set("filter", e.target.value)}>{[["none", "Normal"], ["bw", "Hitam putih"], ["sepia", "Sepia"], ["vivid", "Vivid"], ["soft", "Soft"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                {sliders.map(([k, l, mn, mx]) => <label key={k} className="mt-3 block text-sm text-neutral-400">{l} <span className="float-right text-white">{o[k] as number}</span><input type="range" min={mn} max={mx} value={o[k] as number} onChange={(e) => set(k, +e.target.value as never)} className="w-full accent-violet-300" /></label>)}
                {!ext && <>
                  <label className="mt-3 flex items-center gap-3 text-sm text-neutral-400">Warna background <input type="color" value={o.bg} onChange={(e) => set("bg", e.target.value)} className="h-8 w-11 rounded border border-white/15 bg-transparent" /></label>
                  <label className="mt-3 block text-sm text-neutral-400">Teks<input type="text" maxLength={40} value={o.text} onChange={(e) => set("text", e.target.value)} placeholder="Contoh: Sarah & Dimas" className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 p-2 text-white" /></label>
                  <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={o.date} onChange={(e) => set("date", e.target.checked)} /> Tampilkan tanggal</label>
                </>}
                </details><div className="sticky bottom-0 z-10 mt-5 flex flex-wrap gap-2 rounded-xl bg-neutral-950 p-3"><button className={btn} onClick={() => next("cap")}>Kembali</button><button className={pri} onClick={() => next("exp")}>Lanjut ke Export</button></div>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <b>Hasil akhir</b>
                <div className="mt-3 flex gap-2">{[[1, "Standar 1x"], [2, "Tinggi 2x"], [3, "Maks 3x"]].map(([k, l]) => <button key={k} onClick={() => setRes(+k)} className={`${btn} !px-3 ${res === k ? "!bg-violet-300 !text-neutral-950" : ""}`}>{l}</button>)}</div>
                {sheet && !whole && <p className="mt-3 rounded-lg bg-white/5 p-3 text-xs text-neutral-300">Satu lembar 4R berisi 2 strip berbeda. Cetak di kertas 4x6 inch (portrait), lalu potong di tengah, di antara dua tanda kecil di tepi atas dan bawah.</p>}
                <div className="mt-4 grid grid-cols-2 gap-2"><button className={pri} onClick={() => download("png")}>Download PNG</button><button className={pri} onClick={() => download("jpg")}>Download JPG</button><button className={btn} onClick={downloadAll}>Download semua foto (ZIP)</button><button className={btn} onClick={() => { if (sheet) { setPaper("4x6"); setLand(false); } setPrintOpen(true); }}>Print Photo</button><button className={btn} disabled={qrBusy || !online} onClick={makeQR}>{qrBusy ? "Mengunggah…" : online ? "QR Code" : "QR (butuh internet)"}</button></div>
                <div className="mt-3 flex gap-2"><button className={btn} disabled={gifBusy} onClick={()=>gif(false)}>GIF</button><button className={btn} disabled={gifBusy} onClick={()=>gif(true)}>Boomerang GIF</button></div>{qr && <div className="mt-5 text-center"><p className="text-sm text-neutral-300">Scan untuk membuka dan mengunduh foto</p>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={qr.img} alt="QR Code" className="mx-auto my-3 w-52 rounded-xl bg-white p-2" /><a href={qr.url} target="_blank" className="break-all text-xs text-violet-300 underline">{qr.url}</a><p className="mt-2 text-xs text-neutral-400">Dihapus otomatis setelah 24 jam.</p></div>}
                <div className="mt-5 flex gap-2"><button className={btn} onClick={() => next("edit")}>Kembali edit</button><button className={btn} disabled={gifBusy||qrBusy} onClick={() => next("thanks")}>Selesai</button></div>
              </div>
            )}
          </section>
        )}
      </main>
      <footer className="ff-client-footer border-t border-white/10 px-5 py-8 text-center text-sm text-neutral-400">© {new Date().getFullYear()} Cineflamma. FlashFrame by Cineflamma.</footer>

      {view === "edit" && guide !== null && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"><div role="dialog" aria-modal="true" aria-labelledby="ff-guide-title" className="w-full max-w-lg rounded-2xl border border-white/20 bg-neutral-950 p-6 text-white shadow-2xl"><div className="flex items-center justify-between"><span className="text-sm text-neutral-300">Panduan Customize · {guide+1}/4</span><button autoFocus className={btn} onClick={()=>setGuide(null)}>Lewati</button></div><div className="my-6 flex gap-2">{guideSteps.map((_,i)=><span key={i} className={`h-1.5 flex-1 rounded-full ${i<=guide?"bg-violet-300":"bg-white/15"}`}/>)}</div><h2 id="ff-guide-title" className="text-2xl font-bold">{guideSteps[guide][0]}</h2><p className="mt-3 text-neutral-300">{guideSteps[guide][1]}</p><div className="mt-6 flex flex-wrap justify-between gap-2"><button className={btn} disabled={guide===0} onClick={()=>setGuide(g=>Math.max(0,(g??0)-1))}>Kembali</button><button className={pri} onClick={()=>setGuide(g=>g===3?null:(g??0)+1)}>{guide===3?"Mulai edit":"Selanjutnya"}</button></div></div></div>}
      {printOpen && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/70 p-4" onClick={() => setPrintOpen(false)}>
          <div className="ff-enter max-h-[92vh] w-full max-w-lg overflow-auto rounded-2xl border border-white/15 bg-neutral-950 p-5" onClick={(e) => e.stopPropagation()}>
            <b>Print preview</b>
            <div className="mt-3 flex flex-wrap gap-2">
              <select value={paper} onChange={(e) => setPaper(e.target.value)} className="rounded-xl border border-white/15 bg-neutral-900 px-3 py-2"><option value="2x6">2 x 6 inch</option><option value="4x6">4 x 6 inch</option><option value="A4">A4</option></select>
              {[false, true].map((l) => <button key={String(l)} onClick={() => setLand(l)} className={`${btn} ${land === l ? "!bg-violet-300 !text-neutral-950" : ""}`}>{l ? "Landscape" : "Portrait"}</button>)}
            </div>
            <div className="mx-auto my-4 flex max-w-full items-center justify-center border border-white/20 bg-white" style={{ aspectRatio: `${pw}/${ph}`, height: 240 }}>{/* eslint-disable-next-line @next/next/no-img-element */}<img alt="Print preview" src={final(1.5).toDataURL("image/png")} className="h-full w-full object-contain" /></div>
            <div className="flex justify-end gap-2"><button className={btn} onClick={() => setPrintOpen(false)}>Tutup</button><button className={pri} onClick={doPrint}>Print</button></div>
          </div>
        </div>
      )}
      {printOpen && <div id="print-sheet">{/* eslint-disable-next-line @next/next/no-img-element */}<img alt="" src={final(2).toDataURL("image/png")} /></div>}
      {msg && <div className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2 rounded-xl bg-white px-4 py-2.5 text-sm text-neutral-950">{msg}</div>}
    </>
  );
}

function ThumbCanvas({ src,contain=false }: { src: HTMLCanvasElement;contain?:boolean }) {
  const r = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = r.current!; c.width = src.width; c.height = src.height; c.getContext("2d")!.drawImage(src, 0, 0); }, [src]);
  return <canvas ref={r} className={`ff-thumb-enter h-full w-full ${contain?"object-contain":"object-cover"}`} />;
}

/** Landing previews use gradient placeholders; they are never used as camera output. */
function TemplateRow({ keys }: { keys: TplKey[] }) {
  const refs = useRef<(HTMLCanvasElement | null)[]>([]);
  useEffect(() => {
    document.fonts.ready.then(() => {
      const ph = [0, 1, 2, 3].map((i) => { const c = document.createElement("canvas"); c.width = 640; c.height = 360; const x = c.getContext("2d")!, g = x.createLinearGradient(0, 0, 640, 360); g.addColorStop(0, ["#8b7fd6", "#d98fa5", "#6fa8b8", "#c9a46b"][i]); g.addColorStop(1, "#2b2b38"); x.fillStyle = g; x.fillRect(0, 0, 640, 360); x.fillStyle = "rgba(255,255,255,.35)"; x.beginPath(); x.arc(320, 150, 60, 0, 7); x.fill(); x.fillRect(220, 230, 200, 130); return c; });
      keys.forEach((k, i) => { const c = refs.current[i]; if (c) render(c, 0.3, k === "custom" ? ph.slice(0, 3) : ph, { ...defaults(k), date: false, or: k === "custom" ? "h" : "v" }); });
    });
  }, [keys.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="mt-12 flex items-end gap-5 overflow-x-auto pb-3">{keys.map((k, i) => <figure key={k} className="shrink-0 text-xs text-neutral-400"><canvas ref={(el) => { refs.current[i] = el; }} className="mb-2 h-56 w-auto rounded shadow-2xl" />{TPL[k].n}</figure>)}</div>;
}
