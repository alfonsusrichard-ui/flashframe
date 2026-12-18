'use client';
import { useEffect, useMemo, useState } from 'react';
import { CountUp, Spark, AreaChart, Donut, HBars, HourBars, rp } from './Charts';
const PERIODS = [[7, '7 hari'], [30, '30 hari'], [90, '90 hari']];
const SC = { pending: ['Menunggu bayar', '#f5b301'], verifying: ['Perlu dicek', '#ff791f'], paid: ['Perlu dikirim', '#3b82f6'], done: ['Selesai', '#2fb344'], failed: ['Gagal', '#e03131'], expired: ['Kedaluwarsa', '#adb5bd'], cancelled: ['Dibatalkan', '#868e96'] };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const dkey = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const short = k => { const [, m, d] = k.split('-'); return `${+d} ${MON[+m - 1]}`; };
const delta = (cur, prev) => prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null;

export default function Stats({ products }) {
  const [days, setDays] = useState(30), [prod, setProd] = useState(''), [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {
    let off = false; setBusy(true); setErr('');
    fetch(`/api/admin/stats?days=${days}&product=${encodeURIComponent(prod)}`).then(r => r.ok ? r.json() : Promise.reject()).then(j => { if (!off) setD(j); })
      .catch(() => { if (!off) setErr('Gagal memuat statistik. Coba muat ulang halaman.'); }).finally(() => { if (!off) setBusy(false); });
    return () => { off = true; };
  }, [days, prod]);
  const keys = useMemo(() => Array.from({ length: days }, (_, k) => dkey(Date.now() - (days - 1 - k) * 864e5)), [days]);
  const meta = name => products.find(p => p.name === name) || { color: '#ff791f', letter: '•' };
  const v = useMemo(() => {
    if (!d) return null;
    const map = Object.fromEntries(d.daily.map(r => [r.d, r]));
    const series = keys.map(k => ({ label: short(k), value: map[k]?.rev || 0 }));
    const rev = d.daily.reduce((s, r) => s + r.rev, 0), paid = d.daily.reduce((s, r) => s + r.paid, 0), total = d.daily.reduce((s, r) => s + r.total, 0);
    const hours = Array(24).fill(0); d.hours.forEach(h => { hours[h.h] = h.n; });
    const svc = d.byProduct.map(p => { const m = {}; d.byProductDaily.filter(r => r.name === p.name).forEach(r => { m[r.d] = r.rev; }); return { ...p, spark: keys.map(k => m[k] || 0) }; });
    return { series, rev, paid, total, hours, svc };
  }, [d, keys]);
  const dl = (cur, prev) => { const x = delta(cur, prev); return x == null ? null : <em className={x >= 0 ? 'up' : 'down'}>{x >= 0 ? '▲' : '▼'} {Math.abs(x)}% vs periode lalu</em>; };
  return (<div className="stag">
    <div className="chips">{PERIODS.map(([n, l]) => <button key={n} className={'chip' + (days === n ? ' on' : '')} onClick={() => setDays(n)}>{l}</button>)}{busy && <span className="spin" />}</div>
    <div className="chips"><button className={'chip' + (prod === '' ? ' on' : '')} onClick={() => setProd('')}>Semua layanan</button>
      {products.map(p => <button key={p.id || p.name} className={'chip' + (prod === p.name ? ' on' : '')} onClick={() => setProd(prod === p.name ? '' : p.name)}><i style={{ background: p.color }}>{p.letter}</i>{p.name}</button>)}</div>
    {err && <div className="box">{err}</div>}
    {v && <>
      <div className="cards">
        <div className="card c4"><i className="ci">💰</i><small>Pendapatan</small><b><CountUp value={v.rev} prefix="Rp" /></b>{dl(v.rev, d.prev.rev) || <span>{days} hari terakhir</span>}</div>
        <div className="card c2"><i className="ci">🧾</i><small>Pesanan lunas</small><b><CountUp value={v.paid} /></b>{dl(v.paid, d.prev.paid) || <span>dari {v.total} pesanan dibuat</span>}</div>
        <div className="card c3"><i className="ci">🧮</i><small>Rata-rata per pesanan</small><b><CountUp value={v.paid ? Math.round(v.rev / v.paid) : 0} prefix="Rp" /></b><span>nilai transaksi</span></div>
        <div className="card c1"><i className="ci">🎯</i><small>Konversi bayar</small><b><CountUp value={v.total ? Math.round((v.paid / v.total) * 100) : 0} />%</b><span>pesanan dibuat yang lunas</span></div>
      </div>
      {v.total === 0 ? <div className="box" style={{ textAlign: 'center', padding: 36 }}><div style={{ fontSize: 40 }}>📭</div><b>Belum ada pesanan pada periode ini</b><p className="muted">Coba pilih rentang yang lebih panjang atau layanan lain.</p></div> : <>
        <div className="split">
          <div className="box cbox"><h4>Pendapatan per hari{prod ? ` · ${prod}` : ''}</h4><AreaChart data={v.series} /></div>
          <div className="box cbox"><h4>Status pesanan</h4><Donut center={v.total} items={d.status.map(s => ({ label: (SC[s.status] || [s.status])[0], value: s.n, color: (SC[s.status] || [0, '#aaa'])[1] }))} /></div>
        </div>
        <div className="box cbox"><h4>Performa per layanan <small className="muted">· klik untuk melihat detail satu layanan</small></h4>
          <div className="svc-grid">{v.svc.map(p => <button key={p.name} className={'svc' + (prod === p.name ? ' on' : '')} onClick={() => setProd(prod === p.name ? '' : p.name)}>
            <div className="svc-h"><i className="lg sm" style={{ background: meta(p.name).color }}>{meta(p.name).letter}</i><b>{p.name}</b></div>
            <div className="svc-n">{rp(p.rev)}</div><small>{p.paid} lunas · {p.total} dibuat · {p.total ? Math.round((p.paid / p.total) * 100) : 0}%</small>
            <Spark data={p.spark} w={220} h={44} color={meta(p.name).color} /></button>)}</div></div>
        <div className="split">
          <div className="box cbox"><h4>{prod ? 'Nominal / paket terlaris' : 'Paket terlaris'}</h4>{d.topPlans.length ? <HBars items={d.topPlans.map(t => ({ label: prod ? t.plan : `${t.product_name} · ${t.plan}`, value: t.rev, sub: `${t.paid} terjual`, color: 'linear-gradient(90deg,#ffb27a,#ff5f1f)' }))} /> : <p className="muted">Belum ada penjualan lunas.</p>}</div>
          <div className="box cbox"><h4>Jam pemesanan tersibuk</h4><HourBars hours={v.hours} /><p className="muted" style={{ margin: '8px 0 0' }}>Gunakan untuk menentukan jam cek mutasi dan jam online admin.</p></div>
        </div></>}
    </>}
  </div>);
}
