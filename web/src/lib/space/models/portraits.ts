// Study tier: SUPPORTING
//
// Which galaxies wear a photograph of their own, where each photograph lies, and when it is fetched.
//
// Approach and trade-offs:
//   A model built from a galaxy's type looks like any other of that type. A photograph shows the one it is.
//   Two sizes of each: a small one of 64 pixels, all of them on one sheet that comes as one file, and a
//   big one in a file of its own, fetched when its model is up. Both are made from one picture, so
//   the small one can stand in for the big one, and what changes on arrival is only how sharp it is.
//   A photograph is what we see from here. So every place in the disc takes the colour that lies on the
//   same line of sight from home. That is right for the disc and smears whatever stands above it. For a
//   galaxy seen almost from its edge it smears all: such a photograph is a flat picture that faces us, and
//   an eye that leaves our side sees the model instead.
//   Most cards have room for thousands of such pictures. We keep the last few, so that coming back is quick.
import { DataError, type Source } from "../../data";
import type { Own } from "../gl/galaxy";
import { loadPicture, type GL } from "../gl/kit";

/** The famous ones, in the order of their photographs, with half the width of each (degrees), and whether it is `flat` (below): the Sombrero lies 6 degrees from its edge, and Centaurus A is a ball with a band of dust. */
export const FAMOUS: readonly (readonly [name: string, half: number, flat?: true])[] = [
  ["Andromeda Galaxy", 1.55], ["Triangulum Galaxy", 0.52], ["Large Magellanic Cloud", 4.2], ["Small Magellanic Cloud", 2.4],
  ["Whirlpool Galaxy", 0.115], ["Pinwheel Galaxy", 0.22], ["Sombrero Galaxy", 0.09, true], ["Centaurus A", 0.2, true],
];

/** Where the photograph of a galaxy lies: which of the two sheets, which field of it, and how wide it is. */
export type Portrait = {
  readonly sheet: 0 | 1; readonly cell: number;
  /** Half its width on the sky, in radians. */ readonly half: number;
  /** A ball, or a disc seen so nearly from its edge that the photograph cannot be laid on it: then it is of use from our side only. */ readonly flat: boolean;
  /** Galaxies in a crash: there is no disc to lay it on, and it shows tails far beyond the width that the lists give. Always `flat`. */ readonly crash?: true;
  /** The row of the other galaxy of the pair, which is not drawn by itself. */ readonly second?: number;
  /** Who took it; null for the eight in `FAMOUS`. */ readonly survey: Survey | null;
};
export type Survey = { readonly name: string; readonly credit: string; readonly licence: string; readonly link: string };
/** Fields side by side on each sheet, and lines of them on the first. */
export const SHEETS = [{ across: 4, down: 2, pixels: 512 }, { across: 16, down: 0, pixels: 64 }] as const;
/** Short over long side: below this a galaxy counts as seen from its edge. */
const EDGE = 0.3;

const RAD = Math.PI / 180;
const between = (x: unknown, a: number, b: number): x is number => typeof x === "number" && x >= a && x <= b;

/** `rows` is how many galaxies have a name. */
export function parsePortraits(json: unknown, rows: number): ReadonlyMap<number, Portrait> {
  const bad = (why: string): DataError => new DataError("photos.json", "format", why);
  const { format, version, surveys, photos } = (json ?? {}) as Record<string, unknown>;
  if (format !== "star-search-photos" || version !== 1 || typeof surveys !== "object" || surveys === null || !Array.isArray(photos) || photos.length > 1024) throw bad("not a list of photographs");
  const takers = new Map(Object.entries(surveys).map(([id, s]) => {
    const { name, credit, licence, link } = (s ?? {}) as Record<string, unknown>;
    if (![name, credit, licence, link].every((x) => typeof x === "string" && x.length > 0 && x.length < 300) || !(link as string).startsWith("https://")) throw bad(`survey ${id}`);
    return [id, { name, credit, licence, link } as Survey] as const;
  }));
  return new Map(photos.map((p: unknown, cell) => {
    const [row, half, by, thin, , second] = Array.isArray(p) ? p : [];
    const survey = takers.get(by as string);
    if (!between(row, 0, rows - 1) || !Number.isInteger(row) || !between(half, 0.001, 10) || !between(thin, 0, 1) || survey === undefined || (second !== undefined && (!between(second, 0, rows - 1) || !Number.isInteger(second) || thin !== 0))) throw bad(`photograph ${cell}`);
    return [row, { sheet: 1, cell, half: half * RAD, flat: thin < EDGE, ...(thin === 0 ? { crash: true as const } : {}), ...(second === undefined ? {} : { second }), survey }] as const;
  }));
}

/** Those of `FAMOUS` by their rows, and over them those of the list, which are newer and sharper. `ball` says which galaxies are round. */
export const everyPortrait = (famous: readonly number[], listed: ReadonlyMap<number, Portrait>, ball: (row: number) => boolean): ReadonlyMap<number, Portrait> =>
  new Map([
    ...famous.flatMap((row, cell) => (row < 0 ? [] : [[row, { sheet: 0, cell, half: FAMOUS[cell][1] * RAD, flat: FAMOUS[cell][2] ?? false, survey: null }] as const])),
    // Andromeda lies 15 degrees from its edge, just under the line. Its photograph is so sharp that it holds on the disc all the same.
    ...[...listed].map(([row, p]) => [row, ball(row) ? { ...p, flat: true } : row === famous[0] ? { ...p, flat: false } : p] as const),
  ]);

export const loadPortraits = async (source: Source, rows: number): Promise<ReadonlyMap<number, Portrait>> => parsePortraits(await source.json("photos/photos.json", 2e5), rows);

/** How far the eye may leave our own line of sight, as a cosine, before a photograph from the edge is none of its business: gone at 27 degrees, whole within 10. */
export const FACING = [0.891, 0.985] as const;
export const facing = (cos: number): number => {
  const t = Math.max(0, Math.min(1, (Math.abs(cos) - FACING[0]) / (FACING[1] - FACING[0])));
  return t * t * (3 - 2 * t);
};

/** The photographs that are on the card, and which of them a galaxy wears now. */
export class Portraits {
  /** By row; empty until `set`. */
  all: ReadonlyMap<number, Portrait> = new Map();
  /** The two sheets, and how far each has come over the borrowed photographs, 0 to 1: at once would be a jump of colour in the middle of a flight. */
  readonly sheets: readonly { texture: WebGLTexture | null; worn: number; lost: boolean }[] = [{ texture: null, worn: 0, lost: false }, { texture: null, worn: 0, lost: false }];
  /** The big ones by row, the last used last; null while one is on its way, and for good if it does not come. */
  private readonly big = new Map<number, { readonly texture: WebGLTexture; readonly pixels: number } | null>();
  private listed = false;
  private asked = false;
  private readonly gl: GL;
  private readonly changed: () => void;
  constructor(gl: GL, changed: () => void) {
    [this.gl, this.changed] = [gl, changed];
  }
  set(all: ReadonlyMap<number, Portrait>): void {
    [this.all, this.listed] = [all, true];
    this.changed();
  }
  /** The galaxy whose photograph shows this one too, or this one itself. */
  shownIn(row: number): number {
    for (const [first, p] of this.all) if (p.second === row) return first;
    return row;
  }
  /** Lines of fields on the second sheet. */
  get lines(): number {
    return Math.max(1, Math.ceil(Math.max(0, ...[...this.all.values()].map((p) => (p.sheet === 1 ? p.cell + 1 : 0))) / SHEETS[1].across));
  }

  /** Asks for the sheets that are worn, once. The first is worn only where the list of newer photographs did not come. */
  fetch(): void {
    if (this.asked || !this.listed) return;
    this.asked = true;
    const worn = new Set([...this.all.values()].map((p) => p.sheet));
    ["pictures/famous", "space/photos/photos"].forEach((name, i) => {
      if (!worn.has(i as 0 | 1)) return;
      loadPicture(this.gl, `/data/${name}.webp`).then((texture) => {
        this.sheets[i].texture = texture;
        this.changed();
      }, (e: unknown) => {
        this.sheets[i].lost = true;
        console.warn("these galaxies keep a borrowed photograph", e);
        this.changed();
      });
    });
  }
  /** Lets the sheets come up. `gone` is the seconds since the last picture, 0 for no time passing. True while one still does. */
  step(gone: number): boolean {
    for (const s of this.sheets) if (s.texture !== null) s.worn = gone === 0 ? 1 : Math.min(1, s.worn + gone / 0.5);
    return this.sheets.some((s) => s.texture !== null && s.worn < 1);
  }
  /** False while a galaxy may still get a photograph. An invented shape would otherwise stand there first and then change. */
  settled(row: number): boolean {
    const p = this.all.get(row);
    return this.listed && (p === undefined || this.sheets[p.sheet].texture !== null || this.sheets[p.sheet].lost);
  }

  /** What a galaxy wears: its big photograph, or until that is here its field of the sheet. */
  of(row: number): { readonly own: Own; readonly half: number; readonly flat: boolean; readonly crash?: true } | null {
    const p = this.all.get(row);
    if (p === undefined) return null;
    const big = p.sheet === 1 ? this.bigOf(row) : null;
    if (big !== null) return { ...p, own: { picture: big.texture, part: [0, 0, 1, 1], pixels: big.pixels } };
    const { texture } = this.sheets[p.sheet], { across, pixels } = SHEETS[p.sheet];
    const down = p.sheet === 0 ? SHEETS[0].down : this.lines;
    return texture === null ? null : { ...p, own: { picture: texture, part: [(p.cell % across) / across, Math.floor(p.cell / across) / down, 1 / across, 1 / down], pixels } };
  }
  private bigOf(row: number): { readonly texture: WebGLTexture; readonly pixels: number } | null {
    const have = this.big.get(row);
    if (have === null) return null;
    if (have !== undefined) {
      this.big.delete(row);
      this.big.set(row, have);
      return have;
    }
    this.big.set(row, null);
    loadPicture(this.gl, `/data/space/photos/${row}.webp`).then((texture) => {
      this.big.set(row, { texture, pixels: sharp(this.all.get(row)?.half ?? 0) });
      for (const [old, b] of this.big) {
        if (this.big.size <= KEPT) break;
        if (b === null) continue;
        this.gl.deleteTexture(b.texture);
        this.big.delete(old);
      }
      this.changed();
    }, (e: unknown) => console.warn("this galaxy keeps its small photograph", e));
    return null;
  }
}
/** How many pixels wide the big photograph is, by half its width on the sky: 512, from 5 minutes of arc on 1,024, and 2,048 for the four that fill half a degree (`nearphotos.py`). */
export const sharp = (half: number): number => (half > 0.5 * RAD ? 2048 : half > (5 / 60) * RAD ? 1024 : 512);
/** So many big photographs stay on the card: at most three galaxies are drawn as models at once. */
const KEPT = 8;
