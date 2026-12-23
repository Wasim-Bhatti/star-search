// Study tier: PLUMBING
//
// The camera and the projection, checked against numbers worked out by hand. The stars come
// from F1's fixtures (F1's `derive.test.ts` works out Sirius and Proxima Centauri from the raw
// columns); these tests work out where they land on a screen.
import { describe, expect, it } from "vitest";
import { fixtureSource } from "../data/testing";
import { loadCatalogue, type Catalogue } from "../data";
import {
  Camera, MAX_REACH_LY, MIN_REACH_LY, START_REACH_LY, layoutFor, pxPerLyFor, type Viewport,
} from "./camera";
import { placeOnScreen } from "./marks";

// A viewport chosen so the numbers are easy to follow: 1000 wide and 800 high.
// Layout: centre (500, 400). Radius of the view circle: min(1000/2 - 32, 800/2 - 110) = min(468, 290) = 290 px.
const VP: Viewport = { width: 1000, height: 800 };

let stars: Catalogue;
let names: readonly string[];
async function load() {
  stars ??= await loadCatalogue(fixtureSource());
  names ??= (await stars.text()).name;
  return { stars, names };
}
const rowOf = async (name: string) => {
  const { names: n } = await load();
  const i = n.indexOf(name);
  if (i < 0) throw new Error(`no star called ${name}`);
  return i;
};
const at = async (name: string, pxPerLy: number) => {
  const { stars: s } = await load();
  const out = { x: NaN, y: NaN };
  placeOnScreen(s.derived, await rowOf(name), layoutFor(VP), pxPerLy, out);
  return out;
};

describe("layout", () => {
  it("puts the Earth in the middle and the view circle inside the screen", () => {
    expect(layoutFor(VP)).toMatchObject({ cx: 500, cy: 400, radiusPx: 290 });
    // The outer "direction only" ring sits 14% beyond it.
    expect(layoutFor(VP).outerRingPx).toBeCloseTo(290 * 1.14, 9);
  });

  it("keeps the outer ring on the screen and clear of the dust circle, from a phone to a wide screen", () => {
    for (const vp of [{ width: 1440, height: 900 }, { width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 320, height: 568 }]) {
      const l = layoutFor(vp);
      expect(l.cx + l.outerRingPx, `${vp.width}`).toBeLessThanOrEqual(vp.width);
      expect(l.cx - l.outerRingPx, `${vp.width}`).toBeGreaterThanOrEqual(0);
      expect(l.radiusPx, `${vp.width}`).toBeGreaterThan(24 * 2); // room outside the dust circle
    }
  });
});

describe("projection: where a star lands, worked by hand", () => {
  // Zoom stated: 20 pixels per light year (the view then reaches 290 / 20 = 14.5 light years).
  const PX = 20;

  it("Sirius lands lower right of the centre: (626.27, 516.81)", async () => {
    // F1: Sirius is 8.6009 ly away at galactic longitude 227.228 degrees. The map is seen from
    // above the Galaxy with its centre up, so x = -d sin(l) and y = -d cos(l) with y DOWN:
    //   sin(227.228) = -0.73406, cos(227.228) = -0.67908
    //   x = +8.6009 x 0.73406 = +6.3136 ly (right), y = +8.6009 x 0.67908 = +5.8407 ly (down)
    // At 20 px per light year that is +126.27 px and +116.81 px from the centre (500, 400).
    const p = await at("Sirius", PX);
    expect(p.x).toBeCloseTo(500 + 6.3136 * PX, 1);
    expect(p.y).toBeCloseTo(400 + 5.8407 * PX, 1);
    expect(p.x).toBeCloseTo(626.27, 1);
    expect(p.y).toBeCloseTo(516.81, 1);
  });

  it("Proxima Centauri lands upper right of the centre: (561.15, 341.06)", async () => {
    // 4.2465 ly at l = 313.944: sin = -0.72002, cos = +0.69395.
    //   x = +4.2465 x 0.72002 = +3.0575 ly, y = -4.2465 x 0.69395 = -2.9468 ly (up)
    // x 20 px: +61.15 and -58.94 from the centre.
    const p = await at("Proxima Centauri", PX);
    expect(p.x).toBeCloseTo(561.15, 1);
    expect(p.y).toBeCloseTo(341.06, 1);
  });

  it("fails if either axis is mirrored", async () => {
    const sirius = await at("Sirius", PX);
    const proxima = await at("Proxima Centauri", PX);
    // The expected answers, and what a sign mistake would give instead (each is more than 100 px away).
    const mirroredX = { x: 500 - 6.3136 * PX, y: 400 + 5.8407 * PX }; // (373.73, 516.81)
    const mirroredY = { x: 500 + 6.3136 * PX, y: 400 - 5.8407 * PX }; // (626.27, 283.19)
    expect(Math.hypot(sirius.x - mirroredX.x, sirius.y - mirroredX.y)).toBeGreaterThan(100);
    expect(Math.hypot(sirius.x - mirroredY.x, sirius.y - mirroredY.y)).toBeGreaterThan(100);
    // Sirius is below and to the right, Proxima above and to the right: a mirror swaps these.
    expect(Math.sign(sirius.x - 500)).toBe(1);
    expect(Math.sign(sirius.y - 400)).toBe(1);
    expect(Math.sign(proxima.x - 500)).toBe(1);
    expect(Math.sign(proxima.y - 400)).toBe(-1);
  });

  it("puts the Galaxy's centre up: longitude 0 is straight up, 90 is left, 180 is down, 270 is right", async () => {
    const { stars: s } = await load();
    const probe = (glon: number) => {
      // A made-up row with only a direction and a known distance of 10 ly.
      const d = { distClass: Uint8Array.of(0), xLy: Float32Array.of(-10 * Math.sin((glon * Math.PI) / 180)), yDownLy: Float32Array.of(-10 * Math.cos((glon * Math.PI) / 180)), dirX: Float32Array.of(0), dirY: Float32Array.of(0) };
      const out = { x: 0, y: 0 };
      placeOnScreen({ ...s.derived, ...d }, 0, layoutFor(VP), 10, out);
      return [Math.round(out.x - 500), Math.round(out.y - 400)];
    };
    expect(probe(0)).toEqual([0, -100]);
    expect(probe(90)).toEqual([-100, 0]);
    expect(probe(180)).toEqual([0, 100]);
    expect(probe(270)).toEqual([100, 0]);
  });

  it("the nearest known star to the Galaxy's centre direction (longitude 356.7) is above the Earth", async () => {
    const { stars: s, names: n } = await load();
    const row = (await s.text()).name.indexOf("HIP 86527");
    expect(n[row]).toBe("HIP 86527");
    const p = { x: 0, y: 0 };
    placeOnScreen(s.derived, row, layoutFor(VP), 0.1, p);
    expect(p.y).toBeLessThan(400);
    expect(Math.abs(p.x - 500)).toBeLessThan(Math.abs(p.y - 400) * 0.1);
  });
});

describe("a star of unknown distance is never given a depth", () => {
  it("sits on the outer ring at its longitude, at every zoom, whatever number the file holds", async () => {
    const { stars: s } = await load();
    const l = layoutFor(VP);
    expect(s.derived.unknownRows.length).toBe(8);
    for (const row of s.derived.unknownRows) {
      const first = { x: 0, y: 0 };
      placeOnScreen(s.derived, row, l, 0.5, first);
      // The raw file still holds a distance for these stars (AT-HYG gives one with no error); the map must not use it.
      expect(s.column("dist_pc")[row]).toBeGreaterThan(0);
      expect(Number.isNaN(s.derived.distLy[row])).toBe(true);
      for (const px of [0.05, 0.5, 5, 50, 500]) {
        const p = { x: 0, y: 0 };
        placeOnScreen(s.derived, row, l, px, p);
        expect(p.x).toBe(first.x);
        expect(p.y).toBe(first.y);
        expect(Math.hypot(p.x - l.cx, p.y - l.cy)).toBeCloseTo(l.outerRingPx, 3);
      }
      // Its direction is its galactic longitude: (-sin l, -cos l).
      const a = (s.column("glon_deg")[row] * Math.PI) / 180;
      expect((first.x - l.cx) / l.outerRingPx).toBeCloseTo(-Math.sin(a), 4);
      expect((first.y - l.cy) / l.outerRingPx).toBeCloseTo(-Math.cos(a), 4);
    }
  });

  it("TYC 5836-573-2 (longitude 73.64) lands on the ring to the left and a little above the centre", async () => {
    // sin(73.642) = 0.95947, cos(73.642) = 0.28163: direction (-0.9595, -0.2816), ring radius 290 x 1.14 = 330.6 px
    // so the star is at (500 - 317.2, 400 - 93.1) = (182.8, 306.9).
    const p = await at("TYC 5836-573-2", 3);
    expect(p.x).toBeCloseTo(182.8, 0);
    expect(p.y).toBeCloseTo(306.9, 0);
  });
});

describe("the camera", () => {
  it("starts 12 light years out, which the circle of radius 290 px turns into 24.17 px per light year", () => {
    const c = new Camera(VP);
    expect(c.reachLy).toBe(START_REACH_LY);
    expect(c.pxPerLy).toBeCloseTo(290 / 12, 9);
    expect(pxPerLyFor(layoutFor(VP), 12)).toBeCloseTo(24.1667, 4);
  });

  it("Travel outward goes ten times farther, stops just past the oldest light, and glides there", () => {
    const c = new Camera(VP);
    c.travelOutward();
    expect(c.targetReachLy).toBeCloseTo(120, 9);
    expect(c.reachLy).toBe(12); // nothing moves until the clock does
    let frames = 0;
    while (c.step(16.7) && frames < 600) frames++;
    expect(frames).toBeGreaterThan(10); // a glide, not a jump
    expect(frames).toBeLessThan(120); // settled within about two seconds
    expect(c.reachLy).toBeCloseTo(120, 6);
    for (let i = 0; i < 8; i++) c.travelOutward(); // 120 to 12 billion is eight steps of ten
    expect(c.targetReachLy).toBeCloseTo(1.2e10, -3);
    c.travelOutward();
    expect(c.targetReachLy).toBe(MAX_REACH_LY);
    c.travelOutward();
    expect(c.targetReachLy).toBe(MAX_REACH_LY);
  });

  it("zooms by a factor and cannot leave the range of the ladder", () => {
    const c = new Camera(VP);
    c.zoomBy(2);
    expect(c.targetReachLy).toBe(24);
    c.zoomBy(0.5 * 0.5);
    expect(c.targetReachLy).toBe(6);
    c.zoomBy(1e-9);
    expect(c.targetReachLy).toBe(MIN_REACH_LY);
    c.zoomBy(1e12);
    expect(c.targetReachLy).toBe(MAX_REACH_LY);
  });

  it("jumps with no glide when the visitor prefers reduced motion", () => {
    const c = new Camera(VP, START_REACH_LY, true);
    c.travelOutward();
    expect(c.step(16.7)).toBe(true);
    expect(c.reachLy).toBeCloseTo(120, 9);
    expect(c.step(16.7)).toBe(false);
  });

  it("keeps the same reach when the window is resized, so only the pixels change", () => {
    const c = new Camera(VP, 100);
    const before = c.pxPerLy;
    c.setViewport({ width: 1400, height: 900 });
    expect(c.reachLy).toBe(100);
    expect(c.pxPerLy).toBeCloseTo(layoutFor({ width: 1400, height: 900 }).radiusPx / 100, 9);
    expect(c.pxPerLy).not.toBe(before);
  });

  it("every frame is linear: two points a light year apart are always the same number of pixels apart", async () => {
    const c = new Camera(VP, 50);
    const { stars: s } = await load();
    const a = { x: 0, y: 0 };
    const b = { x: 0, y: 0 };
    for (const reach of [12, 120, 1200]) {
      c.goTo(reach, true);
      c.step(0);
      placeOnScreen(s.derived, await rowOf("Sirius"), c.layout, c.pxPerLy, a);
      placeOnScreen(s.derived, await rowOf("Proxima Centauri"), c.layout, c.pxPerLy, b);
      const apartLy = Math.hypot(6.313613852 - 3.057524512, 5.840741982 + 2.946847342);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(apartLy * c.pxPerLy, 2);
    }
  });
});
