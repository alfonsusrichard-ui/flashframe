import type { CSSProperties } from "react";

/** Light falling-snow overlay (pure CSS). Rendered by the root layout only for themes with snow. */
export default function Snow() {
  const flakes = Array.from({ length: 34 }, (_, i) => {
    const r = (n: number) => ((i * 9301 + n * 49297) % 233280) / 233280;
    return { x: r(1) * 100, s: 3 + r(2) * 5, o: 0.35 + r(3) * 0.5, d: 9 + r(4) * 12, dl: -r(5) * 20, dx: (r(6) - 0.5) * 80 };
  });
  return (
    <div className="ff-snow" aria-hidden="true">
      {flakes.map((f, i) => <i key={i} style={{ "--x": `${f.x}%`, "--s": `${f.s}px`, "--o": f.o, "--d": `${f.d}s`, "--dl": `${f.dl}s`, "--dx": `${f.dx}px` } as CSSProperties} />)}
    </div>
  );
}
