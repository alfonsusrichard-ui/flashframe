/** Browser-only helpers used by the admin page to prepare a Canva design. */

/** Turns every pixel close to `key` (e.g. #ff00ff) transparent. Pass "" to skip. */
export function chromaKey(img: HTMLImageElement, key: string, tol: number): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(img, 0, 0);
  if (!key) return c;
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  const kr = parseInt(key.slice(1, 3), 16), kg = parseInt(key.slice(3, 5), 16), kb = parseInt(key.slice(5, 7), 16);
  for (let i = 0; i < p.length; i += 4) { const dr = p[i] - kr, dg = p[i + 1] - kg, db = p[i + 2] - kb; if (Math.sqrt(dr * dr + dg * dg + db * db) <= tol) p[i + 3] = 0; }
  x.putImageData(d, 0, 0); return c;
}

/** Downscales so the upload stays small. */
export function fit(c: HTMLCanvasElement, maxW = 1800): HTMLCanvasElement {
  if (c.width <= maxW) return c;
  const o = document.createElement("canvas"); o.width = maxW; o.height = Math.round((c.height * maxW) / c.width);
  o.getContext("2d")!.drawImage(c, 0, 0, o.width, o.height); return o;
}

/** Finds the transparent windows: returns [x, y, w, h] as fractions (0..1), ordered top to bottom, then left to right. */
export function detectSlots(c: HTMLCanvasElement): number[][] {
  const s = Math.min(1, 800 / Math.max(c.width, c.height)), w = Math.max(1, Math.round(c.width * s)), h = Math.max(1, Math.round(c.height * s));
  const t = document.createElement("canvas"); t.width = w; t.height = h;
  const g = t.getContext("2d", { willReadFrequently: true })!; g.drawImage(c, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, mask = new Uint8Array(w * h), seen = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = px[i * 4 + 3] < 40 ? 1 : 0;
  type R = { x0: number; y0: number; x1: number; y1: number; area: number; edge: boolean };
  const out: R[] = [], stack: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || seen[i]) continue;
    const r: R = { x0: w, y0: h, x1: 0, y1: 0, area: 0, edge: false };
    stack.push(i); seen[i] = 1;
    while (stack.length) {
      const j = stack.pop()!, jx = j % w, jy = (j - jx) / w;
      r.area++; if (jx < r.x0) r.x0 = jx; if (jx > r.x1) r.x1 = jx; if (jy < r.y0) r.y0 = jy; if (jy > r.y1) r.y1 = jy;
      if (jx === 0 || jy === 0 || jx === w - 1 || jy === h - 1) r.edge = true;
      for (const n of [jx > 0 ? j - 1 : -1, jx < w - 1 ? j + 1 : -1, jy > 0 ? j - w : -1, jy < h - 1 ? j + w : -1]) if (n >= 0 && mask[n] && !seen[n]) { seen[n] = 1; stack.push(n); }
    }
    out.push(r);
  }
  const min = w * h * 0.01;
  return out.filter((r) => !r.edge && r.area >= min)
    .sort((a, b) => { const ay = (a.y0 + a.y1) / 2, by = (b.y0 + b.y1) / 2; return Math.abs(ay - by) < Math.min(a.y1 - a.y0, b.y1 - b.y0) * 0.5 ? a.x0 - b.x0 : ay - by; })
    .map((r) => [r.x0 / w, r.y0 / h, (r.x1 - r.x0 + 1) / w, (r.y1 - r.y0 + 1) / h]);
}
