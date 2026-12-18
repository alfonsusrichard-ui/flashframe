import Script from 'next/script';
import './globals.css';
import { cookies } from 'next/headers';
import { readSession, publicSession } from '@/lib/session';
import { COOKIE, USER_COOKIE } from '@/lib/jwt';
import SessionGuard from '@/components/SessionGuard';
import { Poppins } from 'next/font/google';
const f = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'] });
import {branding,iconUrl} from "@/lib/branding";
import {BrandProvider} from "@/components/Brand";
const baseMetadata = { metadataBase: new URL('https://alfonstore.web.id'), manifest:'/api/branding/manifest/customer', openGraph:{title:'AlfonStore',description:'Produk digital dan aplikasi premium',type:'website'}, title: 'AlfonStore – Digital Products & Premium Apps', description: 'Aplikasi premium dengan harga bersahabat.' };
const prod = process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION === 'true';
export async function generateMetadata(){const b=await branding();return {...baseMetadata,icons:{icon:iconUrl(b.favicon,192),apple:iconUrl(b.favicon,192)}};}
export default async function RootLayout({ children }) {
 const jar=cookies();
 const hasAdmin=!!jar.get(COOKIE)?.value,hasUser=!!jar.get(USER_COOKIE)?.value;
 const [b,admin,user]=await Promise.all([branding(),hasAdmin?readSession('admin'):null,hasUser?readSession('user'):null]);
  return (<html lang="id" suppressHydrationWarning><body className={f.className}><Script src="/theme.js" strategy="beforeInteractive" /><Script src="/data-saver.js" strategy="beforeInteractive" /><Script src="/motion.js" strategy="beforeInteractive" /><Script src="/install-app.js" strategy="beforeInteractive" /><BrandProvider logo={b.logo}>{children}</BrandProvider><SessionGuard admin={publicSession(admin)} user={publicSession(user)} hasAdmin={hasAdmin} hasUser={hasUser}/><Script src="/register-sw.js" strategy="afterInteractive" />
    <Script src={`https://app.${prod ? '' : 'sandbox.'}midtrans.com/snap/snap.js`} data-client-key={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY} strategy="afterInteractive" />
  </body></html>);
}
