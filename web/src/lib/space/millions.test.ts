// Study tier: SUPPORTING
//
// Checks the part of the trial with millions of stars that runs on the page: where the made-up clouds lie, and which of
// them are left out of a picture. The shaders need a graphics card and are not tested here.
// Approach and trade-offs: a cloud that is left out wrongly would make the trial look faster than it is. So the choice is
// checked against the slow and plain way: put the corners and the middle of each cloud on the screen, one after the other.
import { describe, expect, it } from "vitest";
import { cubesOf, EYES, inView, tryMillions, viewOf } from "./millions";

const [W, H] = [1600, 900];
/** Whether a place lies in the picture, worked out the slow way. */
function shows(p: readonly number[], v: Float32Array): boolean {
  const to = p.map((x, k) => x - v[12 + k]), [x, y, z] = [0, 4, 8].map((row) => to[0] * v[row] + to[1] * v[row + 1] + to[2] * v[row + 2]);
  return z > 0 && Math.abs((x / z) * v[18]) < W / 2 && Math.abs((y / z) * v[18]) < H / 2;
}

describe("the trial with millions of stars", () => {
  it("makes the same clouds each time, every one a real place", () => {
    const cubes = cubesOf(3000);
    expect(cubesOf(3000)).toEqual(cubes);
    expect(cubes.every(Number.isFinite)).toBe(true);
  });
  it("leaves out no cloud of which a part is in the picture, and from inside leaves out many", () => {
    const cubes = cubesOf(1000);
    for (const [name, eye] of Object.entries(EYES))
      for (const turn of [0, 1, 2.5]) {
        const v = viewOf(eye, turn, W, H, 2 ** 20), found = new Set(inView(cubes, v));
        for (let i = 0; i < 1000; i++) {
          const [x, y, z, w] = cubes.subarray(i * 4, i * 4 + 4);
          const parts = [[0, 0, 0], ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => [a, b, c])))].map(([a, b, c]) => [x + (a * w) / 2, y + (b * w) / 2, z + (c * w) / 2]);
          if (parts.some((p) => shows(p, v))) expect(found.has(i), `${name}, ${turn}, cloud ${i}`).toBe(true);
        }
        if (name === "from inside") expect(found.size).toBeLessThan(700);
      }
  });
  it("says so where there is no WebGPU", async () => {
    const lines = await tryMillions({} as HTMLCanvasElement, () => undefined, () => Promise.resolve([]), () => "");
    expect(lines.join("\n")).toContain("no WebGPU");
  });
});
