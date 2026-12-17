import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/adminAuth";
import { getStats } from "@/lib/redis";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!(await isAdmin(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const d = Number(new URL(req.url).searchParams.get("days"));
  const s = await getStats(d === 90 ? 90 : d === 30 ? 30 : 7);
  return NextResponse.json(s ? { connected: true, ...s } : { connected: false }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(req:Request){
  if(!await isAdmin(req))return NextResponse.json({error:"Unauthorized"},{status:401});
  if(req.headers.get("origin")!==new URL(req.url).origin)return NextResponse.json({error:"Origin tidak valid"},{status:403});
  const {redis,blocked,fail,clear}=await import("@/lib/redis");
  const {passwordOk,clientIp}=await import("@/lib/adminAuth");
  if(!redis)return NextResponse.json({error:"Redis belum terhubung"},{status:503});
  const b=await req.json().catch(()=>({}));const key=`ff:resetfail:${clientIp(req)}`;
  if(await blocked(key,5))return NextResponse.json({error:"Coba lagi dalam 15 menit"},{status:429});
  if(b.confirm!==true||typeof b.password!=="string"||!await passwordOk(b.password)){await fail(key,900);return NextResponse.json({error:"Password atau konfirmasi salah"},{status:400});}
  let cursor=0;const keys=new Set<string>();
  do{const result=await redis.scan(cursor,{match:"ff:day:*",count:200});cursor=Number(result[0]);for(const k of result[1])if(/^ff:day:\d{4}-\d{2}-\d{2}$/.test(k))keys.add(k);}while(cursor!==0);
  await redis.del("ff:tpl","ff:prints",...keys);await clear(key);
  return NextResponse.json({ok:true});
}
