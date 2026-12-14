// Study tier: SUPPORTING
//
// The worked examples for the data adapter: three named stars (Sirius, Proxima Centauri and
// a star whose distance class is "unknown") with every derived number worked out by hand in
// the comments, then the checks that the numbers mean what they claim (right units, right
// way round on the screen, Gaia IDs kept as text).
//
// Approach and trade-offs:
//   The hand-worked numbers are the specification of `derive.ts`: if a formula is changed,
//   one of these fails and says by how much. The direction check does not reuse the
//   formula under test: it turns RA and Dec into Galactic coordinates with the standard
//   rotation matrix (the Hipparcos catalogue's), builds the star's position as a 3D vector
//   in the Galactic frame, and views that from above the disc with the centre up. A formula
//   that had the sign of x or y wrong (a mirror-image map) would pass a test that only
//   repeated the formula, and fails this one. The cost is that the test carries a matrix.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { decodeCatalogue, loadCatalogue, type Catalogue } from "./catalogue";
import { aroundDirection, dotRadiusPx, lightYears, LY_PER_PC, STAR_RAMP, writeStarColour } from "./derive";
import { COLUMN_NAMES, parseTextFile, parseColumnIndex } from "./schema";
import { FIXTURE_DIR, fixtureBytes, fixtureJson, fixtureSource, rawFloat32 } from "./testing";
import { DIST_ROUGH, DIST_SURE, DIST_UNKNOWN } from "./types";

async function allFixtures(): Promise<Catalogue> {
  return loadCatalogue(fixtureSource(), "all");
}
const rowOf = async (c: Catalogue, name: string) => (await c.text()).name.indexOf(name);
const rgba = (c: Catalogue, row: number) => Array.from(c.derived.colourRgba.slice(row * 4, row * 4 + 4));

describe("worked examples", () => {
  it("Sirius: 8.60 light years, lower right of the Earth, white-blue, a big dot", async () => {
    const c = await allFixtures();
    const row = await rowOf(c, "Sirius");
    // The file holds dist_pc 2.63706 (read back with a DataView, not through the adapter).
    expect(c.column("dist_pc")[row]).toBe(rawFloat32("dist_pc", row));
    expect(c.column("dist_pc")[row]).toBeCloseTo(2.63706, 4);
    // Distance: 2.63706 pc x 3.26156 ly/pc = 8.6009 ly (Sirius is known as 8.6 ly away).
    expect(c.derived.distLy[row]).toBeCloseTo(8.6009, 3);
    // Direction: galactic longitude l = 227.228 degrees = 180 + 47.228.
    //   sin(l) = -sin(47.228) = -0.73406     cos(l) = -cos(47.228) = -0.67908
    // Screen offset (right, DOWN): x = -d sin l = +8.6009 x 0.73406 = +6.3136
    //                              y = -d cos l = +8.6009 x 0.67908 = +5.8407
    // Both positive: Sirius is to the right of and below the Earth. Longitude 227 lies
    // between 180 (straight down, away from the Galaxy's centre) and 270 (to the right).
    expect(c.column("glon_deg")[row]).toBeCloseTo(227.228, 2);
    expect(c.derived.xLy[row]).toBeCloseTo(6.3136, 3);
    expect(c.derived.yDownLy[row]).toBeCloseTo(5.8407, 3);
    expect(Math.hypot(c.derived.xLy[row], c.derived.yDownLy[row])).toBeCloseTo(c.derived.distLy[row], 3);
    // Colour: 9,711.95 K lies between the 8,000 K stop (227, 232, 255) and the 10,000 K stop
    // (204, 219, 255), at t = (9711.95 - 8000) / 2000 = 0.856.
    //   red = 227 - 23 x 0.856 = 207.3 -> 207   green = 232 - 13 x 0.856 = 220.9 -> 221
    //   blue = 255
    expect(rgba(c, row)).toEqual([207, 221, 255, 255]);
    // Dot: magnitude -1.088 gives 0.55 + (12 + 1.088) x 0.17 = 2.775 px, under the 2.8 cap.
    expect(c.derived.dotRadiusPx[row]).toBeCloseTo(2.775, 3);
    expect(c.derived.distClass[row]).toBe(DIST_SURE);
  });

  it("Proxima Centauri: 4.25 light years, upper right, red-orange, a small dot", async () => {
    const c = await allFixtures();
    const row = await rowOf(c, "Proxima Centauri");
    expect(c.column("dist_pc")[row]).toBeCloseTo(1.30197, 4);
    // 1.30197 pc x 3.26156 = 4.2465 ly (Proxima is known as 4.25 ly away).
    expect(c.derived.distLy[row]).toBeCloseTo(4.2465, 3);
    // l = 313.944 = 360 - 46.056, so sin(l) = -sin(46.056) = -0.72001, cos(l) = +0.69396.
    //   x = -d sin l = +4.2465 x 0.72001 = +3.0575 (right)
    //   y = -d cos l = -4.2465 x 0.69396 = -2.9469 (negative: UP the screen)
    // Proxima, in Centaurus, lies towards the Galaxy's centre side of the sky (l near 314).
    expect(c.derived.xLy[row]).toBeCloseTo(3.0575, 3);
    expect(c.derived.yDownLy[row]).toBeCloseTo(-2.9469, 3);
    // Colour: 2,829 K is below the lowest stop (3,000 K), so it takes that stop: (255, 180, 107).
    expect(rgba(c, row)).toEqual([255, 180, 107, 255]);
    // Dot: magnitude 11.187 gives 0.55 + (12 - 11.187) x 0.17 = 0.688 px.
    expect(c.derived.dotRadiusPx[row]).toBeCloseTo(0.688, 3);
    // And its Gaia ID is text of 19 digits.
    expect((await c.text()).gaia_dr3[row]).toBe("5853498713190525696");
  });

  it("TYC 5836-573-2: unknown distance class, so no distance and no position, only a direction", async () => {
    const c = await allFixtures();
    const row = await rowOf(c, "TYC 5836-573-2");
    expect(c.derived.distClass[row]).toBe(DIST_UNKNOWN);
    // The file does hold a number here: AT-HYG gives 28.57 pc but no parallax error.
    expect(c.column("dist_pc")[row]).toBeCloseTo(28.5697, 3);
    expect(c.column("plx_over_err")[row]).toBeNaN();
    // The map must not use it: the class "unknown" never gets a depth.
    expect(c.derived.distLy[row]).toBeNaN();
    expect(c.derived.xLy[row]).toBeNaN();
    expect(c.derived.yDownLy[row]).toBeNaN();
    // The direction is still known: l = 73.642, sin = 0.95952, cos = 0.28164, so the
    // unit direction on the screen is (-0.95952, -0.28164): left, a little up.
    expect(c.derived.dirX[row]).toBeCloseTo(-0.95952, 4);
    expect(c.derived.dirY[row]).toBeCloseTo(-0.28164, 4);
    // Colour: 3,897 K lies between the 3,500 K stop (255, 195, 138) and the 4,000 K stop
    // (255, 206, 166), at t = 0.794: green = 195 + 11 x 0.794 = 203.7 -> 204,
    // blue = 138 + 28 x 0.794 = 160.2 -> 160.
    expect(rgba(c, row)).toEqual([255, 204, 160, 255]);
    // Dot: magnitude 11.382 gives 0.55 + 0.618 x 0.17 = 0.655 px.
    expect(c.derived.dotRadiusPx[row]).toBeCloseTo(0.655, 3);
    expect(Array.from(c.derived.unknownRows)).toContain(row);
  });

  it("a star with no temperature is neutral grey (the --muted token)", async () => {
    const c = await allFixtures();
    const row = await rowOf(c, "Gl 490B");
    expect(c.column("teff_k")[row]).toBeNaN();
    expect(rgba(c, row)).toEqual([169, 165, 157, 255]);
    // Faint (magnitude 13.2): the smallest dot, 0.55 px.
    expect(c.derived.dotRadiusPx[row]).toBeCloseTo(0.55, 6);
  });
});

describe("units and directions", () => {
  it("light years are parsecs x 3.26156", () => {
    expect(LY_PER_PC).toBe(3.26156);
    expect(lightYears(1)).toBe(3.26156);
    expect(lightYears(10)).toBeCloseTo(32.6156, 10);
  });

  it("the four compass directions on the map (centre up, longitude grows to the left)", () => {
    const [x0, y0] = aroundDirection(0);
    const [x90, y90] = aroundDirection(90);
    const [x180, y180] = aroundDirection(180);
    const [x270, y270] = aroundDirection(270);
    expect([x0, y0]).toEqual([0, -1]); // towards the centre of the Milky Way: up (y is down)
    expect(x90).toBeCloseTo(-1, 12); // longitude 90: left
    expect(y90).toBeCloseTo(0, 12);
    expect(x180).toBeCloseTo(0, 12); // longitude 180: straight down
    expect(y180).toBeCloseTo(1, 12);
    expect(x270).toBeCloseTo(1, 12); // longitude 270: right
    expect(y270).toBeCloseTo(0, 12);
    expect(Object.is(x0, 0)).toBe(true); // +0, never -0
  });

  it("stars near longitude 0 and 90 land where a person can check by hand", async () => {
    const c = await allFixtures();
    // HIP 86527: l = 356.69, b = -0.87, 491.54 pc = 1,603.2 ly: almost straight towards the
    // Galaxy's centre. sin(356.69) = -0.0578, cos = 0.99833.
    //   x = +1603.2 x 0.0578 = +92.7 ly   y = -1603.2 x 0.99833 = -1600.5 ly (up)
    let row = await rowOf(c, "HIP 86527");
    expect(c.derived.xLy[row]).toBeCloseTo(92.7, 0);
    expect(c.derived.yDownLy[row]).toBeCloseTo(-1600.5, 0);
    // HIP 82257: l = 88.45, 10.948 pc = 35.708 ly: almost at right angles to the centre, on
    // the side the Galaxy turns towards (Cygnus, with Deneb at l = 84): to the LEFT.
    //   x = -35.708 x sin(88.45) = -35.708 x 0.99963 = -35.69   y = -35.708 x 0.02702 = -0.965
    row = await rowOf(c, "HIP 82257");
    expect(c.derived.xLy[row]).toBeCloseTo(-35.69, 1);
    expect(c.derived.yDownLy[row]).toBeCloseTo(-0.965, 2);
    row = await rowOf(c, "Deneb");
    expect(c.derived.xLy[row]).toBeLessThan(-1000);
  });

  // Independent of the formula under test: RA and Dec -> Galactic frame -> seen from above.
  // The matrix is the one in the Hipparcos catalogue (ESA SP-1200, vol. 1, eq. 1.5.11).
  const A = [
    [-0.0548755604, -0.8734370902, -0.4838350155],
    [+0.4941094279, -0.4448296300, +0.7469822445],
    [-0.8676661490, -0.1980763734, +0.4559837762],
  ];
  it("agrees with a star's position worked out from RA and Dec, in all 50 fixture stars", async () => {
    const c = await allFixtures();
    const ra = c.column("ra_deg");
    const dec = c.column("dec_deg");
    const glon = c.column("glon_deg");
    for (let i = 0; i < c.rows; i++) {
      const a = (ra[i] * Math.PI) / 180;
      const d = (dec[i] * Math.PI) / 180;
      const v = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
      const [X, Y] = A.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
      // The file's longitude is in degrees and matches RA and Dec (within the epoch difference).
      let l = (Math.atan2(Y, X) * 180) / Math.PI;
      if (l < 0) l += 360;
      const diff = Math.abs(((l - glon[i] + 540) % 360) - 180);
      expect(diff, `row ${i}: glon_deg ${glon[i]} against ${l} from RA and Dec`).toBeLessThan(0.05);
      // From above the north pole with the centre (X) up: right = -Y, up = X. y is down.
      const rho = Math.hypot(X, Y);
      expect(c.derived.dirX[i], `row ${i} dirX`).toBeCloseTo(-Y / rho, 3);
      expect(c.derived.dirY[i], `row ${i} dirY`).toBeCloseTo(-X / rho, 3);
    }
  });

  it("RA is in degrees (0 to 360), not hours", async () => {
    const c = await allFixtures();
    const ra = c.column("ra_deg");
    expect(Math.max(...ra)).toBeGreaterThan(24); // hours would never pass 24
    expect(ra[await rowOf(c, "Sirius")]).toBeCloseTo(101.287, 1); // 6h 45m 09s
    expect(ra[await rowOf(c, "Proxima Centauri")]).toBeCloseTo(217.43, 1); // 14h 29m 43s
  });
});

describe("distance classes", () => {
  it("unknown classes have NaN distances and positions; sure and rough have numbers", async () => {
    const c = await allFixtures();
    const d = c.derived;
    const counts = [0, 0, 0];
    for (let i = 0; i < c.rows; i++) {
      counts[d.distClass[i]]++;
      if (d.distClass[i] === DIST_UNKNOWN) {
        expect([d.distLy[i], d.xLy[i], d.yDownLy[i]].every(Number.isNaN)).toBe(true);
        expect(Number.isFinite(d.dirX[i]) && Number.isFinite(d.dirY[i])).toBe(true);
      } else {
        expect([d.distLy[i], d.xLy[i], d.yDownLy[i]].every(Number.isFinite)).toBe(true);
      }
    }
    expect(counts[DIST_UNKNOWN]).toBe(d.unknownRows.length);
    expect(counts[DIST_ROUGH]).toBeGreaterThan(0);
    // Counted by hand from the fixture table: 35 sure, 7 rough (rows 4, 5, 12 to 16), 8 unknown.
    expect(counts).toEqual([35, 7, 8]);
  });

  it("the file's class matches Wasim's rule on parallax / error (10 and 3), for every fixture star", async () => {
    const c = await allFixtures();
    const ratio = c.column("plx_over_err");
    for (let i = 0; i < c.rows; i++) {
      const r = ratio[i];
      const expected = r >= 10 ? DIST_SURE : r >= 3 ? DIST_ROUGH : DIST_UNKNOWN;
      expect(c.derived.distClass[i], `row ${i}, parallax over error ${r}`).toBe(expected);
    }
  });

  it("maps classes by label, not by code (a file without a 'rough' star numbers them differently)", async () => {
    const index = fixtureJson("stars/columns.json") as { columns: { name: string; categories?: string[] }[] };
    const entry = index.columns.find((e) => e.name === "dist_class");
    if (entry === undefined) throw new Error("no dist_class");
    const codes = new Uint8Array(fixtureBytes("stars/dist_class.bin"));
    const labels = entry.categories as string[]; // rough, sure, unknown
    // Pretend there is no "rough" star: sure is code 0 and unknown is code 1.
    const remapped = codes.map((code) => (labels[code] === "sure" ? 0 : 1));
    const damaged = structuredClone(index) as typeof index;
    const e2 = damaged.columns.find((e) => e.name === "dist_class");
    if (e2 !== undefined) e2.categories = ["sure", "unknown"];
    const buffers = Object.fromEntries(
      COLUMN_NAMES.filter((n) => n !== "dist_class").map((n) => [n, fixtureBytes(`stars/${n}.bin`)]),
    );
    const c = decodeCatalogue(damaged, { ...buffers, dist_class: remapped.buffer as ArrayBuffer });
    const ok = await allFixtures();
    for (let i = 0; i < c.rows; i++) {
      const was = ok.derived.distClass[i];
      // The original "rough" stars were marked unknown here, because we told it there are none.
      expect(c.derived.distClass[i]).toBe(was === DIST_SURE ? DIST_SURE : DIST_UNKNOWN);
    }
  });
});

describe("colour ramp and dot size", () => {
  it("the 13 stops are the star ramp in tokens.css", () => {
    const css = readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8");
    const fromCss = [...css.matchAll(/--star-(\d+):\s*#([0-9a-f]{6})/g)].map((m) => {
      const n = parseInt(m[2], 16);
      return [Number(m[1]), (n >> 16) & 255, (n >> 8) & 255, n & 255];
    });
    expect(fromCss).toHaveLength(13);
    expect(STAR_RAMP.map((s) => [...s])).toEqual(fromCss);
  });

  it("grey is the --muted token", () => {
    const css = readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8");
    const m = /--muted:\s*#([0-9a-f]{6})/.exec(css);
    const out = new Uint8Array(4);
    writeStarColour(out, 0, NaN);
    expect(m?.[1]).toBe([...out.slice(0, 3)].map((v) => v.toString(16).padStart(2, "0")).join(""));
  });

  it("is exact at the stops, clamped beyond them, and grey for nothing", () => {
    const out = new Uint8Array(8);
    writeStarColour(out, 4, 5000);
    expect([...out.slice(4)]).toEqual([255, 228, 206, 255]);
    writeStarColour(out, 0, 100);
    expect([...out.slice(0, 3)]).toEqual([255, 180, 107]);
    writeStarColour(out, 0, 1e6);
    expect([...out.slice(0, 3)]).toEqual([168, 197, 255]);
    writeStarColour(out, 0, 0);
    expect([...out.slice(0, 3)]).toEqual([169, 165, 157]);
  });

  it("dot radius: 0.55 + (12 - mag) x 0.17, kept between 0.55 and 2.8 pixels", () => {
    expect(dotRadiusPx(12)).toBeCloseTo(0.55, 10);
    expect(dotRadiusPx(6)).toBeCloseTo(0.55 + 6 * 0.17, 10); // 1.57
    expect(dotRadiusPx(20)).toBe(0.55);
    expect(dotRadiusPx(-5)).toBe(2.8);
  });
});

describe("a 19-digit Gaia ID stays text", () => {
  const index = parseColumnIndex(fixtureJson("stars/columns.json"));
  const text = fixtureJson("stars/text.json");

  it("a JavaScript number cannot hold it (why we never parse it)", () => {
    expect(String(Number("5853498713190525696"))).not.toBe("5853498713190525696");
  });

  it("every Gaia ID read back equals the characters in the file, with no number function used", () => {
    const raw = readFileSync(FIXTURE_DIR + "stars/text.json", "utf8");
    const block = /"gaia_dr3":\[(.*?)\]/s.exec(raw)?.[1] ?? "";
    const inFile = block.split(",").map((s) => s.slice(1, -1)); // the digits between the quotes
    expect(inFile.filter((s) => s.length === 19).length).toBeGreaterThan(20);
    // Make every way of turning text into a number throw while the text is checked.
    const boom = () => {
      throw new Error("a number function was called on the text path");
    };
    for (const name of ["Number", "parseInt", "parseFloat", "BigInt"]) vi.stubGlobal(name, boom);
    let out: readonly string[];
    try {
      out = parseTextFile(text, index).gaia_dr3;
    } finally {
      vi.unstubAllGlobals();
    }
    expect(out).toEqual(inFile);
  });

  it("a Gaia ID written as a JSON number is refused, because it is already rounded", () => {
    // JSON.parse turns the unquoted 5853498713190525696 into 5853498713190525952.
    const bad = JSON.parse(JSON.stringify(text).replace('"5853498713190525696"', "5853498713190525696")) as unknown;
    expect(() => parseTextFile(bad, index)).toThrow(/gaia_dr3\[\d+\] is 5853498713190526000, not a string/);
  });
});
