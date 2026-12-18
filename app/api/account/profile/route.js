import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { currentUserId } from '@/lib/user';
export async function POST(req) {
 const uid=await currentUserId().catch(()=>null);
 if(!uid) return NextResponse.json({error:'Silakan masuk.'},{status:401});
 const b=await req.json().catch(()=>({}));
 const name=String(b.name||'').trim(), username=String(b.username||'').trim().toLowerCase(), wa=String(b.wa||'').replace(/\D/g,''), avatar=String(b.avatar||'');
 if(name.length<2||name.length>60||(username&&!/^[a-z0-9_]{3,24}$/.test(username))||(wa&&!/^\d{9,16}$/.test(wa))||(avatar&&(avatar.length>400100||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatar)))) return NextResponse.json({error:'Data profil tidak valid.'},{status:400});
 try { await sql`update users set name=${name},username=${username||null},wa=${wa},avatar=${avatar||null} where id=${uid}`; return NextResponse.json({ok:true}); } catch(e) {return NextResponse.json({error:e.code==='23505'?'Username sudah digunakan.':'Gagal menyimpan profil.'},{status:400});}
}
