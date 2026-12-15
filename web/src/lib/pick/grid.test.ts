// Study tier: PLUMBING
//
// Tests of the picking grid. The specification is a slow, obviously correct search: look at
// every star, keep those within the radius, take the nearest, and break an exact tie by the
// lower row. The grid must give the same answer on random stars and random pointers, on
// crowded and on empty skies, on the edges of the map, and for stars that are off the screen.
import { describe, expect, it } from "vitest";
import { PICK_RADIUS_PX, PickGrid, bruteForceNearest } from "./grid";

/** A small, repeatable random number source (mulberry32). */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Sky = { xs: Float64Array; ys: Float64Array };
const skyOf = (xs: number[], ys: number[]): Sky => ({ xs: Float64Array.from(xs), ys: Float64Array.from(ys) });
function build(sky: Sky, width: number, height: number, radius = PICK_RADIUS_PX): PickGrid {
  const grid = new PickGrid(radius);
  grid.rebuild(width, height, sky.xs.length, (row, out) => {
    out.x = sky.xs[row];
    out.y = sky.ys[row];
  });
  return grid;
}

describe("the nearest star within the radius", () => {
  it("is the one nearest the pointer, and none when every star is farther than the radius", () => {
    const sky = skyOf([100, 130, 400], [100, 100, 300]);
    const grid = build(sky, 500, 400);
    expect(grid.nearest(104, 100)).toBe(0);
    expect(grid.nearest(120, 100)).toBe(1);
    expect(grid.nearest(400 + 21.9, 300)).toBe(2);
    expect(grid.nearest(400 + 22.1, 300)).toBe(-1);
    expect(grid.nearest(250, 200)).toBe(-1);
  });

  it("counts a star exactly on the edge of the radius, and lets the lower row win an exact tie", () => {
    const far = build(skyOf([100, 300], [100, 100]), 400, 300);
    expect(far.nearest(100 + PICK_RADIUS_PX, 100)).toBe(0);
    const sky = skyOf([100, 140], [100, 100]);
    const grid = build(sky, 300, 300);
    expect(grid.nearest(120, 100)).toBe(0); // 20 away from both: the lower row
    const swapped = build(skyOf([140, 100], [100, 100]), 300, 300);
    expect(swapped.nearest(120, 100)).toBe(0); // row 0 is now the one at 140
  });

  it("finds a star that sits on a cell boundary from either side", () => {
    const r = PICK_RADIUS_PX;
    const sky = skyOf([r * 5], [r * 3]);
    const grid = build(sky, 400, 300);
    for (const dx of [-r, -r / 2, -0.001, 0, 0.001, r / 2, r]) for (const dy of [-r, 0, r]) {
      const expected = Math.hypot(dx, dy) <= r ? 0 : -1;
      expect(grid.nearest(r * 5 + dx, r * 3 + dy)).toBe(expected);
    }
  });

  it("skips stars with no position, and stars far off the screen, without trouble", () => {
    const sky = skyOf([NaN, 1e12, -1e9, 50, Infinity], [10, 10, 10, 50, 10]);
    const grid = build(sky, 200, 200);
    expect(grid.nearest(50, 50)).toBe(3);
    expect(grid.nearest(10, 10)).toBe(-1);
  });

  it("answers none for a pointer outside the map, and for an empty sky", () => {
    const grid = build(skyOf([5], [5]), 100, 100);
    expect(grid.nearest(-1, 5)).toBe(-1);
    expect(grid.nearest(5, 101)).toBe(-1);
    expect(build(skyOf([], []), 100, 100).nearest(5, 5)).toBe(-1);
  });

  it("sees a star just outside the map edge from a pointer just inside it", () => {
    const grid = build(skyOf([-10, 505], [200, 200]), 500, 400);
    expect(grid.nearest(2, 200)).toBe(0);
    expect(grid.nearest(498, 200)).toBe(1);
  });
});

describe("the grid agrees with looking at every star", () => {
  const scenes: [string, (rand: () => number, n: number, w: number, h: number) => Sky][] = [
    ["spread evenly", (rand, n, w, h) => skyOf(Array.from({ length: n }, () => rand() * w), Array.from({ length: n }, () => rand() * h))],
    ["crowded in the middle, like a zoomed-out map", (rand, n, w, h) => skyOf(Array.from({ length: n }, () => w / 2 + (rand() - 0.5) * 60), Array.from({ length: n }, () => h / 2 + (rand() - 0.5) * 60))],
    ["mostly off the screen", (rand, n, w, h) => skyOf(Array.from({ length: n }, () => (rand() - 0.5) * w * 20), Array.from({ length: n }, () => (rand() - 0.5) * h * 20))],
    ["on a whole-number lattice, so there are many exact ties", (rand, n, w, h) => skyOf(Array.from({ length: n }, () => Math.floor(rand() * w / 8) * 8), Array.from({ length: n }, () => Math.floor(rand() * h / 8) * 8))],
  ];
  for (const [name, make] of scenes) {
    for (const [width, height] of [[1440, 900], [390, 844], [320, 568]] as const) {
      it(`${name}, ${String(width)} by ${String(height)}`, () => {
        const rand = random(width * 31 + height + name.length);
        const sky = make(rand, 3000, width, height);
        const grid = build(sky, width, height);
        let found = 0;
        for (let q = 0; q < 2500; q++) {
          // The edges and corners are asked about too: the pointer may be on any pixel of the map.
          const x = q % 5 === 0 ? (rand() < 0.5 ? 0 : width) : rand() * width;
          const y = q % 7 === 0 ? (rand() < 0.5 ? 0 : height) : rand() * height;
          const want = bruteForceNearest(sky.xs, sky.ys, x, y, PICK_RADIUS_PX);
          expect(grid.nearest(x, y)).toBe(want);
          if (want >= 0) found++;
        }
        expect(found).toBeGreaterThan(0); // the test must have had something to find
      });
    }
  }

  it("agrees again after a rebuild with stars in new places", () => {
    const rand = random(7);
    const grid = new PickGrid(PICK_RADIUS_PX);
    for (let round = 0; round < 5; round++) {
      const n = 200 + round * 500;
      const sky = skyOf(Array.from({ length: n }, () => rand() * 600), Array.from({ length: n }, () => rand() * 400));
      grid.rebuild(600, 400, n, (row, out) => {
        out.x = sky.xs[row];
        out.y = sky.ys[row];
      });
      for (let q = 0; q < 300; q++) {
        const x = rand() * 600;
        const y = rand() * 400;
        expect(grid.nearest(x, y)).toBe(bruteForceNearest(sky.xs, sky.ys, x, y, PICK_RADIUS_PX));
      }
    }
  });

  it("holds for a radius that is not 22", () => {
    const rand = random(99);
    const sky = skyOf(Array.from({ length: 1000 }, () => rand() * 300), Array.from({ length: 1000 }, () => rand() * 300));
    for (const radius of [1, 7.5, 40]) {
      const grid = build(sky, 300, 300, radius);
      for (let q = 0; q < 500; q++) {
        const x = rand() * 300;
        const y = rand() * 300;
        expect(grid.nearest(x, y)).toBe(bruteForceNearest(sky.xs, sky.ys, x, y, radius));
      }
    }
  });
});

describe("the keyboard's move", () => {
  //           x:   100  200  300  200  120   500
  const sky = skyOf([100, 200, 300, 200, 120, 500], [100, 100, 100, 200, 130, 100]);
  const grid = build(sky, 600, 400);
  it("goes to the nearest star in the quarter the arrow points to", () => {
    expect(grid.inDirection(100, 100, 1, 0, 0)).toBe(1); // right of star 0: 1 at 100 px, 2 at 200 px, 5 at 400 px
    expect(grid.inDirection(200, 100, 1, 0, 1)).toBe(2);
    expect(grid.inDirection(300, 100, -1, 0, 2)).toBe(1);
    expect(grid.inDirection(200, 100, 0, 1, 1)).toBe(3); // down: 3 is straight below
    expect(grid.inDirection(200, 200, 0, -1, 3)).toBe(1);
    expect(grid.inDirection(100, 100, 0, 1, 0)).toBe(4); // 4 is 20 across and 30 down: inside the quarter
  });
  it("does not go sideways out of the quarter, and says none when nothing lies that way", () => {
    expect(grid.inDirection(100, 100, 0, -1, 0)).toBe(-1); // nothing above
    expect(grid.inDirection(100, 100, 1, 0, 0)).not.toBe(4); // 4 is below-right of 0, more down than right
    expect(grid.inDirection(500, 100, 1, 0, 5)).toBe(-1);
  });
  it("agrees with a plain search over every star on random skies", () => {
    const rand = random(11);
    const n = 800;
    const s = skyOf(Array.from({ length: n }, () => rand() * 500), Array.from({ length: n }, () => rand() * 400));
    const g = build(s, 500, 400);
    const dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let q = 0; q < 400; q++) {
      const from = Math.floor(rand() * n);
      const [dx, dy] = dirs[q % 4];
      let want = -1;
      let wantD = Infinity;
      for (let r = 0; r < n; r++) {
        if (r === from) continue;
        const ox = (s.xs[r] - s.xs[from]) * dx + (s.ys[r] - s.ys[from]) * dy;
        const oy = Math.abs((s.xs[r] - s.xs[from]) * dy - (s.ys[r] - s.ys[from]) * dx);
        if (ox > 0 && oy <= ox && ox * ox + oy * oy < wantD) {
          want = r;
          wantD = ox * ox + oy * oy;
        }
      }
      expect(g.inDirection(s.xs[from], s.ys[from], dx, dy, from)).toBe(want);
    }
  });
  it("starts at the star nearest the middle of the map", () => {
    expect(grid.nearestAnywhere(210, 190)).toBe(3);
    expect(build(skyOf([], []), 100, 100).nearestAnywhere(5, 5)).toBe(-1);
  });
});

describe("the cost of a move", () => {
  const N = 120_000;
  const scene = (spread: (rand: () => number) => number) => {
    const rand = random(2026);
    return skyOf(Array.from({ length: N }, () => spread(rand)), Array.from({ length: N }, () => spread(rand)));
  };
  // Evenly over a 1440 by 900 map, and the worst case: nearly every star in the same few cells.
  const cases: [string, Sky, number, number][] = [
    ["spread over the map", skyOf(Array.from({ length: N }, (_, i) => ((i * 7919) % 1440)), Array.from({ length: N }, (_, i) => ((i * 104729) % 900))), 600, 350],
    ["all in a 60 px patch (a zoomed-out map)", scene((rand) => 700 + rand() * 60), 690, 690],
  ];
  for (const [name, sky, left, top] of cases) {
    it(`takes under 2 ms per pointer move with 120,000 stars: ${name}`, () => {
      const t0 = performance.now();
      const grid = build(sky, 1440, 900);
      const buildMs = performance.now() - t0;
      const rand = random(5);
      const moves = 2000;
      const xs = Float64Array.from({ length: moves }, () => left + rand() * 80);
      const ys = Float64Array.from({ length: moves }, () => top + rand() * 80);
      let sink = 0;
      for (let q = 0; q < 200; q++) sink += grid.nearest(xs[q], ys[q]); // warm up
      const start = performance.now();
      for (let q = 0; q < moves; q++) sink += grid.nearest(xs[q], ys[q]);
      const perMove = (performance.now() - start) / moves;
      console.log(`pick benchmark, ${name}: build ${buildMs.toFixed(1)} ms, ${(perMove * 1000).toFixed(1)} us per move (${String(sink !== 0)})`);
      expect(perMove).toBeLessThan(2);
      expect(buildMs).toBeLessThan(250);
    });
  }
});
