// Study tier: SUPPORTING
//
// Specifies the portrait rule. It says what "correct" means before `portrait.ts` is read:
// the output is compared with a slow second version (`slow-reference.mjs`, frozen strings in
// `golden.json`), with the design's own reference script for every part of the rule that did
// not change on 2026-12-16 (the grain hash and the disc size did), with a few pictures worked
// out by hand, and with the promises the design makes: the same figures give the same
// picture, a change of temperature changes only the colour, and a missing figure is never
// guessed. The grain is checked to use whole numbers only, against known answers.
//
// Approach and trade-offs:
//   The design's script still has the old grain and the old disc size, so the test imports it
//   and compares every character with those two parts switched back to the old form (the
//   script's `Math.sin` is set to 0, which makes its grain constant, and `portraitWith` is
//   given the old disc and a constant grain). The new parts are checked against the slow
//   BigInt version and by hand. A frozen copy (`golden.json`) is also kept, so that the day
//   the rule changes on purpose, this test fails twice and a person has to say so. The sweep uses a small fixed number generator of its own, so it
//   draws the same inputs on every run. The "maths library" test replaces `Math.sin`,
//   `Math.exp`, `Math.log10` and `Math.hypot` with versions that are wrong in the last digit
//   (the ECMAScript standard lets engines differ there) and checks that no picture changes:
//   it shows how far a character is from the edge of its glyph band. The same pictures in
//   other engines are checked in `e2e/F4/portrait.spec.ts`.
import { describe, expect, it, vi } from "vitest";
import golden from "./golden.json";
import { GLYPHS, LARGEST_SUNS, SMALLEST_SUNS, discRows, grain, portrait, portraitWith, type Figures } from "./portrait";
import { slowGrainInt, slowIdHash, slowPortrait } from "./slow-reference.mjs";
import { FIXTURE_FIGURES } from "./testing";

// The design's reference, written in plain JavaScript.
import * as reference from "../../../../docs/design/concept/source/build-concept-v2.mjs";
const ref = reference.portrait as (f: unknown, g: unknown) => { text: string; colour: string; form: string };

type Golden = { name: string; figures: Figures; cols: number; rows: number; expected: { text: string; colour: string; form: string } };

describe("golden strings from the reference script", () => {
  it("holds the five textbook stars and every missing-figure form, made by the slow version", () => {
    const names = new Set((golden as Golden[]).map((g) => g.name));
    for (const n of ["Proxima Centauri", "The Sun", "Algol", "Arcturus", "Betelgeuse", "Width unknown", "Glow unknown", "Temperature unknown"]) {
      expect(names.has(n)).toBe(true);
    }
  });
  it.each((golden as Golden[]).map((g) => [`${g.name} ${g.cols} by ${g.rows}`, g] as const))("%s is identical to the golden string, character for character", (_n, g) => {
    expect(portrait(g.figures, { cols: g.cols, rows: g.rows })).toEqual(g.expected);
  });
  it("shows each form once with the form name the design uses", () => {
    const forms = new Map((golden as Golden[]).map((g) => [g.name, g.expected.form]));
    expect(forms.get("Algol")).toBe("full");
    expect(forms.get("Width unknown")).toBe("width unknown");
    expect(forms.get("Glow unknown")).toBe("glow unknown");
    expect(forms.get("Temperature unknown")).toBe("width unknown"); // the reference has no form of its own for a missing temperature: only the colour changes
  });
});

// A tiny fixed generator, so the sweep is the same on every run and every machine.
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function sweep(n: number): { figures: Figures; cols: number; rows: number }[] {
  const next = lcg(20261215);
  const out = [];
  for (let i = 0; i < n; i++) {
    const pick = (p: number, make: () => number) => (next() < p ? null : make());
    out.push({
      figures: {
        teff: pick(0.15, () => 1500 + next() * 38500),
        radius: pick(0.3, () => 10 ** (-2.3 + next() * 5.6)),
        luminosity: pick(0.3, () => 10 ** (-5 + next() * 11)),
        id: Math.floor(next() * 3_000_000),
      },
      cols: 3 + Math.floor(next() * 58),
      rows: 3 + Math.floor(next() * 38),
    });
  }
  return out;
}

const slow = slowPortrait as (f: unknown, g: unknown) => { text: string; colour: string; form: string };
const slowId = slowIdHash as (id: number | string) => bigint;
const slowGrain = slowGrainInt as (h: bigint, c: number, r: number) => bigint;

describe("the fast version against the slow one", () => {
  it("agrees on 600 swept inputs, including missing figures and extreme sizes", () => {
    for (const { figures, cols, rows } of sweep(600)) expect(portrait(figures, { cols, rows })).toEqual(slow(figures, { cols, rows }));
  });
  it("agrees on the 50 fixture stars at three grids", () => {
    for (const f of FIXTURE_FIGURES) for (const [cols, rows] of [[21, 11], [33, 20], [19, 11]]) {
      expect(portrait(f, { cols, rows })).toEqual(slow(f, { cols, rows }));
    }
  });
});

describe("the parts that did not change, against the design's script", () => {
  // The script's grain is Math.sin based and its disc is 3.8 + 1.6 x log10(radius), capped. Setting Math.sin to 0 makes
  // its grain a constant (0.86), and `portraitWith` is given the old disc and the same constant.
  const oldDisc = (radius: number, rows: number) => Math.max(1.6, Math.min((rows - 1) / 2 - 0.6, 3.8 + 1.6 * Math.log10(radius)));
  const old = { disc: oldDisc, grain: () => 0 };
  it("agrees on 600 swept inputs: colour, form, outline, glow, shading and glyphs", () => {
    const spy = vi.spyOn(Math, "sin").mockReturnValue(0);
    try {
      for (const { figures, cols, rows } of sweep(600)) expect(portraitWith(figures, { cols, rows }, old)).toEqual(ref(figures, { cols, rows }));
    } finally {
      spy.mockRestore();
    }
  });
  it("agrees on the 50 fixture stars at three grids", () => {
    const spy = vi.spyOn(Math, "sin").mockReturnValue(0);
    try {
      for (const f of FIXTURE_FIGURES) for (const [cols, rows] of [[21, 11], [33, 20], [19, 11]]) {
        expect(portraitWith(f, { cols, rows }, old)).toEqual(ref(f, { cols, rows }));
      }
    } finally {
      spy.mockRestore();
    }
  });
  it("gives the same colour and form as the design's script with the real rule, for every swept input", () => {
    for (const { figures, cols, rows } of sweep(600)) {
      const a = portrait(figures, { cols, rows });
      const b = ref(figures, { cols, rows });
      expect(a.colour).toBe(b.colour);
      expect(a.form).toBe(b.form);
      if (b.form === "width unknown") expect(a.text).toBe(b.text); // the outline has no grain and its size did not change
    }
  });
  it("uses the reference's own grid when none is given (31 by 15)", () => {
    const f = { teff: 6000, radius: 1.2, luminosity: 2, id: 77 };
    expect(portrait(f).text.split("\n")).toHaveLength(15);
    expect(portrait(f)).toEqual(slow(f, { cols: 31, rows: 15 }));
  });
});

describe("the grain: whole numbers only", () => {
  it("uses no Math.sin, Math.cos, Math.exp, Math.pow, Math.hypot, Math.sqrt or ** in its source, and no Math.random", () => {
    const source = grain.toString();
    expect(source).toContain("Math.imul"); // the check is reading the right code
    for (const banned of ["Math.sin", "Math.cos", "Math.tan", "Math.exp", "Math.pow", "Math.log", "Math.sqrt", "Math.hypot", "Math.random", "**"]) {
      expect(source).not.toContain(banned);
    }
  });
  it("does not call any of those functions when a portrait's grain is worked out", () => {
    const spies = (["sin", "cos", "exp", "pow", "random"] as const).map((n) => vi.spyOn(Math, n));
    try {
      grain(Number(slowId(234034)), 5, 5);
      for (const s of spies) expect(s).not.toHaveBeenCalled();
    } finally {
      spies.forEach((s) => s.mockRestore());
    }
  });
  it("gives known answers, worked out with BigInt in the slow version", () => {
    // id text -> FNV-1a. "0" is 0x350CA8AF, the textbook FNV-1a of the one character "0".
    expect(slowId(0)).toBe(890022063n);
    // [id hash, then the 32-bit grain integers for cells (0,0), (1,0), (0,1), (20,10)]
    const known: [number | string, number, number[]][] = [
      [0, 890022063, [2510301021, 620915738, 1950149414, 2289911371]],
      [1, 873244444, [2824766579, 1349877287, 2807748050, 1048726047]],
      [234034, 2444375553, [3071973118, 3970139079, 1282666809, 3605814065]],
      [1440825, 1298053245, [292459297, 1169517761, 2018233851, 1799074477]],
      ["1421102", 766199338, [2119395211, 1881587515, 3976662152, 4215973620]],
    ];
    for (const [id, hash, cells] of known) {
      expect(slowId(id)).toBe(BigInt(hash));
      [[0, 0], [1, 0], [0, 1], [20, 10]].forEach(([c, r], i) => {
        expect(grain(hash, c!, r!)).toBe(cells[i]! / 4294967296);
        expect(slowGrain(BigInt(hash), c!, r!)).toBe(BigInt(cells[i]!));
      });
    }
  });
  it("matches the BigInt version on every cell of a 60 by 40 picture for 20 ids, and stays in [0, 1)", () => {
    const next = lcg(77);
    for (let k = 0; k < 20; k++) {
      const hash = Math.floor(next() * 4294967296) >>> 0;
      for (let r = 0; r < 40; r++) {
        for (let c = 0; c < 60; c++) {
          const g = grain(hash, c, r);
          expect(g).toBe(Number(slowGrain(BigInt(hash), c, r)) / 4294967296);
          expect(g).toBeGreaterThanOrEqual(0);
          expect(g).toBeLessThan(1);
        }
      }
    }
  });
  it("spreads evenly: ten bands of 0 to 1 each hold 8 to 12 per cent of 24,000 cells", () => {
    const bands = new Array<number>(10).fill(0);
    const hash = Number(slowId(234034));
    for (let r = 0; r < 100; r++) for (let c = 0; c < 240; c++) bands[Math.floor(grain(hash, c, r) * 10)]!++;
    for (const n of bands) {
      expect(n / 24000).toBeGreaterThan(0.08);
      expect(n / 24000).toBeLessThan(0.12);
    }
  });
  it("gives a different grain to neighbouring cells and to neighbouring ids", () => {
    expect(grain(5, 3, 3)).not.toBe(grain(5, 4, 3));
    expect(grain(5, 3, 3)).not.toBe(grain(5, 3, 4));
    expect(grain(5, 3, 3)).not.toBe(grain(6, 3, 3));
  });
});

describe("pictures worked out by hand", () => {
  it("draws the outline of a star with no known width as a ring of dots at radius 3.8 rows (21 by 11)", () => {
    // Row 5 is the middle row, y = 0. A cell is a dot when |0.6 x (c - 10)| lies within 0.42 of 3.8,
    // that is when c - 10 is 6 or 7 (3.6 and 4.2 are within 0.42 of 3.8; 3.0 and 4.8 are not).
    const p = portrait({ teff: 5772, radius: null, luminosity: 1, id: 1 }, { cols: 21, rows: 11 });
    const lines = p.text.split("\n");
    expect(lines).toHaveLength(11);
    expect(lines[5]).toBe("   ··" + " ".repeat(11) + "··");
    expect(lines[0]).toBe(""); // |y| = 5 is more than 3.8 + 0.42: nothing is drawn
    expect(lines[10]).toBe("");
    expect(p.text.replace(/[·\n ]/g, "")).toBe(""); // only dots and spaces
    expect(p.form).toBe("width unknown");
  });
  it("puts the brightest glyph in the middle of every disc, whatever the grain", () => {
    // At the centre d = 0, so the shading is 0.55 + 0.45 = 1 and 1 x grain x 6 is at least 5.16: the sixth glyph.
    for (const { figures, cols, rows } of sweep(200)) {
      if (!figures.radius) continue;
      const oc = cols % 2 === 1 ? cols : cols + 1, or = rows % 2 === 1 ? rows : rows + 1;
      const lines = portrait(figures, { cols: oc, rows: or }).text.split("\n");
      expect(lines[(or - 1) / 2]?.[(oc - 1) / 2]).toBe("*");
    }
  });
  it("leaves no glow around a disc whose brightness is unknown, and a glow where it is known", () => {
    const base = { teff: 5000, radius: 0.8, id: 5 };
    const without = portrait({ ...base, luminosity: null }, { cols: 21, rows: 11 });
    const withGlow = portrait({ ...base, luminosity: 100 }, { cols: 21, rows: 11 });
    const count = (t: string) => t.replace(/[ \n]/g, "").length;
    expect(without.form).toBe("glow unknown");
    expect(withGlow.form).toBe("full");
    expect(count(withGlow.text)).toBeGreaterThan(count(without.text));
  });
});

describe("the disc size rule: fitted so 0.1 to 1,000 Suns span the picture", () => {
  it("gives 1.6 rows at 0.1 Suns and the largest disc at 1,000 Suns, in any picture height", () => {
    for (const rows of [11, 15, 20, 21]) {
      const hi = (rows - 1) / 2 - 0.6;
      expect(discRows(SMALLEST_SUNS, rows).rows).toBeCloseTo(1.6, 12);
      expect(discRows(LARGEST_SUNS, rows).rows).toBeCloseTo(hi, 12);
      expect(discRows(LARGEST_SUNS, rows).limit).toBeNull();
      expect(discRows(SMALLEST_SUNS, rows).limit).toBeNull();
    }
  });
  it("works out the two worked examples of the header at 11 rows: the Sun 2.3 rows, a 100-Sun giant 3.7 rows", () => {
    expect(discRows(1, 11).rows).toBeCloseTo(2.3, 12);
    expect(discRows(100, 11).rows).toBeCloseTo(3.7, 12);
    expect(discRows(10, 11).rows).toBeCloseTo(3.0, 12); // each tenfold step is (4.4 - 1.6) / 4 = 0.7 rows
  });
  it("grows strictly with the radius from 0.1 to 1,000 Suns at the panel's size (21 by 11)", () => {
    let last = -Infinity;
    for (let k = 0; k <= 400; k++) {
      const R = discRows(10 ** (-1 + k / 100), 11).rows;
      expect(R).toBeGreaterThan(last);
      last = R;
    }
  });
  it("makes the disc drawn grow, too: more disc characters for each tenth of a decade of radius", () => {
    const filled = (radius: number) => portrait({ teff: 5000, radius, luminosity: null, id: 9 }, { cols: 21, rows: 11 }).text.replace(/[ \n]/g, "").length;
    const counts = [0.1, 0.3, 1, 3, 10, 30, 100, 300, 1000].map(filled);
    counts.forEach((n, i) => i > 0 && expect(n).toBeGreaterThan(counts[i - 1]!));
  });
  it("draws Algol, Arcturus and Betelgeuse at three visibly different sizes (21 by 11)", () => {
    const size = (radius: number) => discRows(radius, 11).rows;
    const [algol, arcturus, betelgeuse] = [size(2.7), size(25), size(760)];
    expect(arcturus - algol).toBeGreaterThan(0.5);
    expect(betelgeuse - arcturus).toBeGreaterThan(0.5);
    const filled = (radius: number) => portrait({ teff: 5000, radius, luminosity: null, id: 9 }, { cols: 21, rows: 11 }).text.replace(/[ \n]/g, "").length;
    expect(new Set([filled(2.7), filled(25), filled(760)]).size).toBe(3);
  });
  it("holds the disc at the ends, and says so only beyond 0.1 to 1,000 Suns", () => {
    expect(discRows(1e6, 11)).toEqual({ rows: 4.4, limit: "largest" });
    expect(discRows(1e-6, 11)).toEqual({ rows: 1.6, limit: "smallest" });
    expect(discRows(1000.001, 11).limit).toBe("largest");
    expect(discRows(999, 11).limit).toBeNull();
    expect(discRows(0.0999, 11).limit).toBe("smallest");
    expect(discRows(2.7, 11).limit).toBeNull();
    expect(discRows(760, 11).limit).toBeNull();
  });
  it("still draws small stars, and tells a 0.15-Sun star from a 0.5-Sun star", () => {
    const small = portrait({ teff: 3000, radius: 0.15, luminosity: null, id: 3 }, { cols: 21, rows: 11 }).text;
    const bigger = portrait({ teff: 3000, radius: 0.5, luminosity: null, id: 3 }, { cols: 21, rows: 11 }).text;
    expect(small.replace(/[ \n]/g, "").length).toBeGreaterThan(5);
    expect(bigger.replace(/[ \n]/g, "").length).toBeGreaterThan(small.replace(/[ \n]/g, "").length);
  });
  it("leaves a star with no width as the same outline, whatever the rule", () => {
    expect(portrait({ teff: 5000, radius: null, luminosity: 3, id: 1 }, { cols: 21, rows: 11 }).text).toBe(ref({ teff: 5000, radius: null, luminosity: 3, id: 1 }, { cols: 21, rows: 11 }).text);
  });
});

describe("the promises of the design", () => {
  const figures = { teff: 6000, radius: 2, luminosity: 30, id: 424242 };
  const grid = { cols: 21, rows: 11 };
  it("gives the same picture for the same figures, every time", () => {
    const first = portrait(figures, grid);
    for (let i = 0; i < 50; i++) expect(portrait({ ...figures }, { ...grid })).toEqual(first);
  });
  it("changes only the colour when only the temperature changes", () => {
    const hot = portrait({ ...figures, teff: 20000 }, grid);
    const cool = portrait({ ...figures, teff: 3000 }, grid);
    const none = portrait({ ...figures, teff: null }, grid);
    expect(hot.text).toBe(cool.text);
    expect(hot.text).toBe(none.text);
    expect(hot.form).toBe(cool.form);
    expect(new Set([hot.colour, cool.colour, none.colour]).size).toBe(3);
  });
  it("draws a star with no temperature in the muted grey of the design, never a guessed colour", () => {
    expect(portrait({ ...figures, teff: null }, grid).colour).toBe("#a9a59d");
    expect(portrait({ ...figures, teff: Number.NaN }, grid).colour).toBe("#a9a59d");
  });
  it("seeds the grain by the id only: a new id changes the characters, not the colour or the form", () => {
    const a = portrait({ ...figures, id: 1 }, grid);
    const b = portrait({ ...figures, id: 2 }, grid);
    expect(a.text).not.toBe(b.text);
    expect(a.colour).toBe(b.colour);
    expect(a.form).toBe(b.form);
    expect(portrait({ ...figures, id: "424242" }, grid)).toEqual(portrait(figures, grid)); // a number and its text are the same seed
  });
  it("draws every figure on its own: a missing figure never changes another figure's part of the picture", () => {
    const full = portrait(figures, grid);
    const noLum = portrait({ ...figures, luminosity: null }, grid);
    expect(noLum.form).toBe("glow unknown");
    // Same disc: the middle rows' centres agree.
    expect(noLum.text.split("\n")[5]?.slice(8, 13)).toBe(full.text.split("\n")[5]?.slice(8, 13));
  });
});

describe("what it accepts", () => {
  const grid = { cols: 21, rows: 11 };
  const unknownWidth = portrait({ teff: 5000, radius: null, luminosity: 3, id: 1 }, grid);
  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, undefined, null])("treats a width of %s as unknown, never as a size", (radius) => {
    expect(portrait({ teff: 5000, radius, luminosity: 3, id: 1 }, grid)).toEqual(unknownWidth);
  });
  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY, undefined, null])("treats a true brightness of %s as unknown, never as a glow", (luminosity) => {
    expect(portrait({ teff: 5000, radius: 1, luminosity, id: 1 }, grid).form).toBe("glow unknown");
  });
  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY, undefined, null])("treats a temperature of %s as unknown and draws it grey", (teff) => {
    expect(portrait({ teff, radius: 1, luminosity: 1, id: 1 }, grid).colour).toBe("#a9a59d");
  });
  it.each([[0, 11], [21, 0], [1.5, 11], [21, Number.NaN], [201, 11], [21, 201], [-3, 11]])("refuses the grid %s by %s", (cols, rows) => {
    expect(() => portrait({ teff: 5000, radius: 1, luminosity: 1, id: 1 }, { cols, rows })).toThrow(RangeError);
  });
  it("accepts the smallest and largest grids", () => {
    expect(() => portrait({ teff: 5000, radius: 1, luminosity: 1, id: 1 }, { cols: 1, rows: 1 })).not.toThrow();
    expect(portrait({ teff: 5000, radius: 1, luminosity: 1, id: 1 }, { cols: 200, rows: 200 }).text.split("\n")).toHaveLength(200);
  });
});

describe("the shape of every picture", () => {
  it("has one line per row, no line wider than the grid, no trailing space, and only the six glyphs", () => {
    for (const { figures, cols, rows } of sweep(300)) {
      const lines = portrait(figures, { cols, rows }).text.split("\n");
      expect(lines).toHaveLength(rows);
      for (const l of lines) {
        expect(l.length).toBeLessThanOrEqual(cols);
        expect(l).toBe(l.trimEnd());
        for (const ch of l) expect(GLYPHS.includes(ch)).toBe(true);
      }
    }
  });
  it("draws the sixth glyph set the design names, faintest to brightest", () => {
    expect(GLYPHS).toBe(" .·:+*");
  });
});

describe("the maths library", () => {
  it("gives the same pictures when exp, log10 and hypot are wrong in the last digit", () => {
    const originals = { exp: Math.exp, log10: Math.log10, hypot: Math.hypot };
    const wobble = 1 + 2 * Number.EPSILON; // two units in the last place
    const cases = [...sweep(300), ...FIXTURE_FIGURES.flatMap((figures) => [[21, 11], [33, 20]].map(([cols, rows]) => ({ figures, cols: cols as number, rows: rows as number })))];
    const before = cases.map(({ figures, cols, rows }) => portrait(figures, { cols, rows }));
    const spies = [
      vi.spyOn(Math, "exp").mockImplementation((x) => originals.exp(x) * wobble),
      vi.spyOn(Math, "log10").mockImplementation((x) => originals.log10(x) * wobble),
      vi.spyOn(Math, "hypot").mockImplementation((...v: number[]) => originals.hypot(...v) / wobble),
    ];
    try {
      const after = cases.map(({ figures, cols, rows }) => portrait(figures, { cols, rows }));
      expect(spies[0]!.mock.calls.length).toBeGreaterThan(1000); // the wobble was really used (exp: the glow)
      expect(after).toEqual(before);
    } finally {
      spies.forEach((s) => s.mockRestore());
    }
  });
});

describe("speed", () => {
  it("takes well under 1 ms for a 21 by 11 portrait and for a 33 by 20 portrait", () => {
    const f = { teff: 9000, radius: 3, luminosity: 80, id: 1234567 };
    for (const [cols, rows] of [[21, 11], [33, 20]] as const) {
      for (let i = 0; i < 300; i++) portrait(f, { cols, rows }); // warm up
      const runs = 2000;
      let best = Infinity;
      for (let b = 0; b < 5; b++) {
        const t0 = performance.now();
        for (let i = 0; i < runs; i++) portrait({ ...f, id: i }, { cols, rows });
        best = Math.min(best, (performance.now() - t0) / runs);
      }
      expect(best).toBeLessThan(1);
    }
  });
});
