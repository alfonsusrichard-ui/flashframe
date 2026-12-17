import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/adminAuth";
import { redis } from "@/lib/redis";
import { normalizePro, type History } from "@/lib/pro";
import { put } from "@vercel/blob";
import { randomUUID } from "crypto";
export const runtime = "nodejs";
const reply=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(req:Request){if(!await isAdmin(req))return reply({error:"Unauthorized"},401);if(!redis)return reply({error:"Redis belum terhubung"},503);try{return reply({pro:normalizePro(await redis.get("ff:pro")),rows:await redis.lrange<History>("ff:history",0,199),prints:Number(await redis.get("ff:prints")||0)});}catch{return reply({error:"Gagal membaca Redis"},503);}}
export async function PUT(req:Request){if(!await isAdmin(req))return reply({error:"Unauthorized"},401);if(!redis)return reply({error:"Redis belum terhubung"},503);try{const p=normalizePro(await req.json());for(const k of ["logo","brandLogo","watermark","background"] as const){if(p[k].startsWith("data:")){const buf=Buffer.from(p[k].split(",")[1],"base64");if(buf.length>500000||!buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return reply({error:"PNG tidak valid"},400);p[k]=(await put(`branding/${randomUUID()}.png`,buf,{access:"public",contentType:"image/png",addRandomSuffix:false})).url;}}await redis.set("ff:pro",p);return reply({pro:p});}catch{return reply({error:"Gagal menyimpan pengaturan"},503);}}
