import {branding,iconUrl} from "@/lib/branding";
const baseMetadata={manifest:'/api/branding/manifest/admin',applicationName:'Alfonstore Admin',appleWebApp:{capable:true,title:'Alfonstore Admin',statusBarStyle:'black-translucent'},icons:{icon:'/admin-icon-192.png',apple:'/admin-icon-192.png'},robots:{index:false,follow:false}};
export async function generateMetadata(){const b=await branding();return {...baseMetadata,icons:{icon:iconUrl(b.favicon,192,true),apple:iconUrl(b.favicon,192,true)}};}
export const viewport={themeColor:'#202124'};
export default function AdminLayout({children}){return children;}
