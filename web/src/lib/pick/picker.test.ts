// Study tier: PLUMBING
//
// Tests that picking agrees with drawing. The map's camera and its projection (`placeOnScreen`,
// the function the map uses to put every star on the screen) are the real ones, over the 50
// fixture stars; the picker is asked about places on the screen at every rung of the zoom
// ladder and compared with a slow search over the same places. Also: no answer while the view
// glides, a rebuild after the zoom or the size changes, and unknown-distance stars picked on
// the outer ring where the map draws them.
import { describe, expect, it } from "vitest";
import type { MapControls, MapHandle } from "../../components/map/controls";
import { loadCatalogue, DIST_UNKNOWN } from "../data";
import { fixtureSource } from "../data/testing";
import { Camera, placeOnScreen } from "../render";
import { PICK_RADIUS_PX, bruteForceNearest } from "./grid";
import { Picker } from "./picker";

const stars = await loadCatalogue(fixtureSource());
const RUNGS = [3, 12, 120, 1200, 10_000];

function fakeMap(width: number, height: number, reach = 12) {
  const camera = new Camera({ width, height }, reach, true);
  const handle = {
    camera,
    screenPosition(row: number, out: { x: number; y: number }) {
      placeOnScreen(stars.derived, row, camera.layout, camera.pxPerLy, out);
    },
  } as unknown as MapHandle;
  const controls: Pick<MapControls, "handle"> = { handle };
  return { camera, handle, controls };
}
const placesOf = (m: ReturnType<typeof fakeMap>) => {
  const xs = new Float64Array(stars.rows);
  const ys = new Float64Array(stars.rows);
  const p = { x: 0, y: 0 };
  for (let i = 0; i < stars.rows; i++) {
    m.handle.screenPosition(i, p);
    xs[i] = p.x;
    ys[i] = p.y;
  }
  return { xs, ys };
};

describe("the picker agrees with what the map draws", () => {
  for (const [w, h] of [[1440, 900], [390, 844], [320, 568]] as const) {
    for (const reach of RUNGS) {
      it(`${String(w)} by ${String(h)}, reach ${String(reach)} light years: on every star, and on random places`, () => {
        const m = fakeMap(w, h, reach);
        const picker = new Picker(m.controls, stars.rows);
        const { xs, ys } = placesOf(m);
        let hits = 0;
        for (let row = 0; row < stars.rows; row++) {
          const inside = xs[row] >= 0 && xs[row] <= w && ys[row] >= 0 && ys[row] <= h;
          if (!inside) continue;
          // Asked exactly at a star's drawn place, the answer is that star, or one drawn at exactly the same place and listed first.
          const got = picker.at(xs[row], ys[row]);
          expect(got).toBe(bruteForceNearest(xs, ys, xs[row], ys[row], PICK_RADIUS_PX));
          expect(xs[got]).toBe(xs[row]);
          expect(ys[got]).toBe(ys[row]);
          hits++;
        }
        let seed = w * 7 + reach;
        const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        for (let q = 0; q < 600; q++) {
          const x = rand() * w;
          const y = rand() * h;
          expect(picker.at(x, y)).toBe(bruteForceNearest(xs, ys, x, y, PICK_RADIUS_PX));
        }
        expect(hits).toBeGreaterThan(3);
      });
    }
  }

  it("picks a star of unknown distance on the outer ring, where the map draws it, at every zoom", () => {
    const unknown = Array.from({ length: stars.rows }, (_, i) => i).filter((i) => stars.derived.distClass[i] === DIST_UNKNOWN);
    expect(unknown.length).toBeGreaterThan(3);
    for (const reach of RUNGS) {
      const m = fakeMap(1440, 900, reach);
      const picker = new Picker(m.controls, stars.rows);
      const { xs, ys } = placesOf(m);
      for (const row of unknown) {
        const away = Math.hypot(xs[row] - m.camera.layout.cx, ys[row] - m.camera.layout.cy);
        expect(away).toBeCloseTo(m.camera.layout.outerRingPx, 3);
        const got = picker.at(xs[row], ys[row]);
        expect(got).toBeGreaterThanOrEqual(0);
        expect(xs[got]).toBe(xs[row]);
      }
    }
  });
});

describe("when the grid is rebuilt", () => {
  it("answers none while the view is gliding, and answers again, correctly, when it has arrived", () => {
    const camera = new Camera({ width: 1440, height: 900 }, 12, false); // false: a real glide, not a jump
    const handle = {
      camera,
      screenPosition: (row: number, out: { x: number; y: number }) => placeOnScreen(stars.derived, row, camera.layout, camera.pxPerLy, out),
    } as unknown as MapHandle;
    const picker = new Picker({ handle }, stars.rows);
    const siriusAt = () => ({ x: camera.layout.cx + stars.derived.xLy[1] * camera.pxPerLy, y: camera.layout.cy + stars.derived.yDownLy[1] * camera.pxPerLy });
    expect(picker.at(siriusAt().x, siriusAt().y)).toBe(1);
    camera.zoomBy(10);
    camera.step(16);
    expect(camera.reachLy).not.toBe(camera.targetReachLy);
    expect(picker.at(siriusAt().x, siriusAt().y)).toBe(-1);
    for (let i = 0; i < 300; i++) camera.step(16);
    expect(camera.reachLy).toBe(camera.targetReachLy);
    expect(picker.at(siriusAt().x, siriusAt().y)).toBe(1);
  });

  it("follows the zoom: the same pixel is a different star at a different reach", () => {
    const m = fakeMap(1440, 900, 12);
    const picker = new Picker(m.controls, stars.rows);
    const sirius = 1;
    const at12 = { x: m.camera.layout.cx + stars.derived.xLy[sirius] * m.camera.pxPerLy, y: m.camera.layout.cy + stars.derived.yDownLy[sirius] * m.camera.pxPerLy };
    expect(picker.at(at12.x, at12.y)).toBe(sirius);
    m.camera.goTo(120, true);
    expect(picker.at(at12.x, at12.y)).not.toBe(sirius);
    const at120 = { x: m.camera.layout.cx + stars.derived.xLy[sirius] * m.camera.pxPerLy, y: m.camera.layout.cy + stars.derived.yDownLy[sirius] * m.camera.pxPerLy };
    expect(picker.at(at120.x, at120.y)).toBe(sirius);
  });

  it("follows the size of the map", () => {
    const m = fakeMap(1440, 900, 12);
    const picker = new Picker(m.controls, stars.rows);
    const place = () => ({ x: m.camera.layout.cx + stars.derived.xLy[1] * m.camera.pxPerLy, y: m.camera.layout.cy + stars.derived.yDownLy[1] * m.camera.pxPerLy });
    expect(picker.at(place().x, place().y)).toBe(1);
    m.camera.setViewport({ width: 900, height: 700 });
    expect(picker.at(place().x, place().y)).toBe(1);
  });

  it("answers none when no map is running", () => {
    expect(new Picker({ handle: null }, stars.rows).at(10, 10)).toBe(-1);
    expect(new Picker({ handle: null }, stars.rows).first()).toBe(-1);
  });

  it("moves from star to star with the arrows, from the star nearest the middle", () => {
    const m = fakeMap(1440, 900, 12);
    const picker = new Picker(m.controls, stars.rows);
    const first = picker.first();
    expect(first).toBeGreaterThanOrEqual(0);
    const { xs, ys } = placesOf(m);
    const right = picker.move(first, 1, 0);
    if (right >= 0) {
      expect(xs[right]).toBeGreaterThan(xs[first]);
      expect(Math.abs(ys[right] - ys[first])).toBeLessThanOrEqual(xs[right] - xs[first]);
    }
  });
});
