// Study tier: SUPPORTING
//
// The far galaxies and quasars, 1.6 million of them without a name, drawn and found from their cubes (galaxytiles.ts). A file
// of its own, fetched by those who leave our galaxy.
//
// Approach and trade-offs:
//   From far off a galaxy is a point, from nearer a tilted disc, and beside you a body with arms. The points come from all cubes
//   with something bright enough to be seen. For the discs one also needs to know how each galaxy looks, so that is
//   fetched only for a cube whose widest galaxy would be some pixels wide from here. A point stays in the heart of its disc
//   until the disc is what one looks at, so nothing jumps where one takes over from the other (gl/discs.ts).
//   Every galaxy has one number: the named ones are counted first, and then each cube has 8,192 of them, full or not. So a
//   number can be turned into a cube and a row and back without a list, and it stays the same however the cubes come and go.
//   Quasars have cubes of their own, since they are lit for another distance: at the usual exposure of the web they would be
//   lost among galaxies a hundred times nearer.
import type { Source } from "../data";
import { length, type Vec3 } from "./frame";
import { CUBES, find, halfOf, loadLook, loadWho, lookOf, namesakes, UNIT, wayTo, whoOf, type CubeRow, type GalaxyIndex, type GalaxyLook, type GalaxyNode, type Guessed, type Listed, type Who } from "./galaxytiles";
import { Crowd, Follower, inCubes, limitFor } from "./gl/crowd";
import { drawnWidth, type Discs } from "./gl/discs";
import { Program, type GL } from "./gl/kit";
import { DOT, type Dressed, type Exposure, type PointView } from "./gl/points";
import type { Helper } from "./helper";
import { NO_FACE, type Face } from "./models/faces";
import type { Finder } from "./pointing";
import { gapTo, heatOf, Shelf, TILES, type Tile } from "./startiles";

export type Kind = "galaxies" | "quasars";
const ROOTS = { galaxies: "r", quasars: "q" } as const;
/** The least light worth a point: on the screen a fifteenth of white. */
const LEAST = 1.5e-3;
/** A cube gets discs when its widest galaxy covers so many pixels, and loses them when that is down to so many. */
const [WORTH, LOST] = [3, 1.5];
/** The light of a galaxy by its absolute magnitude, in that of one like ours. */
export const powerOf = (M: number): number => 10 ** (-0.4 * (M - UNIT));

/** What is known of a galaxy or quasar. Nothing here is a guess unless `guessed` says so. */
export type GalaxyFacts = {
  readonly key: string; readonly row: number; readonly ly: number; readonly quasar: boolean;
  /** Its true brightness as an absolute magnitude, in red light. */ readonly mag: number; readonly kelvin: number;
  readonly radiusLy: number;
  /** As `Universe.galaxyType` has it. */ readonly kind: number;
  readonly guessed: Guessed; /** Its distance is less sure than 3%. */ readonly rough: boolean;
  /** Its number and who measured it, once that file is here. */ readonly who: Who | null;
};

export class Galaxies {
  readonly index: GalaxyIndex;
  private readonly source: Source;
  private readonly helper: Helper;
  private readonly discs: Discs;
  private readonly plain: Program;
  private readonly sides: Readonly<Record<Kind, Follower>>;
  /** How many galaxies are counted before those of the first cube: the named ones. */
  private readonly named: number;
  /** Which of those a galaxy is, or -1. */
  private readonly sameAs: ReturnType<typeof namesakes>;
  private readonly room: number;
  private readonly onChange: () => void;
  private readonly nodes: ReadonlyMap<string, GalaxyNode>;
  private readonly looks = new Map<string, Uint8Array>();
  private readonly whos = new Map<string, Uint8Array>();
  /** The cubes whose galaxies are discs, and those on the way to that. */
  private readonly worn = new Set<string>();
  private readonly coming = new Set<string>();
  /** Which cubes should be, the most rewarding first. */
  private wish: readonly GalaxyNode[] = [];

  /** `named` are the places of those with a name, packed by `log`; `room` is for how many cubes there are discs. `onChange` hears of all that came. */
  constructor(gl: GL, source: Source, helper: Helper, index: GalaxyIndex, discs: Discs, named: Uint16Array, log: readonly [number, number], room: number, small: boolean, stays: Promise<void>, onChange: () => void) {
    [this.source, this.helper, this.index, this.discs, this.named, this.room, this.onChange] = [source, helper, index, discs, named.length / 3, room, onChange];
    this.sameAs = namesakes(named, log);
    this.nodes = new Map(index.nodes.map((n) => [n.key, n]));
    this.plain = new Program(gl, inCubes(CUBES, UNIT, "uniform vec3 uTint; void dress(vec3 at, inout vec3 colour, inout float power) { colour = uTint; }"), DOT);
    const side = (kind: Kind): Follower => {
      const half = halfOf(index, ROOTS[kind]);
      const places = Math.min(half.nodes.length, small ? 140 : 600);
      const crowd = new Crowd(gl, places, false);
      const shelf = new Shelf(half, source, places, (file) => helper.ask("cube", { file, stars: false }), (tile, gone) => {
        if (gone !== null) {
          crowd.drop(gone);
          this.undress(gone);
        }
        if (tile !== null) crowd.add(tile);
        onChange();
      });
      shelf.hold(stays);
      return new Follower(shelf, crowd);
    };
    this.sides = { galaxies: side("galaxies"), quasars: side("quasars") };
  }

  // ---- points ------------------------------------------------------------------------------

  private static limit(exposures: readonly Exposure[]): number {
    return Math.max(...exposures.map((e) => limitFor(e, LEAST, UNIT)));
  }
  /** Draws them as points under each exposure in turn. True when some are late. Without a dress all have the tint. */
  draw(kind: Kind, v: PointView, shots: readonly { readonly exposure: Exposure; readonly dressed?: Dressed }[], tint: Vec3, ms: number, rising: boolean): boolean {
    const side = this.sides[kind];
    if (shots.length === 0) return false;
    const reach = Math.min(...shots.map((s) => s.exposure.reach));
    const late = side.follow(v.look.eye, Galaxies.limit(shots.map((s) => s.exposure)), 0.05 * reach, ms, rising);
    for (const { exposure, dressed } of shots) side.crowd.draw(v, exposure, dressed ?? { program: this.plain, values: { uTint: tint } }, null);
    return late;
  }
  /** Fetches what will be seen from where the eye is going. */
  expect(kind: Kind, eye: Vec3 | null, exposures: readonly Exposure[]): void {
    this.sides[kind].expect(eye === null || exposures.length === 0 ? null : { eye, limit: Galaxies.limit(exposures) });
  }
  /** Offers the points that the pointer could mean (pointing.ts). */
  offer<T>(kind: Kind, finder: Finder<T>, eye: Vec3, exposure: Exposure, most: number, left: (at: Vec3) => number, make: (t: CubeRow) => T): void {
    this.sides[kind].offer(finder, eye, exposure, powerOf, { bonus: -1, most, left: (_, at) => left(at) }, (row, { node }) => make({ key: node.key, row }));
  }
  nearest(eye: Vec3): number {
    return this.sides.galaxies.nearest(eye);
  }
  get drawn(): number {
    return this.sides.galaxies.crowd.drawn + this.sides.quasars.crowd.drawn;
  }

  // ---- discs -------------------------------------------------------------------------------

  /** Sees to it that the cubes with galaxies wider than a point from here have discs. `away` is how far we look, `pixel` the angle of a pixel. */
  dress(eye: Vec3, away: number, pixel: number): void {
    const wide = (n: GalaxyNode): number => {
      const gap = Math.max(gapTo(n, eye), n.wide);
      return (n.wide * drawnWidth(gap + n.half, away)) / (gap * pixel);
    };
    const size = new Map<GalaxyNode, number>();
    // Not those of the quasars: beside such a light the galaxy round it cannot be seen, so it stays a point until its model comes.
    for (const key of this.sides.galaxies.shelf.held.keys()) {
      const node = this.nodes.get(key)!;
      const pixels = wide(node);
      if (pixels > (this.worn.has(key) ? LOST : WORTH)) size.set(node, pixels);
    }
    this.wish = [...size].sort((a, b) => b[1] - a[1]).slice(0, this.room).map(([n]) => n);
    const kept = new Set(this.wish.map((n) => n.key));
    for (const key of this.worn) if (!kept.has(key)) this.undress(key);
    this.more();
  }
  private more(): void {
    for (const node of this.wish) {
      if (this.coming.size >= 3) return;
      if (this.worn.has(node.key) || this.coming.has(node.key)) continue;
      this.coming.add(node.key);
      this.putOn(node).then(() => this.coming.delete(node.key) && this.more(), (e: unknown) => console.warn("these galaxies stay points", e)); // why not deleted: a file that is not there is asked for once
    }
  }
  private async putOn(node: GalaxyNode): Promise<void> {
    const look = await this.lookFile(node);
    const tile = this.tile(node.key);
    if (tile === null) return;
    const at = tile.places;
    const named = Array.from({ length: node.count }, (_, i) => i).filter((i) => this.sameAs(tile.rows, i) >= 0);
    const first = this.idOf({ key: node.key, row: 0 });
    const lot = await this.helper.ask("look", { at, look, named, first });
    if (this.tile(node.key) === null || this.worn.has(node.key) || !this.wish.includes(node)) return; // we went elsewhere meanwhile
    this.discs.add(node.key, { ...lot, at }, first);
    this.worn.add(node.key);
    this.onChange();
  }
  private undress(key: string): void {
    if (this.worn.delete(key)) this.discs.drop(key);
  }

  // ---- one of them -------------------------------------------------------------------------

  idOf({ key, row }: CubeRow): number {
    return this.named + this.nodes.get(key)!.place * TILES.most + row;
  }
  at(id: number): CubeRow {
    const n = id - this.named;
    return { key: this.index.nodes[Math.floor(n / TILES.most)].key, row: n % TILES.most };
  }
  /** Its row among the named galaxies, or -1. */
  namedRow({ key, row }: CubeRow): number {
    const tile = this.tile(key);
    return tile === null ? -1 : this.sameAs(tile.rows, row);
  }
  tile(key: string): Tile | null {
    return this.sides[key.startsWith("q") ? "quasars" : "galaxies"].shelf.held.get(key) ?? null;
  }
  private async lookFile(node: GalaxyNode): Promise<Uint8Array> {
    const look = this.looks.get(node.key) ?? (await loadLook(this.source, node));
    this.looks.set(node.key, look);
    return look;
  }
  /** Fetches what a visit needs: where it is and how it looks. False when there is no such galaxy. */
  async bring({ key, row }: CubeRow): Promise<boolean> {
    const node = this.nodes.get(key);
    if (node === undefined || row >= node.count) return false;
    const [tile] = await Promise.all([this.sides[key.startsWith("q") ? "quasars" : "galaxies"].shelf.bring(key), this.lookFile(node)]);
    return tile !== null;
  }
  /** True when it can be shown now. */
  has({ key }: CubeRow): boolean {
    return this.tile(key) !== null && this.looks.has(key);
  }
  /** How it looks, or null before `bring`. */
  look({ key, row }: CubeRow): GalaxyLook | null {
    const look = this.looks.get(key);
    return look === undefined ? null : lookOf(look, row);
  }
  face(t: CubeRow): Face {
    return this.look(t)?.face ?? NO_FACE;
  }
  /** Fetches its number and who measured it. */
  async who({ key, row }: CubeRow): Promise<Who | null> {
    const node = this.nodes.get(key);
    if (node === undefined || row >= node.count) return null;
    const file = this.whos.get(key) ?? (await loadWho(this.source, node));
    this.whos.set(key, file);
    return whoOf(file, row, this.index.lists);
  }
  facts(t: CubeRow): GalaxyFacts | null {
    const [tile, look, who] = [this.tile(t.key), this.look(t), this.whos.get(t.key)];
    if (tile === null || look === null) return null;
    const code = look.shape[4];
    return {
      ...t, ly: length(tile.place(t.row)), quasar: t.key.startsWith("q"), mag: tile.mag(t.row), kelvin: heatOf(tile.bytes[TILES.bytes * t.row + 7]) ?? 6500,
      radiusLy: look.radiusLy, kind: code === 11 ? 6 : Math.floor(code / 10), guessed: look.guessed, rough: look.rough, who: who === undefined ? null : whoOf(who, t.row, this.index.lists),
    };
  }
  /** Finds the one with this number in this survey. Null where it is not on our map. */
  find(listed: Listed): Promise<CubeRow | null> {
    return find(this.source, this.index, listed);
  }
  /** How a link names it; null before its number is here, or when it has none. */
  listed(t: CubeRow): Listed | null {
    const [who, tile] = [this.facts(t)?.who ?? null, this.tile(t.key)];
    if (who === null || tile === null || who.list === "") return null;
    return who.list === "pgc" ? { list: "pgc", number: who.number } : { list: who.list, number: who.number, way: wayTo(t.key, tile.place(t.row)) };
  }
}
