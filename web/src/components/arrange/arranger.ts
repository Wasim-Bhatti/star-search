// Study tier: SUPPORTING
//
// The arranger: what the map does when a visitor picks an arrangement. It loads the columns the
// chart needs, works out every star's place on it, hands the places to the map, and then moves
// the stars there over 800 ms. It tells the bar and the chart what is happening through a small
// state object, and holds nothing of its own that is drawn.
//
// Approach and trade-offs:
//   Around us and a chart glide on the graphics card: the chart's positions are uploaded once
//   and a single number, the blend, runs from 0 to 1, so the JavaScript per frame is one call and
//   does not grow with the number of stars. The card always starts from Around us, so two charts
//   cannot glide into each other that way. Between charts the arranger instead writes the stars'
//   half-way positions into one array every frame and uploads it (a loop and one upload that do
//   grow with the stars; measured in `e2e/F6`). The alternative, gliding home to Around us and out
//   again, would take 1.6 seconds and show a map the visitor did not ask for. A choice made
//   while a glide is running waits for it to land and only the latest is kept: starting from a
//   half-way state would need the map's positions at that instant on the JavaScript side, which
//   is the work the card is there to avoid. Under "reduce motion" the arrangement changes at
//   once, with no frame requested. A chart is laid out again when the map changes size, and only
//   the chart on show, so a resize costs one pass over the stars.
//
// Cost: choosing a chart is O(n) once (place every star), plus O(n) per frame for a glide from
// one chart to another and O(1) per frame otherwise; a resize is O(n). Space: two arrays of 2n
// floats and one of n bytes for each chart, and one scratch array of 2n floats.
import {
  GLIDE_MS, chartAxes, ease, estimatedMarks, familyOf, lerpPositions, placeColourAndBrightness, placeLightChanges,
  placeRegionLabels, plotFor, progress, type ArrangementId, type ChartAxes, type ChartId, type ColourCounts,
  type LightCounts, type PlacedLabel, type Plot, type Point, type RegionLabel, type Size,
} from "../../lib/arrange";
import type { Catalogue, LightFeatures } from "../../lib/data";
import { plainMessage } from "../../lib/data";
import type { MapHandle } from "../map";

/** The part of the catalogue the arranger reads. The real `Catalogue` fits. */
export type ArrangeStars = Pick<Catalogue, "rows" | "column" | "loadColumns" | "label" | "rowOfTic"> & {
  readonly derived: Pick<Catalogue["derived"], "distClass">;
};
/** The part of the running map the arranger drives. The real `MapHandle` fits. */
export type ArrangeHandle = Pick<MapHandle, "setTargetPositions" | "setBlend"> & {
  readonly camera: { readonly viewport: Size; readonly layout: { readonly cx: number; readonly cy: number } };
};
export type ArrangeControls = { readonly handle: ArrangeHandle | null };

/** The clock, the frame loop, the motion setting and the light-curve numbers: swapped for fakes in tests. */
export type Deps = {
  now(): number;
  frame(callback: (time: number) => void): number;
  cancel(id: number): void;
  reducedMotion(): boolean;
  loadFeatures(): Promise<LightFeatures>;
};

export type Phase = "idle" | "loading" | "moving";

/** What a chart shows: its rectangle, its labels, and the counts it says out loud. */
export type ChartView = {
  readonly kind: ChartId;
  readonly size: Size;
  readonly plot: Plot;
  readonly axes: ChartAxes;
  readonly counts: ColourCounts | LightCounts;
  /** Stars on the chart whose temperature is only an estimate (Colour and brightness). */
  readonly estimated: number;
  /** Where to draw a "+", in pixels from the map's top left, two numbers per star. */
  readonly marks: Float32Array;
  /** Names of groups of stars, in pixels from the chart's top left (How light changes). */
  readonly regions: readonly PlacedLabel[];
};

export type ArrangeState = {
  /** What the visitor last asked for: the bar shows this one pressed. */
  readonly selected: ArrangementId;
  /** What the map is showing: it changes when a glide lands. */
  readonly shown: ArrangementId;
  readonly phase: Phase;
  /** The chart for `selected`, or null for Around us. */
  readonly view: ChartView | null;
  /** A plain sentence if the last choice could not be made, else null. */
  readonly error: string | null;
};

export type Arranger = {
  state(): ArrangeState;
  subscribe(listener: () => void): () => void;
  choose(id: ArrangementId): void;
  /** The map changed size: lay the chart out again. */
  resized(): void;
  destroy(): void;
};

type Entry = {
  readonly positions: Float32Array;
  readonly shown: Uint8Array;
  readonly view: ChartView;
  readonly key: string;
};

const LETTER_PX = 7;

export function defaultDeps(loadFeatures: () => Promise<LightFeatures>): Deps {
  return {
    now: () => performance.now(),
    frame: (cb) => requestAnimationFrame(cb),
    cancel: (id) => cancelAnimationFrame(id),
    reducedMotion: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    loadFeatures,
  };
}

export function createArranger(stars: ArrangeStars, controls: ArrangeControls, deps: Deps): Arranger {
  let state: ArrangeState = { selected: "around", shown: "around", phase: "idle", view: null, error: null };
  const listeners = new Set<() => void>();
  const set = (next: Partial<ArrangeState>) => {
    state = { ...state, ...next };
    for (const l of [...listeners]) l();
  };

  const entries: Partial<Record<ChartId, Entry>> = {};
  const loading: Partial<Record<ChartId, Promise<void>>> = {};
  let lightInput: { periodD: Float32Array; amplitude: Float32Array } | null = null;
  const scratch = new Float32Array(stars.rows * 2);
  let queued: ArrangementId | null = null;
  let frameId = 0;
  let resizeFrame = 0;
  let resizeWaiting = false;
  let alive = true;

  // ---- loading ----------------------------------------------------------------------------
  function ensure(chart: ChartId): Promise<void> {
    loading[chart] ??=
      chart === "colour"
        ? stars.loadColumns(["abs_mag", "teff_is_estimate"])
        : stars.loadColumns(["has_light_curve", "tic_id", "vsx_type"]).then(async () => {
            const features = await deps.loadFeatures();
            const periodD = new Float32Array(stars.rows).fill(NaN);
            const amplitude = new Float32Array(stars.rows).fill(NaN);
            for (const [tic, f] of features.byTic) {
              const row = stars.rowOfTic(tic);
              if (row === undefined) continue;
              periodD[row] = f.periodD ?? NaN;
              amplitude[row] = f.amplitude ?? NaN;
            }
            lightInput = { periodD, amplitude };
          });
    const p = loading[chart] as Promise<void>;
    p.catch(() => {
      delete loading[chart]; // a failed load can be tried again
    });
    return p;
  }

  // ---- laying a chart out -----------------------------------------------------------------
  function layout(handle: ArrangeHandle): { size: Size; plot: Plot; middle: Point; key: string } {
    const size = handle.camera.viewport;
    const middle = { x: handle.camera.layout.cx, y: handle.camera.layout.cy };
    return { size, plot: plotFor(size), middle, key: `${size.width}x${size.height}@${middle.x},${middle.y}` };
  }

  /** The chart's entry for the map's current size, worked out again if the size changed. */
  function entryFor(chart: ChartId, handle: ArrangeHandle): Entry {
    const { size, plot, middle, key } = layout(handle);
    const old = entries[chart];
    if (old !== undefined && old.key === key) return old;
    const positions = old?.positions ?? new Float32Array(stars.rows * 2);
    const shown = old?.shown ?? new Uint8Array(stars.rows);
    let counts: ColourCounts | LightCounts;
    let marks: Float32Array = new Float32Array(0);
    let estimated = 0;
    const regions: RegionLabel[] = [];
    if (chart === "colour") {
      counts = placeColourAndBrightness(
        { teffK: stars.column("teff_k"), absMag: stars.column("abs_mag"), distClass: stars.derived.distClass },
        plot, middle, positions, shown,
      );
      marks = estimatedMarks(shown, stars.column("teff_is_estimate"), positions, middle);
      estimated = marks.length / 2;
    } else {
      const input = lightInput as { periodD: Float32Array; amplitude: Float32Array };
      counts = placeLightChanges({ ...input, hasCurve: stars.column("has_light_curve") }, plot, middle, positions, shown);
      regions.push(...regionsOf(shown, positions, plot, middle));
    }
    const view: ChartView = {
      kind: chart, size, plot, axes: chartAxes(chart, plot), counts, estimated, marks,
      regions: placeRegionLabels(regions, plot, LETTER_PX),
    };
    const entry = { positions, shown, view, key };
    entries[chart] = entry;
    return entry;
  }

  /** One label per family of variable star: where the middle of its stars is on the chart. */
  function regionsOf(shown: Uint8Array, positions: Float32Array, plot: Plot, middle: Point): RegionLabel[] {
    const groups = new Map<string, { xs: number[]; ys: number[] }>();
    for (let i = 0; i < shown.length; i++) {
      if (shown[i] === 0) continue;
      const name = familyOf(stars.label("vsx_type", i));
      if (name === null) continue;
      let g = groups.get(name);
      if (g === undefined) groups.set(name, (g = { xs: [], ys: [] }));
      g.xs.push((positions[2 * i] + middle.x - plot.left) / plot.width);
      g.ys.push((positions[2 * i + 1] + middle.y - plot.top) / plot.height);
    }
    const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
    return [...groups].map(([name, g]) => ({ name, count: g.xs.length, x: median(g.xs), y: median(g.ys) }));
  }

  // ---- moving -----------------------------------------------------------------------------
  function finish(to: ArrangementId): void {
    frameId = 0;
    set({ shown: to, phase: "idle" });
    if (resizeWaiting) laySettledChartOutAgain();
    if (queued !== null) {
      const next = queued;
      queued = null;
      if (next !== to) go(next);
      else set({ selected: to });
    }
  }

  function glide(from: ArrangementId, to: ArrangementId, handle: ArrangeHandle): void {
    const fromChart = from === "around" ? null : (entries[from as ChartId] as Entry);
    const toChart = to === "around" ? null : entryFor(to as ChartId, handle);
    // What is uploaded before the first frame, and what each frame does.
    let frameAt: (e: number) => void;
    if (toChart !== null && fromChart === null) {
      handle.setTargetPositions(toChart.positions);
      frameAt = (e) => handle.setBlend(e);
    } else if (toChart === null) {
      frameAt = (e) => handle.setBlend(1 - e);
    } else {
      const a = (fromChart as Entry).positions;
      frameAt = (e) => {
        if (e >= 1) handle.setTargetPositions(toChart.positions);
        else {
          lerpPositions(a, toChart.positions, e, scratch);
          handle.setTargetPositions(scratch);
        }
        handle.setBlend(1);
      };
    }
    if (deps.reducedMotion()) {
      frameAt(1);
      finish(to);
      return;
    }
    const start = deps.now();
    const tick = (time: number) => {
      frameId = 0;
      if (!alive) return;
      const p = progress(time - start, GLIDE_MS);
      frameAt(ease(p));
      if (p < 1) frameId = deps.frame(tick);
      else finish(to);
    };
    frameId = deps.frame(tick);
  }

  function go(to: ArrangementId): void {
    const handle = controls.handle;
    if (!alive || handle === null) return;
    const from = state.shown;
    if (to === from) {
      set({ selected: to, error: null, view: to === "around" ? null : entryFor(to, handle).view, phase: "idle" });
      return;
    }
    const begin = () => {
      if (!alive) return;
      const now = controls.handle;
      if (now === null) return set({ selected: from, phase: "idle", view: null });
      set({ view: to === "around" ? null : entryFor(to, now).view, phase: "moving" });
      glide(from, to, now);
    };
    if (to === "around") {
      set({ selected: to, error: null });
      return begin();
    }
    set({ selected: to, error: null, phase: "loading" });
    ensure(to).then(begin, (e: unknown) => {
      if (!alive) return;
      queued = null;
      set({ selected: from, phase: "idle", error: plainMessage(e), view: from === "around" ? null : (entries[from as ChartId]?.view ?? null) });
    });
  }

  // ---- size changes -------------------------------------------------------------------------
  function laySettledChartOutAgain(): void {
    resizeWaiting = false;
    const handle = controls.handle;
    const shown = state.shown;
    if (handle === null || shown === "around") return;
    const entry = entryFor(shown, handle);
    handle.setTargetPositions(entry.positions);
    handle.setBlend(1);
    if (state.selected === shown) set({ view: entry.view });
  }

  return {
    state: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    choose(id) {
      if (!alive || controls.handle === null) return;
      if (id === state.selected && state.error === null) return;
      if (state.phase !== "idle") {
        queued = id;
        set({ selected: id });
        return;
      }
      go(id);
    },
    resized() {
      if (!alive || resizeFrame !== 0) return;
      // One frame later, so the map has measured itself first.
      resizeFrame = deps.frame(() => {
        resizeFrame = 0;
        if (state.phase === "idle") laySettledChartOutAgain();
        else resizeWaiting = true;
      });
    },
    destroy() {
      alive = false;
      if (frameId !== 0) deps.cancel(frameId);
      if (resizeFrame !== 0) deps.cancel(resizeFrame);
      frameId = resizeFrame = 0;
      listeners.clear();
    },
  };
}
