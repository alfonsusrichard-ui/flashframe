import { FIL, Opts } from "./render";

/** A template made in Canva: a PNG with transparent photo windows, plus window positions (fractions 0..1). */
export type ExtTpl = { id: string; name: string; w: number; h: number; slots: number[][] };

const cache = new Map<string, Promise<HTMLImageElement>>();
export function loadExtImage(t: ExtTpl): Promise<HTMLImageElement> {
  let p = cache.get(t.id);
  if (!p) {
    p = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => { cache.delete(t.id); rej(new Error("Gagal memuat template")); }; im.src = `/api/templates/${t.id}/image`; });
    cache.set(t.id, p);
  }
  return p;
}

export function renderExt(c: HTMLCanvasElement, sc: number, photos: HTMLCanvasElement[], o: Opts, t: ExtTpl, img: HTMLImageElement, adjustments: Record<number,{zoom:number;x:number;y:number;rotate:number}> = {}) {
  const W = 720, H = Math.round((W * t.h) / t.w);
  c.width = Math.round(W * sc); c.height = Math.round(H * sc);
  const x = c.getContext("2d")!; x.setTransform(sc, 0, 0, sc, 0, 0); x.fillStyle = "#ffffff"; x.fillRect(0, 0, W, H);
  const filt = `brightness(${o.br}%) contrast(${o.co}%) saturate(${o.sa}%) ${FIL[o.filter] || ""}`, e = 1.5;
  t.slots.forEach(([fx, fy, fw, fh], i) => {
    const px = fx * W - e, py = fy * H - e, pw = fw * W + 2 * e, ph = fh * H + 2 * e, p = photos[i];
    x.save(); x.beginPath(); x.rect(px, py, pw, ph); x.clip();
    if (p) {
      const a=adjustments[i] || {zoom:1,x:0,y:0,rotate:0}, turn=a.rotate%180!==0;
      const tw=turn?p.height:p.width, th=turn?p.width:p.height;
      const r=Math.max(pw/tw,ph/th)*a.zoom, w=p.width*r,h=p.height*r;
      x.save(); x.translate(px+pw/2+a.x*Math.max(0,tw*r-pw)/2,py+ph/2+a.y*Math.max(0,th*r-ph)/2); x.rotate(a.rotate*Math.PI/180); x.filter=filt; x.drawImage(p,-w/2,-h/2,w,h); x.restore();
      if (o.wa) { x.globalCompositeOperation = "overlay"; x.fillStyle = o.wa > 0 ? `rgba(255,140,40,${(o.wa / 100) * 0.45})` : `rgba(60,140,255,${(-o.wa / 100) * 0.45})`; x.fillRect(px, py, pw, ph); x.globalCompositeOperation = "source-over"; }
    } else { x.fillStyle = "#d4d4d8"; x.fillRect(px, py, pw, ph); }
    x.restore();
  });
  x.drawImage(img, 0, 0, W, H); // the Canva design sits on top of the photos
}
