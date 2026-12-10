import { useRef } from "react";

/*
  A curve for StepTuner: how far each amount goes from the background toward
  the end, as a fraction of the L* between them. It's a cubic Bézier from
  (0, 0) to (1, 1) with two handles, like CSS's cubic-bezier(), so dragging a
  handle reshapes every step at once.
*/

/** The two handles: [x1, y1, x2, y2], each 0–1. */
export type Curve = [number, number, number, number];

/** Straight: equal L* steps. */
export const straight: Curve = [1 / 3, 1 / 3, 2 / 3, 2 / 3];

const bezier = (a: number, b: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;

/** The curve's height at `x` (0–1). */
export function curveAt([x1, y1, x2, y2]: Curve, x: number): number {
  // With both handles' x in 0–1, x(t) only rises, so bisection finds t
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) {
    const t = (lo + hi) / 2;
    if (bezier(x1, x2, t) < x) lo = t;
    else hi = t;
  }
  return bezier(y1, y2, (lo + hi) / 2);
}

/** The curve closest to `fractions` (0–1 at each of `xs`), searched on a grid. */
export function fitCurve(xs: number[], fractions: number[]): Curve {
  const grid = Array.from({ length: 9 }, (_, i) => i / 8);
  let best = straight, error = Infinity;
  const tryCurve = (curve: Curve) => {
    const e = xs.reduce((sum, x, i) => sum + (curveAt(curve, x) - fractions[i]) ** 2, 0);
    if (e < error) [best, error] = [curve, e];
  };
  // The first handle stays on the left and the second on the right, so they don't sit on top of each other
  for (const x1 of grid.filter((x) => x <= 0.5))
    for (const x2 of grid.filter((x) => x >= 0.5))
      for (const y1 of grid) for (const y2 of grid) tryCurve([x1, y1, x2, y2]);
  // Then refine around the best
  for (const step of [0.04, 0.02, 0.01, 0.005])
    for (let pass = 0; pass < 2; pass++)
      for (let i = 0; i < 4; i++)
        for (const by of [-step, step]) {
          const next = [...best] as Curve;
          next[i] = Math.min(i === 0 ? 0.5 : 1, Math.max(i === 2 ? 0.5 : 0, next[i] + by));
          tryCurve(next);
        }
  return best;
}

const size = 100;
const toSvg = (x: number, y: number) => [x * size, (1 - y) * size] as const;

/**
 * Draws `curve` with draggable handles, `dots` (the row's steps as set, which
 * can stray from the curve after dragging a swatch) and a dashed `reference`
 * (the theme's spacing).
 */
export function CurveEditor({
  curve,
  dots,
  reference,
  onChange,
}: {
  curve: Curve;
  dots: [number, number][];
  reference: [number, number][];
  onChange: (curve: Curve) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef<0 | 1 | null>(null);
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const move = (handle: 0 | 1, x: number, y: number) => {
    const next = [...curve] as Curve;
    next[handle * 2] = clamp(x);
    next[handle * 2 + 1] = clamp(y);
    onChange(next);
  };
  const path = Array.from({ length: 41 }, (_, i) => toSvg(i / 40, curveAt(curve, i / 40)).join(" "));
  const handles = [
    { from: toSvg(0, 0), at: toSvg(curve[0], curve[1]) },
    { from: toSvg(1, 1), at: toSvg(curve[2], curve[3]) },
  ];
  return (
    <svg
      ref={svg}
      viewBox="-8 -8 116 116"
      className="h-[16em] w-[16em] shrink-0 touch-none overflow-visible"
      role="group"
      aria-label="Spacing curve"
      onPointerMove={(event) => {
        if (dragging.current === null || !svg.current) return;
        const box = svg.current.getBoundingClientRect();
        // The viewBox is 116 wide with 8 of padding on each side
        const x = ((event.clientX - box.left) / box.width) * 116 - 8;
        const y = ((event.clientY - box.top) / box.height) * 116 - 8;
        move(dragging.current, x / size, 1 - y / size);
      }}
      onPointerUp={() => (dragging.current = null)}
      onPointerCancel={() => (dragging.current = null)}
    >
      <rect x={0} y={0} width={size} height={size} fill="none" stroke="currentColor" strokeOpacity={0.2} strokeWidth={0.5} />
      {[0.25, 0.5, 0.75].map((v) => (
        <g key={v} stroke="currentColor" strokeOpacity={0.08} strokeWidth={0.5}>
          <line x1={v * size} y1={0} x2={v * size} y2={size} />
          <line x1={0} y1={v * size} x2={size} y2={v * size} />
        </g>
      ))}
      <polyline
        points={reference.map(([x, y]) => toSvg(x, y).join(" ")).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.35}
        strokeWidth={0.6}
        strokeDasharray="2 2"
      />
      <polyline points={path.join(" ")} fill="none" stroke="currentColor" strokeWidth={1} />
      {dots.map(([x, y], i) => {
        const [cx, cy] = toSvg(x, y);
        return <circle key={i} cx={cx} cy={cy} r={1.4} fill="currentColor" />;
      })}
      {handles.map(({ from, at }, i) => (
        <g key={i}>
          <line x1={from[0]} y1={from[1]} x2={at[0]} y2={at[1]} stroke="currentColor" strokeOpacity={0.5} strokeWidth={0.5} />
          <circle
            role="slider"
            tabIndex={0}
            aria-label={`Handle ${i + 1}`}
            aria-valuetext={`x ${curve[i * 2].toFixed(2)}, y ${curve[i * 2 + 1].toFixed(2)}`}
            cx={at[0]}
            cy={at[1]}
            r={3.5}
            fill="currentColor"
            fillOpacity={0.25}
            stroke="currentColor"
            strokeWidth={0.8}
            className="cursor-grab outline-none focus-visible:stroke-[1.6]"
            onPointerDown={(event) => {
              event.currentTarget.ownerSVGElement?.setPointerCapture(event.pointerId);
              dragging.current = i as 0 | 1;
            }}
            onKeyDown={(event) => {
              const by = event.shiftKey ? 0.002 : 0.01;
              const [dx, dy] = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, by], ArrowDown: [0, -by] }[event.key] ?? [];
              if (dx === undefined) return;
              event.preventDefault();
              move(i as 0 | 1, curve[i * 2] + dx, curve[i * 2 + 1] + dy);
            }}
          />
        </g>
      ))}
    </svg>
  );
}
