// Study tier: SUPPORTING
//
// Tests for the numbers of the measuring page.
//
// Approach and trade-offs:
//   The rest of the page needs a browser and is tried there (e2e/S1/space.spec.ts). Times cannot be tested; how they are summed up can.
import { expect, it } from "vitest";
import { count, share, spread, Stopwatch } from "./measure";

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

it("counts what is sent to the card, and of a long list only the box that is taken from it", () => {
  // Until 2026-12-26 each of 1,137 blocks of dust counted as the whole file it came from: 12 MB for each picture where 0.3 were sent.
  const gl = { drawArrays: () => undefined, drawElements: () => undefined, drawArraysInstanced: () => undefined, bufferData: () => undefined, bufferSubData: () => undefined, texSubImage2D: () => undefined, texSubImage3D: () => undefined };
  const seen = count(gl as unknown as WebGL2RenderingContext);
  const call = gl as unknown as Record<string, (...args: unknown[]) => void>;
  call.texSubImage3D(0, 0, 0, 0, 0, 32, 32, 32, 0, 0, new Uint8Array(32 ** 3 * 70), 32 ** 3 * 5);
  expect(seen.bytes).toBe(32 ** 3);
  call.bufferSubData(0, 0, new Uint32Array(10));
  call.drawArrays(0, 0, 3);
  expect([seen.bytes, seen.calls]).toEqual([32 ** 3 + 40, 1]);
});
