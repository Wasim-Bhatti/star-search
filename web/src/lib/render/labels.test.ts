// Study tier: PLUMBING
//
// Which stars get a name on the map, and where. The rule is stated, not accidental: chosen
// star first, then proper names from brightest to faintest, ties by name; each label goes
// to the right of its star, or to the left if the right is taken, and is skipped if it
// would overlap a label already placed or a control.
import { describe, expect, it } from "vitest";
import { fixtureSource } from "../data/testing";
import { loadCatalogue } from "../data";
import { Camera, layoutFor } from "./camera";
import { createPlacement, labelCap, placeLabels, rankLabelRows, rectsOverlap, type Rect } from "./labels";
import { placeOnScreen } from "./marks";

const VP = { width: 1440, height: 900 };
const size = (_row: number, out: { w: number; h: number }) => {
  out.w = 90;
  out.h = 34;
};

/** A row-by-row projection from a plain list of screen points. */
const fromPoints = (pts: [number, number][]) => (row: number, out: { x: number; y: number }) => {
  out.x = pts[row][0];
  out.y = pts[row][1];
};

const rectOf = (p: ReturnType<typeof createPlacement>, i: number): Rect => ({ x: p.x[i], y: p.y[i], w: p.w[i], h: p.h[i] });

describe("which stars are candidates, and in what order", () => {
  it("takes only stars with a proper name, brightest first, then by name, then by row", () => {
    const names = ["", "Beta", "Alpha", "", "Gamma", "Delta"];
    const mag = Float32Array.of(0, 2, 2, 1, -1, 2);
    // brightest: Gamma (-1); then the three at magnitude 2 in name order: Alpha, Beta, Delta
    expect(Array.from(rankLabelRows(names, mag))).toEqual([4, 2, 1, 5]);
  });

  it("gives the same order whatever order the rows come in", () => {
    const names = ["Sirius", "Vega", "Rigel", "Deneb", "Algol"];
    const mag = Float32Array.of(-1.09, 0.09, 0.28, 1.34, 2.11);
    const a = Array.from(rankLabelRows(names, mag)).map((r) => names[r]);
    // The same stars listed backwards
    const rn = [...names].reverse();
    const rm = Float32Array.from([...mag].reverse());
    const b = Array.from(rankLabelRows(rn, rm)).map((r) => rn[r]);
    expect(a).toEqual(["Sirius", "Vega", "Rigel", "Deneb", "Algol"]);
    expect(b).toEqual(a);
  });

  it("breaks a tie by name in a fixed way, whatever the language of the browser", () => {
    const names = ["b", "B", "a", "Z"];
    const mag = Float32Array.of(1, 1, 1, 1);
    // Plain character order: capitals first ("B", "Z"), then "a", "b"
    expect(Array.from(rankLabelRows(names, mag)).map((r) => names[r])).toEqual(["B", "Z", "a", "b"]);
  });
});

describe("how many labels", () => {
  it("is 12 on a phone and 24 on a wide screen", () => {
    expect(labelCap(390)).toBe(12);
    expect(labelCap(599)).toBe(12);
    expect(labelCap(768)).toBe(18);
    expect(labelCap(1199)).toBe(18);
    expect(labelCap(1200)).toBe(24);
    expect(labelCap(1440)).toBe(24);
  });
});

describe("placing labels", () => {
  it("puts a label to the right of its star: 8 px across and 11 px up", () => {
    const p = createPlacement(24);
    placeLabels(p, Int32Array.of(0), -1, 24, fromPoints([[300, 300]]), size, VP, []);
    expect(p.count).toBe(1);
    expect(p.rows[0]).toBe(0);
    expect(rectOf(p, 0)).toEqual({ x: 308, y: 289, w: 90, h: 34 });
    expect(p.side[0]).toBe(0);
  });

  it("moves a label to the left of its star when the right is blocked", () => {
    const p = createPlacement(24);
    const control: Rect = { x: 600, y: 280, w: 120, h: 50 }; // a control just to the right of the star
    placeLabels(p, Int32Array.of(0), -1, 24, fromPoints([[600, 300]]), size, VP, [control]);
    expect(p.count).toBe(1);
    expect(p.side[0]).toBe(1);
    expect(rectOf(p, 0)).toEqual({ x: 600 - 8 - 90, y: 289, w: 90, h: 34 });
  });

  it("moves a label to the left of its star when the right is taken by another label", () => {
    const p = createPlacement(24);
    // Star 1 sits 30 px above star 0 and 150 px to its left. Its right-hand label (x 158 to 248 at y 259 to 293)
    // would run over star 0's own right-hand label (x 308 to 398)? No: it ends at 248. So both go right.
    placeLabels(p, Int32Array.of(0, 1), -1, 24, fromPoints([[300, 300], [150, 270]]), size, VP, []);
    expect(Array.from(p.side.slice(0, 2))).toEqual([0, 0]);
    // Now star 1 is 100 px left of star 0: its right label (x 208 to 298) clears 308, so still right.
    // At 40 px left it would end at 348 and collide, and the left-hand side (x 142 to 232) is free: left.
    const q = createPlacement(24);
    placeLabels(q, Int32Array.of(0, 1), -1, 24, fromPoints([[300, 300], [260, 300]]), size, VP, []);
    expect(q.count).toBe(2);
    expect(q.side[1]).toBe(1);
    expect(rectsOverlap(rectOf(q, 0), rectOf(q, 1))).toBe(false);
  });

  it("skips a label that fits on neither side", () => {
    const p = createPlacement(24);
    // Star 0 takes the right (x 308 to 398). Star 1 at 330: right (338 to 428) overlaps it, left (232 to 322) overlaps it too: skipped.
    // Star 2 at 250: right (258 to 348) overlaps, left (152 to 242) is free: placed on the left.
    placeLabels(p, Int32Array.of(0, 1, 2), -1, 24, fromPoints([[300, 300], [330, 300], [250, 300]]), size, VP, []);
    expect(Array.from(p.rows.slice(0, p.count))).toEqual([0, 2]);
    expect(Array.from(p.side.slice(0, 2))).toEqual([0, 1]);
  });

  it("never lets two placed labels intersect, on a crowded real catalogue at every zoom", async () => {
    const stars = await loadCatalogue(fixtureSource());
    const t = await stars.text();
    const ranked = rankLabelRows(t.proper, stars.column("mag"));
    expect(ranked.length).toBe(15);
    const cam = new Camera(VP);
    const project = (row: number, out: { x: number; y: number }) => placeOnScreen(stars.derived, row, cam.layout, cam.pxPerLy, out);
    for (let reach = 5; reach <= 10000; reach *= 1.25) {
      cam.goTo(reach, true);
      cam.step(0);
      const p = createPlacement(24);
      placeLabels(p, ranked, -1, 24, project, size, VP, []);
      for (let i = 0; i < p.count; i++) for (let j = i + 1; j < p.count; j++) expect(rectsOverlap(rectOf(p, i), rectOf(p, j)), `reach ${reach}: ${i} and ${j}`).toBe(false);
    }
  });

  it("stops at the cap, taking the brightest first", () => {
    const pts: [number, number][] = Array.from({ length: 40 }, (_, i) => [100 + (i % 10) * 120, 100 + Math.floor(i / 10) * 100]);
    const p = createPlacement(24);
    const ranked = Int32Array.from({ length: 40 }, (_, i) => i);
    placeLabels(p, ranked, -1, 12, fromPoints(pts), size, VP, []);
    expect(p.count).toBe(12);
    expect(Array.from(p.rows.slice(0, 12))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("places the chosen star first, even if it is the faintest", () => {
    const pts: [number, number][] = [[300, 300], [310, 300]]; // so close that only one label fits
    const p = createPlacement(24);
    placeLabels(p, Int32Array.of(0, 1), 1, 24, fromPoints(pts), size, VP, []);
    expect(p.rows[0]).toBe(1);
  });

  it("skips a label that would overlap a control, and puts one on the left when the right would leave the screen", () => {
    const p = createPlacement(24);
    // Star 0 at (300, 300): the control covers both its sides, so it has no label.
    // Star 1 at (1435, 300): the right side would run off a 1440 px screen, so its label goes on the left.
    const control: Rect = { x: 190, y: 270, w: 310, h: 80 };
    placeLabels(p, Int32Array.of(0, 1), -1, 24, fromPoints([[300, 300], [1435, 300]]), size, VP, [control]);
    expect(Array.from(p.rows.slice(0, p.count))).toEqual([1]);
    expect(p.side[0]).toBe(1);
  });

  it("is a pure function of the stars and the camera: same input, same labels", async () => {
    const stars = await loadCatalogue(fixtureSource());
    const t = await stars.text();
    const ranked = rankLabelRows(t.proper, stars.column("mag"));
    const run = () => {
      const cam = new Camera(VP, 100);
      const p = createPlacement(24);
      placeLabels(p, ranked, -1, 24, (row, out) => placeOnScreen(stars.derived, row, layoutFor(VP), cam.pxPerLy, out), size, VP, []);
      return Array.from(p.rows.slice(0, p.count));
    };
    expect(run()).toEqual(run());
    expect(run().length).toBeGreaterThan(3);
  });
});
