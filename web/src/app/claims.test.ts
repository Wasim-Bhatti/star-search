// Study tier: PLUMBING
//
// Every strong sentence the site makes in public is in `docs/quality/claims.json`, with what it
// rests on, and nothing is in the list that the site no longer says.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KINDS } from "../components/deep/DeepPanel";
import { SCENES } from "../lib/deep/scenes";
import { bodyCard, clusterCard, EARTH_THEN, farGalaxyCard, farStarCard, FAR_HOMES, fieldCard, galaxyCard, holeCard, PEOPLE_THEN, sleeperCard, SCENE_WORDS, SUN_CARD } from "../components/space/facts";
import { JOURNEYS } from "../components/space/journeys";
import { ECLIPSES, eclipseWords, SHOWERS, showerWords } from "../lib/guide/events";
import { CHAPTERS } from "../lib/guide/wonders";
import { KINDS as FIELD_GUIDE } from "../lib/guide/kinds";
import { MISSIONS } from "../lib/guide/missions";
import { TOPICS } from "../lib/guide/quiz";
import { CLOUD_AID, WORLD_AID } from "../lib/guide/subject";
import { INTERIORS, starInterior } from "../lib/space/interiors";
import { parseFeeding, parseMeasured } from "../lib/space/models/measured";
import { KIND_WORDS, type StarKind } from "../lib/space/starlook";
import { BODIES } from "../lib/space/worlds";
import { isStrong, sentencesOf, split } from "./claims";

type Claim = { says: string; rests_on: "test" | "source" | "design" | "our count"; evidence: string };
const { claims } = JSON.parse(readFileSync("../docs/quality/claims.json", "utf8")) as { claims: Claim[] };

const FAR = { key: "r1", row: 0, ly: 1, quasar: false, mag: -22, kelvin: 5000, radiusLy: 5e4, kind: 3, guessed: { size: true, tilt: true, kind: true, colour: false, brightness: false }, rough: false, who: null } as const;
const NONE = { half: 0, age: 0, suns: 0 };
const SLEEPER = parseMeasured(JSON.parse(readFileSync("public/data/space/measured.json", "utf8"))).near[0];

const FEEDERS = parseFeeding(JSON.parse(readFileSync("public/data/space/feeding.json", "utf8"))).slice(0, 2);

const pages = ["how-it-works", "about-the-data", "how-accurate"].flatMap((p) => sentencesOf(readFileSync(`${p}/index.html`, "utf8")));
const map = SCENES.flatMap((s) => split(s.text));
const panels = Object.values(KINDS).flatMap((k) => [...split(k.text), ...split(k.sure)]);
const marks = (JSON.parse(readFileSync("public/data/deep/deep.json", "utf8")) as { landmarks: { name: string; what: string }[] }).landmarks.map((m) => `${m.name}: ${m.what}`);
const space = [
  ...Object.values(SCENE_WORDS).flatMap((s) => [s.what, s.honest]), SUN_CARD.what, ...SUN_CARD.lines, SUN_CARD.honest,
  ...JOURNEYS.flatMap((j) => [j.line, ...j.stops.map((s) => s.say), j.end]), ...Object.values(KIND_WORDS), ...BODIES.map((b) => b.line),
  ...BODIES.map((b) => bodyCard(b, 1, 1).honest),
  ...[...Object.values(INTERIORS), ...(Object.keys(KIND_WORDS) as StarKind[]).flatMap((k) => [starInterior(k, 0.2), starInterior(k, 1), starInterior(k, 9)])].flatMap((i) => [i.words, ...i.layers.map((l) => l.what)]),
  galaxyCard("Andromeda Galaxy", 3, 1, 1).honest, galaxyCard("x", 3, 1, 1).honest, galaxyCard("x", 0, 1, 1).honest, galaxyCard("x", 0, null, 1).honest,
  ...[...EARTH_THEN, PEOPLE_THEN].map(([, words]) => words),
  ...(Object.keys(FAR_HOMES) as (keyof typeof FAR_HOMES)[]).flatMap((home) => (["beat", "lot", "disc"] as const).flatMap((depth) => { const c = farStarCard({ home, ly: 1e6, mag: -5, kelvin: 5000, depth, story: null }, 2026); return [c.what, ...c.lines.slice(-1), c.honest]; })),
  ...[...[true, false].flatMap((size) => [true, false].flatMap((tilt) => [true, false].flatMap((kind) => [true, false].map((rough) => ({ ...FAR, guessed: { ...FAR.guessed, size, tilt, kind }, rough }))))), { ...FAR, quasar: true }, { ...FAR, quasar: true, rough: true }].flatMap((g) => { const c = farGalaxyCard("x", g, {}); return [c.what, ...(g.quasar ? c.lines.slice(-1) : []), c.honest]; }),
  ...[clusterCard("x", true, 1, NONE), clusterCard("x", false, 1, NONE), clusterCard("x", true, 1, { half: 5, age: 0, suns: 1e6 }), clusterCard("x", false, 1, { half: 5, age: 8, suns: 1000 }), sleeperCard(SLEEPER, true), sleeperCard(SLEEPER, false), ...FEEDERS.flatMap((f) => [sleeperCard(f, true), sleeperCard(f, false)]), holeCard("x", 1e8, null), holeCard("x", 1e8, "X"), holeCard("x", 1e8, "X", 0.2), holeCard("x", 1e8, "X", 1.2), holeCard("x", 1e8, null, 0, 1e5), holeCard("x", 1e8, null, 0, 1e4)].flatMap((c) => [c.what, ...c.lines.slice(1), c.honest]),
  ...[[true, false], [false, true], [false, false]].flatMap(([star, read]) => { const c = fieldCard("x", { ly: 1, star, read, info: {} as never }); return [c.what, c.honest]; }),
].flatMap(split);
// Missions, the field guide, the game and what you need to see each world. Quotations from articles are not ours to list.
const guide = [...MISSIONS.flatMap((m) => [m.ask, m.hint, m.learnt]), ...FIELD_GUIDE.map((k) => k.what), ...TOPICS.map((t) => t.why), ...[...Object.values(WORLD_AID), ...Object.values(CLOUD_AID)].map((x) => x ?? "")].flatMap(split);
// The Atlas: its chapters, and what is coming in the sky.
const atlas = [...CHAPTERS.map((c) => c.line), ...ECLIPSES.map((e) => eclipseWords(e).say), ...SHOWERS.map((x) => showerWords(x, 0, null))].flatMap(split);
// The text that stands in the components themselves.
const FACE = readFileSync("src/components/space/Face.tsx", "utf8");
const greeting = [.../<section className="greet[\s\S]*?<\/section>/.exec(FACE)![0].matchAll(/<(h2|p)[^>]*>([^<{]*)<\/\1>/g)].flatMap((m) => split(m[2]));
const said = [...new Set([...pages, ...map, ...panels, ...marks, ...space, ...guide, ...atlas, ...greeting].filter(isStrong))];

describe("what the site claims", () => {
  it("every strong sentence is listed with what it rests on", () => {
    const listed = new Set(claims.map((c) => c.says));
    expect(said.filter((s) => !listed.has(s))).toEqual([]);
  });
  it("the list holds nothing the site no longer says, and nothing twice", () => {
    const now = new Set(said);
    expect(claims.map((c) => c.says).filter((s) => !now.has(s))).toEqual([]);
    expect(new Set(claims.map((c) => c.says)).size).toBe(claims.length);
  });
  it("each piece of evidence says enough to be checked, and a test that is named exists", () => {
    for (const c of claims) {
      expect(["test", "source", "design", "our count"], c.says).toContain(c.rests_on);
      expect(c.evidence.length, c.says).toBeGreaterThan(15);
      if (c.rests_on === "test") for (const path of c.evidence.match(/[\w./-]+\.(?:py|ts)\b/g) ?? [c.says]) expect(existsSync(`../${path}`), path).toBe(true);
    }
  });
  it("finds a strong sentence, and leaves a plain one alone", () => {
    expect(isStrong("The dark wedges are directions nobody has surveyed yet.")).toBe(true);
    expect(isStrong("About 40 light years.")).toBe(true);
    expect(isStrong("The colour is its temperature.")).toBe(false);
    expect(sentencesOf("<main><p>One <b>two</b>. Three.</p></main>")).toEqual(["One two.", "Three."]);
  });
});
