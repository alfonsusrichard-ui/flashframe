'use client';
import { useEffect, useId, useRef, useState } from 'react';
export const rp = n => 'Rp' + Math.round(n || 0).toLocaleString('id-ID');
export const compact = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.', ',') + 'jt' : n >= 1e3 ? Math.round(n / 1e3) + 'rb' : String(Math.round(n));
function niceMax(v) { const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }

// Angka yang menghitung naik dengan halus.
export function CountUp({ value, prefix = '', dur = 800 }) {
  const [v, setV] = useState(0), prev = useRef(0);
  useEffect(() => {
    const from = prev.current, t0 = performance.now(); let raf;
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); setV(Math.round(from + (value - from) * e)); if (k < 1) raf = requestAnimationFrame(step); else prev.current = value; };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [value, dur]);
  return <>{prefix}{v.toLocaleString('id-ID')}</>;
}

// Garis mini dengan area gradasi.
export function Spark({ data, w = 120, h = 36, color = '#ff791f', light = false }) {
  const id = useId().replace(/:/g, ''), n = data.length, max = Math.max(1, ...data), step = n > 1 ? w / (n - 1) : w;
  const pts = data.map((v, i) => [i * step, h - 5 - (v / max) * (h - 12)]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const stroke = light ? '#fff' : color;
  return (<svg viewBox={`0 0 ${w} ${h}`} width="100%" style={{ display: 'block', maxWidth: w }} aria-hidden>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={stroke} stopOpacity={light ? 0.35 : 0.3} /><stop offset="1" stopColor={stroke} stopOpacity="0" /></linearGradient></defs>
    {n > 1 && <path d={`${line} L${w} ${h} L0 ${h} Z`} fill={`url(#${id})`} className="fadein" />}
    <path d={line} fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" pathLength="1" className="draw" />
    {n > 0 && <circle cx={pts[n - 1][0]} cy={pts[n - 1][1]} r="3.2" fill={stroke} className="fadein" />}
  </svg>);
}

// Grafik area/garis dengan tooltip. data: [{ label, value, sub }]
export function AreaChart({ data, fmt = rp }) {
  const W = 640, H = 240, L = 48, R = 14, T = 16, B = 30, iw = W - L - R, ih = H - T - B, id = useId().replace(/:/g, ''), [hi, setHi] = useState(null);
  const n = data.length, nice = niceMax(Math.max(1, ...data.map(d => d.value)));
  const x = i => L + (n > 1 ? (i / (n - 1)) * iw : iw / 2), y = v => T + ih - (v / nice) * ih;
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`).join(' ');
  const every = Math.max(1, Math.ceil(n / 7)), cw = n > 1 ? iw / (n - 1) : iw;
  const tip = hi != null ? data[hi] : null, tx = hi != null ? Math.min(Math.max(x(hi) - 70, L), W - R - 140) : 0;
  return (<svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }} onMouseLeave={() => setHi(null)}>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff791f" stopOpacity=".38" /><stop offset="1" stopColor="#ff791f" stopOpacity="0" /></linearGradient></defs>
    {[0, .25, .5, .75, 1].map(f => <g key={f}><line x1={L} x2={W - R} y1={y(nice * f)} y2={y(nice * f)} stroke="#f1dccb" strokeDasharray={f ? '3 5' : ''} /><text x={L - 8} y={y(nice * f) + 4} textAnchor="end" fontSize="11" fill="#8a8a8a">{compact(nice * f)}</text></g>)}
    {data.map((d, i) => i % every === 0 && <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#8a8a8a">{d.label}</text>)}
    {n > 1 && <path d={`${line} L${x(n - 1)} ${T + ih} L${x(0)} ${T + ih} Z`} fill={`url(#${id})`} className="fadein" />}
    <path d={line} fill="none" stroke="#ff791f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength="1" className="draw" />
    {data.map((d, i) => <rect key={i} x={x(i) - cw / 2} y={T} width={Math.max(cw, 8)} height={ih} fill="transparent" onMouseEnter={() => setHi(i)} onTouchStart={() => setHi(i)} />)}
    {tip && <g pointerEvents="none"><line x1={x(hi)} x2={x(hi)} y1={T} y2={T + ih} stroke="#ff791f" strokeOpacity=".35" /><circle cx={x(hi)} cy={y(tip.value)} r="5" fill="#fff" stroke="#ff791f" strokeWidth="3" />
      <g transform={`translate(${tx},${Math.max(T, y(tip.value) - 62)})`}><rect width="140" height="48" rx="10" fill="#292929" /><text x="10" y="19" fontSize="11" fill="#ffd7bd">{tip.label}</text><text x="10" y="37" fontSize="13" fontWeight="700" fill="#fff">{fmt(tip.value)}</text></g></g>}
  </svg>);
}

// Donat. items: [{ label, value, color }]
export function Donut({ items, center }) {
  const R = 42, C = 2 * Math.PI * R, total = items.reduce((s, i) => s + i.value, 0); let acc = 0;
  return (<div className="donut"><svg viewBox="0 0 120 120" width="150" height="150"><circle cx="60" cy="60" r={R} fill="none" stroke="#f6e8dc" strokeWidth="16" />
    {total > 0 && items.map((it, k) => { const len = (it.value / total) * C, off = acc; acc += len; return <circle key={it.label} cx="60" cy="60" r={R} fill="none" stroke={it.color} strokeWidth="16" strokeDasharray={`${Math.max(0, len - 1.5)} ${C - Math.max(0, len - 1.5)}`} strokeDashoffset={-off} transform="rotate(-90 60 60)" className="seg" style={{ animationDelay: k * 90 + 'ms' }} />; })}
    <text x="60" y="58" textAnchor="middle" fontSize="20" fontWeight="800" fill="#292929">{center ?? total}</text><text x="60" y="73" textAnchor="middle" fontSize="9" fill="#8a8a8a">pesanan</text></svg>
    <ul className="donut-leg">{items.map(it => <li key={it.label}><i style={{ background: it.color }} />{it.label}<b>{it.value}</b></li>)}</ul></div>);
}

// Batang horizontal. items: [{ label, value, sub, color }]
export function HBars({ items, fmt = rp }) {
  const [on, setOn] = useState(false); useEffect(() => { const t = setTimeout(() => setOn(true), 60); return () => clearTimeout(t); }, []);
  const max = Math.max(1, ...items.map(i => i.value));
  return <div className="hb">{items.map((it, k) => <div key={it.label + k} className="hb-row"><div className="hb-top"><span>{it.label}</span><b>{fmt(it.value)}</b></div><div className="hb-track"><div className="hb-bar" style={{ width: on ? Math.max(2, (it.value / max) * 100) + '%' : '0%', transitionDelay: k * 60 + 'ms', background: it.color }} /></div>{it.sub && <small>{it.sub}</small>}</div>)}</div>;
}

// 24 batang untuk pola jam pemesanan. hours: array 24 angka.
export function HourBars({ hours }) {
  const max = Math.max(1, ...hours), top = hours.indexOf(Math.max(...hours));
  return (<div><div className="hr">{hours.map((n, h) => <div key={h} className={'hr-col' + (h === top && n > 0 ? ' top' : '')} title={`${String(h).padStart(2, '0')}.00 · ${n} pesanan`}><div className="hr-bar" style={{ height: Math.max(3, (n / max) * 100) + '%', animationDelay: h * 25 + 'ms' }} /></div>)}</div>
    <div className="hr-x">{[0, 3, 6, 9, 12, 15, 18, 21].map(h => <span key={h}>{String(h).padStart(2, '0')}</span>)}</div></div>);
}
