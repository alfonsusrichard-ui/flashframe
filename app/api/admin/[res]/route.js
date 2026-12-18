import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { normalizeRules } from '@/lib/loyalty';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { notifyAdminDetail } from '@/lib/notify';
import { sendMail, mailLayout, mailOrder } from '@/lib/mail';
export async function POST(req, { params }) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const b = await req.json(), r = params.res;
  try {
    if (r === 'promos') {
      if (b.action === 'delete') { await sql`delete from promos where id=${+b.id}`; return NextResponse.json({ ok: true }); }
      const x = b.promo, dt = v => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null);
      const code = String(x.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 30);
      if (code.length < 3) return NextResponse.json({ error: 'Kode minimal 3 karakter (huruf atau angka).' }, { status: 400 });
      const kind = x.kind === 'fixed' ? 'fixed' : 'percent', value = Math.max(0, Math.round(+x.value || 0));
      if (kind === 'percent' && value > 90) return NextResponse.json({ error: 'Diskon persen maksimal 90.' }, { status: 400 });
      const min = Math.max(0, Math.round(+x.min_amount || 0)), maxu = (x.max_uses === '' || x.max_uses == null) ? null : Math.max(1, parseInt(x.max_uses, 10) || 1);
      try {
        if (x.id) { await sql`update promos set member_only=${!!x.member_only},code=${code},kind=${kind},value=${value},min_amount=${min},max_uses=${maxu},starts_at=${dt(x.starts_at)},ends_at=${dt(x.ends_at)},active=${!!x.active} where id=${+x.id}`; return NextResponse.json({ ok: true, id: +x.id }); }
        const [n] = await sql`insert into promos(member_only,code,kind,value,min_amount,max_uses,starts_at,ends_at,active) values(${!!x.member_only},${code},${kind},${value},${min},${maxu},${dt(x.starts_at)},${dt(x.ends_at)},${!!x.active}) returning id`;
        return NextResponse.json({ ok: true, id: n.id });
      } catch (e) { return NextResponse.json({ error: String(e.code) === '23505' ? 'Kode itu sudah dipakai.' : e.message }, { status: 400 }); }
    }
    if (r === 'reviews') {
      if (b.action === 'delete') await sql`delete from reviews where id=${+b.id}`;
      else await sql`update reviews set approved=${!!b.approved} where id=${+b.id}`;
      return NextResponse.json({ ok: true });
    }
    if (r === 'mailtest') {
      const to = String(b.to || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return NextResponse.json({ error: 'Alamat email tidak valid.' }, { status: 400 });
      const t = await sendMail({ to, subject: 'Tes email AlfonStore', html: mailLayout('Tes email berhasil', '<p>Email otomatis AlfonStore sudah berfungsi.</p>') });
      return t.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: t.error }, { status: 400 });
    }
    if (r === 'users') {
      const temp = crypto.randomBytes(9).toString('base64url');
      await sql`update users set pass_hash=${bcrypt.hashSync(temp, 10)} where id=${+b.id}`;
      return NextResponse.json({ ok: true, temp });
    }
    if (r === 'notifytest') {
      const t = await notifyAdminDetail('✅ Tes notifikasi AlfonStore berhasil. Kamu akan menerima kabar pesanan di sini.');
      return t.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: t.error }, { status: 400 });
    }
    if (r === 'upload') {
      const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.dataUrl || ''));
      if (!m || m[2].length > 2500000) return NextResponse.json({ error: 'Gambar tidak valid atau terlalu besar (maks sekitar 1,8 MB).' }, { status: 400 });
      const [n] = await sql`insert into media(mime,data) values(${m[1]},${m[2]}) returning id`;
      return NextResponse.json({ ok: true, id: n.id });
    }
    if (r === 'banners') {
      if (b.action === 'delete') { await sql`delete from banners where id=${+b.id}`; return NextResponse.json({ ok: true }); }
      const x = b.banner, dt = v => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null), img = x.image_id ? +x.image_id : null;
      const title = String(x.title || '').slice(0, 120), sub = String(x.subtitle || '').slice(0, 200), l = String(x.link || '').trim().slice(0, 300), link = /^(https?:\/\/|#)/.test(l) ? l : '';
      if (x.id) { await sql`update banners set title=${title},subtitle=${sub},link=${link},image_id=${img},starts_at=${dt(x.starts_at)},ends_at=${dt(x.ends_at)},active=${!!x.active} where id=${+x.id}`; return NextResponse.json({ ok: true, id: +x.id }); }
      const [n] = await sql`insert into banners(title,subtitle,link,image_id,starts_at,ends_at,active) values(${title},${sub},${link},${img},${dt(x.starts_at)},${dt(x.ends_at)},${!!x.active}) returning id`;
      return NextResponse.json({ ok: true, id: n.id });
    }
    if (r === 'products') {
      if (b.action === 'delete') await sql`delete from products where id=${+b.id}`;
      else { const p = b.product, plans = (p.plans || []).slice(0, 300).map(x => ({ d: String(x.d), p: Math.max(0, Math.round(+x.p || 0)) }));
        const stock = (p.stock === '' || p.stock == null) ? null : Math.max(0, parseInt(p.stock, 10) || 0);
        const kind = p.kind === 'topup' ? 'topup' : 'app', fields = (Array.isArray(p.extra_fields) ? p.extra_fields : []).map(s => String(s).trim().slice(0, 30)).filter(Boolean).slice(0, 4);
        if (p.id) await sql`update products set name=${p.name},badge=${p.badge},color=${p.color},letter=${p.letter},available=${!!p.available},description=${p.description},features=${sql.json(p.features)},activation=${p.activation},plans=${sql.json(plans)},stock=${stock},need_email=${!!p.need_email},kind=${kind},extra_fields=${sql.json(fields)} where id=${+p.id}`;
        else { const [n] = await sql`insert into products(name,badge,color,letter,available,description,features,activation,plans,stock,need_email,kind,extra_fields,sort) values(${p.name},${p.badge},${p.color},${p.letter},${!!p.available},${p.description},${sql.json(p.features)},${p.activation},${sql.json(plans)},${stock},${!!p.need_email},${kind},${sql.json(fields)},99) returning id`; return NextResponse.json({ ok: true, id: n.id }); } }
    } else if (r === 'testimonials') {
      if (b.action === 'delete') await sql`delete from testimonials where id=${+b.id}`;
      else { const t = b.item; await sql`insert into testimonials(name,product,rating,text) values(${t.name},${t.product},${Math.min(5, Math.max(1, +t.rating || 5))},${t.text})`; }
    } else if (r === 'orders') {
      if (b.action === 'delete') { const [o] = await sql`delete from orders where id=${b.id} and not loyalty_eligible returning id`; if (!o) return NextResponse.json({error:'Pesanan member tidak boleh dihapus agar riwayat poin tetap utuh.'},{status:400}); }
      else {
        if (!['pending', 'verifying', 'paid', 'done', 'failed', 'expired', 'cancelled'].includes(b.status)) return NextResponse.json({ error: 'status tidak valid' }, { status: 400 });
        const [o] = await sql`select * from orders where id=${b.id}`;
        const lunas = s => s === 'paid' || s === 'done';
        await sql`update orders set status=${b.status}, paid_at=${lunas(b.status) ? new Date() : null} where id=${b.id}`;
        if (o && o.product_id && !lunas(o.status) && lunas(b.status)) await sql`update products set stock=stock-1 where id=${o.product_id} and stock is not null and stock>0`;
        if (o && o.status !== b.status && (b.status === 'paid' || b.status === 'done')) await mailOrder(b.status, o, new URL(req.url).origin);
      }
    } else if (r === 'settings') {
      if (b.key === 'loyalty') { try { b.value = normalizeRules(b.value); } catch(e) { return NextResponse.json({error:e.message},{status:400}); } }
      if (!['loyalty','banner', 'wa', 'pay', 'logo', 'favicon', 'tawk', 'paymode', 'bank', 'qrisimg', 'payexp', 'paynote', 'maintenance', 'legal_terms', 'legal_privacy', 'legal_refund'].includes(b.key)) return NextResponse.json({ error: 'bad key' }, { status: 400 });
      if (['logo','favicon'].includes(b.key)) {const ids=b.key==='favicon'?[b.value?.id,b.value?.large]:[b.value?.id];if(ids.some(v=>v!=null)&&!ids.every(v=>Number.isSafeInteger(Number(v))&&Number(v)>0))return NextResponse.json({error:'ID gambar tidak valid'},{status:400});for(const id of ids.filter(v=>v!=null)){const [m]=await sql`select id from media where id=${Number(id)} and mime='image/png'`;if(!m)return NextResponse.json({error:'Gambar tidak ditemukan'},{status:400});}}
      if (b.key.startsWith('legal_') && (typeof b.value !== 'string' || b.value.length > 20000)) return NextResponse.json({ error: 'Teks terlalu panjang.' }, { status: 400 });
      await sql`insert into settings(key,value) values(${b.key},${sql.json(b.value)}) on conflict(key) do update set value=excluded.value`;
    } else return NextResponse.json({ error: 'not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}
