// Study tier: PLUMBING
//
// The light curve chart on the page: dots on a small canvas, the axes and their words as SVG,
// a gold playhead that moves by a CSS transform only, the source line under it, and a text
// alternative. The decisions are in `lib/lightcurve` (the scales, the one-dot-per-point rule,
// the words); this file measures the box, draws, and runs the playhead. The playhead reads a
// `Clock` (F9's shared clock when it exists, our own until then) and does not move at all
// under `prefers-reduced-motion` or when `still` is set (F9's "Hold still"): it is not shown.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  describeCurve, drawDots, extentOf, localClock, makeScales, playheadFraction, shortLabel, sourceLine,
  type Clock, type LightCurve, type Scales,
} from "../../lib/lightcurve";
import "./lightcurve.css";

export type LightCurveChartProps = {
  /** The star's name, for the words. */
  name: string;
  curve: LightCurve;
  /** The shared clock. Defaults to a clock of our own. */
  clock?: Clock;
  /** Seconds the playhead takes to cross the curve (default 24). */
  sweepSeconds?: number;
  /** True to hold the playhead still (hidden). Defaults to the visitor's `prefers-reduced-motion`. */
  still?: boolean;
};

const REDUCED = "(prefers-reduced-motion: reduce)";
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof matchMedia === "function" && matchMedia(REDUCED).matches);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const q = matchMedia(REDUCED);
    const on = () => setReduced(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return reduced;
}

export function LightCurveChart({ name, curve, clock = localClock, sweepSeconds = 24, still }: LightCurveChartProps) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const held = still ?? reducedMotion;

  const extent = useMemo(() => extentOf(curve), [curve]);
  const words = useMemo(() => ({ alt: describeCurve(name, curve), label: shortLabel(name, curve), source: sourceLine(curve) }), [name, curve]);

  // The box's size comes from the style sheet (424 by 96, 350 by 96 and 288 by 88 in the design).
  useEffect(() => {
    const el = box.current;
    if (el === null) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize((old) => (old !== null && old.w === r.width && old.h === r.height ? old : { w: r.width, h: r.height }));
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [extent === null]);

  const scales: Scales | null = useMemo(() => {
    if (size === null || extent === null) return null;
    try {
      return makeScales(extent, size.w, size.h);
    } catch {
      return null; // a box too small to hold the margins: draw nothing rather than something wrong
    }
  }, [size, extent]);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (c === null || c === undefined || !ctx || scales === null) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(scales.width * dpr);
    c.height = Math.round(scales.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, scales.width, scales.height);
    const drawn = drawDots(ctx, curve, scales, getComputedStyle(c).color);
    box.current?.setAttribute("data-dots", String(drawn));
  }, [scales, curve]);

  // The playhead: its place is a pure function of the shared clock; it moves by `transform` only.
  useEffect(() => {
    const el = head.current;
    if (el === null || scales === null || held) return;
    const width = scales.plot.x1 - scales.plot.x0;
    let frame = 0;
    const place = () => {
      el.style.transform = `translateX(${scales.plot.x0 + playheadFraction(clock.now(), sweepSeconds) * width}px)`;
      frame = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [scales, held, clock, sweepSeconds]);

  if (extent === null) {
    return (
      <figure className="lc lc--empty">
        <p className="lc__empty">{words.alt}</p>
      </figure>
    );
  }
  return (
    <figure className="lc">
      <div className="lc__chart" ref={box} role="img" aria-label={words.label} aria-describedby={`${id}-words`}>
        <canvas className="lc__dots" ref={canvas} />
        {scales !== null ? (
          <svg className="lc__axes" width={scales.width} height={scales.height} viewBox={`0 0 ${scales.width} ${scales.height}`} aria-hidden="true">
            {scales.yTicks.map((t) => (
              <g key={t.label}>
                <line className={t.value === 1 ? "lc__grid lc__grid--usual" : "lc__grid"} x1={scales.plot.x0} x2={scales.plot.x1} y1={scales.y(t.value)} y2={scales.y(t.value)} />
                <text className="lc__label lc__label--y" x={scales.plot.x0 - 8} y={scales.y(t.value) + 4}>
                  {t.label}
                </text>
              </g>
            ))}
            <line className="lc__axis" x1={scales.plot.x0} x2={scales.plot.x1} y1={scales.plot.y1} y2={scales.plot.y1} />
            {scales.xTicks.map((t) => (
              <g key={t.label}>
                <line className="lc__axis" x1={scales.x(t.value)} x2={scales.x(t.value)} y1={scales.plot.y1} y2={scales.plot.y1 + 4} />
                <text className="lc__label lc__label--x" x={scales.x(t.value)} y={scales.plot.y1 + 16}>
                  {t.label}
                </text>
              </g>
            ))}
          </svg>
        ) : null}
        {scales !== null && !held ? (
          <div className="lc__playhead" ref={head} aria-hidden="true" />
        ) : null}
        <p className="visually-hidden" id={`${id}-words`}>
          {words.alt}
        </p>
      </div>
      <figcaption className="lc__source">
        <span>{words.source}</span> <span>Days since the first measurement run along the bottom. Brightness, as a percentage of its usual, runs up the side.</span>
      </figcaption>
    </figure>
  );
}
