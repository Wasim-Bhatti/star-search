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

export type Near<T> = { readonly target: T; readonly at: Vec3; readonly score: number };
/** The picture that is pointed at: its size, and where its middle is, in CSS pixels. */
export type Sheet = { readonly look: Look; readonly focal: number; readonly width: number; readonly height: number; readonly shift: readonly [number, number] };
/** Things that are drawn as points: where they stand, how bright each is (as the shader has it), and how it is exposed. */
export type Points = {
  readonly tree: Tree; readonly at: ArrayLike<number>; readonly light: (i: number) => number; readonly exposure: Exposure;
  /** What stands before one or dresses it: how much of its light is left. Asked only of those under the pointer. */ readonly left?: (i: number, at: Vec3) => number;
  /** The most that `left` can be. */ readonly most?: number;
  /** Pixels that these are worth beside others. */ readonly bonus?: number;
};

export class Finder<T> {
  readonly found: Near<T>[] = [];
  /** How many things and balls were looked at: what a look costs, without the clock. */
  looked = 0;
  private readonly look: Look;
  private readonly perAngle: number;
  private readonly middle: readonly [number, number];
  private readonly px: number;
  private readonly py: number;
  private readonly reach: number;
  private readonly way: Vec3;
  /** The cone's width for each light year of its length. */
  private readonly wide: number;
  private readonly same: (a: T, b: T) => boolean;
  /** Nothing farther from the eye than this can be meant: there is a world before it. */
  private wall = Infinity;

  constructor(sheet: Sheet, px: number, py: number, reach: number, same: (a: T, b: T) => boolean) {
    const { look, focal, width, height, shift } = sheet;
    this.look = look;
    this.perAngle = focal * (height / 2);
    this.middle = [(width / 2) * (1 + shift[0]), (height / 2) * (1 - shift[1])];
    [this.px, this.py, this.reach, this.same] = [px, py, reach, same];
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

  /** How far from the pointer something is drawn, in pixels: less than 0 inside a wide thing. */
  private scoreOf(at: Vec3, radius: number): number {
    const s = this.place(at[0], at[1], at[2], radius);
    return s === null ? Infinity : s.off < s.size ? (s.off / s.size - 1) * Math.min(s.size, 12) : s.off - s.size;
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
  through(tree: Tree, may: (x: number, y: number, z: number, round: number, most: number) => boolean, each: (i: number) => void): void {
    walk(tree, this.look.eye, (x, y, z, round, most) => ++this.looked < ENOUGH && may(x, y, z, round, most), (from, to) => {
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
    const { eye } = this.look;
    const least = leastOf(e);
    const full = e.gain * e.reach * e.reach;
    this.through(tree, (x, y, z, round, most) => this.meets(x, y, z, round, 0) && full * most >= least * Math.max(0, Math.sqrt(x * x + y * y + z * z) - round) ** 2, (i) => {
      const [x, y, z] = [at[3 * i] - eye[0], at[3 * i + 1] - eye[1], at[3 * i + 2] - eye[2]];
      const bare = (full * light(i)) / (x * x + y * y + z * z);
      if (bare * (p.most ?? 1) < least || !this.meets(x, y, z, 0, 0)) return;
      const here: Vec3 = [at[3 * i], at[3 * i + 1], at[3 * i + 2]];
      const worth = (light: number): number => (p.bonus ?? 0) + Math.min(WORTH, 4 * Math.log10(1 + 10 * light ** (light < 1 ? (e.power ?? USUAL) : USUAL)));
      // What stands before it takes longest to reckon, so that comes last, and only for one that could be meant.
      if (!this.counts(this.scoreOf(here, 0) - worth(bare * (p.most ?? 1)))) return;
      const seen = bare * (p.left?.(i, here) ?? 1) * (e.near === undefined ? 1 : fade(Math.hypot(x, y, z), e.near));
      if (seen >= least) this.offer(here, 0, worth(seen), () => make(i));
    });
  }
}

/** The least light that is seen: the law of `show` (gl/points.ts), the other way round. */
const leastOf = (e: Exposure): number => FAINT ** (1 / (e.power ?? USUAL));
/** As `smoothstep` in the shader. */
function fade(x: number, [low, high]: readonly [number, number]): number {
  const t = Math.max(0, Math.min(1, high > low ? (x - low) / (high - low) : x >= low ? 1 : 0));
  return t * t * (3 - 2 * t);
}

const [L_STEPS, B_STEPS] = [1024, 512];
/**
 * Which rows of a packed layer are a galaxy of the other list once more, at another distance: two lists, two ways to measure.
 * Both stand in the same direction to within 42 seconds of arc. Cost: one look-up for each question, after one pass over the list.
 */
export function twins(named: Uint16Array): (l: number, b: number) => boolean {
  const near = 42 / 3600;
  const cells = new Map<number, number[]>();
  const cellOf = (l: number, b: number): number => (((l / 65536) * L_STEPS) | 0) * B_STEPS + Math.min(B_STEPS - 1, ((b / 65536) * B_STEPS) | 0);
  for (let i = 0; i < named.length; i += 3) {
    const key = cellOf(named[i], named[i + 1]);
    const have = cells.get(key);
    if (have === undefined) cells.set(key, [i]);
    else have.push(i);
  }
  return (l, b) => {
    const wide = Math.cos(((b / 65535) * 180 - 90) * (Math.PI / 180));
    const [dl, db] = [Math.min(32768, ((near / Math.max(wide, 1e-4)) * 65536) / 360), (near * 65535) / 180];
    const seen = new Set<number>();
    for (const x of [l - dl, l, l + dl]) for (const y of [b - db, b, b + db]) seen.add(cellOf((x + 65536) % 65536, Math.max(0, Math.min(65535, y))));
    for (const key of seen) for (const i of cells.get(key) ?? []) {
      const off = Math.abs(named[i] - l);
      if (Math.hypot((Math.min(off, 65536 - off) / 65536) * 360 * wide, ((named[i + 1] - b) / 65535) * 180) <= near) return true;
    }
    return false;
  };
}
