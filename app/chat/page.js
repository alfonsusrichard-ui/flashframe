import { currentUserId } from '@/lib/user';
import NativeChat from '@/components/NativeChat';
export const dynamic='force-dynamic';
export const metadata={title:'Chat – Alfonstore',robots:{index:false,follow:false}};
export default async function Page(){return await currentUserId()?<NativeChat/>:<main className="w" style={{paddingTop:40}}><h1>Alfonstore Support</h1><p>Masuk untuk memulai percakapan dengan admin.</p><a className="btn" href="/akun">Masuk / Daftar</a> <a href="/">Kembali ke toko</a></main>;}
