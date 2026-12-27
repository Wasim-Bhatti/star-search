// Study tier: SUPPORTING
//
// Checks the guide on the files the site ships: articles, references, tonight's list, kinds, missions
// and questions.
//
// Approach and trade-offs:
//   A mission nobody can finish, or a question whose answer is a coin toss, would look fine in a test
//   on made-up stars. So these run on the real catalogue, and ask of every mission whether something
//   on our map completes it, and of a few hundred questions whether the measurements bear the answer.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Report, Target } from "../space/engine";
import { foundWords, guidePage, knownThings, parseKnown, parseShard, shardOf, versionOf } from "./articles";
import { howKnown, asText, bibtex, linkOf, listOf, loadRefs, paperAt, REFS, refsFor, written, type RefId } from "./cite";
import { findOne, kindHere, KINDS, planetKind } from "./kinds";
import { EMPTY, readLogbook, writeLogbook } from "./logbook";
import { doneNow, MISSIONS, sunToMoon } from "./missions";
import { apartWords, around, nearest } from "./near";
import { wonderAt } from "./wonders";
import { withNicknames } from "./nicknames";
import { byNumber, parseQuasars } from "../space/quasarstories";
import { find, keysFor } from "../search";
import { apart, nextQuestion, TOPICS } from "./quiz";
import { CLOUD_AID, inSky, keyOf, SHINES, WORLD_AID } from "./subject";
import { cityOf, clockAt, guessSpot, moonFace, parseZones, tonight, whereWords } from "./tonight";
import type { Card } from "../../components/space/facts";
import { abroadLines, quasarLines } from "../../components/guide/sources";
import { parseNamed } from "../space/farnames";
import { parseClouds } from "../space/models/clouds";
import { BODIES } from "../space/worlds";
import { abroadEntries, cloudEntries, quasarEntries } from "./nicknames";
import { pairCard } from "./pairs";
import { readJson, shippedWorld, sourceOf } from "./world.testing";

const w = await shippedWorld();
await loadRefs(sourceOf("guide"));
const star = (name: string): Target & { kind: "star" } => ({ kind: "star", row: w.names!.proper.indexOf(name) });
const mark = (name: string): Target => ({ kind: "mark", index: w.space.index.landmarks.findIndex((m) => m.name === name) });
const cloud = (name: string): Target => {
  for (let index = 0, c = w.universe.cloud(0); c !== null; c = w.universe.cloud(++index)) if (c.name === name) return { kind: "nebula", index };
  throw new Error(`no cloud is called ${name}`);
};
const report = (target: Target, more: Partial<Report> = {}): Report => ({
  target, standing: false, reachLy: 1, fromSunLy: 1, flying: false, speed: 0, picked: null, choices: [], missed: 0, lock: { target, on: true }, inside: false, stage: "off", heart: "none", timed: false, loaded: 6, around: { scale: "stars", name: null, ratio: 1, nearestLy: 1, known: true }, clock: { days: 9855, rate: 0, live: true }, ...more,
});
const day = (iso: string): number => Date.parse(iso) / 86_400_000 - 10_957.5;

describe("articles", () => {
  it("looks for a key in the file that Python put it in", () => {
    expect(["star:32349", "galaxies:NGC 1300", "name:The Sun", "planet:Kepler-10 b", "name:Boötes"].map(shardOf)).toEqual([22, 25, 1, 48, 22]);
  });
  it("refuses a wrong file, and leaves out a wrong part", () => {
    expect(() => parseShard({ format: "else" }, "a")).toThrow();
    const file = (e: unknown) => ({ format: "star-search-guide", version: 1, read: "2026-12-25", entries: { a: e } });
    expect(parseShard(file({ title: "T", revision: 5, item: "Q1", says: "It is.", mag: 3 }), "a").entry).toEqual({ article: { title: "T", revision: 5, item: "Q1", says: "It is." }, by: null, year: null, mag: 3 });
    expect(parseShard(file({ title: "T", revision: 5, item: "javascript:", says: "It is.", year: 1785 }), "a").entry).toEqual({ article: null, by: null, year: 1785, mag: null });
    expect(parseShard(file(1), "a").entry).toBeNull();
    expect(parseShard(file({}), "toString").entry).toBeNull();
    expect(parseKnown({ format: "star-search-guide", version: 1, read: "2026-12-25", names: [["star:1", 3, "Dog Star"], ["x"], 4] })).toEqual([{ key: "star:1", languages: 3, also: ["Dog Star"] }]);
  });
  it("says who found a thing, as far as it is known", () => {
    const e = { article: null, by: null, year: null, mag: null };
    expect(foundWords(e)).toBeNull();
    expect(foundWords({ ...e, year: 1785 })).toBe("Found in 1785.");
    expect(foundWords({ ...e, by: "William Herschel", year: 1785 })).toBe("Found by William Herschel in 1785.");
  });
  it("names who first wrote of Andromeda, and the thesis that says so", async () => {
    const { entry } = await guidePage(sourceOf("guide"), "galaxies:Messier 31");
    expect(foundWords(entry!)).toBe("First written about by Abd al-Rahman al-Sufi, in about 964.");
    expect(paperAt(entry!.foundIn!)).toBe("alSufi");
  });
  it.runIf(existsSync("public/data/guide/names.json"))("has the well-known things, each with its version", async () => {
    const guide = sourceOf("guide");
    for (const t of [star("Sirius"), star("Betelgeuse"), mark("Pleiades"), { kind: "body", name: "Saturn" } as const, { kind: "sun" } as const, cloud("Orion Nebula"), cloud("Medusa Nebula")]) {
      const { entry } = await guidePage(guide, keyOf(t, w)!);
      expect(entry?.article?.says.length, JSON.stringify(t)).toBeGreaterThan(40);
      expect(versionOf(entry!.article!)).toMatch(/^https:\/\/en\.wikipedia\.org\/w\/index\.php\?oldid=\d+$/);
    }
    const known = await knownThings(guide);
    expect(known.length).toBeGreaterThan(1000);
    expect(known.find((k) => k.also.includes("Black Eye Galaxy"))?.key).toBe("galaxies:Messier 64");
  });
});

describe("references", () => {
  it("stand behind every story of a star in another galaxy", () => {
    const stories = parseNamed(readJson("space/far-stars/named.json"));
    expect(stories.length).toBeGreaterThan(10);
    for (const s of stories) for (const url of s.sources) expect(paperAt(url), url).not.toBeNull();
    expect(paperAt("https://example.org/")).toBeNull();
    const facts = { home: "m31", ly: 2.4e6, mag: -5, kelvin: 4800, depth: "disc", story: null, gaia: "123", g: 19, off: null } as const;
    const lone = abroadLines(facts);
    expect(lone.find((l) => l.what === "Its galaxy")).toEqual({ what: "Its galaxy", value: "very likely the Andromeda Galaxy", from: "Gaia DR4's lists of the stars of near galaxies", refs: ["farStars"] });
    expect(lone.find((l) => l.what === "How far away")?.refs).toEqual(["flows"]);
    const v1 = abroadLines({ ...facts, story: stories.find((s) => s.name === "Hubble's star V1")! });
    expect(v1[0]).toMatchObject({ what: "Its story", from: "Templeton, M. and others 2011", refs: ["hubbleV1"] });
    expect(v1.find((l) => l.what === "Its galaxy")?.refs).toEqual(["hubbleV1"]); // Gaia's lists leave it out
    expect(abroadLines({ ...facts, home: "smc", depth: "beat", off: 6 })[0]).toMatchObject({ value: "about 2.4 million light years, give or take 6%", refs: ["farStars"] });
    expect(abroadLines({ ...facts, mag: null, kelvin: null, g: null, gaia: null }).map((l) => l.what)).toEqual(["How far away", "Its galaxy", "The Earth at that time"]);
  });
  it("stand behind every source the catalogue names", () => {
    for (const column of ["dist_source", "teff_source", "radius_source", "lum_source"] as const)
      for (const label of w.stars.categories(column)) if (label !== "unknown" && label !== "no parallax error given") expect(refsFor(label), label).not.toEqual([]);
    for (const m of w.space.index.landmarks) expect(refsFor(m.source), m.source).not.toEqual([]);
    for (const source of (readJson("space/feeding.json") as { sources: string[] }).sources.filter((s) => !/^(?:Avakyan|Fortin|Liu)/.test(s))) expect(refsFor(source), source).not.toEqual([]); // those three give places, which no line shows
    for (const source of (readJson("space/nebulae.json") as { sources: string[] }).sources) expect(refsFor(source), source).not.toEqual([]);
  });
  it("say how a star's number is known", () => {
    expect(howKnown("Published papers, middle value (PASTEL, Soubiran et al. 2016)")).toBe("measured");
    expect(howKnown("Measured directly (JMDC, Duvert 2016)")).toBe("measured");
    expect(howKnown("Ohnaka et al. 2019")).toBe("measured");
    expect(howKnown("Levenhagen & Leister 2006")).toBe("measured");
    expect(howKnown("From colours (JSDC v2, Bourges et al. 2017)")).toBe("worked out");
    expect(howKnown("Derived from width and temperature (Stefan-Boltzmann)")).toBe("worked out");
    expect(howKnown("Gaia DR3 GSP-Phot")).toBe("worked out");
    expect(howKnown("estimate from spectral type, by published stars of that type (PASTEL)")).toBe("guessed");
    expect(howKnown("unknown")).toBe("guessed");
    expect(howKnown(null)).toBe("guessed");
  });
  it("are whole, and read as BibTeX", () => {
    for (const id of Object.keys(REFS) as RefId[]) {
      expect(linkOf(REFS[id]), id).toMatch(/^https:\/\//);
      const b = bibtex(id);
      expect(b).toMatch(/^@(article|misc)\{[A-Za-z]+\d{4}\w+,\n/);
      expect((b.match(/\{/g) ?? []).length).toBe((b.match(/\}/g) ?? []).length);
    }
    expect(bibtex("dwarfs")).toContain("author = {Pecaut, M. J. and Mamajek, E. E.}");
    expect(bibtex("gaia3")).toContain("author = {{Gaia Collaboration, Vallenari, A., et al.}}");
    expect(new Set(Object.values(REFS).map(linkOf)).size).toBe(Object.keys(REFS).length);
  });
  it("are numbered once each in a copied list", () => {
    const lines = [{ what: "Distance", value: "8.6 light years", from: "Hipparcos", refs: ["hipparcos"] as const }, { what: "Again", value: "x", from: "Hipparcos", refs: ["hipparcos", "tic"] as const }];
    expect(listOf(lines)).toEqual(["hipparcos", "tic"]);
    const text = asText("Sirius", lines, "https://example.org/#star-32349", "25 December 2026");
    expect(text).toContain("Distance: 8.6 light years. Source: Hipparcos [1]");
    expect(text).toContain("Again: x. Source: Hipparcos [1][2]");
    expect(text).toContain(`[2] ${written(REFS.tic)}`);
  });
});

describe("tonight", () => {
  const zones = parseZones(readJson("guide/zones.json"));
  it("guesses a place from the name of a time zone", () => {
    expect(guessSpot(zones, "Europe/Paris")).toMatchObject({ lat: 48.9, lon: 2.3, label: "Paris" });
    expect(guessSpot(zones, "Asia/Calcutta").lat).toBeCloseTo(22.5, 0); // the old name of Asia/Kolkata
    expect(guessSpot(zones, "UTC").label).toBe("Greenwich");
    expect(cityOf("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
    expect(zones.size).toBeGreaterThan(400);
  });
  it("lists what is up at Christmas 2026 in London, and tells the time on London's clocks", () => {
    const spot = guessSpot(zones, "Europe/London");
    const t = tonight(w, spot, day("2026-12-25T12:00:00Z"))!;
    expect(t.stars.map((s) => s.name)).toEqual(expect.arrayContaining(["Sirius", "Rigel", "Betelgeuse", "Capella", "Aldebaran"]));
    expect(t.stars.map((s) => s.name)).not.toContain("Canopus"); // never rises there
    expect(t.far.map((s) => s.name)).toEqual(expect.arrayContaining(["Pleiades", "Andromeda Galaxy"]));
    expect(t.far.map((s) => s.name)).not.toContain("Omega Centauri");
    expect(t.far.map((s) => s.name)).toEqual(expect.arrayContaining(["Orion Nebula", "Crab Nebula"]));
    expect(t.far.map((s) => s.name)).not.toContain("Carina Nebula"); // too far south
    expect(t.worlds.map((s) => s.name)).toEqual(expect.arrayContaining(["The Moon", "Jupiter", "Saturn"]));
    const sirius = t.stars.find((s) => s.name === "Sirius")!;
    expect(whereWords(sirius.show, t.night, spot.zone)).toMatch(/^Highest at 00:\d\d, low in the south\.$/);
    expect(clockAt(day("2026-07-01T20:00:00Z"), "Europe/London")).toBe("21:00");
  });
  it("knows the Moon's face", () => {
    expect(moonFace(day("2026-12-24T01:28:00Z")).lit).toBeGreaterThan(0.99); // full Moon
    expect(moonFace(day("2027-01-07T20:24:00Z")).lit).toBeLessThan(0.01); // new Moon
    expect(moonFace(day("2027-01-12T12:00:00Z")).grows).toBe(true);
  });
  it("knows how to see everything it lists", () => {
    for (const b of BODIES) if (b.name !== "Earth") expect(WORLD_AID[b.name], b.name).toBeTruthy();
    for (const name of Object.keys(SHINES)) expect(w.space.index.landmarks.some((m) => m.name === name), name).toBe(true);
    const clouds = new Set((readJson("space/nebulae.json") as { list: { name: string }[] }).list.map((c) => c.name));
    for (const name of Object.keys(CLOUD_AID)) expect(clouds.has(name), name).toBe(true);
    expect(inSky(cloud("Orion Nebula"), w)!.at(0).dec).toBeCloseTo(-5.39, 0);
    expect(inSky(cloud("Heart Nebula"), w)!.aid).toContain("Cameras"); // its listed brightness is that of its stars
    expect(inSky({ kind: "body", name: "Earth" }, w)).toBeNull();
    expect(inSky(star("Vega"), w)!.at(0).dec).toBeCloseTo(38.78, 1);
  });
});

describe("kinds", () => {
  it("takes the most that a world can be for a small one, and never for a giant", () => {
    const p = { name: "", year: null, method: "Transit", periodD: 0.4, massEarth: 383, kelvin: null, atMost: true } as const;
    expect([planetKind({ ...p, radiusEarth: 0.71 }), planetKind({ ...p, radiusEarth: 4.4 })]).toEqual(["rocky", null]);
  });
  it("can each be found on our map, and what is found is of that kind", () => {
    for (const k of KINDS) for (const chance of [0, 0.37, 0.99]) {
      const one = findOne(k.id, w, null, chance);
      expect(one, k.name).not.toBeNull();
      if (k.id !== "galaxy heart") expect(kindHere(report(one!.target), w), `${k.name}: ${JSON.stringify(one)}`).toBe(k.id);
    }
  });
  it("know the planets of far stars as well as those of near ones", () => {
    const host = w.universe.hosts.findIndex((h) => h.name === "HD 209458");
    expect(kindHere(report({ kind: "world", host, index: 0 }), w)).toBe("hot giant");
    expect(wonderAt("HD 209458 b", w)).toEqual({ kind: "world", host, index: 0 });
    expect(wonderAt("TRAPPIST-1 e", w)).toMatchObject({ kind: "planet" });
    expect(wonderAt("NGC 6791", w)).toMatchObject({ kind: "deep", layer: "clusters" });
    expect(wonderAt("Messier 64", w)).toMatchObject({ kind: "deep", layer: "galaxies" });
    expect(wonderAt("Nothing of the kind", w)).toBeNull();
  });
  it("are told from measurements only", () => {
    expect(kindHere(report(star("Betelgeuse")), w)).toBe("supergiant");
    expect(kindHere(report({ kind: "body", name: "Earth" }), w)).toBe("rocky");
    expect(kindHere(report(mark("Pleiades")), w)).toBe("young cluster");
    expect(kindHere(report({ kind: "scene", id: "web" }), w)).toBeNull();
  });
});

describe("missions", () => {
  const all = (r: Report): string[] => doneNow({ report: r, world: w }, new Set()).map((m) => m.id);
  const anyStar = (ok: (row: number) => boolean): Target => {
    for (let row = 0; row < w.stars.rows; row++) if (w.stars.derived.distLy[row] > 0 && ok(row)) return { kind: "star", row };
    throw new Error("no such star");
  };
  it("are none done at the start, nor on the way", () => {
    expect(all(report({ kind: "body", name: "Earth" }))).toEqual([]);
    expect(all(report(star("Proxima Centauri"), { flying: true }))).toEqual([]);
  });
  it("can all be done on this map", () => {
    const radius = w.stars.column("radius_rsun");
    const moments: Record<string, Report> = {
      "next-door": report(star("Proxima Centauri")),
      "old-light": report(anyStar((r) => w.names!.name[r] === "Nu Cep")),
      giant: report(anyStar((r) => radius[r] > 215)),
      ember: report(anyStar((r) => radius[r] < 0.05)),
      "another-earth": report({ kind: "planet", row: anyStar((r) => w.names!.name[r].includes("TRAPPIST-1") || w.names!.proper[r] === "TRAPPIST-1").kind === "star" ? (anyStar((r) => w.names!.name[r].includes("TRAPPIST-1")) as { row: number }).row : 0, index: 0 }),
      "look-home": report(star("Vega"), { standing: true }),
      inside: report({ kind: "body", name: "Earth" }, { inside: true }),
      heart: report({ kind: "deep", layer: "galaxies", index: [...w.space.measured.galaxies.keys()][0] }, { heart: "near" }),
      asleep: report(mark("Gaia BH1")),
      feast: report(mark("Cygnus X-1")),
      eclipse: report({ kind: "body", name: "Earth" }, { clock: { days: day("2027-08-02T10:00:00Z"), rate: 0, live: false } }),
      field: report({ kind: "scene", id: "deep" }, { stage: "in" }),
      farthest: report(mark("MoM-z14")),
    };
    expect(Object.keys(moments).sort()).toEqual(MISSIONS.map((m) => m.id).sort());
    for (const [id, r] of Object.entries(moments)) expect(all(r), id).toContain(id);
  });
  it("tell a hole that sleeps from one that eats", () => {
    expect(all(report(mark("Cygnus X-1")))).toEqual(["feast"]);
    expect(all(report(mark("Gaia BH3")))).toEqual(["asleep"]);
  });
  it("tell an eclipse from an ordinary new Moon", () => {
    expect(sunToMoon(day("2027-08-02T10:00:00Z"))).toBeLessThan(0.4);
    expect(sunToMoon(day("2027-07-04T03:00:00Z"))).toBeGreaterThan(0.95); // a new Moon that passes the Sun by
    expect(sunToMoon(day("2026-08-12T17:46:00Z"))).toBeLessThan(0.95); // total over Spain and Iceland
  });
});

describe("which one?", () => {
  it("asks only what the measurements can answer", () => {
    let seed = 1;
    const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const asked = new Set<string>();
    let before = null;
    for (let i = 0; i < 300; i++) {
      const q = nextQuestion(w, random, before);
      expect(q).not.toBeNull();
      const [a, b] = q!.pair;
      expect(q!.pair[q!.answer].value).toBe(Math.max(a.value, b.value));
      expect(Math.max(a.value, b.value) / a.factor ** 2).toBeGreaterThan(0);
      expect(apart(a, b)).toBe(true);
      expect(a.refs.length + b.refs.length).toBeGreaterThan(1);
      asked.add(q!.topic.id);
      before = q;
    }
    expect([...asked].sort()).toEqual(TOPICS.map((t) => t.id).sort());
  });
  it("gives up when there is nothing to compare", () => {
    expect(nextQuestion({ ...w }, () => 0.5, null, [{ ...TOPICS[0], sides: () => [] }])).toBeNull();
  });
});

it("finds the nearest places, and skips those nobody knows", () => {
  expect(nearest([0, 0, 0], [5, 0, 0, NaN, 0, 0, 1, 0, 0, 3, 0, 0], 2)).toEqual([{ index: 2, ly: 1 }, { index: 3, ly: 3 }]);
  expect(nearest([0, 0, 0], [5, 0, 0, 1, 0, 0], 9, 1)).toEqual([{ index: 0, ly: 5 }]);
});

it("keeps the logbook, and trusts nothing it reads", () => {
  const l = { missions: new Set(["ember"]), kinds: new Set(["giant"]), best: 4 };
  expect(readLogbook(writeLogbook(l))).toEqual(l);
  expect(readLogbook("{")).toEqual(EMPTY);
  expect(readLogbook(null)).toEqual(EMPTY);
  expect(readLogbook('{"missions":["ember","<b>",7],"kinds":"x","best":-3}')).toEqual({ ...EMPTY, missions: new Set(["ember"]) });
});

describe("nearby", () => {
  it("lists the neighbours of a star, and gives no number for a pair", async () => {
    const sirius = (await around(star("Sirius"), w, 9855))!;
    expect(sirius.list[0]).toMatchObject({ name: "Sirius B", beside: true }); // in truth 20 times as far as the Earth is from the Sun
    expect(sirius.list.map((n) => n.name)).toContain("Procyon");
    expect(sirius.list.find((n) => n.name === "Procyon")!.beside).toBe(false);
    const sun = (await around({ kind: "sun" }, w, 9855))!;
    expect(sun.list[0].name).toBe("Proxima Centauri");
    expect(sun.list[0].ly).toBeCloseTo(4.25, 1);
  });
  it("lists a planet's moons, and other planets for a world without any", async () => {
    expect((await around({ kind: "body", name: "Jupiter" }, w, 9855))!.list.map((n) => n.name)).toEqual(["Io", "Europa", "Ganymede", "Callisto"]);
    expect((await around({ kind: "body", name: "Io" }, w, 9855))!.list.map((n) => n.name)).toContain("Jupiter");
    const moon = (await around({ kind: "body", name: "Earth" }, w, 9855))!.list[0];
    expect(moon.name).toBe("The Moon");
    expect(apartWords(moon.ly)).toMatch(/^3[5-9]\d,\d{3} km$|^40\d,\d{3} km$/);
    expect((await around({ kind: "body", name: "Mars" }, w, 9855))!.what).toBe("Other planets");
  });
  it("lists the neighbours of galaxies and clusters, and none where there are none", async () => {
    const m31 = { kind: "deep", layer: "galaxies", index: w.deepNames!.galaxies.indexOf("Messier 31") } as const;
    const { list, loose } = (await around(m31, w, 9855))!;
    expect(list).toHaveLength(6);
    expect(list.every((n) => n.name !== "Messier 31" && n.ly < 2e6)).toBe(true);
    expect(loose).toBe(true);
    expect((await around(mark("Pleiades"), w, 9855))!.list.length).toBe(6);
    expect(await around(mark("MoM-z14"), w, 9855)).toBeNull();
  });
  it("lists other black holes beside one that feeds on a star", async () => {
    const lmc = (await around(mark("LMC X-1"), w, 9855))!;
    expect(lmc.list[0].name).toBe("LMC X-3");
    expect(lmc.loose).toBe(false); // they stand seven degrees apart in our sky, which is far wider than the doubt
    expect(lmc.list.map((n) => n.name)).not.toContain("LMC X-1");
    expect((await around(mark("Gaia BH1"), w, 9855))!.what).toContain("stars");
  });
  it("lists the clouds round a cloud", async () => {
    const heart = (await around(cloud("Heart Nebula"), w, 9855))!;
    expect(heart.what).toContain("nebulae");
    expect(heart.list.length).toBe(6);
    expect(heart.loose).toBe(true); // the clouds of one arm lie closer together than we can measure
  });
  it("uses units a person can picture", () => {
    expect(["384400", "78e6"].map((km) => apartWords(Number(km) / 9.4607304725808e12))).toEqual(["384,000 km", "78 million km"]);
    expect(apartWords(5.28)).toBe("5.3 light years");
    expect(apartWords(2.5e6)).toBe("2.5 million light years");
  });
});

it("finds things by the names people use", () => {
  const index = w.deepNames!.galaxies.indexOf("Messier 64");
  const plainEntry = { target: { kind: "deep", layer: "galaxies", index } as const, label: "Messier 64", note: "galaxy", keys: keysFor("Messier 64"), rank: 40 };
  const [entry] = withNicknames([plainEntry], [{ key: "galaxies:Messier 64", languages: 40, also: ["Black Eye Galaxy"] }], w);
  expect(entry).toMatchObject({ note: "Black Eye Galaxy: galaxy", rank: 20 });
  expect(find([entry], "black eye")).toHaveLength(1);
  expect(withNicknames([plainEntry], [], w)).toEqual([plainEntry]);
});

describe("nebulae in the search", () => {
  const all = cloudEntries(parseClouds(readJson("space/nebulae.json")));
  it("are found by every name they go by", () => {
    for (const [question, name] of [["orion neb", "Orion Nebula"], ["M42", "Orion Nebula"], ["Messier 1", "Crab Nebula"], ["NGC 6720", "Ring Nebula"], ["swan nebula", "Omega Nebula"], ["M 1-18", "M 1-18"]])
      expect(find(all, question)[0]?.label, question).toBe(name);
  });
  it("say what they are and how far", () => {
    expect(all[0]).toMatchObject({ target: { kind: "nebula", index: 0 }, note: "glowing cloud, 1,300 light years" });
  });
});

describe("famous stars of other galaxies in the search", () => {
  const all = abroadEntries(parseNamed(readJson("space/far-stars/named.json")), w.space.index.landmarks);
  it("are found by every name they go by, and lead to their own address", () => {
    for (const [question, name] of [["hubble's star", "Hubble's star V1"], ["S Dor", "S Doradus"], ["supernova 1987a", "Sanduleak -69 202"], ["r136a1", "R136a1"]]) expect(find(all, question)[0]?.label, question).toBe(name);
    expect(find(all, "r136a1")[0]).toMatchObject({ target: { kind: "listed", list: "lmc", number: "r136a1" }, note: "star, in the Large Magellanic Cloud" });
    expect(find(all, "supernova 1987a")[0].note).toBe("a star that is gone, in the Large Magellanic Cloud");
  });
  it("are left out where the map has the place as a landmark", () => {
    expect(all.some((e) => w.space.index.landmarks.some((m) => m.name === e.label))).toBe(false);
  });
});

describe("quasars with a name", () => {
  const quasars = parseQuasars(readJson("space/famous-quasars.json"));
  const all = quasarEntries(quasars);
  it("are found by every name they go by, and lead to their number and their cube", () => {
    for (const [question, name] of [["3c273", "3C 273"], ["PKS 1226+02", "3C 273"], ["ton 618", "TON 618"], ["double quasar", "Twin Quasar"]]) expect(find(all, question)[0]?.label, question).toBe(name);
    expect(find(all, "3C 273")[0]).toMatchObject({ target: { kind: "listed", list: "quaia", number: "3700386905605055360", way: expect.stringMatching(/^q[0-7]+$/) }, note: "quasar: the first quasar anyone understood" });
    expect(find(all, "blazar", 50).length).toBe(quasars.filter((q) => q.blazar).length);
  });
  it("can be asked for by the number of either picture of one that we see twice", () => {
    const by = byNumber(quasars);
    const twin = quasars.find((q) => q.name === "Twin Quasar")!;
    expect(twin.listed).toHaveLength(2);
    for (const l of twin.listed) expect(by.get(`${l.list} ${l.number}`)).toBe(twin);
  });
  it("never give a weight without saying how it was found", () => {
    for (const q of quasars.filter((q) => q.hole !== null)) expect(quasarLines(q)[1].from, q.name).toMatch(/^(Measured from the gas|Worked out from its light)/);
    expect(quasarLines(quasars.find((q) => q.name === "TON 618")!)[1].value).toBe("perhaps 66 billion Suns");
    expect(quasarLines(null)).toEqual([]);
  });
  it("are refused when the file is not what it should be", () => {
    const good = readJson("space/famous-quasars.json") as { quasars: object[] };
    const one = good.quasars[0];
    for (const broken of [{ ...one, name: 3 }, { ...one, source: ["javascript:alert(1)"] }, { ...one, listed: [] }, { ...one, listed: [{ list: "quaia", number: "1", way: "../x" }] }, { ...one, hole: { suns: 3e8, how: "guessed", source: "https://a.b", to: null, doubt: "", doubt_source: "" } }])
      expect(() => parseQuasars({ ...good, quasars: [broken] }), JSON.stringify(broken).slice(0, 60)).toThrow();
  });
});

describe("double stars", () => {
  const one = (name: string): Card => ({ title: name, what: "A blue star: hot.", lines: ["It is about 90 light years away. The light left.", "It is about 3 times as wide as the Sun."], honest: "" });
  const card = (name: string): Card => pairCard(one(name), w.stars, star(name).row);
  it("say that there are two, and leave out the width of one", () => {
    const algol = card("Algol");
    expect(algol.what).toBe("Two stars, so close together that they look like one.");
    expect(algol.lines[0]).toBe("They go round each other once every 2.87 days. Seen from here, one passes in front of the other, and their light dips.");
    expect(algol.lines).not.toContain(one("").lines[1]);
    expect(algol.lines.join(" ")).toContain("The other is about 3.5 times as wide as the Sun, with a surface of about 4,600 °C.");
    expect(algol.honest).toContain("Baron");
  });
  it("promise a dip only where one hides the other", () => {
    expect(card("Capella").lines[0]).toBe("They go round each other once every 104 days.");
    expect(card("Menkalinan").lines[0]).toContain("their light dips");
    expect(card("Mizar").lines[0]).toBe("They go round each other once every 20.5 days.");
    // One that nobody measured by itself, only its light:
    expect(card("Alsephina").lines[0]).toContain("their light dips");
    expect(card("Alsephina").honest).toContain("Variable Star Index");
  });
  it("say that a picture may show one star only where it may", () => {
    expect(card("Alsephina").honest).toContain("shows them as one star");
    expect(card("Mizar").honest).not.toContain("shows them as one star");
  });
  it("say perhaps where the index does, and leave single stars alone", () => {
    expect(card("Acamar").what).toMatch(/^Perhaps two stars/);
    expect(card("Vega")).toEqual(one("Vega"));
  });
});
