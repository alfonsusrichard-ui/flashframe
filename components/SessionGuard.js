'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const request=(role,action,createdAt)=>fetch('/api/security/session',{method:'POST',credentials:'same-origin',cache:'no-store',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({role,action,createdAt})});
export default function SessionGuard({admin,user,hasAdmin,hasUser}) {
  const pathname=usePathname();
  const isAdmin=pathname==='/admin'||pathname.startsWith('/admin/');
  const role=isAdmin?'admin':'user', initial=isAdmin?admin:user, hasCookie=isAdmin?hasAdmin:hasUser;
  const [locked,setLocked]=useState(false);
  useEffect(()=>{
    setLocked(false);
    if(!initial) {
      // Bersihkan cookie lama/expired tanpa mengarahkan pengunjung biasa.
      if(hasCookie) request(role,'status').catch(()=>{});
      return;
    }
    let alive=true, ended=false, inFlight=false, lastSent=0, awayRequest=null;
    let state=initial, deadline=Date.now()+Math.max(0,initial.idleUntil-initial.serverNow);
    const awayLimit=role==='admin'?30000:300000;
    const persistKey='alf-away:'+role+':'+state.createdAt;
    let hiddenAt=0;
    try {hiddenAt=Number(sessionStorage.getItem(persistKey)||0);} catch {}
    const login=role==='admin'?'/admin/login?session=expired':'/akun?session=expired';
    const expired=()=>Date.now()>=deadline || (!state.remember && hiddenAt>0 && Date.now()-hiddenAt>=awayLimit);
    function finish(){
      if(ended)return; ended=true;setLocked(true);
      // Jangan cabut sesi baru yang dibuka di tab lain; role dan waktu sesi dicocokkan server.
      request(role,'logout',state.createdAt).catch(()=>{}).finally(()=>{
        if(alive) location.replace(login);
      });
      // Jika jaringan tersendat, tutup UI sensitif dan pindah halaman.
      setTimeout(()=>{if(alive)location.replace(login)},1800);
    }
    async function sync(action){
      if(ended||inFlight||!alive)return;
      if(expired()){finish();return;}
      inFlight=true;
      try{
        const r=await request(role,action,state.createdAt);
        if(!alive||ended)return;
        if(r.status===401){finish();return;}
        if(!r.ok)return;
        const next=await r.json();
        if(!alive||ended)return;
        if(next.createdAt!==state.createdAt){setLocked(true);location.reload();return;}
        state=next;deadline=Date.now()+Math.max(0,next.idleUntil-next.serverNow);
      }catch{}finally{inFlight=false;}
    }
    function mark(e){
      if(!e.isTrusted||document.hidden||ended)return;
      if(expired()){finish();return;}
      if(!state.remember && Date.now()-lastSent>=15000&&!inFlight){lastSent=Date.now();sync('activity');}
    }
    function hide(){
      if(!hiddenAt) {
        hiddenAt=Date.now();
        if(!state.remember&&!ended) awayRequest=request(role,'away',state.createdAt).catch(()=>{});
      }
      try{sessionStorage.setItem(persistKey,String(hiddenAt))}catch{}
    }
    function show(){
      if(expired()){finish();return;}
      const wasAway=hiddenAt>0;hiddenAt=0;try{sessionStorage.removeItem(persistKey)}catch{}
      if(wasAway&&!state.remember){
        Promise.resolve(awayRequest).then(()=>{if(alive&&!document.hidden)sync('activity')});
        awayRequest=null;
      }else sync('status');
    }
    function visibility(){if(document.hidden)hide();else show();}
    function pagehide(){hide();}
    function pageshow(e){if(e.persisted)show();}
    const events=['pointerdown','pointermove','keydown','touchstart','wheel'];
    events.forEach(e=>window.addEventListener(e,mark,{passive:true}));
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',pagehide);window.addEventListener('pageshow',pageshow);
    window.addEventListener('focus',show);
    if(document.hidden)hide();else show();
    const timer=setInterval(()=>{if(!ended&&expired())finish();},1000);
    // Status saja, tidak memperpanjang sesi. Poll chat/notifikasi pun tidak pernah memperpanjang sesi.
    const statusTimer=setInterval(()=>{if(!document.hidden&&!ended)sync('status')},60000);
    return()=>{alive=false;clearInterval(timer);clearInterval(statusTimer);events.forEach(e=>window.removeEventListener(e,mark));document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pagehide);window.removeEventListener('pageshow',pageshow);window.removeEventListener('focus',show);};
  },[role,initial?.createdAt,hasCookie]);
  return locked?<div className="security-screen" role="alert"><div className="box"><span className="security-symbol">↻</span><h2>Sesi berakhir</h2><p>Untuk keamanan akun, silakan masuk kembali.</p><a className="btn" href={isAdmin?'/admin/login':'/akun'}>Masuk kembali</a></div></div>:null;
}
