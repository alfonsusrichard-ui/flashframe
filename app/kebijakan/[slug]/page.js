import Brand from '@/components/Brand';
import { notFound } from 'next/navigation';
import { LEGAL, getLegalText } from '@/lib/legal';
export const dynamic = 'force-dynamic';
export function generateMetadata({ params }) { const L = LEGAL[params.slug]; return { title: (L ? L.title : 'Halaman') + ' – AlfonStore' }; }
function parse(text) {
  const out = []; let list = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('- ')) { if (!list) { list = { t: 'ul', items: [] }; out.push(list); } list.items.push(line.slice(2)); continue; }
    list = null;
    if (line.startsWith('## ')) out.push({ t: 'h', v: line.slice(3) });
    else if (line.trim()) out.push({ t: 'p', v: line });
  }
  return out;
}
export default async function Page({ params }) {
  const L = LEGAL[params.slug]; if (!L) notFound();
  const blocks = parse(await getLegalText(params.slug));
  return (<div style={{ minHeight: '100vh' }}>
    <div className="w" style={{ padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 12 }}><a className="logo" href="/"><Brand/></a><a className="btn o s" style={{ marginLeft: 'auto' }} href="/">← Kembali ke toko</a></div>
    <div className="w" style={{ maxWidth: 760, paddingBottom: 60 }}><div className="box" style={{ lineHeight: 1.7 }}>
      <h1 style={{ fontSize: 28, margin: '0 0 12px' }}>{L.title}</h1>
      {blocks.map((b, i) => b.t === 'h' ? <h3 key={i} style={{ margin: '18px 0 4px' }}>{b.v}</h3> : b.t === 'ul' ? <ul key={i} style={{ margin: '4px 0', paddingLeft: 20 }}>{b.items.map((x, j) => <li key={j}>{x}</li>)}</ul> : <p key={i} style={{ margin: '6px 0' }}>{b.v}</p>)}
    </div></div></div>);
}
