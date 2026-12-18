import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { randomUUID } from 'node:crypto';
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server';
import { sql } from '@/lib/db';
import { readSession, startSession, adminPrincipal, userPrincipal, sameOrigin } from '@/lib/session';
import { passkeyConfig, userHandle, handleString, checkPassword } from '@/lib/passkey';
import { clientKey, blocked, fail } from '@/lib/ratelimit';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(data,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
const cookieName=(role,purpose)=>'alf_pk_'+role+'_'+purpose;
const opts={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/api/security/passkey'};
const cancel=(res,role,purpose)=>{res.cookies.set(cookieName(role,purpose),'',{...opts,maxAge:0});return res;};
async function issue(role,purpose,options,session,remember) {
  const id=randomUUID();
  await sql`delete from auth_challenges where expires_at<=now()`;
  const previous=cookies().get(cookieName(role,purpose))?.value;
  if(previous && /^[0-9a-f-]{36}$/i.test(previous)) await sql`delete from auth_challenges where id=${previous} and role=${role} and purpose=${purpose}`;
  await sql`insert into auth_challenges(id,role,purpose,principal,session_id,challenge,remember)
    values(${id},${role},${purpose},${session?.principal||null},${session?.id||null},${options.challenge},${remember===true && role==='user'})`;
  const res=reply({options});
  res.cookies.set(cookieName(role,purpose),id,{...opts,maxAge:120});
  return res;
}
async function consume(role,purpose) {
  const id=cookies().get(cookieName(role,purpose))?.value;
  if(!id||!(/^[0-9a-f-]{36}$/i.test(id))) return null;
  const [c]=await sql`delete from auth_challenges where id=${id} and role=${role} and purpose=${purpose} and expires_at>now() returning *`;
  return c||null;
}
export async function POST(req) {
  if(!sameOrigin(req)) return reply({error:'Permintaan tidak valid.'},403);
  const b=await req.json().catch(()=>({})), {role,action}=b;
  if(!['admin','user'].includes(role)) return reply({error:'Permintaan tidak valid.'},400);
  try {
    if(action==='list') {
      const session=await readSession(role);
      if(!session) return reply({error:'Sesi berakhir.'},401);
      const keys=await sql`select credential_id as id,label,created_at,last_used_at from auth_passkeys where principal=${session.principal} and role=${role} order by created_at desc`;
      return reply({keys});
    }
    const {origin,rpID,rpName}=passkeyConfig();
    if(req.headers.get('origin')!==origin) return reply({error:'Passkey hanya tersedia di domain resmi yang dikonfigurasi.'},403);
    if(action==='login-options'||action==='login-verify') {
      const rate='passkey-login:'+role+':'+clientKey(req);
      if(await blocked(rate,30,15)) return reply({error:'Terlalu banyak percobaan. Coba lagi nanti.'},429);
      await fail(rate);
      if(action==='login-options') {
        const options=await generateAuthenticationOptions({rpID,userVerification:'required',timeout:60000,allowCredentials:[]});
        return await issue(role,'login',options,null,b.remember);
      }
      const challenge=await consume(role,'login');
      if(!challenge) return cancel(reply({error:'Permintaan passkey kedaluwarsa. Coba lagi.'},400),role,'login');
      try {
        const res=reply({ok:true});
        await sql.begin(async tx=>{
          if(typeof b.response?.id!=='string'||b.response.id.length>2048) throw Error('credential');
          const [candidate]=await tx`select user_id from auth_passkeys where credential_id=${b.response.id} and role=${role}`;
          if(!candidate) throw Error('credential');
          if (role==='user') {
            const [u]=await tx`select id from users where id=${candidate.user_id} for update`;
            if(!u) throw Error('credential');
          }
          const [key]=await tx`select * from auth_passkeys where credential_id=${b.response.id} and role=${role} for update`;
          if(!key || (role==='admin' ? key.principal!==adminPrincipal() : key.principal!==userPrincipal(key.user_id))) throw Error('credential');
          if (b.response.response?.userHandle!==handleString(key.principal)) throw Error('handle');
          const verification=await verifyAuthenticationResponse({response:b.response,expectedChallenge:challenge.challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true,
            credential:{id:key.credential_id,publicKey:new Uint8Array(Buffer.from(key.public_key,'base64url')),counter:Number(key.counter),transports:key.transports}});
          if(!verification.verified) throw Error('verification');
          await tx`update auth_passkeys set counter=${verification.authenticationInfo.newCounter},last_used_at=now() where credential_id=${key.credential_id}`;
          await startSession(res,role,key.user_id,challenge.remember,tx);
        });
        return cancel(res,role,'login');
      } catch {return cancel(reply({error:'Passkey tidak dapat diverifikasi. Gunakan password atau coba lagi.'},401),role,'login');}
    }
    if(!['register-options','register-verify','delete'].includes(action)) return reply({error:'Permintaan tidak valid.'},400);
    const session=await readSession(role);
    if(!session) return reply({error:'Sesi berakhir. Masuk kembali.'},401);
    if(action==='register-options'||action==='delete') {
      const rate='passkey-manage:'+session.principal+':'+clientKey(req);
      if(await blocked(rate,8,15)) return reply({error:'Terlalu banyak percobaan. Coba lagi nanti.'},429);
      await fail(rate);
      if(!await checkPassword(session,b.password)) return reply({error:'Password akun tidak sesuai.'},401);
      if(action==='delete') {
        await sql`delete from auth_passkeys where credential_id=${String(b.id||'')} and principal=${session.principal} and role=${role}`;
        return reply({ok:true});
      }
      const keys=await sql`select credential_id,transports from auth_passkeys where principal=${session.principal} and role=${role}`;
      if(keys.length>=10) return reply({error:'Maksimal 10 passkey per akun.'},400);
      let name='Admin Alfonstore';
      if(role==='user') {const [u]=await sql`select email from users where id=${session.user_id}`;if(!u)return reply({error:'Akun tidak ditemukan.'},401);name=u.email;}
      const options=await generateRegistrationOptions({rpName,rpID,userID:userHandle(session.principal),userName:name,userDisplayName:name,timeout:60000,
        attestationType:'none',excludeCredentials:keys.map(k=>({id:k.credential_id,transports:k.transports})),
        authenticatorSelection:{residentKey:'required',userVerification:'required'},supportedAlgorithmIDs:[-7,-257]});
      return await issue(role,'register',options,session,false);
    }
    const challenge=await consume(role,'register');
    if(!challenge||challenge.session_id!==session.id||challenge.principal!==session.principal) return cancel(reply({error:'Permintaan passkey kedaluwarsa. Coba lagi.'},400),role,'register');
    try {
      const verification=await verifyRegistrationResponse({response:b.response,expectedChallenge:challenge.challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true,supportedAlgorithmIDs:[-7,-257]});
      if(!verification.verified) throw Error('verification');
      const key=verification.registrationInfo.credential;
      const label=String(b.label||'Passkey').trim().slice(0,60)||'Passkey';
      const transports=Array.isArray(key.transports)?key.transports.filter(t=>['usb','nfc','ble','internal','hybrid','smart-card'].includes(t)):[];
      await sql.begin(async tx=>{
        if(role==='user') {const [u]=await tx`select id from users where id=${session.user_id} for update`;if(!u)throw Error('user');}
        const [alive]=await tx`select id from auth_sessions where id=${session.id} and principal=${session.principal} and expires_at>now() and idle_expires_at>now() for update`;
        if(!alive)throw Error('session');
        const [{count}]=await tx`select count(*)::int as count from auth_passkeys where principal=${session.principal}`;
        if(count>=10)throw Error('limit');
        await tx`insert into auth_passkeys(credential_id,principal,role,user_id,public_key,counter,transports,label)
          values(${key.id},${session.principal},${role},${session.user_id},${Buffer.from(key.publicKey).toString('base64url')},${key.counter},${tx.json(transports)},${label})`;
      });
      return cancel(reply({ok:true}),role,'register');
    }catch{return cancel(reply({error:'Passkey tidak dapat didaftarkan. Coba lagi.'},400),role,'register');}
  }catch(e){console.error('Passkey operation failed:',e?.code||e?.name);return reply({error:'Layanan passkey belum tersedia. Gunakan password.'},503);}
}
