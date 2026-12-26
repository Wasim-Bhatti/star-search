// Study tier: SUPPORTING
//
// Real stars in four other galaxies: Andromeda, Triangulum and the two Magellanic Clouds, 484,000 that Gaia saw one by one.
// docs/data/sources/far-stars.md says how they were chosen and what about them is measured.
//
// Approach and trade-offs:
//   They are cubes like those of our own galaxy (startiles.ts), but each set stands round its own galaxy. From here to
//   Andromeda the card's numbers are good to a quarter of a light year, which would make its stars tremble when you stand
//   among them. So the eye is taken from the galaxy's middle first, with the processor's finer numbers, and each cube is
//   then sent as its way from the eye. The card adds only what is inside that cube.
//   From far off galaxies are drawn wider than they are (gl/discs.ts). Instead of moving every star outwards, the eye is moved
//   inwards by as much, which gives the same picture.
//   These are the brightest stars of each galaxy alone. The light of the billions behind them comes from the galaxy's model,
//   whose invented stars stay out of the way: only fainter ones are added, between the real ones (`apart`).
import { DataError, type Source } from "../data";
import { plus, scaled } from "./camera";
import { length, minus, type Vec3 } from "./frame";
import { adaptIn, type Adapted } from "./galactic";
import { BOXED, Crowd, Follower, inCubes, LEAST_SEEN, limitFor } from "./gl/crowd";
import { drawnWidth } from "./gl/discs";
import { Program, type GL } from "./gl/kit";
import { DOT, USUAL, type Dressed, type Exposure, type PointView } from "./gl/points";
import type { Helper } from "./helper";
import type { Finder } from "./pointing";
import type { FarGalaxy } from "./engine";
import type { Listed } from "./galaxytiles";
import { sunsOf } from "./starlook";
import { parseNodes, prepare, Shelf, TILES, Tile, type About, type Packing } from "./startiles";

/** One of these stars: its galaxy, its cube there and its row in that. */
export type FarStar = { readonly in: FarGalaxy; readonly key: string; readonly row: number };
/** A star with a story of its own. Some of them are in no cube, since Gaia's list of members left them out, and some have no light to draw: `mag`, the true brightness, is null then. */
export type Named = {
  readonly in: FarGalaxy; readonly name: string; readonly also: string; readonly what: string; readonly story: string; readonly sources: readonly string[];
  /** Gaia's number as text, its brightness in Gaia's band, and the flags as in `About`. */
  readonly gaia: string | null; readonly g: number | null; readonly flags: number;
  /** Where it stands, in light years from the middle of its galaxy. */
  readonly at: Vec3; readonly mag: number | null; readonly kelvin: number | null; /** Whether the heat comes from its spectrum and not from its colour. */ readonly spectrum: boolean;
  /** The year in which it stopped shining, or in which its light was lost and nobody is sure what is left. */
  readonly gone: number | null; readonly hidden: number | null;
  /** Whether there is no light to draw: gone, hidden, or too faint for Gaia. */
  readonly dark: boolean; readonly cube: Omit<FarStar, "in"> | null;
};
export function parseNamed(json: unknown): readonly Named[] {
  const bad = (what: string): never => {
    throw new DataError(FAMOUS, "shape", what);
  };
  const { format, version, stars } = (typeof json === "object" && json !== null ? json : bad("not an object")) as Record<string, unknown>;
  if (format !== "star-search-far-named" || version !== 1 || !Array.isArray(stars) || stars.length > 500) return bad("not a list of named far stars");
  return stars.map((s: Record<string, unknown>, i) => {
    const text = (v: unknown, most: number): string => (typeof v === "string" && v.length <= most ? v : bad(`star ${i}: a text`));
    const real = (v: unknown, lo: number, hi: number): number => (typeof v === "number" && v >= lo && v <= hi ? v : bad(`star ${i}: a number out of range`));
    const maybe = <T>(v: unknown, read: (v: unknown) => T): T | null => (v === null ? null : read(v));
    const cube = maybe(s.cube, (c) => (Array.isArray(c) ? { key: text(c[0], 13), row: real(c[1], 0, TILES.most - 1) } : bad(`star ${i}: cube`)));
    if (!Object.hasOwn(GALAXIES, text(s.galaxy, 3)) || !Array.isArray(s.at) || s.at.length !== 3) return bad(`star ${i}: where it is`);
    if (!Array.isArray(s.source) || s.source.length === 0 || s.source.length > 9 || !s.source.every((x) => /^https:\/\/[\w./-]+$/.test(text(x, 200)))) return bad(`star ${i}: source`);
    const [mag, gone, hidden] = [maybe(s.true, (v) => real(v, LAW.brightest, LAW.brightest + LAW.span)), maybe(s.gone, (v) => real(v, 1000, 3000)), maybe(s.hidden, (v) => real(v, 1000, 3000))];
    return {
      in: s.galaxy as FarGalaxy, name: text(s.name, 60) || bad(`star ${i}: name`), also: text(s.also, 60), what: text(s.what, 120), story: text(s.story, 900), sources: s.source as string[],
      gaia: maybe(s.gaia, (v) => (/^\d{1,20}$/.test(text(v, 20)) ? (v as string) : bad(`star ${i}: gaia`))), g: maybe(s.g, (v) => real(v, 0, 30)), flags: real(s.flags, 0, 255),
      at: s.at.map((x) => real(x, -131_072, 131_072)) as unknown as Vec3, mag, kelvin: maybe(s.kelvin, (v) => real(v, 1000, 300_000)), spectrum: s.kelvin_from_spectrum === true,
      gone, hidden, dark: mag === null || gone !== null || hidden !== null, cube,
    };
  });
}
/** How an address names one that has no number of Gaia's: its name in small letters and digits. */
const plain = (n: Named): string => n.name.toLowerCase().replace(/[^a-z0-9]/g, "");

const FAMOUS = "far-stars/named.json";
/** The famous ones that no cube holds stand in a cube of their own, which is always here. */
const OWN = "named";
/** The star that showed that there are other galaxies at all, so its name is seen from farthest away. */
const FIRST = "Hubble's star V1";
/** That cube: those with light, the brightest first, in the same eight bytes as all others. */
function cubeOfOwn(list: readonly Named[], pack: Packing): Tile {
  const file = new ArrayBuffer(list.length * TILES.bytes);
  const [rows, bytes] = [new Uint16Array(file), new Uint8Array(file)];
  const node = { key: OWN, count: list.length, top: -40, low: 40, middle: [0, 0, 0] as const, half: pack.edge / 2 };
  list.forEach((n, i) => {
    n.at.forEach((x, k) => (rows[4 * i + k] = Math.round(((x / node.half + 1) / 2) * 65535)));
    bytes[8 * i + 6] = Math.round(((n.mag! - pack.brightest) / pack.span) * 255);
    bytes[8 * i + 7] = n.kelvin === null ? 0 : Math.max(1, Math.min(255, Math.round((Math.log(n.kelvin / TILES.coolest) / Math.log(TILES.hottest / TILES.coolest)) * 255)));
  });
  return new Tile(node, file, prepare(file, null, pack, node), pack);
}

/** What is known of one, for its card and the panel with the numbers. */
export type FarFacts = {
  readonly home: FarGalaxy; readonly ly: number;
  /** The absolute magnitude to the eye, with the dust before it left in, and the heat. Both are null for one that does not shine now. */
  readonly mag: number | null; readonly kelvin: number | null;
  /** Whose distance it has: its own, by its beat; its galaxy's, with a depth drawn by lot; or that of its galaxy's disc. */
  readonly depth: "beat" | "lot" | "disc";
  readonly story: Named | null;
  /** Gaia's number as text, its magnitude in Gaia's band, and the error of the distance in percent; null where Gaia has none. */
  readonly gaia: string | null; readonly g: number | null; readonly off: number | null;
};

const LAW = { edge: 0, logMin: 0, logMax: 0, brightest: -12, span: 16, boxed: true } as const;
export type FarIndex = ReturnType<typeof parseFar>;
export function parseFar(json: unknown, galaxy: FarGalaxy) {
  const bad = (what: string): never => {
    throw new DataError(`far-stars/${galaxy}/tiles.json`, "shape", what);
  };
  const j = (typeof json === "object" && json !== null ? json : bad("not an object")) as Record<string, unknown>;
  if (j.format !== "star-search-tiles" || j.version !== 2) return bad("not a version 2 star-search-tiles file");
  // The shader is written for this law.
  if (String(j.magnitude) !== `${LAW.brightest},${LAW.span}`) return bad("another law of brightness");
  const real = (v: unknown, most: number): number => (typeof v === "number" && Math.abs(v) <= most ? v : bad("a number out of range"));
  const half = real(j.half, 1e6);
  if (!(half > 0 && Number.isInteger(Math.log2(half)))) return bad("half is not a power of two");
  if (!Array.isArray(j.origin) || j.origin.length !== 3) return bad("origin");
  const origin = j.origin.map((x) => real(x, 1e7)) as unknown as Vec3;
  const pack: Packing = { ...LAW, edge: 2 * half, folder: `far-stars/${galaxy}` };
  const nodes = parseNodes(j.nodes, pack.edge, 0, bad);
  return { pack, origin, nodes, credits: Array.isArray(j.credits) ? j.credits.slice(0, 9).map((c) => String(c).slice(0, 600)) : bad("credits"), cuts: null, total: nodes.reduce((s, n) => s + n.count, 0) };
}

/** Half the width of what the lists hold, in light years, and how far apart their stars stand in the disc, on the average: those we invent are nearer to each other than that, and fainter. */
const GALAXIES: Readonly<Record<FarGalaxy, { readonly radius: number; readonly apart: number }>> = {
  m31: { radius: 60_000, apart: 512 }, m33: { radius: 28_000, apart: 256 }, lmc: { radius: 15_000, apart: 128 }, smc: { radius: 10_000, apart: 128 },
};
/** Between so many pixels of a galaxy's radius its stars come up. */
const [FAINT, FULL] = [30, 110];
/** Of the part of the screen that the galaxy covers, the most that its stars may light. */
const FILLED = 0.3;
/** How stars are spread about their middle: the means of xx, yy, zz, xy, xz and yz, in square light years. */
type Spread = readonly number[];
const PAIRS = [[0, 0], [1, 1], [2, 2], [0, 1], [0, 2], [1, 2]] as const;
export function spreadOf(places: ArrayLike<number>): Spread {
  const n = places.length / 3;
  const mean = [0, 0, 0];
  for (let i = 0; i < places.length; i++) mean[i % 3] += places[i] / n;
  return PAIRS.map(([a, b]) => {
    let sum = 0;
    for (let i = 0; i < places.length; i += 3) sum += (places[i + a] - mean[a]) * (places[i + b] - mean[b]);
    return sum / n;
  });
}
/** The area, in square light years, that stars spread like that cover on a screen with these sides. A disc seen from its edge covers little. It is an ellipse of twice the spread, which holds 86 of 100 stars of a bell curve. */
export function coverOf([xx, yy, zz, xy, xz, yz]: Spread, right: Vec3, up: Vec3): number {
  const of = (a: Vec3, b: Vec3): number => a[0] * b[0] * xx + a[1] * b[1] * yy + a[2] * b[2] * zz + (a[0] * b[1] + a[1] * b[0]) * xy + (a[0] * b[2] + a[2] * b[0]) * xz + (a[1] * b[2] + a[2] * b[1]) * yz;
  return 4 * Math.PI * Math.sqrt(Math.max(0, of(right, right) * of(up, up) - of(right, up) ** 2));
}
/** How the stars are lit from `R` light years off: as our own are up to 10,000, and from there on by less and less, since here they are the picture and not its background. */
const EDGE = 10_000;
const gainAt = (R: number, own: (R: number) => number): number => own(Math.min(R, EDGE)) * Math.min(1, EDGE / R) ** 1.2;

type Side = {
  readonly galaxy: FarGalaxy;
  readonly origin: Vec3;
  readonly stars: Follower;
  /** The famous stars that no cube holds, those with light first: their rows in the cube of their own. */
  readonly own: readonly Named[];
  /** How its brightest stars lie, once they are here. */
  spread: Spread | null;
  now: Adapted | null;
  /** How they were last lit, and from where in their own axes; null when they are not in the picture. */
  shown: { readonly eye: Vec3; readonly exposure: Exposure } | null;
};

export class FarStars {
  private readonly sets = new Map<FarGalaxy, Side>();
  private readonly program: Program;
  /** Those with a story of their own, in all four. */
  private named: readonly Named[] = [];
  /** What Gaia says of each star that somebody asked about. */
  private readonly told = new Map<string, About>();

  private constructor(gl: GL) {
    this.program = new Program(gl, inCubes({ ...LAW, folder: "" }, 4.83, BOXED), DOT);
  }
  /** `onStars` is called for each cube that comes. A galaxy whose list does not come stays without its stars. */
  static async open(gl: GL, source: Source, helper: Helper, small: boolean, onStars: () => void): Promise<FarStars> {
    const all = new FarStars(gl);
    all.named = await source.json(FAMOUS, 1e5).then(parseNamed).catch((e: unknown) => {
      console.warn("the famous stars of other galaxies are not here", e);
      return [];
    });
    await Promise.all((Object.keys(GALAXIES) as FarGalaxy[]).map(async (galaxy) => {
      try {
        const list = parseFar(await source.json(`far-stars/${galaxy}/tiles.json`, 1e5), galaxy);
        const own = all.named.filter((n) => n.in === galaxy && n.cube === null).sort((a, b) => Number(a.dark) - Number(b.dark) || (a.mag ?? 0) - (b.mag ?? 0));
        const lit = cubeOfOwn(own.filter((n) => !n.dark), list.pack);
        const index = { ...list, nodes: [{ ...lit.node, more: [] }, ...list.nodes] }; // first in the list, so that it never has to make room
        const room = Math.min(index.nodes.length, small ? 24 : 100);
        const crowd = new Crowd(gl, room, false);
        const boxes = new Map(index.nodes.map((n) => [n.key, n]));
        const shelf = new Shelf(index, source, room, (file, key) => helper.ask("cube", { file, stars: true, box: { ...boxes.get(key)!, pack: index.pack } }), (tile, gone) => {
          if (gone !== null) crowd.drop(gone);
          if (tile !== null) crowd.add(tile);
          onStars();
        });
        shelf.held.set(OWN, lit);
        crowd.add(lit);
        all.sets.set(galaxy, { galaxy, origin: index.origin, stars: new Follower(shelf, crowd), own, spread: null, now: null, shown: null });
      } catch (e) {
        console.warn(`the stars of ${galaxy} are not here`, e);
      }
    }));
    return all;
  }

  /**
   * Draws them. `away` is how far off what we look at is, `own` how our own stars are lit from so far, `skip` a star that is a
   * ball already, `gone` the seconds since the last picture. True when the next picture has more to do.
   */
  draw(v: PointView, away: number, pixelAngle: number, own: (R: number) => number, skip: FarStar | null, gone: number, ms: number): boolean {
    let late = false;
    for (const s of this.sets.values()) {
      const { radius } = GALAXIES[s.galaxy];
      const way = minus(v.look.eye, s.origin);
      const wider = drawnWidth(length(way), away);
      const eye = scaled(way, 1 / wider);
      const pixels = radius / Math.max(length(eye), 1) / pixelAngle;
      const share = Math.max(0, Math.min(1, (pixels - FAINT) / (FULL - FAINT)));
      s.shown = null;
      if (share === 0) {
        s.now = null;
        continue;
      }
      const R = Math.max(12, Math.min(away / wider, length(eye) + radius));
      const bare: Exposure = { reach: R, gain: gainAt(R, own) * share, most: 9 };
      const near: PointView = { ...v, look: { ...v.look, eye } };
      const tall = 2 / v.focal[1] / pixelAngle; // pixels from the top of the picture to its bottom
      const brightest = s.stars.shelf.held.get("r");
      if (s.spread === null && brightest !== undefined) s.spread = spreadOf(brightest.places);
      const cover = s.spread === null ? pixels * pixels : coverOf(s.spread, near.look.right, near.look.up) / (Math.max(length(eye), 1) * pixelAngle) ** 2;
      const want = adaptIn(s.stars.shelf, near, bare, FILLED * Math.min(tall * tall, cover));
      const was = s.now;
      const ease = was === null || gone === 0 ? 1 : 1 - Math.exp(-gone / 0.25);
      s.now = was === null ? want : { power: was.power + (want.power - was.power) * ease, dim: was.dim + (want.dim - was.dim) * ease };
      late ||= Math.abs(want.power - s.now.power) > 0.01 || Math.abs(want.dim - s.now.dim) > 0.04;
      const exposure: Exposure = { ...bare, gain: bare.gain * 10 ** (-0.4 * s.now.dim), power: s.now.power };
      late = s.stars.follow(eye, limitFor(exposure, LEAST_SEEN ** (USUAL / s.now.power), 4.83), 0.05 * R, ms) || late;
      const dressed: Dressed = { program: this.program, values: { uEye: [0, 0, 0] } };
      s.stars.crowd.draw(near, exposure, dressed, skip?.in === s.galaxy ? skip : null);
      s.shown = { eye, exposure };
    }
    return late;
  }
  get drawn(): number {
    return Array.from(this.sets.values()).reduce((n, s) => n + (s.shown === null ? 0 : s.stars.crowd.drawn), 0);
  }
  /** How far apart the invented stars of this galaxy may stand at most, in light years; null where no real ones are drawn. `at` is the middle of its model. */
  apart(at: Vec3): number | null {
    for (const s of this.sets.values()) if (s.shown !== null && length(minus(at, s.origin)) < 1000) return GALAXIES[s.galaxy].apart;
    return null;
  }

  /** Which of the galaxies a place is in, and how far off the nearest star that we hold is there. Null outside all four. */
  around(at: Vec3): { readonly galaxy: FarGalaxy; readonly nearestLy: number } | null {
    for (const s of this.sets.values()) {
      const here = minus(at, s.origin);
      const off = length(here);
      if (off > 4 * GALAXIES[s.galaxy].radius) continue;
      const nearestLy = s.stars.nearest(here);
      // The Small Cloud is a long one and points at us, so some of its stars stand far outside the ball. Beside one of them we are still in it.
      if (off < GALAXIES[s.galaxy].radius || nearestLy < 1000) return { galaxy: s.galaxy, nearestLy };
    }
    return null;
  }
  /** Offers those that the pointer could mean, as the last picture showed them. */
  offer<T>(finder: Finder<T>, make: (star: FarStar) => T): void {
    for (const s of this.sets.values()) if (s.shown !== null) s.stars.offer(finder, s.shown.eye, s.shown.exposure, sunsOf, {}, (row, { node }) => make({ in: s.galaxy, key: node.key, row }));
  }
  /** The cube that holds one; null until it is here, and for those that no longer shine. */
  tile(t: FarStar): Tile | null {
    const tile = this.sets.get(t.in)?.stars.shelf.held.get(t.key);
    return tile !== undefined && t.row < tile.node.count ? tile : null;
  }
  /** Where one stands, in light years from the Sun; null until its cube is here. */
  place(t: FarStar): Vec3 | null {
    const s = this.sets.get(t.in);
    const at = t.key === OWN ? s?.own[t.row]?.at : this.tile(t)?.place(t.row);
    return s === undefined || at === undefined ? null : plus(s.origin, at);
  }
  /** Fetches what a visit needs. False when there is no such star. */
  async bring(t: FarStar): Promise<boolean> {
    await this.sets.get(t.in)?.stars.shelf.bring(t.key);
    return this.place(t) !== null;
  }
  /** What people tell about it, if it is one of the famous ones. */
  story(t: FarStar): Named | null {
    return (t.key === OWN ? this.sets.get(t.in)?.own[t.row] : this.named.find((n) => n.in === t.in && n.cube?.key === t.key && n.cube.row === t.row)) ?? null;
  }
  private starOf(n: Named): FarStar {
    return n.cube === null ? { in: n.in, key: OWN, row: this.sets.get(n.in)!.own.indexOf(n) } : { in: n.in, ...n.cube };
  }
  /** The famous ones of the galaxies in the picture that is so near that names have room, each where it is drawn. */
  famous(): readonly { readonly star: FarStar; readonly name: string; readonly at: Vec3 }[] {
    return this.named.flatMap((n) => {
      const s = this.sets.get(n.in);
      return s === undefined || s.shown === null || length(s.shown.eye) > (n.name === FIRST ? 12 : 4) * GALAXIES[n.in].radius ? [] : [{ star: this.starOf(n), name: n.name, at: plus(s.origin, n.at) }];
    });
  }
  /** Finds a star by Gaia's number, with the cube to look in, or by its name. Null when it is not on our map. */
  async find({ list, number, way }: Listed): Promise<FarStar | null> {
    const known = this.named.find((n) => n.in === list && (n.gaia ?? plain(n)) === number);
    const s = this.sets.get(list as FarGalaxy);
    if (s === undefined) return null;
    if (known !== undefined) return this.starOf(known);
    if (way === undefined || !/^\d+$/.test(number)) return null;
    const row = await s.stars.shelf.rowOf(way, number);
    return row < 0 ? null : { in: s.galaxy, key: way, row };
  }
  /** How an address names it; null until somebody has asked `about` it. */
  listed(t: FarStar): Listed | null {
    const known = this.story(t);
    if (known !== null) return { list: t.in, number: known.gaia ?? plain(known) };
    const about = this.told.get(`${t.in}/${t.key}/${t.row}`);
    return about === undefined ? null : { list: t.in, number: about.id, way: t.key };
  }
  async about(t: FarStar): Promise<About | null> {
    if (t.key === OWN) return null; // `facts` has all of it
    const about = (await this.sets.get(t.in)?.stars.shelf.about(t.key, t.row)) ?? null;
    if (about !== null) this.told.set(`${t.in}/${t.key}/${t.row}`, about);
    return about;
  }
  /** Null until its cube is here and somebody has asked `about` it. */
  facts(t: FarStar): FarFacts | null {
    const [at, story, tile, about] = [this.place(t), this.story(t), this.tile(t), this.told.get(`${t.in}/${t.key}/${t.row}`) ?? null];
    if (at === null || (story === null && about === null)) return null;
    const flags = story?.flags ?? about!.flags;
    const lit = story === null || !story.dark;
    return {
      home: t.in, ly: length(at), mag: lit ? (story?.mag ?? tile?.mag(t.row) ?? null) : null, kelvin: lit ? (story === null ? (tile?.kelvin(t.row) ?? null) : story.kelvin) : null,
      depth: flags & 16 ? "beat" : flags & 32 ? "lot" : "disc", story, gaia: story === null ? about!.id : story.gaia, g: story === null ? about!.mag : story.g, off: about === null ? null : Math.round(100 * about.off),
    };
  }
}
