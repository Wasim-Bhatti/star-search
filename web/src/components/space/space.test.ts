// Study tier: PLUMBING
//
// The words on the cards, and the address codes: right for real stars, and safe with nonsense.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeCatalogue, parsePlanets, type Planet } from "../../lib/data";
import { impression } from "../../lib/space/models/otherworlds";
import { NO_FACE } from "../../lib/space/models/faces";
import { fromCode, toCode } from "./address";
import { parseNamed } from "../../lib/space/farnames";
import { homeOf, placesIn } from "./placelist";
import { parseQuasars } from "../../lib/space/quasarstories";
import { earthThen, faceWords, famousQuasarCard, holeCard, farGalaxyCard, farStarCard, type FarStar, galaxyCard, lightLeft, lightWords, planetCard, starCard, sunsOf, widthWords } from "./facts";

const FAR = { key: "r1", row: 0, ly: 2.7e9, quasar: false, mag: -22, kelvin: 5000, radiusLy: 5e4, kind: 3, guessed: { size: true, tilt: true, kind: true, colour: false, brightness: false }, rough: false, who: null } as const;
describe("places to visit inside another galaxy", () => {
  const named = parseNamed(JSON.parse(readFileSync("public/data/space/far-stars/named.json", "utf8")));
  it("are asked for at the galaxy itself and at each star in it, and nowhere else", () => {
    expect(homeOf({ kind: "mark", index: 3 }, "Andromeda Galaxy")).toBe("m31");
    expect(homeOf({ kind: "deep", layer: "galaxies", index: 3 }, "Large Magellanic Cloud")).toBe("lmc");
    expect(homeOf({ kind: "far", in: "m33", key: "r1", row: 0 }, "anything")).toBe("m33");
    for (const t of [{ kind: "far", key: "r1", row: 0 }, { kind: "star", row: 1 }, { kind: "deep", layer: "galaxies", index: 1 }] as const) expect(homeOf(t, "Messier 81")).toBeNull();
  });
  it("say what each is, and lead to its address", () => {
    for (const home of ["m31", "m33", "lmc", "smc"] as const) expect(placesIn(home, named).length, home).toBeGreaterThan(2);
    expect(placesIn("lmc", named).find((p) => p.name === "R136a1")).toEqual({ name: "R136a1", what: "The heaviest star known", target: { kind: "listed", list: "lmc", number: "r136a1" } });
  });
});
describe("the card of a famous quasar", () => {
  const quasars = parseQuasars(JSON.parse(readFileSync("public/data/space/famous-quasars.json", "utf8")));
  const card = (name: string) => famousQuasarCard(quasars.find((q) => q.name === name)!, farGalaxyCard(name, { ...FAR, quasar: true, who: { list: "quaia", number: "1", by: "quaia", off: null, named: null } }, NO_FACE));
  it("tells its story first and does not say that it has no name", () => {
    expect(card("3C 273")).toMatchObject({ title: "3C 273", what: "The first quasar anyone understood." });
    expect(card("3C 273").lines[0]).toMatch(/^It looks like a faint star/);
    for (const { name } of quasars) expect(card(name).lines.join(" "), name).not.toMatch(/has no name/);
  });
  it("says how its black hole was weighed, and who doubts it", () => {
    expect(card("3C 273").lines.join(" ")).toContain("weighs about 300 million times as much as the Sun");
    expect(card("TON 618").lines.join(" ")).toContain("weighs perhaps 66 billion times");
    expect(card("TON 618").honest).toMatch(/Nobody has measured its weight/);
    expect(card("TON 618").honest).not.toMatch(/usual weight/);
    expect(card("H1821+643").lines.join(" ")).toContain("between 1.6 billion and 32 billion times");
    expect(card("OJ 287").lines.join(" ")).toContain("Those who see two black holes there");
    expect(card("3C 48").honest).toMatch(/usual weight/);
    const { hole } = quasars.find((q) => q.name === "J0529-4351")!;
    expect(holeCard("J0529-4351", hole!.suns, null, 0, null, hole).honest).toMatch(/^Its weight is measured, from how fast the gas.*17 billion/);
  });
});
const LONE: FarStar = { home: "m31", ly: 2.46e6, mag: -5, kelvin: 8000, depth: "disc", story: null };
const at = (p: string) => `public/data/map/${p}`;
const names = ["glon_deg", "glat_deg", "dist_pc", "dist_class", "mag", "teff_k", "star_id"] as const;
const stars = decodeCatalogue(JSON.parse(readFileSync(at("stars/columns.json"), "utf8")), Object.fromEntries(names.map((n) => [n, new Uint8Array(readFileSync(at(`stars/${n}.bin`))).buffer])));
const planets = parsePlanets(JSON.parse(readFileSync(at("planets.json"), "utf8")));

describe("address codes", () => {
  it("come back as they went out", () => {
    for (const code of ["sun", "body-Saturn", "star-32349", "star-70890-0", "mark-3", "scene-web", "galaxies-5", "clusters-3", "globulars-7", "nebula-0", "nebula-1046", "pgc-14993", "desi-39627733772076551-r012", "quaia-4800195161003160960-q0123", "2mrs-12345678901234567-r7"]) {
      const t = fromCode(code, stars, 21, planets, () => 100);
      expect(t, code).not.toBeNull();
      expect(toCode(t!, stars)).toBe(code);
    }
  });
  it("refuse anything that is not one of ours", () => {
    for (const code of ["", "star-", "star-1e9", "star-99999999", "star--1", "body-Krypton", "body-__proto__", "scene-constructor", "scene-", "mark-21", "mark-1.5", "<img src=x>", "star-32349%00", "galaxies-100", "clusters-", "quasars-5", "nebula-", "nebula-5000", "nebula--1", "nebula-1.5", "pgc-0", "pgc-1e3", "desi-5", "desi-5-", "desi-5-r8", "desi-5-r/../x", "desi-123456789012345678901-r1", "nobody-5-r1"])
      expect(fromCode(code, stars, 21, planets, () => 100), code).toBeNull();
  });
  it("name a far galaxy by its number in a survey, and never by its row, which moves", () => {
    const t = { kind: "galaxy", key: "r01", row: 7 } as const;
    expect(toCode(t, stars, () => ({ list: "desi", number: "39627733772076551", way: "r0123" }))).toBe("desi-39627733772076551-r0123");
    expect(toCode(t, stars, () => null)).toBe("scene-web"); // its number is still on the way
  });
  it("read a planet that is not there as its star", () => {
    expect(fromCode("star-32349-7", stars, 21, planets, () => 100)).toEqual(fromCode("star-32349", stars, 21, planets, () => 100));
  });
  it("do not go to a star whose distance nobody knows", () => {
    const row = [...stars.derived.distLy].findIndex((d) => d !== d);
    expect(fromCode(`star-${stars.column("star_id")[row]}`, stars, 21, planets, () => 100)).toBeNull();
  });
});

describe("the words", () => {
  it("say when the light left", () => {
    expect(lightLeft(8.6, 2026)).toContain("about 8.6 years ago");
    expect(lightLeft(500, 2026)).toContain("year 1530");
    expect(lightLeft(3000, 2026)).toContain("970 BC");
    expect(lightLeft(20_000, 2026)).toContain("20,000 years ago");
  });
  it("compare sizes with something one can picture", () => {
    expect(widthWords(0.0084)).toContain("0.92 times as wide as the Earth");
    expect(widthWords(0.154)).toContain("15%");
    expect(widthWords(1.1)).toContain("as wide as the Sun");
    expect(widthWords(764)).toContain("past the orbit of Mars");
    expect(widthWords(1400)).toContain("Jupiter");
  });
  it("say which gives more light", () => {
    expect(lightWords(25)).toContain("25 times as much light as the Sun");
    expect(lightWords(0.0017)).toContain("The Sun gives out about 590 times");
  });
  it("always say what is measured and what is drawn", () => {
    const n = { kelvin: 5790, radiusSuns: 1.2, lightSuns: 1.5 };
    const p = planets.get(70890)![0];
    for (const c of [starCard("A", n, 4.3, 0, false, 2026), planetCard(p, 230, 0.05, "A"), galaxyCard("M", 3, 7e4, 2.5e6), galaxyCard("M", 0, null, 2.5e6)]) {
      expect(c.honest).toMatch(/measure/i);
      expect(c.honest).toMatch(/drawn|invented|sketch/i);
    }
    expect(planetCard(p, 230, 0.05, "A").honest).toContain("Artist's impression");
  });
  it("say what nobody measured, and which planet is in doubt", () => {
    const p = { ...planets.get(70890)![0], radiusEarth: 1.02, massEarth: 1.07, widthByRule: undefined, atLeast: undefined } as Planet;
    const said = (more: Partial<typeof p>): string => { const c = planetCard({ ...p, ...more }, 230, 0.05, "A"); return `${c.what} ${c.lines.join(" ")}`; };
    expect(said({ widthByRule: true, atLeast: true })).toMatch(/Nobody has measured that.*at least 1\.1 times as much/);
    expect(said({ method: "Transit" })).not.toMatch(/Nobody|at least|sure/);
    expect(said({ doubt: true })).toContain("Not every astronomer is sure");
    expect(said({ method: "Imaging" })).not.toContain("Without any air");
    expect(said({ method: "Imaging", warmSeen: true })).toContain("Its own glow shows that it is about -43 °C");
    expect(said({ method: "Transit", radiusEarth: 0.71, atMost: true })).toContain("It is at most about 0.71 times as wide as the Earth.");
  });
  it("say that nobody has seen the rings we draw, and only where we draw some", () => {
    const honest = (name: string): string => planetCard({ ...planets.get(70890)![0], name, radiusEarth: 12, massEarth: 100, periodD: 5000, method: "Radial Velocity" }, 120, 6, "A").honest;
    const all = Array.from({ length: 12 }, (_, i) => `world ${i}`).map((n) => [honest(n).includes("Nobody has seen rings there."), impression({ name: n, radiusEarth: 12, massEarth: 100, periodD: 5000 }, 120).style.rings]);
    expect(all.every(([said, drawn]) => said === drawn)).toBe(true);
    expect(new Set(all.map(([said]) => said)).size).toBe(2);
  });
  it("give the light of a far galaxy fewer years than the galaxy has light years, and the same near us", () => {
    expect(galaxyCard("M", 3, 7e4, 2.5e6).lines[0]).toBe("It is about 2.5 million light years away, so we see it as it was about 2.5 million years ago.");
    expect(farGalaxyCard("M", FAR, NO_FACE).lines[0]).toBe("It is about 2.7 billion light years away today. Its light set out about 2.5 billion years ago, when it was nearer: space has stretched since.");
    expect(farGalaxyCard("M", { ...FAR, quasar: true, ly: 2.8e10 }, NO_FACE).lines[0]).toMatch(/28 billion light years away today.*about 13 billion years ago/);
  });
  it("say of a far galaxy what is measured and what is a guess", () => {
    const card = (guessed: Partial<typeof FAR.guessed> | object, more = {}) => farGalaxyCard("PGC 5", { ...FAR, ...more, guessed: { ...FAR.guessed, ...guessed } }, NO_FACE);
    expect(card({}).what).toBe("Its type is not in the lists we use."); // the kind is a guess, so the card does not say it
    expect(card({}).honest).toContain("Its place is measured. Its size, tilt and type are guesses, taken from another galaxy");
    expect(card({}).lines).toContain("Its size is not in the lists we use.");
    expect(card({ size: false, tilt: false, kind: false }, { rough: true })).toMatchObject({ what: "A spiral galaxy.", honest: expect.stringMatching(/^Its place is measured, its distance roughly\. Its size, tilt and type are measured too\. Every star/) });
    expect(card({ size: false }).honest).toContain("Its size is measured too. Its tilt and type are guesses");
    expect(card({}, { who: { list: "desi", number: "39627733772076551", by: "desi", off: 0, named: null } }).lines).toContain("It has no name. In the DESI list it is number 39627733772076551.");
  });
  it("say what the Earth was like when a galaxy's light set out", () => {
    const said = [1.6e5, 2.5e6, 3e7, 1.5e8, 4e8, 7e8, 2e9, 4.5e9, 6e9, 2e10].map((ly) => earthThen(ly)?.words ?? "");
    const age = ["people like us already lived", "no people like us", "big dinosaurs were gone", "dinosaurs lived", "no dinosaurs yet", "first animals", "no animals yet", "Earth was young", "no Earth yet", "no Earth yet"];
    said.forEach((s, i) => expect(s).toContain(age[i]));
    expect(galaxyCard("M", 3, 7e4, 1.5e8).lines[1]).toBe("When it set out, dinosaurs lived on Earth.");
  });
  it("keep quiet about the time when nobody knows whether people like us lived", () => {
    expect([100, 5e5].map(earthThen)).toEqual([null, null]);
  });
  it("say for a star of another galaxy whose distance it has", () => {
    const lone = farStarCard(LONE, 2026);
    expect(lone.title).toBe("A star in the Andromeda Galaxy");
    expect(lone.lines[0]).toMatch(/^Its galaxy is about 2\.5 million light years away\./);
    expect(lone.lines).toContain("We see it shine like about 8,600 Suns.");
    expect(lone.honest).toContain("put it in the galaxy's disc");
    expect(lone.honest).toContain("up to 15 may be stars of our own galaxy");
    const beating = farStarCard({ ...LONE, home: "smc", ly: 2.05e5, depth: "beat" }, 2026);
    expect(beating.lines.slice(0, 2)).toEqual(["It is about 210,000 light years away. Its own beat tells us that.", "When it set out, people like us already lived on Earth."]);
    expect(beating.honest).not.toContain("not known");
    expect(farStarCard({ ...LONE, home: "smc", depth: "lot" }, 2026).honest).toContain("like that of the beating stars beside it");
  });
  it("tell for the hottest that eyes miss most of their light, and that a galaxy with measured stars has some", () => {
    expect(farStarCard({ ...LONE, kelvin: 46_000 }, 2026).lines.join()).toContain("Most of its light is ultraviolet");
    expect(farStarCard(LONE, 2026).lines.join()).not.toContain("ultraviolet");
    expect(galaxyCard("Andromeda Galaxy", 3, 7e4, 2.4e6).honest).toContain("Its brightest stars are real");
    expect(galaxyCard("Messier 81", 3, 7e4, 1.2e7).honest).toContain("Its single stars are not in our data");
  });
  it("tell a far star's story, and claim no light for one that is gone", () => {
    const gone = farStarCard({ ...LONE, home: "lmc", ly: 1.6e5, mag: null, kelvin: null, story: { name: "V", what: "A star that exploded", story: "It is gone." } }, 2026);
    expect([gone.title, gone.what, gone.lines[0], gone.lines[1]]).toEqual(["V", "A star that exploded.", "It is gone.", "It is in the Large Magellanic Cloud."]);
    expect(gone.lines[2]).toBe("Its galaxy is about 160,000 light years away. So what we saw there happened about 160,000 years ago: its light took that long to reach us.");
    expect(gone.honest).toContain("only marks the place");
    expect(gone.lines.join() + gone.honest).not.toMatch(/Suns|°C|colour|in front|pattern|you see/);
  });
  it("turn a true brightness into Suns", () => {
    expect([4.65, -21, -22.5, -26.7, -29.6].map(sunsOf)).toEqual(["1", "18 billion", "72 billion", "3.5 trillion", "50 trillion"]);
    expect(farGalaxyCard("M", { ...FAR, guessed: { ...FAR.guessed, brightness: true } }, NO_FACE).lines.join()).not.toContain("Suns");
  });
  it("say who judged a galaxy's arms, and only what the program was sure of", () => {
    const sure = 83;
    expect(faceWords({ arms: { answer: 2, sure }, bar: { answer: 3, sure } })).toBe("Two arms and a strong bar. A computer program judged that from its photograph.");
    expect(faceWords({ merging: { answer: 4, sure } })).toMatch(/^It is merging with another galaxy\. A computer program/);
    expect([faceWords({}), faceWords({ bar: { answer: 1, sure } }), faceWords({ bulge: { answer: 2, sure }, merging: { answer: 1, sure } })]).toEqual([null, null, null]);
    expect(galaxyCard("M", 3, 7e4, 2.5e6, { kindBy: "program" }).honest).toContain("program judged its type");
  });
  it("lets a planet shine by its own heat only where that is hot enough, and only where its star is what heats it", () => {
    const giant = { massEarth: 900, periodD: 1.5 };
    const kelt = impression({ ...giant, name: "KELT-9 b", radiusEarth: 21.7 }, 3790, 9270);
    expect(kelt.style.heat.slice(2)).toEqual([9270, 3790]);
    expect(kelt.words).toContain("shines");
    expect(impression({ ...giant, name: "HD 209458 b", radiusEarth: 15 }, 1450, 6070).words).not.toContain("shines");
    // 0 for the star: it counts for nothing.
    expect(impression({ ...giant, name: "a young one, hot from its birth", radiusEarth: 15, warmSeen: true }, 2300, 6000).style.heat[2]).toBe(0);
  });

  it("give every real planet a look and a description", () => {
    for (const list of planets.values()) for (const p of list) {
      const { style, words } = impression(p, p.kelvin ?? 300);
      expect(words.length).toBeGreaterThan(8);
      expect([...style.colourA, ...style.colourB, ...(style.air?.depth ?? []), style.seed].every((x) => x >= 0 && Number.isFinite(x))).toBe(true);
      expect(impression(p, p.kelvin ?? 300).style).toEqual(style); // the same each visit
    }
  });
});
