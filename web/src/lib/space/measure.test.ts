// Study tier: SUPPORTING
//
// Tests for the numbers of the measuring page.
//
// Approach and trade-offs:
//   The rest of the page needs a browser and is tried there (e2e/S1/space.spec.ts). Times cannot be tested; how they are summed up can.
import { expect, it } from "vitest";
import { share, spread, Stopwatch } from "./measure";

it("says what most pictures took and what the slowest did, in whatever order they came", () => {
  const list = [...Array(99).fill(16), 250];
  expect(share([3, 1, 2], 0.5)).toBe(2);
  expect(spread(list)).toBe("16.0 / 16.0 / 250.0 / 250.0");
  expect(spread([...list].reverse())).toBe(spread(list));
  expect(spread([])).toBe("? / ? / ? / ?");
});

it("times one part of each picture on the card, and gives every part its turn", () => {
  let open: { ns: number } | null = null;
  const gl = {
    QUERY_RESULT: 1, QUERY_RESULT_AVAILABLE: 2,
    getExtension: () => ({ TIME_ELAPSED_EXT: 3, GPU_DISJOINT_EXT: 4 }),
    getParameter: () => false,
    createQuery: () => ({ ns: 0 }), deleteQuery: () => undefined,
    beginQuery: (_: number, q: { ns: number }) => (expect(open, "one at a time").toBeNull(), (open = q)),
    endQuery: () => (open = null),
    getQueryParameter: (q: { ns: number }, what: number) => (what === 2 ? true : q.ns),
  };
  const watch = new Stopwatch(gl as unknown as WebGL2RenderingContext);
  for (let i = 0; i < 31; i++) {
    for (const [stage, ns] of [["stars", 2e6], ["galaxies", 5e6], ["names", 1e6]] as const) {
      watch.mark(stage);
      if (open !== null) (open as { ns: number }).ns = ns;
    }
    watch.mark(null);
  }
  expect(open).toBeNull();
  for (const [stage, took] of [["stars", 2], ["galaxies", 5], ["names", 1]] as const) {
    expect(watch.card.get(stage)!.length).toBeGreaterThan(8);
    expect(new Set(watch.card.get(stage))).toEqual(new Set([took]));
  }
  expect(watch.whole.length).toBe(31);
});
