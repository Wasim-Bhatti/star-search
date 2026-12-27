// Study tier: SUPPORTING
//
// The stars that go round the black hole in the middle of the Milky Way, read from `heart.json`
// (built by `python -m starsearch.mapdata.heart`): where each is on the day of the clock, their
// orbits as lines, and what the card says there.
//
// Approach and trade-offs:
//   Nobody can see the hole's surroundings by eye: thick dust hides them, and the telescopes that
//   found these orbits look in infrared light. We leave that dust out here, and say so. How bright a
//   star is drawn comes from its infrared light, and its colour from its kind only: hot and young is
//   blue-white, cool and old is orange, and white where nobody could tell.
//   Only orbits that fit the picture are drawn, or their lines would cross it like a net. One whose
//   period is off by more than a tenth is drawn faint, because its shape is not sure.
//   The orbits stand still here. In truth S2's own turns by a fifth of a degree each time round,
//   which Einstein's law asks for and which is too little to see.
import { DataError, type Source } from "../../data";
import { writeStarColour } from "../../data/derive";
import type { Vec3 } from "../frame";
import type { Lines } from "../gl/lines";
import type { PointLayers, PointView } from "../gl/points";
import { LY_PER_AU } from "../planets";
import { type Orbit, pathAt, starBeside } from "./measured";

export type Circler = Orbit & { readonly name: string; /** The period may be off by this share. */ readonly off: number; /** Its infrared magnitude. */ readonly mag: number; /** null where nobody could tell. */ readonly young: boolean | null };

export const HEART_FILE = "heart.json";
const FAMILY = "heart";
const EVEN = 256;
/** 0 below `a`, 1 above `b`, and evenly by powers in between. */
const logStep = (x: number, a: number, b: number): number => {
  const t = Math.max(0, Math.min(1, Math.log(x / a) / Math.log(b / a)));
  return t * t * (3 - 2 * t);
};

const fail = (detail: string): never => {
  throw new DataError(HEART_FILE, "type", detail);
};
const real = (x: unknown, min: number, max: number): number => (typeof x === "number" && x >= min && x <= max ? x : fail(`expected a number from ${min} to ${max}`));

export function parseHeart(json: unknown): Circler[] {
  const all = json as { format?: unknown; version?: unknown; stars?: unknown } | null;
  if (typeof all !== "object" || all === null || all.format !== "star-search-heart" || all.version !== 1) return fail("not a version 1 star-search-heart file");
  if (!Array.isArray(all.stars) || all.stars.length > 200) return fail("expected a list of at most 200 stars");
  return all.stars.map((r: Record<string, unknown> | null): Circler => {
    if (typeof r !== "object" || r === null || typeof r.name !== "string" || r.name === "" || r.name.length > 12) return fail("expected a star with a short name");
    if (!Array.isArray(r.axes) || r.axes.length !== 2 || r.axes.some((a) => !Array.isArray(a) || a.length !== 3)) return fail("expected two directions");
    const [a, b] = (r.axes as unknown[][]).map((way) => way.map((x) => real(x, -1, 1)) as unknown as Vec3);
    return {
      name: r.name, days: real(r.days, 1, 1e7), squash: real(r.squash, 0, 0.999), au: real(r.au, 1, 1e6), nearest: real(r.nearest, -1e6, 1e6), axes: [a, b],
      off: real(r.off, 0, 10), mag: real(r.mag, 0, 30), young: typeof r.young === "boolean" ? r.young : null,
    };
  });
}

const HEAT = (young: boolean | null): number => (young === null ? 6500 : young ? 22_000 : 4000);
const TINT = { true: [0.62, 0.8, 1], false: [1, 0.66, 0.36], null: [0.8, 0.8, 0.8] } as const;

export class Heart {
  /** How far the eye stops from the hole to see them, in light years: S2's orbit then fills a good part of the picture. */
  readonly stop = 0.065;
  /** The day the clock starts on, in 2010: S2 is farthest from the hole, and falls towards it for the next eight years. */
  readonly falling = 10 * 365.25;
  readonly stars: readonly Circler[];
  private readonly points: PointLayers;
  private readonly lines: Lines;
  private readonly at: Float32Array;

  constructor(stars: readonly Circler[], points: PointLayers, lines: Lines) {
    [this.stars, this.points, this.lines] = [stars, points, lines];
    this.at = new Float32Array(3 * stars.length);
    for (const s of stars) lines.set(`heart ${s.name}`, Array.from({ length: EVEN }, (_, k) => pathAt(s, (k / EVEN) * 2 * Math.PI)), [0, 0, 0], s.au * LY_PER_AU, true);
  }

  /** Where they are on a day, from the hole. */
  private place(days: number): void {
    this.stars.forEach((s, i) => this.at.set(starBeside(s, days), 3 * i));
  }

  /** `v.look.eye` is the eye as seen from the hole, `reach` how far off that is, and `loud` how much of the lines is wanted. */
  draw(v: PointView, reach: number, days: number, loud: number): void {
    const near = 1 - logStep(reach, 3, 30);
    if (near <= 0) return;
    this.place(days);
    if (this.points.hasFamily(FAMILY)) this.points.moveFamily(FAMILY, this.at);
    else {
      const colour = new Uint8Array(4 * this.stars.length);
      this.stars.forEach((s, i) => writeStarColour(colour, 4 * i, HEAT(s.young)));
      this.points.setFamily(FAMILY, this.at, colour, Float32Array.from(this.stars, (s) => 10 ** (-0.4 * (s.mag - 14))));
    }
    this.points.drawFamily(FAMILY, v, { reach: Math.max(reach, this.stop), gain: 9 * near, most: 10 });
    const share = loud * logStep(reach, 1e-3, 1e-2) * (1 - logStep(reach, 0.6, 4));
    if (share <= 0.01) return;
    for (const s of this.stars) {
      // Only orbits that fit the picture: lines of the wide ones cross it from edge to edge, and nobody could follow one.
      const wide = (s.au * LY_PER_AU) / reach;
      const strong = share * logStep(wide, 0.02, 0.1) * (1 - logStep(wide, 0.5, 1.2)) * (s.name === "S2" ? 0.34 : s.off < 0.1 ? 0.13 : 0.04);
      this.lines.draw(`heart ${s.name}`, v, TINT[`${s.young}`].map((c) => c * strong) as unknown as Vec3);
    }
  }

  /** Those worth a name from here: S2, and others once their orbits are wide enough on the screen. */
  named(reach: number, days: number): { readonly name: string; readonly from: Vec3; readonly first: boolean }[] {
    if (reach > 0.6 || reach < 1e-3) return [];
    return this.stars.filter((s) => s.name === "S2" || (s.off < 0.1 && s.mag < 16 && s.au * LY_PER_AU > 0.1 * reach && s.au * LY_PER_AU < 0.6 * reach)).map((s) => ({ name: s.name, from: starBeside(s, days), first: s.name === "S2" }));
  }
}

export const HEART_CARD = {
  title: "The stars round the black hole",
  what: "They race round something that nobody can see: the black hole of the Milky Way.",
  lines: [
    "The star S2 goes round once in 16 years. In May 2018 it came within 120 times the distance from the Earth to the Sun, at about 7,700 km a second.",
    "Two teams have watched these stars since the 1990s. Something of about 4 million Suns holds them on such paths, in a space so small that only a black hole fits. The leaders of the two teams shared half of the Nobel Prize in Physics in 2020.",
    "Blue stars are hot and young, orange ones are cool and old. For white ones nobody could tell.",
  ],
  honest: "The orbits are measured (Gillessen and others 2017), and each star is where its orbit puts it on the day of the clock. A faint line is an orbit that is not well known yet. They are drawn as bright as they are in infrared light. Your eyes would see nothing from the Earth, because thick dust lies in between.",
} as const;

export async function loadHeart(source: Source, points: PointLayers, lines: Lines): Promise<Heart> {
  return new Heart(parseHeart(await source.json(HEART_FILE, 64 * 1024)), points, lines);
}
