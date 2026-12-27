// Study tier: SUPPORTING
//
// The two measured blocks as the site ships them, and what they say of places that astronomers know.
// Approach and trade-offs: directions and distances of voids and clusters are from papers and NED, not from our own files.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Source } from "../data";
import { CROWD, crowdingAt, loadCrowding, VOID } from "./crowding";
import { dimming, DUST, dustAt, loadDust, unpack } from "./dust";
import { minus, place, type Vec3 } from "./frame";
import { armAt, squintHome, starsAgainstHome } from "./galactic";
import { MILKY_WAY } from "./gl/backdrop";
import { effortAfter, keepAfter, onSheet } from "./gl/steady";
import { dot, plus, scaled, unit } from "./camera";

const disk = { bytes: async (path: string) => {
  const b = readFileSync(`public/data/space/${path}`);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
} } as unknown as Source;
const crowds = await loadCrowding(disk);
const dust = await loadDust(disk);

describe("how crowded with galaxies a place is", () => {
  it.each([["the Boötes void", 80, 60, 700e6], ["the Local Void", 48, 11, 75e6]])("finds %s empty", (_, l, b, ly) => {
    expect(crowdingAt(crowds, place(l, b, ly))!).toBeLessThan(VOID);
  });
  it.each([["Virgo", 284, 74.5, 54e6], ["Coma", 58, 88, 335e6], ["Perseus", 150.6, -13.3, 240e6]])("finds the %s Cluster crowded", (_, l, b, ly) => {
    expect(crowdingAt(crowds, place(l, b, ly))!).toBeGreaterThan(CROWD);
  });
  it("says it does not know behind the Milky Way's band, past the surveys and beyond the blocks", () => {
    expect(crowdingAt(crowds, place(0, 0, 200e6))).toBeNull();
    expect(crowdingAt(crowds, place(0, 0, 1500e6))).toBeNull();
    // The 6dF survey looked at the south, but it can say nothing past 2 billion light years.
    expect(crowdingAt(crowds, place(270, -30, 1500e6))).not.toBeNull();
    expect(crowdingAt(crowds, place(270, -30, 2300e6))).toBeNull();
    expect(crowdingAt(crowds, place(80, 60, 9e9))).toBeNull();
  });
});

describe("the dust between the stars", () => {
  it("lets us see far up out of the disc and not far along it", () => {
    const up = dimming(dust, [0, 0, 0], [0, 0, 1300]);
    const along = dimming(dust, [0, 0, 0], [6000, 0, 0], 200);
    expect(up).toBeLessThan(0.25);
    expect(along).toBeGreaterThan(1);
  });
  it("has the dark clouds of Taurus where they are, 460 light years off", () => {
    // Galli and others 2019 (A&A 630, A137): 130 to 160 parsecs; l 168 to 174, b -16.
    const cloud = Math.max(...[430, 460, 490, 520].map((ly) => dustAt(dust, place(172, -15, ly))!));
    expect(cloud).toBeGreaterThan(8 * dustAt(dust, [0, 0, 0])!);
  });
  it("gives the same sum both ways, and nothing outside the map", () => {
    const [a, b] = [place(30, 5, 2000), place(200, -10, 1500)];
    expect(dimming(dust, a, b)).toBeCloseTo(dimming(dust, b, a), 6);
    expect(dustAt(dust, [DUST.across, 0, 0])).toBeNull();
  });
  it("refuses a file that unpacks to more or less than it should", async () => {
    const packed = (await disk.bytes("dust.bin", 4e6)) as ArrayBuffer;
    await expect(unpack("dust.bin", packed, 1000)).rejects.toThrow(/oversized/);
    await expect(unpack("dust.bin", packed, 5e6)).rejects.toThrow(/truncated/);
  });
});

describe("where in our galaxy we are", () => {
  it("counts more stars towards the middle and fewer above the disc", () => {
    expect(starsAgainstHome([0, 0, 0])).toBe(1);
    expect(starsAgainstHome([12_000, 0, 0])).toBeGreaterThan(2);
    expect(starsAgainstHome([0, 0, 3000])).toBeLessThan(0.2);
    expect(starsAgainstHome([0, 0, 60_000])).toBeLessThan(0.001);
  });
  it("knows the arm the Sun is in, and names none where nobody has measured one", () => {
    expect(armAt([0, 0, 0])).toBe("Local Arm");
    expect(armAt([45_000, 0, 0])).toBeNull();
    expect(armAt([0, 0, 5000])).toBeNull();
  });
});

describe("what a picture may keep of the last one", () => {
  it("is all of it when the eye only turned, and little after a long step", () => {
    expect(keepAfter(0, 100)).toBe(1);
    expect(keepAfter(1, 100)).toBeGreaterThan(0.8);
    expect(keepAfter(50, 100)).toBeLessThan(0.01);
  });
  it("is looked up where the same place on a galaxy's disc was, and not only in the same direction", () => {
    const up = unit([0.3, -0.5, 0.8]), middle: Vec3 = [4, 1, -2];
    const [was, now]: Vec3[] = [[0, 0, 0], [0.4, -0.9, 0.3]];
    const at = minus(middle, now);
    const { uMoved, uSheet } = onSheet({ at, up }, minus(now, was));
    for (const off of [[0, 0, 0], [0.5, 0.2, 0.1], [-0.4, 0.6, 0.3]] as Vec3[]) {
      const spot = plus(middle, minus(off, scaled(up, dot(off, up)))); // a place on the disc
      const d = unit(minus(spot, now));
      const looked = unit(plus(d, scaled(uMoved, dot(d, uSheet)))), truly = unit(minus(spot, was));
      expect(dot(looked, truly)).toBeCloseTo(1, 9);
      expect(dot(d, truly)).toBeLessThan(0.99); // by the direction alone it would be some 10 degrees off
    }
  });
  it("is worked out from fewer pixels when pictures come late, and from all again when they do not", () => {
    let effort = 1;
    for (let i = 0; i < 9; i++) effort = effortAfter(effort, 400);
    expect(effort).toBe(0.45);
    expect(effortAfter(effort, 5000)).toBe(effort); // nobody moved: that is no late picture
    for (let i = 0; i < 20; i++) effort = effortAfter(effort, 16);
    expect(effort).toBe(1);
  });
});

describe("the bright middle of our galaxy", () => {
  it("lets the eye close bit by bit on the way in from above, and not at all near the Sun or from far off", () => {
    expect(squintHome([0, 0, 0])).toBe(1);
    expect(squintHome([300, 200, 100])).toBe(1);
    let before = 1;
    for (let far = 300_000; far > 9000; far /= 1.02) {
      const now = squintHome([MILKY_WAY.sunToCentre - far * Math.cos(0.65), 0, far * Math.sin(0.65)]);
      expect(now).toBeLessThanOrEqual(before);
      expect(before - now).toBeLessThan(0.05);
      before = now;
    }
    expect(before).toBeCloseTo(0.3);
  });
});
