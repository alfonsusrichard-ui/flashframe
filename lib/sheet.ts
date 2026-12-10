import { render, Opts } from "./render";
import { renderExt, ExtTpl } from "./renderExt";

type Ext = { t: ExtTpl; img: HTMLImageElement } | null;

/**
 * 4R sheet (4 x 6 in, ratio 2:3): two strips of 4 photos side by side. Cut down the middle for two 2 x 6 strips.
 * Each strip has its own template settings (o1/e1 left, o2/e2 right); when o2/e2 are omitted both strips match.
 */
export function renderSheet(c: HTMLCanvasElement, sc: number, photos: HTMLCanvasElement[], o1: Opts, e1: Ext, o2: Opts = o1, e2: Ext = e1) {
  const parts = ([[o1, e1, photos.slice(0, 4)], [o2, e2, photos.slice(4, 8)]] as [Opts, Ext, HTMLCanvasElement[]][]).map(([o, ext, p]) => {
    const k = document.createElement("canvas");
    if (ext) renderExt(k, sc, p, o, ext.t, ext.img); else render(k, sc, p, { ...o, or: "v" }, 3);
    return k;
  });
  const cw = Math.max(parts[0].width, parts[1].width), H = Math.round(cw * 3);
  c.width = cw * 2; c.height = H;
  const x = c.getContext("2d")!; x.fillStyle = "#ffffff"; x.fillRect(0, 0, c.width, H);
  parts.forEach((k, i) => { const s = Math.min(cw / k.width, H / k.height), w = k.width * s, h = k.height * s; x.drawImage(k, i * cw + (cw - w) / 2, (H - h) / 2, w, h); });
  // small tick marks at the top and bottom edge show where to cut
  const t = Math.max(2, Math.round(cw / 350));
  x.fillStyle = "#9ca3af"; x.fillRect(cw - t / 2, 0, t, t * 6); x.fillRect(cw - t / 2, H - t * 6, t, t * 6);
}
