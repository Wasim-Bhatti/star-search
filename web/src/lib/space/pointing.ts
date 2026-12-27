// Study tier: SUPPORTING
//
// What is under the pointer: of everything drawn, what could be meant, best first.
//
// Approach and trade-offs:
//   Everything drawn as a point stands in a tree (tree.ts). A pointer means a thin cone from the eye into space, and only
//   the balls that this cone meets are looked into. The same light that the card reckons with is reckoned here, with the
//   exposure of the last picture: what is too faint to be seen cannot be meant, and what can be seen can.
//   The best dozen are kept in order as they come. What each one is gets worked out only for those that make it into the
//   dozen, because an object for each of a million stars costs more than the looking.
//   Of two things at the same distance from the pointer the brighter one is meant, so light is worth a few pixels. In a
//   wide thing it counts how near its middle you point, or a big galaxy would hide the small one before it.
import { dot, type Look } from "./camera";
import type { Vec3 } from "./frame";
import { USUAL, type Exposure } from "./gl/points";
import { walk, type Tree } from "./tree";

/** The least look (1 is full white) at which a point counts as seen. On a dark screen it is a fifth of white. */
const FAINT = 0.03;
/** How many are kept, and how many pixels light can be worth at most. */
const [MOST, WORTH] = [12, 8];
/** Where a whole web of galaxies fills a few pixels, all of them are under the pointer and any will do: no look goes through more things than this. */
const ENOUGH = 60_000;
/** A thing wider than this many pixels hides what is behind it. */
const COVERS = 4;
/** A thing whose radius is more than this share of the picture's height is the scene itself, and then a thing in it is meant from so many pixels away. */
const [SCENE, AROUND] = [0.35, 12];
/** How many pixels farther from the pointer a thing in the backdrop counts. */
const BEHIND = 8;
/** Who circles something nearer than this many light years flies among the stars of a galaxy, */
export const AMONG_STARS = 3e4;
/**
 * and what is farther away than this lies outside that galaxy. The view must not circle it from in there: what is drawn and what
 * can be picked goes by how far one is from what one circles, so all stars round the eye would give way to galaxies.
 */
export const beyondTheStars = (reach: number, away: number): boolean => reach < AMONG_STARS && away > 1.5e5;

export type Near<T> = { readonly target: T; readonly at: Vec3; readonly score: number };
/** The picture that is pointed at: its size, and where its middle is, in CSS pixels. */
export type Sheet = { readonly look: Look; readonly focal: number; readonly width: number; readonly height: number; readonly shift: readonly [number, number] };
/** Things that are drawn as points: where they stand, how bright each is (as the shader has it), and how it is exposed. */
export type Points = {
  /** Where the eye is in the axes in which these stand, when they are not the map's own. */ readonly eye?: Vec3;
  readonly tree: Tree; readonly at: ArrayLike<number>; readonly light: (i: number) => number; readonly exposure: Exposure;
  /** What stands before one or dresses it: how much of its light is left. Asked only of those under the pointer. */ readonly left?: (i: number, at: Vec3) => number;
  /** The most that `left` can be. */ readonly most?: number;
  /** Pixels that these are worth beside others. */ readonly bonus?: number;
};

export class Finder<T> {
  readonly found: Near<T>[] = [];
  /** How many things and balls were looked at: what a look costs, without the clock. */
  looked = 0;
  readonly look: Look;
  private readonly perAngle: number;
  private readonly middle: readonly [number, number];
  private readonly px: number;
  private readonly py: number;
  private readonly reach: number;
  private readonly height: number;
  /** The line of sight that the pointer means. */
  readonly way: Vec3;
  /** The cone's width for each light year of its length. */
  readonly wide: number;
  private readonly same: (a: T, b: T) => boolean;
  /** Nothing farther from the eye than this can be meant: there is a world before it. */
  private wall = Infinity;
  /** What is farther from the eye than this is the backdrop: a galaxy seen between the stars that we fly among. A star beside it is meant first, and it is still found where no star is. */
  backdrop = Infinity;

  constructor(sheet: Sheet, px: number, py: number, reach: number, same: (a: T, b: T) => boolean) {
    const { look, focal, width, height, shift } = sheet;
    this.look = look;
    this.perAngle = focal * (height / 2);
    this.middle = [(width / 2) * (1 + shift[0]), (height / 2) * (1 - shift[1])];
    [this.px, this.py, this.reach, this.height, this.same] = [px, py, reach, height, same];
    const [x, y] = [(px - this.middle[0]) / this.perAngle, (this.middle[1] - py) / this.perAngle];
    const long = Math.hypot(1, x, y);
    this.way = [0, 1, 2].map((i) => (look.ahead[i] + x * look.right[i] + y * look.up[i]) / long) as unknown as Vec3;
    this.wide = (reach + 2 * WORTH) / this.perAngle;
  }

  /** Says that a ball stands there: what is behind it cannot be meant when the pointer is on it. */
  hide(at: Vec3, radius: number): void {
    const s = this.place(at[0], at[1], at[2], radius);
    if (s !== null && s.size > COVERS && s.off < s.size) this.wall = Math.hypot(at[0] - this.look.eye[0], at[1] - this.look.eye[1], at[2] - this.look.eye[2]);
  }
  private place(x: number, y: number, z: number, radius: number): { off: number; size: number } | null {
    const { eye, right, up, ahead } = this.look;
    const v: Vec3 = [x - eye[0], y - eye[1], z - eye[2]];
    const depth = dot(v, ahead);
    if (!(depth > 0) || Math.hypot(v[0], v[1], v[2]) > this.wall * 1.000001) return null;
    const k = this.perAngle / depth;
    return { off: Math.hypot(this.middle[0] + dot(v, right) * k - this.px, this.middle[1] - dot(v, up) * k - this.py), size: radius * k };
  }

  /** How far from the pointer something is drawn, in pixels: less than 0 inside a wide thing, but more inside one that is the whole scene, such as the galaxy we are in: there what lies in it is meant first. */
  private scoreOf(at: Vec3, radius: number): number {
    const s = this.place(at[0], at[1], at[2], radius);
    if (s === null) return Infinity;
    if (s.off < s.size && s.size > SCENE * this.height) return AROUND + s.off / s.size;
    const { eye } = this.look;
    const behind = this.backdrop < Infinity && Math.hypot(at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]) > this.backdrop ? BEHIND : 0;
    return behind + (s.off < s.size ? (s.off / s.size - 1) * Math.min(s.size, 12) : s.off - s.size);
  }
  /** Is this near enough to be among the best? */
  private counts(score: number): boolean {
    const { found } = this;
    return score < this.reach && !(found.length === MOST && score >= found[MOST - 1].score);
  }

  /** One thing that could be meant. `make` says what it is, and is asked only if it is among the best. */
  offer(at: Vec3, radius: number, bonus: number, make: () => T): void {
    const score = this.scoreOf(at, radius) - bonus;
    if (!this.counts(score)) return;
    const { found, same } = this;
    const target = make();
    const twin = found.findIndex((n) => same(n.target, target));
    if (twin >= 0 && found[twin].score <= score) return;
    if (twin >= 0) found.splice(twin, 1);
    const after = found.findIndex((n) => n.score > score);
    found.splice(after < 0 ? found.length : after, 0, { target, at, score });
    if (found.length > MOST) found.pop();
  }

  /** Is something in this ball, seen from the eye, within the cone? Its things may themselves be `extra` wide. */
  meets(x: number, y: number, z: number, round: number, extra: number): boolean {
    const { way } = this;
    const [along, far] = [x * way[0] + y * way[1] + z * way[2], Math.sqrt(x * x + y * y + z * z)];
    const room = round + extra;
    return along > -room && far - round <= this.wall && far * far - along * along <= (this.wide * (far + round) + room) ** 2;
  }

  /** Goes through the part of a tree that the cone meets, and counts. `may` is asked as in `walk`, `each` gets the things that are left. */
  through(tree: Tree, may: (x: number, y: number, z: number, round: number, most: number) => boolean, each: (i: number) => void, eye = this.look.eye): void {
    walk(tree, eye, (x, y, z, round, most) => ++this.looked < ENOUGH && may(x, y, z, round, most), (from, to) => {
      this.looked += to - from;
      for (let k = from; k < to; k++) each(tree.order[k]);
    });
  }

  /** Is a point of this light seen from so many light years away, in this exposure? */
  shows(e: Exposure, light: number, far: number): boolean {
    return e.gain * e.reach * e.reach * light >= leastOf(e) * far * far;
  }

  /** Offers all points of a tree that are in the cone and can be seen. */
  points(p: Points, make: (i: number) => T): void {
    const { tree, at, light, exposure: e } = p;
    if (!(e.gain > 0)) return;
    const here0 = this.look.eye, eye = p.eye ?? here0;
    const least = leastOf(e);
    const full = e.gain * e.reach * e.reach;
    this.through(tree, (x, y, z, round, most) => this.meets(x, y, z, round, 0) && full * most >= least * Math.max(0, Math.sqrt(x * x + y * y + z * z) - round) ** 2, (i) => {
      const [x, y, z] = [at[3 * i] - eye[0], at[3 * i + 1] - eye[1], at[3 * i + 2] - eye[2]];
      const bare = (full * light(i)) / (x * x + y * y + z * z);
      if (bare * (p.most ?? 1) < least || !this.meets(x, y, z, 0, 0)) return;
      const here: Vec3 = p.eye === undefined ? [at[3 * i], at[3 * i + 1], at[3 * i + 2]] : [here0[0] + x, here0[1] + y, here0[2] + z];
      const worthy = (light: number): number => (p.bonus ?? 0) + worth(light, e.power);
      // What stands before it takes longest to reckon, so that comes last, and only for one that could be meant.
      if (!this.counts(this.scoreOf(here, 0) - worthy(bare * (p.most ?? 1)))) return;
      const seen = bare * (p.left?.(i, here) ?? 1) * (e.near === undefined ? 1 : fade(Math.hypot(x, y, z), e.near));
      if (seen >= least) this.offer(here, 0, worthy(seen), () => make(i));
    }, eye);
  }
}

/** How many pixels nearer to the pointer something counts for its light. */
export const worth = (light: number, power = USUAL): number => Math.min(WORTH, 4 * Math.log10(1 + 10 * light ** (light < 1 ? power : USUAL)));
/** The least light that is seen: the law of `show` (gl/points.ts), the other way round. */
const leastOf = (e: Exposure): number => FAINT ** (1 / (e.power ?? USUAL));
/** As `smoothstep` in the shader. */
function fade(x: number, [low, high]: readonly [number, number]): number {
  const t = Math.max(0, Math.min(1, high > low ? (x - low) / (high - low) : x >= low ? 1 : 0));
  return t * t * (3 - 2 * t);
}
