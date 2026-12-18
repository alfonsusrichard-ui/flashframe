'use client';
import {useEffect,useState} from 'react';
export default function MotionSettings(){
 const [enabled,setEnabled]=useState(true);
 useEffect(()=>{const sync=()=>setEnabled(document.documentElement.dataset.motion!=='off');sync();window.addEventListener('alf-motion',sync);return()=>window.removeEventListener('alf-motion',sync)},[]);
 function change(e){const on=e.target.checked;document.documentElement.dataset.motion=on?'on':'off';try{localStorage.setItem('alf-motion',on?'on':'off')}catch{}setEnabled(on);window.dispatchEvent(new Event('alf-motion'));}
 return <div className="box motion-settings"><label className="motion-label"><span><b>Animasi antarmuka</b><small>Matikan untuk pengalaman lebih ringan. Pengaturan Reduce Motion perangkat tetap dihormati.</small></span><input type="checkbox" role="switch" checked={enabled} onChange={change}/></label></div>;
}
