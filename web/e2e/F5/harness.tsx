// Study tier: PLUMBING
//
// The page the F5 browser tests draw charts on. The chart is not part of the app's bundle until
// F3 puts it in the star panel, so the tests bundle it with Vite's own API (`lightcurve.spec.ts`)
// and run this entry in a plain page: a title, then each curve's name with its chart under it,
// the way the star panel will show them. The three real fixture curves are loaded through the
// real data adapter from this site; the others are SYNTHETIC test curves, made here by a fixed
// formula and labelled as such on the page, so the charts can be looked at for a clean
// periodic curve, a noisy one, a single deep dip, and the most points the file may hold.
// Not shipped.
import { createRoot } from "react-dom/client";
import { LightCurveChart } from "../../src/components/lightcurve";
import { FIXTURES_BASE, fetchSource, loadLightCurveIndex } from "../../src/lib/data";
import { drawDots, extentOf, loadLightCurve, makeScales, type Clock, type LightCurve } from "../../src/lib/lightcurve";
import "./harness.css";

export type Card = { name: string; note: string; curve: LightCurve };

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** Synthetic curves: 24 days, deterministic. The word "synthetic" is on the page for each. */
export type Kind = "periodic" | "noisy" | "single-dip" | "one-point-dip" | "most-points" | "all-missing";
function synthetic(kind: Kind): LightCurve {
  const n = kind === "most-points" ? 2000 : 1500;
  const next = lcg(kind.length * 7919);
  const time = new Float32Array(n);
  const flux = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = (i * 24) / n;
    time[i] = t;
    const noise = (next() - 0.5) * (kind === "noisy" || kind === "most-points" ? 0.04 : 0.004);
    flux[i] = 1 + noise;
    if (kind === "periodic") flux[i] = 1 + 0.03 * Math.sin((2 * Math.PI * t) / 2.7) + noise;
    if (kind === "single-dip" && i >= 900 && i < 906) flux[i] = 0.55 + 0.1 * Math.abs(i - 902.5) / 3;
    if (kind === "one-point-dip" && i === 700) flux[i] = 0.4;
    if (kind === "all-missing") flux[i] = Number.NaN;
  }
  return { ticId: 1, sector: 1, cadenceS: 120, n, time, flux };
}

type Options = { clock?: Clock; still?: boolean; sweepSeconds?: number };
function Cards({ cards, options }: { cards: Card[]; options: Options }) {
  return (
    <main className="f5">
      <h1 className="f5__title">Light curves</h1>
      <ul className="f5__list">
        {cards.map(({ name, note, curve }) => (
          <li className="f5__card" key={name}>
            <h2 className="f5__name">{name}</h2>
            <p className="f5__note">{note}</p>
            <LightCurveChart name={name} curve={curve} {...options} />
          </li>
        ))}
      </ul>
    </main>
  );
}

const api = {
  async fixture(tic: number): Promise<LightCurve> {
    const source = fetchSource(FIXTURES_BASE);
    const entry = (await loadLightCurveIndex(source)).byTic.get(tic)?.[0];
    if (entry === undefined) throw new Error(`no light curve for TIC ${tic}`);
    return loadLightCurve(source, entry);
  },
  synthetic,
  show(cards: Card[], options: Options = {}): void {
    createRoot(document.getElementById("root") as HTMLElement).render(<Cards cards={cards} options={options} />);
  },
  /** Milliseconds for one full redraw (clear and every dot) at the chart's size, best of five batches of `runs`. */
  timeDraw(curve: LightCurve, width: number, height: number, runs: number): number {
    const extent = extentOf(curve);
    if (extent === null) throw new Error("no usable point");
    const scales = makeScales(extent, width, height);
    const dpr = window.devicePixelRatio || 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const once = () => {
      ctx.clearRect(0, 0, width, height);
      drawDots(ctx, curve, scales, "rgb(237, 235, 230)");
    };
    for (let i = 0; i < 20; i++) once();
    let best = Infinity;
    for (let b = 0; b < 5; b++) {
      const t0 = performance.now();
      for (let i = 0; i < runs; i++) once();
      best = Math.min(best, (performance.now() - t0) / runs);
    }
    return best;
  },
  /** The scales of chart number `index`, from its measured size. */
  scalesOf(index: number, curve: LightCurve) {
    const box = document.querySelectorAll<HTMLElement>(".lc__chart")[index] as HTMLElement;
    const r = box.getBoundingClientRect();
    return makeScales(extentOf(curve) as NonNullable<ReturnType<typeof extentOf>>, r.width, r.height);
  },
  /** The greatest alpha (0 to 255) on the canvas of chart `index` inside a rectangle given in chart CSS pixels. */
  alphaIn(index: number, x0: number, y0: number, x1: number, y1: number): number {
    const c = document.querySelectorAll<HTMLCanvasElement>(".lc__dots")[index] as HTMLCanvasElement;
    const dpr = c.width / c.getBoundingClientRect().width;
    const w = Math.max(1, Math.round((x1 - x0) * dpr));
    const h = Math.max(1, Math.round((y1 - y0) * dpr));
    const data = (c.getContext("2d") as CanvasRenderingContext2D).getImageData(Math.round(x0 * dpr), Math.round(y0 * dpr), w, h).data;
    let max = 0;
    for (let i = 3; i < data.length; i += 4) max = Math.max(max, data[i] as number);
    return max;
  },
  /** The greatest alpha around the dot of point `i` (a 1 px margin each side of the 2 px square). */
  alphaAtPoint(index: number, curve: LightCurve, i: number): number {
    const s = api.scalesOf(index, curve);
    const x = s.x(curve.time[i] as number);
    const y = s.y(curve.flux[i] as number);
    return api.alphaIn(index, x - 1, y - 1, x + 1, y + 1);
  },
  /** The greatest alpha anywhere in the plot between two days (inside, 3 px from each end). */
  alphaBetweenDays(index: number, curve: LightCurve, fromDay: number, toDay: number): number {
    const s = api.scalesOf(index, curve);
    return api.alphaIn(index, s.x(fromDay) + 3, 0, s.x(toDay) - 3, s.height);
  },
};
export type F5Api = typeof api;
(window as unknown as { F5: F5Api }).F5 = api;
