'use client';
import {useEffect,useState} from 'react';
const icons=['M3 10l9-7 9 7v11h-6v-7H9v7H3z','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M5 3h14v18l-3-2-4 2-4-2-3 2z M8 8h8 M8 12h8','M12 21 4 13C-2 5 8 1 12 8c4-7 14-3 8 5z','M20 21v-2a8 8 0 0 0-16 0v2 M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8'];
export default function BottomNav({active='home',onCatalog,onFavorites,onOrders,hidden=false}){
 const [hash,setHash]=useState('');useEffect(()=>{const sync=()=>setHash(location.hash);sync();window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync)},[]);
 const items=[['home','Beranda','/'],['catalog','Produk','/#katalog',onCatalog],['orders','Pesanan','/akun#pesanan',onOrders],['favorites','Favorit','/?wishlist=1#katalog',onFavorites],['account','Akun','/akun']];
 const current=active==='home'&&['#katalog','#topup'].includes(hash)?'catalog':active;
 if(hidden)return null;
 return <nav className="alf-bottom" aria-label="Navigasi bawah">{items.map(([key,label,href,action],i)=><a key={key} href={href} aria-current={current===key?'page':undefined} onClick={action?e=>{e.preventDefault();action()}:undefined}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[i]}/></svg><span>{label}</span></a>)}</nav>
}
