// Study tier: SUPPORTING
//
// The clouds between the stars: reads the measured list (`nebulae.json`, built by
// `python -m starsearch.mapdata.nebulae`), turns each entry into the numbers of a model, and decides
// which few are near enough to be drawn as gas.
//
// Approach and trade-offs:
//   Three kinds that a list knows, three stories, and each leaves its own shape. A hot young star lights the gas it was
//   born in and blows a hollow into it. An exploded star sweeps up a thin shell, which breaks into
//   threads as it cools; where a pulsar was left behind, that fills the middle with a pale glow. A dying
//   star puffs off its skin as a shell, often longer than it is wide.
//   Measured, and used as they are: the place, the widths, the kind, the type of shell and the heat of
//   the star that lights it. From that heat follows how far the green-blue light of doubly charged oxygen
//   reaches before the red of hydrogen takes over: only light from stars hotter than about 35,000
//   degrees can make it. The threads and lumps are drawn, from a seed that belongs to the cloud.
//   A few famous ones have a known build (we look down the barrel of the Ring Nebula), and get it.
//   Those with a photograph of their own wear it (worn.ts), and what is said above holds for the others.
//   As with galaxies, at most three are drawn as gas at one time. The others are soft points.
import { DataError, type Source } from "../../data";
import { basisFor, dot, scaled, unit, type Look } from "../camera";
import { length, minus, place, type Vec3 } from "../frame";
import { fence } from "../gl/fence";
import type { GL, Target } from "../gl/kit";
import { Gas, type GasShot } from "../gl/gas";
import { Patient } from "../gl/patient";
import type { PointView } from "../gl/points";
import type { Worn, WornShot } from "../gl/worn";
import { chance } from "../worlds";
import type * as Wearing from "./worn";

/** The last three have no list of their own: cold dust, a star being born, and what a very heavy star has thrown off. Each of those wears a photograph. */
export type CloudKind = "hii" | "remnant" | "planetary" | "dust" | "birth" | "shed";
export type Cloud = {
  readonly name: string; readonly also: string; readonly kind: CloudKind; readonly at: Vec3; readonly ly: number; /** The distance may be off by this share. */ readonly off: number;
  /** Widths on the sky in arcminutes; null where nobody has measured them. */ readonly long: number | null; readonly short: number | null;
  readonly age: number | null; readonly shell: "S" | "C" | "F" | null; readonly kelvin: number | null;
  /** For each measured field, who measured it. */ readonly from: ReadonlyMap<string, string>;
};
export type CloudList = { readonly famous: number; readonly list: readonly Cloud[] };

export const CLOUDS_FILE = "nebulae.json";
const fail = (detail: string): never => { throw new DataError(CLOUDS_FILE, "type", detail); };
type Json = { readonly [k: string]: unknown };
const record = (x: unknown): Json => (typeof x === "object" && x !== null && !Array.isArray(x) ? (x as Json) : fail("expected an object"));
const rows = (x: unknown, most: number): unknown[] => (Array.isArray(x) && x.length <= most ? x : fail(`expected a list of at most ${most}`));
const real = (x: unknown, min: number, max: number): number => (typeof x === "number" && x >= min && x <= max ? x : fail(`expected a number from ${min} to ${max}`));
const words = (x: unknown, most: number): string => (typeof x === "string" && x.length <= most ? x : fail("expected short text"));
const maybe = (x: unknown, min: number, max: number): number | null => (x === null ? null : real(x, min, max));
const KINDS: readonly CloudKind[] = ["hii", "remnant", "planetary", "dust", "birth", "shed"];

export function parseClouds(json: unknown): CloudList {
  const all = record(json);
  if (all.format !== "star-search-nebulae" || all.version !== 1) fail("not a version 1 star-search-nebulae file");
  const sources = rows(all.sources, 100).map((s) => words(s, 300));
  const list = rows(all.list, 5000).map((x): Cloud => {
    const r = record(x);
    const ly = real(r.ly, 1, 2e5);
    return {
      name: words(r.name, 80), also: words(r.also, 200), kind: KINDS.find((k) => k === r.kind) ?? fail("unknown kind"), ly, at: place(real(r.l, 0, 360), real(r.b, -90, 90), ly), off: real(r.off, 0, 1),
      long: maybe(r.long, 1e-3, 3000), short: maybe(r.short, 1e-3, 3000), age: maybe(r.age, 0, 1e7), kelvin: maybe(r.kelvin, 3000, 300_000),
      shell: r.shell === "S" || r.shell === "C" || r.shell === "F" ? r.shell : r.shell === null ? null : fail("unknown shell"),
      from: new Map(Object.entries(record(r.from)).map(([k, i]) => [k, sources[real(i, 0, sources.length - 1)] ?? fail("unknown source")])),
    };
  });
  return { list, famous: real(all.famous, 0, list.length) };
}

/** Half its longest width in light years. Where no width is measured, a usual one for its kind. */
export const cloudRadius = (c: Cloud): number => (c.long === null ? { hii: 20, remnant: 40, planetary: 0.6, dust: 1, birth: 0.05, shed: 1 }[c.kind] : Math.tan((c.long / 120) * (Math.PI / 180)) * c.ly);

/** The numbers of a model. Lengths in radii of the cloud. */
export type Recipe = {
  /** 0 lit by young stars, 1 a swept-up shell, 2 filled by a pulsar, 3 the shell of a dying star. */ readonly form: 0 | 1 | 2 | 3;
  /** How wide it is one way, as a share of its longest width. */ readonly slim: number;
  /** Where the shell is thickest, and how thick it is. */ readonly shell: number; readonly thick: number;
  /** How narrow it is at the waist (1: not at all), and how open at its ends. */ readonly waist: number; readonly open: number;
  /** How far out the light of oxygen reaches. */ readonly oxygen: number;
  /** How torn the gas is. */ readonly torn: number;
  /** 1 when we look down its axis from home, 0 from the side. */ readonly facing: number;
  readonly star: number;
};
const FORMS: Readonly<Record<string, Partial<Recipe>>> = {
  "Ring Nebula": { shell: 0.66, thick: 0.20, waist: 1, open: 0.85, facing: 0.97, slim: 1, oxygen: 0.60 },
  "Helix Nebula": { shell: 0.62, thick: 0.17, waist: 1, open: 0.8, facing: 0.85, slim: 1, oxygen: 0.55 },
  "Dumbbell Nebula": { shell: 0.62, thick: 0.34, waist: 0.55, open: 0, facing: 0.15, slim: 1, oxygen: 0.75 },
  "Bow Tie Nebula": { shell: 0.6, thick: 0.3, waist: 0.25, open: 0.2, facing: 0.1, slim: 1 },
  "Owl Nebula": { shell: 0.72, thick: 0.3, waist: 0.95, open: 0.35, facing: 0.6, slim: 1, oxygen: 0.7 },
  "Rosette Nebula": { shell: 0.62, thick: 0.30 },
  "Bubble Nebula": { shell: 0.8, thick: 0.12 },
};
/** Dying stars behind their own dust, or already bright in their photograph: none is drawn into the middle. */
const HIDDEN = new Set(["Butterfly Nebula", "Ant Nebula", "Twin Jet Nebula", "Red Spider Nebula", "Hubble 5", "Egg Nebula", "Red Rectangle Nebula", "Calabash Nebula", "Westbrook Nebula"]);
export function recipeOf(c: Cloud): Recipe {
  const dice = (n: number): number => chance(c.name, n);
  const oval = c.short !== null && c.long !== null ? c.short / c.long : 0.75 + 0.25 * dice(1);
  let r: Recipe;
  if (c.kind === "hii" || c.kind === "dust" || c.kind === "birth") {
    const oxygen = Math.max(0, Math.min(1, ((c.kelvin ?? 34_000) - 31_000) / 12_000));
    r = { form: 0, slim: oval, shell: 0.48 + 0.16 * dice(2), thick: 0.30, waist: 1, open: 0, oxygen: 0.12 + 0.5 * oxygen, torn: 0.9, facing: 2 * dice(3) - 1, star: 1 };
  } else if (c.kind === "remnant") {
    const young = c.age !== null && c.age < 2500;
    r = { form: c.shell === "F" ? 2 : 1, slim: oval, shell: young ? 0.80 : 0.88, thick: young ? 0.11 : 0.05, waist: 1, open: 0, oxygen: 0.5, torn: young ? 0.5 : 0.75, facing: 2 * dice(3) - 1, star: c.shell === "S" ? 0 : 0.35 };
  } else {
    // Of dying stars whose shells were seen well, roughly a fifth are round and a tenth or more have a narrow waist (Parker and others 2006).
    const kind = dice(4);
    r = { form: 3, slim: kind < 0.2 ? 1 : 0.7 + 0.3 * dice(1), shell: 0.60 + 0.12 * dice(2), thick: 0.16 + 0.10 * dice(5), waist: kind > 0.85 ? 0.35 : 1, open: kind < 0.2 ? 0 : 0.6 * dice(6), oxygen: 0.5 + 0.2 * dice(7), torn: 0.35, facing: 2 * dice(3) - 1, star: 0.8 };
  }
  return { ...r, ...(FORMS[c.name] ?? {}) };
}
/** The cloud's axis in space: as far from our line of sight as its recipe says, any way round. */
export function axisOf(c: Cloud, r: Recipe): Vec3 {
  const home = unit(scaled(c.at, -1));
  const [a, b] = basisFor(home);
  const w = chance(c.name, 8) * 2 * Math.PI;
  const side = Math.sqrt(1 - r.facing ** 2);
  return unit([0, 1, 2].map((i) => home[i] * r.facing + side * (a[i] * Math.cos(w) + b[i] * Math.sin(w))) as unknown as Vec3);
}

const [FAINT, FULL] = [14, 40];
// why sooner: one flew towards an empty spot until the cloud was 28 pixels wide. So small a patch costs next to nothing.
const SOONER = 4;
/** How strongly a cloud of so many pixels from its middle to its edge is drawn. `ours` is the one we fly to or look at. */
export const sizeShare = (big: number, ours = false): number => { const t = Math.max(0, Math.min(1, (big * (ours ? SOONER : 1) - FAINT) / (FULL - FAINT))); return t * t * (3 - 2 * t); };
const COLOURS: Readonly<Record<CloudKind, readonly [number, number, number]>> = { hii: [255, 128, 134], remnant: [190, 160, 255], planetary: [110, 230, 205], dust: [168, 186, 240], birth: [255, 150, 90], shed: [255, 150, 190] };

/** A cloud that is on no list of ours, drawn for whoever looks at its star (wrecks.ts). */
export type Guest = { readonly at: Vec3; readonly radiusLy: number; readonly seed: number; readonly axes: readonly [Vec3, Vec3, Vec3]; readonly recipe: Recipe; /** The name of its photograph, and how it is laid in depth. */ readonly photo?: { readonly name: string; readonly build: Wearing.Build } };
/** What draws those that have a photograph. */
type Wardrobe = { readonly of: typeof Wearing; readonly list: ReadonlyMap<string, Wearing.Photo>; readonly photos: Wearing.Photos; readonly gas: Worn; readonly north: Vec3 };

export class Clouds {
  /** What is drawn besides the list, and how strongly. */
  guests: readonly { readonly cloud: Guest; readonly share: number }[] = [];
  readonly list: readonly Cloud[];
  readonly famous: number;
  private readonly gl: GL;
  private readonly gas: Gas;
  private readonly patient: Patient;
  private readonly small: boolean;
  private chosen: readonly { readonly index: number; readonly share: number }[] = [];
  private readonly made = new Map<number, Guest>();

  private readonly worn: Wardrobe | null;

  constructor(gl: GL, noise: WebGLTexture, small: boolean, clouds: CloudList, worn: Wardrobe | null) {
    this.worn = worn;
    this.list = clouds.list;
    this.famous = clouds.famous;
    this.small = small;
    this.gl = gl;
    this.gas = new Gas(gl, noise);
    this.patient = new Patient(gl);
  }
  /** `north` is the Earth's, by which the photographs are laid; `here` is called when one of them has come. */
  static async bring(gl: GL, noise: WebGLTexture, small: boolean, source: Source, north: Vec3, here: () => void): Promise<Clouds> {
    const wardrobe = async (): Promise<Wardrobe> => {
      const [of, { Worn }] = await Promise.all([import("./worn"), import("../gl/worn")]);
      return { of, list: of.parsePhotos(await source.json(of.PHOTOS_FILE, 200_000)), photos: new of.Photos(gl, here), gas: new Worn(gl, noise), north };
    };
    const [file, worn] = await Promise.all([source.json(CLOUDS_FILE, 1_500_000), wardrobe().catch((e: unknown) => (console.warn("the clouds are drawn without their photographs", e), null))]);
    return new Clouds(gl, noise, small, parseClouds(file), worn);
  }

  get busy(): boolean {
    return this.patient.busy || (this.worn?.photos.rising ?? false);
  }
  /** What the point layer needs to show them from far off: places, colours and light. */
  points(): readonly [Float32Array, Uint8Array, Float32Array] {
    return [new Float32Array(this.list.flatMap((_, i) => [...this.place(i)])), new Uint8Array(this.list.flatMap((c) => [...COLOURS[c.kind], 255])), Float32Array.from(this.list, (c, i) => (i < this.famous ? 2 : c.kind === "planetary" ? 0.35 : 0.7))];
  }
  radius(index: number): number {
    const c = this.list[index], photo = this.photoOf(index);
    return photo === null ? cloudRadius(c) : this.worn!.of.photoRadius(photo, c.ly);
  }
  /** Where it is. A photograph says it better than the list, whose places are rounded. */
  place(index: number): Vec3 {
    return this.photoOf(index) === null ? this.list[index].at : this.cloudAt(index).at;
  }
  /** The photograph that it wears; null for one that is drawn from its numbers alone. */
  photoOf(index: number): Wearing.Photo | null {
    return this.worn?.list.get(this.list[index]?.name ?? "") ?? null;
  }
  /** Which way is up in the picture that people know of it; null for one without a photograph. */
  up(index: number): Vec3 | null {
    const photo = this.photoOf(index);
    return photo === null ? null : this.worn!.of.upOf(photo, this.worn!.north);
  }
  /** `mine` is the one we look at, or -1; `others` is whether those round it may show too. */
  choose(mine: number, others: boolean, eye: Vec3, perRadian: number): void {
    if (mine >= 0 && this.photoOf(mine) !== null) this.worn!.photos.of(this.list[mine].name); // asked for as the trip begins
    const found: { index: number; share: number; big: number }[] = [];
    this.list.forEach((_, index) => {
      const radius = this.radius(index);
      const big = (radius / Math.max(length(minus(this.place(index), eye)), radius * 0.2)) * perRadian;
      const share = sizeShare(big, index === mine);
      // Seen from home the sky is full of them, too faint for any eye. Only the famous show by themselves,
      // and dimly: they must not outshine what we came to see.
      if (share > 0 && (index === mine || (others && index < this.famous))) found.push({ index, share: share * (index === mine ? 1 : 0.35), big: index === mine ? 1e9 : big });
    });
    this.chosen = found.sort((a, b) => b.big - a.big).slice(0, 3);
  }

  /** `from` says where the eye is seen from a place. */
  draw(v: PointView, into: Target, from: (at: Vec3) => Vec3, pixelAngle: number): void {
    const all = this.chosen.map(({ index, share }) => ({ cloud: this.cloudAt(index), share }));
    all.push(...this.guests);
    if (all.length === 0) return this.patient.rest();
    const shots = all.flatMap(({ cloud, share }): (GasShot | WornShot)[] => {
      const shot = this.shotOf(cloud, share, v, from, pixelAngle);
      const photo = cloud.photo === undefined ? "lost" : this.worn!.photos.of(cloud.photo.name);
      return photo === "lost" ? [shot] : photo === null ? [] : [{ ...shot, share: share * photo.share, worn: { ...photo, build: cloud.photo!.build } }];
    }).sort((a, b) => length(b.from) * b.radiusLy - length(a.from) * a.radiusLy);
    this.patient.draw(into, JSON.stringify([shots, into.width, into.height]), this.small ? 0.28 : 0.42, this.small ? 0.6 : 0.85, (sample, w, h) => {
      for (const s of shots) if (fence(this.gl, s.from, "worn" in s ? 1.5 : 1.3, s, v, w, h)) "worn" in s ? this.worn!.gas.paint(s, sample, w, h) : this.gas.paint(s, sample, w, h);
      this.gl.disable(this.gl.SCISSOR_TEST);
    });
  }
  private cloudAt(index: number): Guest {
    let made = this.made.get(index);
    if (made === undefined) {
      const c = this.list[index], recipe = recipeOf(c), photo = this.photoOf(index), seed = chance(c.name, 9);
      // In a photograph the stars that light a cloud where stars are born stand where our own map has them.
      this.made.set(index, (made = photo === null ? { at: c.at, radiusLy: cloudRadius(c), seed, axes: basisFor(axisOf(c, recipe)), recipe }
        : { ...this.worn!.of.bodyOf(c, photo, this.worn!.north), seed, recipe: { ...recipe, star: c.kind === "planetary" && !HIDDEN.has(c.name) ? recipe.star : 0 }, photo: { name: c.name, build: this.worn!.of.buildOf(c) } }));
    }
    return made;
  }
  private shotOf({ at, radiusLy, seed, axes: [x, y, z], recipe }: Guest, share: number, v: PointView, from: (at: Vec3) => Vec3, pixelAngle: number): GasShot {
    const own = (a: Vec3): Vec3 => [dot(a, x), dot(a, y), dot(a, z)];
    const look: Look = v.look;
    return { recipe, seed, radiusLy, share, from: scaled(own(from(at)), 1 / radiusLy), right: own(look.right), up: own(look.up), ahead: own(look.ahead), focal: v.focal, shift: v.shift, pixelAngle };
  }
}
