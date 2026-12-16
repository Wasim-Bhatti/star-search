// Study tier: PLUMBING
//
// Specifies the words that go with a portrait: the text alternative a screen reader reads,
// and the one-line caption under the picture. It says what "honest" means for them: every
// number is one of the star's own figures (rounded, and said to be "about"), every figure
// that is missing is named as missing, an estimate is called an estimate, and a disc that
// is drawn at the largest or smallest size the picture holds is not passed off as to scale.
//
// How it is checked: the words are built from the same figures the picture is drawn from, by one pure
//   function, so they cannot drift from the picture. The tests check phrases that matter
//   (what is missing, what is estimated, what is capped) and, for every fixture star, that
//   each number in the sentence is a rounding of a figure the star has, or the Sun's
//   temperature, which the text gives for comparison. They do not pin every word, so a
//   later edit for clarity does not break them, but they do pin the readability promises:
//   no em dash, no jargon, sentences of at most 30 words.
import { describe, expect, it } from "vitest";
import { plainNumber, portraitWords, type PortraitStar } from "./words";
import { FIXTURE_STARS, starNamed } from "./testing";

const star = (over: Partial<PortraitStar> = {}): PortraitStar => ({
  name: "Test star", teff: 5000, radius: 1.5, luminosity: 20, id: 7, tempEstimated: false, ...over,
});
const alt = (s: PortraitStar, grid = { cols: 21, rows: 11 }) => portraitWords(s, grid).alt;
const caption = (s: PortraitStar, grid = { cols: 21, rows: 11 }) => portraitWords(s, grid).caption;

describe("plainNumber", () => {
  it.each([
    [12445, 3, "12,400"], [2829, 3, "2,830"], [5170, 3, "5,170"], [0.154, 2, "0.15"], [359.34, 2, "360"], [75.9218, 2, "76"],
    [5.3991, 2, "5.4"], [0.0017, 2, "0.0017"], [0.0038, 2, "0.0038"], [0.0112, 2, "0.011"], [90000, 2, "90,000"], [760, 2, "760"],
    [1, 2, "1"], [2.7, 2, "2.7"], [1234567, 2, "1,200,000"],
  ])("writes %s to %s significant figures as %s", (x, sf, expected) => {
    expect(plainNumber(x, sf)).toBe(expected);
  });
  it("never writes an exponent and never claims more than six decimals", () => {
    expect(plainNumber(0.00000004, 2)).toBe("under 0.000001");
    expect(plainNumber(1e-5, 2)).toBe("0.00001");
  });
});

describe("a star with every figure", () => {
  const words = alt(star({ name: "Algol", teff: 12445, radius: 2.7, luminosity: 180 }));
  it("names the star and says the portrait is drawn in characters by a fixed rule", () => {
    expect(words).toMatch(/^Portrait of Algol, drawn in characters by a fixed rule\./);
  });
  it("gives each figure as 'about', with its unit, and the Sun for comparison", () => {
    expect(words).toContain("about 12,400 K");
    expect(words).toContain("The Sun is about 5,800 K");
    expect(words).toContain("about 2.7 times as wide as the Sun");
    expect(words).toContain("about 180 times the Sun's light");
  });
  it("says what the colour, the disc and the glow stand for", () => {
    expect(words).toMatch(/colour comes from its temperature/);
    expect(words).toMatch(/glow/);
  });
  it("has a plain caption", () => {
    expect(caption(star())).toBe("Drawn by rule from its temperature, width and true brightness.");
  });
});

describe("a figure that is missing is said to be missing, and nothing is made up for it", () => {
  it("width unknown: an outline that does not show size", () => {
    const s = star({ radius: null });
    expect(alt(s)).toContain("Its width is not known, so this is an outline.");
    expect(alt(s)).toContain("The outline is the same size for every star like this.");
    expect(alt(s)).not.toMatch(/times as wide/);
    expect(caption(s)).toBe("Drawn by rule. Its width is not known, so this is an outline.");
  });
  it("width unknown but brightness known: gives the brightness and says the outline does not show it", () => {
    const s = star({ radius: null, luminosity: 180 });
    expect(alt(s)).toContain("about 180 times the Sun's light");
    expect(alt(s)).toContain("This outline does not show it.");
    expect(alt(s)).not.toMatch(/glow/);
  });
  it("width and brightness unknown: says the brightness is not known", () => {
    expect(alt(star({ radius: null, luminosity: null }))).toContain("Its true brightness is not known.");
  });
  it("brightness unknown: no glow, and says so", () => {
    const s = star({ luminosity: null });
    expect(alt(s)).toContain("Its true brightness is not known, so there is no glow.");
    expect(alt(s)).toContain("about 1.5 times as wide as the Sun");
    expect(caption(s)).toBe("Drawn by rule. Its true brightness is not known, so there is no glow.");
  });
  it("temperature unknown: grey, and says so", () => {
    const s = star({ teff: null });
    expect(alt(s)).toContain("Its temperature is not known, so the portrait is grey.");
    expect(alt(s)).not.toMatch(/colour comes from/);
    expect(caption(s)).toBe("Drawn by rule. Its temperature is not known, so it is grey.");
  });
  it("every figure unknown: all three said, in one caption", () => {
    const s = star({ teff: null, radius: null, luminosity: null });
    expect(caption(s)).toBe("Drawn by rule. Its temperature is not known, so it is grey. Its width is not known, so this is an outline.");
    expect(alt(s)).toMatch(/grey/);
    expect(alt(s)).toMatch(/outline/);
  });
  it("treats a figure that is zero, negative, infinite or NaN as missing, as the picture does", () => {
    expect(alt(star({ radius: 0 }))).toContain("width is not known");
    expect(alt(star({ luminosity: -1 }))).toContain("true brightness is not known");
    expect(alt(star({ teff: Number.NaN }))).toContain("temperature is not known");
    expect(alt(star({ teff: Number.POSITIVE_INFINITY }))).toContain("temperature is not known");
  });
});

describe("a rough figure is said to be rough", () => {
  it("calls an estimated temperature an estimate, in the picture's words and its caption", () => {
    const s = star({ teff: 5170, tempEstimated: true });
    expect(alt(s)).toContain("about 5,170 K. That is an estimate from its type of star.");
    expect(caption(s)).toBe("Drawn by rule. Its temperature is an estimate.");
  });
  it("does not call a measured temperature an estimate", () => {
    expect(alt(star({ tempEstimated: false }))).not.toMatch(/estimate/);
  });
  it("says nothing about an estimate when there is no temperature to estimate", () => {
    expect(alt(star({ teff: null, tempEstimated: true }))).not.toMatch(/estimate/);
  });
});

describe("a disc that cannot be drawn to scale says so", () => {
  it("too big for the picture: says the disc is as large as the picture allows", () => {
    expect(alt(star({ radius: 1500 }))).toContain("That is too big to draw to scale here, so the disc is as large as the picture allows.");
    expect(alt(star({ radius: 1000.5 }))).toContain("too big to draw to scale"); // the picture's sizes now span 0.1 to 1,000 Suns
    expect(alt(star({ radius: 1000 }))).not.toContain("too big");
    expect(alt(star({ radius: 1500 }), { cols: 33, rows: 20 })).toContain("too big"); // the range is the same in every picture height
  });
  it("too small for the picture: says the disc is as small as the picture allows", () => {
    expect(alt(star({ radius: 0.01 }))).toContain("That is too small to draw to scale here, so the disc is as small as the picture allows.");
    expect(alt(star({ radius: 0.1 }))).not.toContain("too small");
  });
  it("says nothing of the kind for a size the picture can show", () => {
    for (const radius of [0.1, 0.15, 1, 2.6, 25, 359, 760, 1000]) expect(alt(star({ radius }))).not.toMatch(/to scale/); // Algol, Arcturus and Betelgeuse sizes are all drawn
  });
});

describe("it is written for a twelve year old", () => {
  const cases = [
    star(), star({ teff: null }), star({ radius: null }), star({ luminosity: null }), star({ radius: 1400 }), star({ radius: 0.01 }),
    star({ tempEstimated: true }), star({ teff: null, radius: null, luminosity: null }),
  ];
  it.each(cases.map((s, i) => [i, s] as const))("case %s has no em dash, no jargon and short sentences", (_i, s) => {
    const text = alt(s) + " " + caption(s);
    expect(text).not.toMatch(/[—–]/);
    expect(text).not.toMatch(/luminosity|effective temperature|radius|photometr|parallax|ASCII/i);
    for (const sentence of text.split(/(?<=\.)\s+/)) expect(sentence.split(/\s+/).length).toBeLessThanOrEqual(30);
  });
});

describe("no number in the words is invented (all 50 fixture stars)", () => {
  it.each(FIXTURE_STARS.map((s) => [s.name, s] as const))("%s", (_name, s) => {
    const words = alt(s) + " " + caption(s);
    const allowed = new Set<string>(["5,800"]); // the Sun, for comparison
    if (s.teff !== null) allowed.add(plainNumber(s.teff, 3));
    if (s.radius !== null) allowed.add(plainNumber(s.radius, 2));
    if (s.luminosity !== null) allowed.add(plainNumber(s.luminosity, 2));
    const found = (words.replace(/Portrait of .*?, drawn/, "Portrait, drawn").match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/\.$/, ""));
    for (const n of found) expect(allowed.has(n), `${n} in: ${words}`).toBe(true);
    if (s.teff === null) expect(words).toMatch(/temperature is not known/);
    if (s.radius === null) expect(words).toMatch(/width is not known/);
  });
  it("says Sirius has no glow and Algol has only an outline, as the fixtures hold it", () => {
    expect(alt(starNamed("Sirius"))).toContain("no glow");
    expect(alt(starNamed("Algol"))).toContain("this is an outline");
  });
});
