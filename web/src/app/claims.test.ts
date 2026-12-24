// Study tier: PLUMBING
//
// Every strong sentence the site makes in public is in `docs/quality/claims.json`, with what it
// rests on, and nothing is in the list that the site no longer says.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KINDS } from "../components/deep/DeepPanel";
import { SCENES } from "../lib/deep/scenes";
import { SCENE_WORDS, SUN_CARD } from "../components/space/facts";
import { JOURNEYS } from "../components/space/journeys";
import { KIND_WORDS } from "../lib/space/starlook";
import { BODIES } from "../lib/space/worlds";
import { isStrong, sentencesOf, split } from "./claims";

type Claim = { says: string; rests_on: "test" | "source" | "design" | "our count"; evidence: string };
const { claims } = JSON.parse(readFileSync("../docs/quality/claims.json", "utf8")) as { claims: Claim[] };

const pages = ["how-it-works", "about-the-data", "how-accurate"].flatMap((p) => sentencesOf(readFileSync(`${p}/index.html`, "utf8")));
const map = SCENES.flatMap((s) => split(s.text));
const panels = Object.values(KINDS).flatMap((k) => [...split(k.text), ...split(k.sure)]);
const marks = (JSON.parse(readFileSync("public/data/deep/deep.json", "utf8")) as { landmarks: { name: string; what: string }[] }).landmarks.map((m) => `${m.name}: ${m.what}`);
const space = [
  ...Object.values(SCENE_WORDS).flatMap((s) => [s.what, s.honest]), SUN_CARD.what, ...SUN_CARD.lines, SUN_CARD.honest,
  ...JOURNEYS.flatMap((j) => [j.line, ...j.stops.map((s) => s.say)]), ...Object.values(KIND_WORDS), ...BODIES.map((b) => b.line),
].flatMap(split);
const said = [...new Set([...pages, ...map, ...panels, ...marks, ...space].filter(isStrong))];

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
