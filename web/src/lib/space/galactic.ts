// Study tier: SUPPORTING
//
// Our own galaxy close up: its glow and dust as a body, and its stars by the million. One file of its own,
// fetched after the first picture is up.
//
// Approach and trade-offs:
//   Three things share the measured dust and so live together here: the glow (gl/milky.ts), the stars in
//   tiles (gl/crowd.ts) and the answer to "how crowded is it where I am". Each of the three files behind
//   them can fail to come, and the rest goes on without it: no dust means a galaxy with invented dust, no
//   tiles means the stars of the first list alone.
import type { Source } from "../data";
import { ARMS, armRadius, KLY_PER_KPC } from "./arms";
import { dimming, dustAt, loadDust, TAPS } from "./dust";
import { bringFine } from "./finedust";
import { length, type Vec3 } from "./frame";
import { MILKY_WAY } from "./gl/backdrop";
import { Crowd, Dusty, Follower, inSight, LEAST_SEEN, limitFor } from "./gl/crowd";
import type { GL, Target } from "./gl/kit";
import { Milky } from "./gl/milky";
import { USUAL, type Exposure, type PointView } from "./gl/points";
import { Steady } from "./gl/steady";
import type { Helper } from "./helper";
import type { Finder } from "./pointing";
import { sunsOf } from "./starlook";
import { faintest, Shelf, type About, type Tile } from "./startiles";

/** A star of the tiles: which cube, and which one in it. */
export type FarRow = { readonly key: string; readonly row: number };
/** How many pixels of the page the smallest star lights fully, all in all. */
const DOT_SIZE = 3.5;
/** The most the power of the law goes up before a crowd. */
const STEEP = 0.8;
/** Magnitudes above full strength that are counted, and all that are. */
const [BRIGHTER, STEPS] = [6, 15];
export type Adapted = { readonly power: number; readonly dim: number };
/**
 * How the eye adapts to the stars it sees. In the dark it sees faint ones well, and before a crowd it loses them first.
 * So where they would light more than `most` pixels of the page, the power in the law of `show` (gl/points.ts)
 * goes up, and if that is not enough, all are dimmed by `dim` magnitudes. The bright ones then stand out, the rest is a
 * haze, and a full sky can be told from an empty one. Without this two million stars are white noise.
 * `steps` holds how many stars there are in each magnitude, the first of them BRIGHTER magnitudes above full strength.
 */
export function adaptTo(steps: ArrayLike<number>, most: number): Adapted {
  const lit = (power: number, dim: number): number => {
    let sum = 0;
    for (let i = 0; i < steps.length; i++) sum += steps[i] * 10 ** (-0.4 * power * Math.max(0, i - BRIGHTER - 0.5 + dim));
    return sum * DOT_SIZE;
  };
  const least = (low: number, high: number, enough: (x: number) => boolean): number => {
    for (let i = 0; i < 8; i++) {
      const half = (low + high) / 2;
      if (enough(half)) high = half;
      else low = half;
    }
    return high;
  };
  if (lit(USUAL, 0) <= most) return { power: USUAL, dim: 0 };
  if (lit(STEEP, 0) <= most) return { power: least(USUAL, STEEP, (x) => lit(x, 0) <= most), dim: 0 };
  return { power: STEEP, dim: least(0, BRIGHTER, (x) => lit(STEEP, x) <= most) };
}
/** The same for the stars of a shelf in this picture. */
export function adaptIn(shelf: Shelf, v: PointView, e: Exposure, most: number): Adapted {
  const { eye } = v.look;
  const full = limitFor(e, 1, 4.83);
  // How many stars there are in each step of one magnitude, from some that are brighter than full strength down.
  const steps = new Float64Array(STEPS);
  for (const tile of shelf.held.values()) {
    const { middle, half } = tile.node;
    if (!inSight(middle, half, v)) continue;
    // The stars of a cube are taken to be as far as its middle, but not nearer than they are on average when the eye is in it.
    const ly = Math.max(half, Math.hypot(middle[0] - eye[0], middle[1] - eye[1], middle[2] - eye[2]));
    let before = 0;
    for (let i = 0; i < steps.length; i++) {
      const n = tile.upTo(faintest(full + i - BRIGHTER, ly));
      steps[i] += n - before;
      before = n;
    }
  }
  return adaptTo(steps, most);
}
/** How many stars there are in a place, counted against the Sun's surroundings: two discs and the bar (Juric and others 2008, ApJ 673, 864). */
export function starsAgainstHome(p: Vec3): number {
  const at = (x: number, y: number, z: number): number => {
    const r = Math.hypot(x - MILKY_WAY.sunToCentre, y);
    const disc = Math.exp(-r / MILKY_WAY.discScale) * Math.exp(-Math.abs(z) / MILKY_WAY.discHeight) + 0.12 * Math.exp(-r / 11_700) * Math.exp(-Math.abs(z) / 2_900);
    // The halo of old stars: half a percent of the disc's number here, thinning out in all directions.
    const round = Math.hypot(r, z / 0.64);
    return disc + 0.0051 * Math.exp(-MILKY_WAY.sunToCentre / MILKY_WAY.discScale) * (MILKY_WAY.sunToCentre / Math.max(round, 1500)) ** 2.77;
  };
  return at(p[0], p[1], p[2]) / at(0, 0, 0);
}

/** From 0 at `a` to 1 at `b`, evenly in the logarithm of the distance, as the eye travels. */
const along = (x: number, a: number, b: number): number => Math.min(1, Math.max(0, Math.log(x / a) / Math.log(b / a)));
/**
 * How far the eye closes before the bright middle of our galaxy: 1 where it is small in the picture or hidden by dust, 0.3 where it
 * fills it. Without this everything within 20,000 light years of it is one white sheet, with no bar and no lanes of dust.
 * Nearer than 3,000 it goes down to 0.05: there the light is even all round and shows nothing, and it hid the black hole.
 */
export function squintHome(eye: Vec3): number {
  const far = Math.hypot(eye[0] - MILKY_WAY.sunToCentre, eye[1], eye[2]);
  const over = along(Math.max(Math.abs(eye[2]), 1), 1000, 5000); // from within the disc the dust hides the middle until we are close
  return (1 - 0.7 * (1 - along(far, 12_000, 24_000 + 26_000 * over))) * (0.17 + 0.83 * along(Math.max(far, 1), 30, 3000));
}

/** The arm a place is in, as one says it ("Local Arm"), if it is in a stretch that somebody measured, or null. */
export function armAt(p: Vec3): string | null {
  const [x, y] = [MILKY_WAY.sunToCentre - p[0], p[1]];
  const kpc = Math.hypot(x, y) / 1000 / KLY_PER_KPC;
  const beta = (Math.atan2(y, x) * 180) / Math.PI;
  let best: { name: string; off: number } | null = null;
  for (const arm of ARMS) {
    for (const b of [beta, beta + 360]) {
      if (b < arm.range[0] || b > arm.range[1]) continue;
      const off = Math.abs(kpc - armRadius(arm, b)) / (arm.width * 1.3);
      if (off < 1 && (best === null || off < best.off)) best = { name: arm.name, off };
    }
  }
  return best === null || Math.abs(p[2]) > 1000 ? null : `${best.name} Arm`;
}


export class Galactic {
  private readonly milky: Milky;
  private readonly steady: Steady;
  private readonly small: boolean;
  private readonly onReady: () => void;
  private readonly onStars: () => void;
  private stars: Follower | null = null;
  private readonly dusty: Dusty;
  private readonly fine: () => Promise<void>;
  private askedFine = false;
  get shelf(): Shelf | null {
    return this.stars?.shelf ?? null;
  }
  dust: Uint8Array | null = null;

  /** `onReady` is called when something came that changes the picture at once, `onStars` for each cube of stars: there can be hundreds. */
  constructor(gl: GL, noise: WebGLTexture, small: boolean, source: Source, helper: Helper, stays: Promise<void>, onReady: () => void, onStars: () => void) {
    this.milky = new Milky(gl, noise, small ? 1024 : 1536);
    this.steady = new Steady(gl);
    this.dusty = new Dusty(gl);
    this.small = small;
    this.onReady = onReady;
    this.onStars = onStars;
    this.fine = async () => {
      this.milky.fine = await bringFine(gl, source);
      this.steady.again();
      onReady();
    };
    void this.bring(gl, source, helper, stays);
  }
  /** Called when the glow of our galaxy is drawn, which is nothing without its dust. */
  private askDust: () => void = () => undefined;
  private async bring(gl: GL, source: Source, helper: Helper, stays: Promise<void>): Promise<void> {
    const dust = Promise.race([stays, new Promise<void>((now) => (this.askDust = now))]).then(() => loadDust(source)).then((map) => {
      this.dust = map;
      void helper.ask("dust", map);
      const texture = this.milky.setDust(map);
      this.steady.rest();
      this.onReady();
      return texture;
    });
    // The dust before the stars of a cube that came before the map of dust.
    const dim = async (tile: Tile): Promise<void> => {
      const dims = await helper.ask("dims", tile.places);
      if (dims !== null) crowd.dim(tile.node.key, dims);
    };
    const room = this.small ? 90 : 300;
    const crowd = new Crowd(gl, room, true);
    const tiles = Shelf.open(source, room, (file) => helper.ask("cube", { file, stars: true }), (tile, gone) => {
      if (gone !== null) crowd.drop(gone);
      if (tile !== null) {
        crowd.add(tile);
        if (tile.dims === null && this.dust !== null) void dim(tile);
      }
      this.onStars();
    }).then((shelf) => {
      shelf.hold(stays);
      this.stars = new Follower(shelf, crowd);
      this.onReady();
    });
    await tiles.catch((e: unknown) => console.warn("the far stars are not here", e));
    await dust.then(async (texture) => {
      await Promise.all(Array.from(this.shelf?.held.values() ?? [], (tile) => (tile.dims === null ? dim(tile) : null)));
      this.dusty.dust = texture;
    }).catch((e: unknown) => console.warn("the measured dust is not here", e));
    this.onReady();
  }

  /** True while waiting makes the picture better. */
  get busy(): boolean {
    return this.steady.busy;
  }

  /** The glow of the stars too faint to be points, and the dust before them. */
  drawGlow(v: PointView, into: Target, share: number, pixelAngle: number, reach: number): void {
    // Memory costs little and pixels much: remember a picture as fine as the screen up to a point, work out a ninth of it.
    const fine = Math.min(1, (this.small ? 700 : 1100) / Math.max(into.width, into.height));
    // What is near enough to shift: the gas round the eye when in the disc, or the whole galaxy from outside.
    const { eye } = v.look;
    const near = Math.max(150, Math.min(reach, 2500), Math.abs(eye[2]) * 0.6, 0.35 * (Math.hypot(eye[0] - MILKY_WAY.sunToCentre, eye[1]) - 50_000));
    // The finer dust is 9 MB, so it is for those who are among it, and not on a phone.
    if (!this.small && !this.askedFine && length(eye) < 9000) {
      this.askedFine = true;
      this.fine().catch((e: unknown) => console.warn("the finer dust is not here", e));
    }
    this.askDust();
    this.milky.prepare();
    // From above or outside, the disc is a sheet that one can go round, about 1,500 light years thick each way.
    const [middle, above] = [[MILKY_WAY.sunToCentre - eye[0], -eye[1], -eye[2]] as Vec3, Math.abs(eye[2])];
    const sheet = above > 3000 || length(middle) > 70_000 ? { at: middle, up: [0, 0, 1] as Vec3 } : null;
    this.steady.draw(into, v, "", fine, 0.34, sheet === null ? near : Math.max(near, (above * above) / 1500), share * squintHome(eye), (nudge, shake) => this.milky.paint(v, nudge, shake, pixelAngle / fine, this.small ? 48 : 72), sheet);
  }
  rest(): void {
    this.steady.rest();
  }

  /** True when the last picture had no time to pick out all stars that can be seen from there, and the next one goes on with it. */
  late = false;
  /** The stars of the tiles. `e` is the exposure they share with the stars of the first list, `ms` how long the picking out may take. */
  drawStars(v: PointView, e: Exposure, skip: FarRow | null, ms: number, rising: boolean): void {
    if (this.stars === null) return;
    const { eye } = v.look;
    const limit = limitFor(e, LEAST_SEEN ** (USUAL / (e.power ?? USUAL)), 4.83);
    this.late = this.stars.follow(eye, limit, 0.05 * e.reach, ms, rising);
    this.stars.crowd.draw(v, e, this.dusty.dressed(eye), skip);
  }
  /** How the eye adapts to the stars in this picture, if they may light `most` pixels of the page. */
  adapt(v: PointView, e: Exposure, most: number): Adapted {
    if (this.shelf === null) return { power: USUAL, dim: 0 };
    return adaptIn(this.shelf, v, e, most);
  }
  get drawn(): number {
    return this.stars?.crowd.drawn ?? 0;
  }

  /** Offers the stars of the tiles that the pointer could mean (pointing.ts), as this exposure shows them. Dust that hides one from the eye hides it from the pointer. */
  offer<T>(finder: Finder<T>, eye: Vec3, exposure: Exposure, make: (star: FarRow) => T): void {
    const { dust } = this;
    const away = Math.max(0, Math.min(1, (length(eye) - 2) / 8)); // as in crowd.ts
    const left = (_: number, at: Vec3): number => (dust === null || away === 0 ? 1 : 10 ** (-0.4 * away * (dimming(dust, eye, at, TAPS) - dimming(dust, [0, 0, 0], at, TAPS))));
    this.stars?.offer(finder, eye, exposure, sunsOf, { left }, (row, { node }) => make({ key: node.key, row }));
  }
  tile(key: string): Tile | null {
    return this.shelf?.held.get(key) ?? null;
  }
  about(s: FarRow): Promise<About | null> {
    return this.shelf?.about(s.key, s.row) ?? Promise.resolve(null);
  }

  /** The nearest star of the tiles, in light years; Infinity when none is held. */
  nearest(eye: Vec3): number {
    return this.stars?.nearest(eye) ?? Infinity;
  }
  /** How many stars there are here beside the Sun's surroundings, by the smooth law. */
  crowded(eye: Vec3): number {
    return starsAgainstHome(eye);
  }
  /** What part of the galaxy a place is in, in a few words. */
  where(eye: Vec3): string | null {
    const here = this.dust === null ? null : dustAt(this.dust, eye);
    // The Local Bubble: the hollow the Sun is in, about 500 light years to its walls (Zucker and others 2022).
    if (here !== null && length(eye) < 450 && here < 4e-4) return "Local Bubble";
    return armAt(eye);
  }
}
