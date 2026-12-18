import Brand from '@/components/Brand';
export default function Maintenance({ msg, wa }) {
  return (<div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--cr)', padding: 24, textAlign: 'center' }}>
    <div className="box" style={{ maxWidth: 480 }}>
      <div className="logo" style={{ fontSize: 26 }}><Brand/></div>
      <div style={{ fontSize: 56, margin: '12px 0' }}>🛠️</div>
      <h1 style={{ fontSize: 30 }}>We are <span>maintenance</span></h1>
      <p style={{ color: 'var(--mut)' }}>{msg || 'Kami sedang melakukan perbaikan dan peningkatan sistem. Mohon kembali beberapa saat lagi.'}</p>
      {wa ? <a className="btn" href={`https://wa.me/${wa}`} target="_blank" rel="noopener">Hubungi via WhatsApp</a> : null}
    </div></div>);
}
