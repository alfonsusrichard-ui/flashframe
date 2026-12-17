import { NextResponse } from "next/server";
import { isAdmin, passwordOk, changePassword, COOKIE, clientIp } from "@/lib/adminAuth";
import { blocked, fail, clear } from "@/lib/redis";
export const runtime = "nodejs";
export async function PUT(req: Request) {
  const bad = (error: string, status: number) => NextResponse.json({error}, {status});
  if (!(await isAdmin(req))) return bad("Unauthorized",401);
  if (req.headers.get("origin") !== new URL(req.url).origin) return bad("Origin tidak valid",403);
  const b = await req.json().catch(()=>({}));
  const key = `ff:passwordfail:${clientIp(req)}`;
  if (await blocked(key,5)) return bad("Coba lagi dalam 15 menit.",429);
  if (typeof b.next !== "string" || b.next.length < 12 || b.next.length > 128 || b.next !== b.confirm) return bad("Password baru 12–128 karakter dan konfirmasi harus sama.",400);
  if (!(await passwordOk(String(b.current ?? "")))) { await fail(key,900); return bad("Password lama salah.",400); }
  try { await changePassword(b.next); await clear(key); } catch { return bad("Gagal menyimpan password.",503); }
  const res = NextResponse.json({ok:true});
  res.cookies.set(COOKIE,"",{httpOnly:true,sameSite:"strict",secure:process.env.NODE_ENV === "production",path:"/",maxAge:0});
  return res;
}
