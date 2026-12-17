import { NextResponse } from "next/server";
import { currentSession,listSessions,revokeSession,touchSession } from "@/lib/adminAuth";
export const runtime="nodejs";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(req:Request){const row=await currentSession(req);if(!row)return reply({error:"Unauthorized"},401);await touchSession(row);return reply({rows:(await listSessions()).map(({version,...r})=>({...r,current:r.id===row.id}))});}
export async function DELETE(req:Request){const row=await currentSession(req);if(!row)return reply({error:"Unauthorized"},401);if(req.headers.get("origin")!==new URL(req.url).origin)return reply({error:"Origin tidak valid"},403);const b=await req.json().catch(()=>({}));if(b.all===true){for(const r of await listSessions())if(r.id!==row.id)await revokeSession(r.id);}else if(typeof b.id==="string"&&/^[a-f0-9]{64}$/.test(b.id)&&b.id!==row.id){await revokeSession(b.id);}else return reply({error:"Sesi tidak valid"},400);return reply({ok:true});}
