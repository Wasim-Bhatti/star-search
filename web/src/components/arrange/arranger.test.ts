// Study tier: PLUMBING
//
// Checks the arranger, the part that decides what the map does when a visitor picks an arrangement:
// that it loads what a chart needs before moving, that the glide takes 800 ms and lands exactly,
// that two charts glide into each other, that "reduce motion" jumps with no frames at all, that a
// second choice made mid-glide waits its turn, that a failed load leaves the map where it was, and
// that a chart is laid out again when the map changes size. The map and the star files are small
// fakes with a clock the test winds by hand, so nothing here needs a browser.
import { describe, expect, it } from "vitest";
import { DIST_ROUGH, DIST_SURE, DIST_UNKNOWN } from "../../lib/data/types";
import { NO_POSITION_PX, plotFor } from "../../lib/arrange";
import type { LightFeature, LightFeatures } from "../../lib/data";
import { createArranger, type ArrangeHandle, type ArrangeStars, type Deps } from "./arranger";

// Five stars. 0 the Sun-like (sure, 5,772 K, 4.83), 1 Algol-like (sure, has a light curve, 2.87 days),
// 2 unknown distance, 3 rough and cool with an estimated temperature, 4 no temperature.
const ROWS = 5;
const columns = {
  teff_k: Float32Array.from([5772, 12445, 6000, 3200, NaN]),
  abs_mag: Float32Array.from([4.83, -0.1, 9, 11.2, 8]),
  teff_is_estimate: Uint8Array.from([0, 0, 0, 1, 0]),
  has_light_curve: Uint8Array.from([0, 1, 0, 0, 0]),
  tic_id: Float64Array.from([NaN, 346783960, NaN, NaN, NaN]),
  vsx_type: Uint8Array.from([255, 0, 255, 255, 255]),
};
type Name = keyof typeof columns;

function fakeStars(options: { failColumns?: boolean } = {}) {
  const loaded = new Set<string>(["teff_k"]);
  const log: string[][] = [];
  const stars: ArrangeStars = {
    rows: ROWS,
    derived: { distClass: Uint8Array.from([DIST_SURE, DIST_SURE, DIST_UNKNOWN, DIST_ROUGH, DIST_SURE]) },
    column: ((name: Name) => {
      if (!loaded.has(name)) throw new Error(`${name} was used before it was loaded`);
      return columns[name];
    }) as ArrangeStars["column"],
    loadColumns: (names) => {
      log.push([...names]);
      if (options.failColumns === true) return Promise.reject(new Error("offline"));
      for (const n of names) loaded.add(n);
      return Promise.resolve();
    },
    label: (_name, row) => (columns.vsx_type[row] === 255 ? null : "EA/SD"),
    rowOfTic: (tic) => (tic === 346783960 ? 1 : undefined),
  };
  return { stars, log };
}

const FEATURES: LightFeatures = {
  methodVersion: "test",
  periodSource: "test",
  amplitudeDefinition: "test",
  illustrative: true,
  byTic: new Map<number, LightFeature>([[346783960, { periodD: 2.87, amplitude: 0.233, sector: 18 }]]),
};

function fakeMap(width = 1000, height = 700) {
  const calls: string[] = [];
  const blends: number[] = [];
  const uploads: Float32Array[] = [];
  const camera = { viewport: { width, height }, layout: { cx: width / 2, cy: height / 2 } };
  const handle: ArrangeHandle = {
    camera: camera as ArrangeHandle["camera"],
    setTargetPositions: (p) => {
      calls.push("target");
      uploads.push(p.slice());
    },
    setBlend: (b) => {
      calls.push("blend");
      blends.push(b);
    },
  };
  const controls = { handle: handle as ArrangeHandle | null };
  return { controls, handle, camera, calls, blends, uploads };
}

function fakeClock(reduced = false) {
  let now = 1000;
  let next = 1;
  const waiting = new Map<number, (t: number) => void>();
  const deps: Deps = {
    now: () => now,
    frame: (cb) => {
      waiting.set(next, cb);
      return next++;
    },
    cancel: (id) => void waiting.delete(id),
    reducedMotion: () => reduced,
    loadFeatures: () => Promise.resolve(FEATURES),
  };
  return {
    deps,
    /** Moves the clock on by `ms` and runs the frame that was waiting, if any. Returns whether one ran. */
    step(ms: number): boolean {
      now += ms;
      const [id, cb] = [...waiting.entries()][0] ?? [];
      if (id === undefined || cb === undefined) return false;
      waiting.delete(id);
      cb(now);
      return true;
    },
    get waiting() {
      return waiting.size;
    },
  };
}

const settle = () => new Promise<void>((r) => setTimeout(r, 0));
async function runToEnd(clock: ReturnType<typeof fakeClock>, ms = 1000, tick = 16) {
  await settle();
  for (let t = 0; t < ms; t += tick) if (!clock.step(tick)) break;
  await settle();
}

describe("the arranger", () => {
  it("starts on Around us with nothing loaded and nothing drawn", () => {
    const { stars, log } = fakeStars();
    const map = fakeMap();
    const a = createArranger(stars, map.controls, fakeClock().deps);
    expect(a.state()).toMatchObject({ selected: "around", shown: "around", phase: "idle", view: null, error: null });
    expect(log).toEqual([]);
    expect(map.calls).toEqual([]);
  });

  it("loads only what Colour and brightness needs, then glides to it in 800 ms and lands exactly", async () => {
    const { stars, log } = fakeStars();
    const map = fakeMap();
    const clock = fakeClock();
    const a = createArranger(stars, map.controls, clock.deps);
    a.choose("colour");
    expect(a.state()).toMatchObject({ selected: "colour", phase: "loading" });
    await settle();
    expect(log).toEqual([["abs_mag", "teff_is_estimate"]]);
    expect(a.state().phase).toBe("moving");
    // Positions go to the card once, before any blend, and never again during a glide from Around us.
    expect(map.calls.slice(0, 1)).toEqual(["target"]);
    for (let t = 0; t < 1000 && clock.step(16); t += 16);
    expect(map.calls.filter((c) => c === "target")).toHaveLength(1);
    expect(map.blends.at(-1)).toBe(1);
    expect(map.blends.every((b) => b >= 0 && b <= 1)).toBe(true);
    expect([...map.blends].sort((x, y) => x - y)).toEqual(map.blends); // only ever forwards
    expect(a.state()).toMatchObject({ shown: "colour", phase: "idle" });
    expect(clock.waiting).toBe(0);
  });

  it("is half way at 400 ms and finished at 800 ms, whatever the frame rate", async () => {
    for (const tick of [16, 33, 100]) {
      const { stars } = fakeStars();
      const map = fakeMap();
      const clock = fakeClock();
      createArranger(stars, map.controls, clock.deps).choose("colour");
      await settle();
      let elapsed = 0;
      let half = NaN;
      while (clock.step(tick)) {
        elapsed += tick;
        if (elapsed >= 400 && Number.isNaN(half)) half = map.blends.at(-1)!;
      }
      expect(half).toBeGreaterThan(0.4);
      expect(half).toBeLessThan(0.75);
      expect(elapsed).toBeGreaterThanOrEqual(800);
      expect(elapsed).toBeLessThan(800 + tick);
    }
  });

  it("puts the Sun-like star where the scales say, in pixels from the middle of the map", async () => {
    const { stars } = fakeStars();
    const map = fakeMap(1000, 700);
    const clock = fakeClock();
    createArranger(stars, map.controls, clock.deps).choose("colour");
    await runToEnd(clock);
    const p = map.uploads[0];
    const plot = plotFor({ width: 1000, height: 700 }); // the chart's rectangle for this map; its own tests are in layout.test.ts
    expect(p[0]).toBeCloseTo(plot.left + plot.width * 0.6462 - 500, 0);
    expect(p[1]).toBeCloseTo(plot.top + plot.height * 0.5493 - 350, 0);
    // The star with an unknown distance and the one with no temperature are sent far away.
    expect(Math.hypot(p[4], p[5])).toBeGreaterThanOrEqual(NO_POSITION_PX);
    expect(Math.hypot(p[8], p[9])).toBeGreaterThanOrEqual(NO_POSITION_PX);
  });

  it("says what it left out, and marks the estimated temperature", async () => {
    const { stars } = fakeStars();
    const map = fakeMap();
    const a = createArranger(stars, map.controls, fakeClock().deps);
    a.choose("colour");
    await settle();
    const view = a.state().view!;
    expect(view.kind).toBe("colour");
    expect(view.counts).toEqual({ rows: 5, shown: 3, noDistance: 1, noBrightness: 0, noTemperature: 1, offChart: 0 });
    expect(view.estimated).toBe(1);
    expect(view.marks).toHaveLength(2);
  });

  it("glides back to Around us by running the blend down to 0", async () => {
    const { stars } = fakeStars();
    const map = fakeMap();
    const clock = fakeClock();
    const a = createArranger(stars, map.controls, clock.deps);
    a.choose("colour");
    await runToEnd(clock);
    map.blends.length = 0;
    a.choose("around");
    await runToEnd(clock);
    expect(map.blends.at(-1)).toBe(0);
    expect([...map.blends].sort((x, y) => y - x)).toEqual(map.blends); // only ever backwards
    expect(a.state()).toMatchObject({ selected: "around", shown: "around", phase: "idle", view: null });
  });

  it("glides from one chart to the other by moving the positions, with the blend held at 1", async () => {
    const { stars, log } = fakeStars();
    const map = fakeMap();
    const clock = fakeClock();
    const a = createArranger(stars, map.controls, clock.deps);
    a.choose("colour");
    await runToEnd(clock);
    const colourPositions = map.uploads[0];
    map.uploads.length = 0;
    map.blends.length = 0;
    a.choose("light");
    await runToEnd(clock);
    expect(log.at(-1)).toEqual(["has_light_curve", "tic_id", "vsx_type"]);
    expect(map.blends.every((b) => b === 1)).toBe(true);
    expect(map.uploads.length).toBeGreaterThan(10);
    // The first frame is close to where the stars were; the last is exactly the new chart.
    expect(Math.abs(map.uploads[0][2] - colourPositions[2])).toBeLessThan(5); // star 1 is on both charts
    const last = map.uploads.at(-1)!;
    expect(last[2]).toBeCloseTo(72 + 900 * 0.6538 - 500, 0); // Algol-like: 2.87 days
    expect(a.state()).toMatchObject({ shown: "light", phase: "idle" });
    expect(a.state().view?.counts).toMatchObject({ rows: 5, withCurve: 1, shown: 1 });
  });

  it("says nothing moves under 'reduce motion': one jump, no frames", async () => {
    const { stars } = fakeStars();
    const map = fakeMap();
    const clock = fakeClock(true);
    const a = createArranger(stars, map.controls, clock.deps);
    a.choose("colour");
    await settle();
    expect(clock.waiting).toBe(0);
    expect(map.blends).toEqual([1]);
    expect(a.state()).toMatchObject({ shown: "colour", phase: "idle" });
    a.choose("light");
    await settle();
    expect(clock.waiting).toBe(0);
    expect(map.blends).toEqual([1, 1]);
    a.choose("around");
    await settle();
    expect(map.blends).toEqual([1, 1, 0]);
    expect(clock.waiting).toBe(0);
  });

  it("holds a choice made mid-glide until the glide has landed, and keeps only the latest", async () => {
    const { stars } = fakeStars();
    const map = fakeMap();
    const clock = fakeClock();
    const a = createArranger(stars, map.controls, clock.deps);
    a.choose("colour");
    await settle();
    clock.step(200);
    a.choose("light");
    a.choose("around");
    expect(a.state().selected).toBe("around"); // the bar shows what the visitor last asked for
    expect(a.state().shown).toBe("around"); // the map has not moved on yet
    await runToEnd(clock, 3000);
    expect(a.state()).toMatchObject({ selected: "around", shown: "around", phase: "idle" });
    expect(map.blends.at(-1)).toBe(0);
  });

  it("stays where it was, with a plain message, when the star files cannot be loaded, and can try again", async () => {
    const bad = fakeStars({ failColumns: true });
    const map = fakeMap();
    const a = createArranger(bad.stars, map.controls, fakeClock().deps);
    a.choose("colour");
    await settle();
    expect(a.state()).toMatchObject({ selected: "around", shown: "around", phase: "idle" });
    expect(a.state().error).toMatch(/could not be loaded/i);
    expect(map.calls).toEqual([]);
    a.choose("colour");
    await settle();
    expect(bad.log).toHaveLength(2); // the second try asked again
  });

  it("does nothing when asked for the arrangement it is already showing, or before the map is ready", async () => {
    const { stars, log } = fakeStars();
    const map = fakeMap();
    const a = createArranger(stars, map.controls, fakeClock().deps);
    a.choose("around");
    expect(log).toEqual([]);
    map.controls.handle = null;
    a.choose("colour");
    await settle();
    expect(log).toEqual([]);
    expect(a.state().selected).toBe("around");
  });

  it("lays the chart out again when the map changes size, and does so for the chart on show only", async () => {
    const { stars } = fakeStars();
    const map = fakeMap(1000, 700);
    const clock = fakeClock();
    const a = createArranger(stars, map.controls, clock.deps);
    a.choose("colour");
    await runToEnd(clock);
    const before = map.uploads.at(-1)!.slice();
    map.camera.viewport = { width: 600, height: 700 };
    map.camera.layout = { cx: 300, cy: 350 };
    a.resized();
    clock.step(16);
    const after = map.uploads.at(-1)!;
    expect(after[0]).not.toBe(before[0]);
    expect(after[0] + 300).toBeCloseTo(plotFor({ width: 600, height: 700 }).left + plotFor({ width: 600, height: 700 }).width * 0.6462, 0);
    expect(a.state().view?.plot.width).toBeLessThan(600);
    expect(map.blends.at(-1)).toBe(1);
  });

  it("stops its frames when it is destroyed", async () => {
    const { stars } = fakeStars();
    const map = fakeMap();
    const clock = fakeClock();
    const a = createArranger(stars, map.controls, clock.deps);
    a.choose("colour");
    await settle();
    expect(clock.waiting).toBe(1);
    a.destroy();
    expect(clock.waiting).toBe(0);
  });

  it("tells whoever is listening about each change, and stops when they stop", async () => {
    const { stars } = fakeStars();
    const map = fakeMap();
    const a = createArranger(stars, map.controls, fakeClock(true).deps);
    const seen: string[] = [];
    const off = a.subscribe(() => seen.push(`${a.state().selected}/${a.state().phase}`));
    a.choose("colour");
    await settle();
    expect(seen).toEqual(["colour/loading", "colour/moving", "colour/idle"]);
    off();
    a.choose("around");
    await settle();
    expect(seen).toHaveLength(3);
  });
});
