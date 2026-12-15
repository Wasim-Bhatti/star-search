// Study tier: SUPPORTING
//
// Specifies the portrait rule. It says what "correct" means before `portrait.ts` is read:
// the output is compared with the design's own reference script (frozen strings in
// `golden.json`, and the live script over a sweep of inputs), with a few pictures worked out
// by hand, and with the promises the design makes: the same figures give the same picture,
// a change of temperature changes only the colour, and a missing figure is never guessed.
//
// Approach and trade-offs:
//   The reference is the function `portrait()` in the design's concept script, so the test
//   imports that script and compares every character. A frozen copy (`golden.json`) is also
//   kept, so that the day the design changes the rule on purpose, this test fails twice and
//   a person has to say so. The sweep uses a small fixed number generator of its own, so it
//   draws the same inputs on every run. The "maths library" test replaces `Math.sin`,
//   `Math.exp`, `Math.log10` and `Math.hypot` with versions that are wrong in the last digit
//   (the ECMAScript standard lets engines differ there) and checks that no picture changes:
//   it shows how far a character is from the edge of its glyph band, but it cannot replace
//   running the same test in Safari and Firefox, which was not done.
import { describe, expect, it, vi } from "vitest";
import golden from "./golden.json";
import { GLYPHS, discRows, portrait, type Figures } from "./portrait";
import { FIXTURE_FIGURES } from "./testing";

// The design's reference, written in plain JavaScript.
import * as reference from "../../../../docs/design/concept/source/build-concept-v2.mjs";
const ref = reference.portrait as (f: unknown, g: unknown) => { text: string; colour: string; form: string };

type Golden = { name: string; figures: Figures; cols: number; rows: number; expected: { text: string; colour: string; form: string } };

describe("golden strings from the reference script", () => {
  it("holds the five textbook stars and every missing-figure form", () => {
    const names = new Set((golden as Golden[]).map((g) => g.name));
    for (const n of ["Proxima Centauri", "The Sun", "Algol", "Arcturus", "Betelgeuse", "Width unknown", "Glow unknown", "Temperature unknown"]) {
      expect(names.has(n)).toBe(true);
    }
  });
  it.each((golden as Golden[]).map((g) => [`${g.name} ${g.cols} by ${g.rows}`, g] as const))("%s is identical to the reference, character for character", (_n, g) => {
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

describe("the port against the live reference script", () => {
  it("agrees on 600 swept inputs, including missing figures and extreme sizes", () => {
    for (const { figures, cols, rows } of sweep(600)) expect(portrait(figures, { cols, rows })).toEqual(ref(figures, { cols, rows }));
  });
  it("agrees on the 50 fixture stars at three grids", () => {
    for (const f of FIXTURE_FIGURES) for (const [cols, rows] of [[21, 11], [33, 20], [19, 11]]) {
      expect(portrait(f, { cols, rows })).toEqual(ref(f, { cols, rows }));
    }
  });
  it("uses the reference's own grid when none is given (31 by 15)", () => {
    const f = { teff: 6000, radius: 1.2, luminosity: 2, id: 77 };
    expect(portrait(f)).toEqual(ref(f, {}));
    expect(portrait(f).text.split("\n")).toHaveLength(15);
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

describe("the disc size rule: 3.8 + 1.6 x log10(radius in Suns) rows", () => {
  it("gives the Sun 3.8 rows and each tenfold step 1.6 rows", () => {
    expect(discRows(1, 21).rows).toBeCloseTo(3.8, 12);
    expect(discRows(10, 21).rows).toBeCloseTo(5.4, 12);
    expect(discRows(0.1, 21).rows).toBeCloseTo(2.2, 12);
    expect(discRows(1, 21).limit).toBeNull();
  });
  it("keeps the disc between 1.6 rows and 0.6 rows short of the middle, and says when it did", () => {
    // 11 rows: the middle is 5 rows from the edge, so the largest disc is 4.4 rows.
    expect(discRows(1e6, 11)).toEqual({ rows: 4.4, limit: "largest" });
    expect(discRows(1e-6, 11)).toEqual({ rows: 1.6, limit: "smallest" });
    expect(discRows(2.3, 11).limit).toBeNull();
    expect(discRows(2.5, 11).limit).toBe("largest"); // in the 21 by 11 panel anything over about 2.4 Suns looks the same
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
  it("gives the same pictures when sin, exp, log10 and hypot are wrong in the last digit", () => {
    const originals = { sin: Math.sin, exp: Math.exp, log10: Math.log10, hypot: Math.hypot };
    const wobble = 1 + 2 * Number.EPSILON; // two units in the last place
    const cases = [...sweep(300), ...FIXTURE_FIGURES.flatMap((figures) => [[21, 11], [33, 20]].map(([cols, rows]) => ({ figures, cols: cols as number, rows: rows as number })))];
    const before = cases.map(({ figures, cols, rows }) => portrait(figures, { cols, rows }));
    let flip = 1;
    const spies = [
      vi.spyOn(Math, "sin").mockImplementation((x) => originals.sin(x) * ((flip = -flip), wobble ** flip)),
      vi.spyOn(Math, "exp").mockImplementation((x) => originals.exp(x) * wobble),
      vi.spyOn(Math, "log10").mockImplementation((x) => originals.log10(x) * wobble),
      vi.spyOn(Math, "hypot").mockImplementation((...v: number[]) => originals.hypot(...v) / wobble),
    ];
    try {
      const after = cases.map(({ figures, cols, rows }) => portrait(figures, { cols, rows }));
      expect(spies[0]!.mock.calls.length).toBeGreaterThan(1000); // the wobble was really used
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
