'use client';
import {useEffect,useState} from 'react';
import MotionSettings from './MotionSettings';
import AppPreferences from './AppPreferences';
import InstallApp from './InstallApp';
export default function Preferences({openPanel}){
 const [theme,setTheme]=useState('light');
 useEffect(()=>{const sync=()=>setTheme(document.documentElement.dataset.preference||'light');sync();window.addEventListener('alf-theme',sync);return()=>window.removeEventListener('alf-theme',sync)},[]);
 function change(v){window.alfTheme?.(v);setTheme(v)}
 return <div id="pengaturan" className="pref-stack"><div className="box"><small>PERSONALISASI</small><h3>Tema tampilan</h3><p>Sesuaikan warna Alfonstore dengan kenyamananmu.</p><div className="pref-options" role="group" aria-label="Tema tampilan">{[['light','Terang'],['dark','Gelap'],['system','Sistem']].map(([v,l])=><button key={v} type="button" className={'btn s '+(theme===v?'':'o')} aria-pressed={theme===v} onClick={()=>change(v)}>{l}</button>)}</div></div><MotionSettings/><AppPreferences/>{openPanel&&<div className="box"><small>AKUN & KEAMANAN</small><button className="pref-link" onClick={()=>openPanel('profile')}>Informasi pribadi <span>›</span></button><button className="pref-link" onClick={()=>openPanel('security')}>Ubah password <span>›</span></button></div>}<div className="box"><small>APLIKASI & INFORMASI</small><InstallApp/><a className="pref-link" href="/kebijakan/syarat-ketentuan">Syarat dan ketentuan <span>›</span></a><a className="pref-link" href="/kebijakan/kebijakan-privasi">Kebijakan privasi <span>›</span></a><a className="pref-link" href="/kebijakan/pengembalian">Kebijakan pengembalian <span>›</span></a><p className="pref-version">Alfonstore · Versi 12.7</p><small>Tema dan animasi tersimpan pada browser ini.</small></div></div>
}
