// Study tier: SUPPORTING
//
// Clouds that wear their own photograph: where each photograph lies, how deep the cloud behind it is taken to be, and
// when the picture is fetched.
//
// Approach and trade-offs:
//   A photograph is all the light along each line of sight, added up. How that light is shared out along the line nobody
//   can see from one side. So each pixel's light is shared out by a rule and the sum stays the photograph (gl/worn.ts).
//   Seen from the Earth's side it is what the telescope saw, and from any other side the depth is ours.
//   How deep: the outline of the cloud is blown up like a cushion. That is Poisson's equation, with nothing at the rim.
//   For a round outline it gives a ball exactly, for an oval one a melon, and for an hourglass two bulbs, without anybody
//   telling it which is which. Holes in the outline are filled first, since the dark middle of a shell is still inside it.
//   Then a kind says where in that body the light sits: on its skin, all through it, or along a tube that points at us.
//   The kinds come from what is written about each cloud, and where nothing is, from the sort of cloud that it is.
//   Where a cloud is nearly round about a line, as most with two lobes are, or about a point, its photograph says more than
//   its outline: what one sees beside the middle must also lie before and behind it. turned.ts works that out.
import { DataError } from "../../data";
import { plus, scaled, skyFrame } from "../camera";
import type { Vec3 } from "../frame";
import { loadPicture, type GL } from "../gl/kit";
import { fromSky } from "../worlds";
import type { Cloud, Guest } from "./clouds";
import { ACROSS, turned, UP, type Turn } from "./turned";

export const PHOTOS_FILE = "nebulae/photos.json";
/** The surveys that the pictures come from, and what each asks to be written beside them. */
export type Photo = { readonly name: string; readonly ra: number; readonly dec: number; /** Half its width in minutes of arc. */ readonly half: number; readonly credit: string; readonly survey: string; readonly licence: string; /** How far north was turned to the left where it was published, in degrees: the way people know it. */ readonly turn: number; /** What it is nearly round about, if anything (turned.ts). */ readonly round?: "line" | "point" };
/** Where the light sits in the body of the cloud. */
export type Build = {
  /** Which share of the light fills the body; the rest is on two uneven sheets, one before and one behind. */ readonly fill: number;
  /** How thick those are, and how far they wander from the skin, both as a share of the depth there. */ readonly thick: number; readonly ragged: number;
  /** How deep it is for its width. */ readonly deep: number;
  /** Half the length of a tube that we look into, in half widths of the picture; 0 for all else. */ readonly tube: number;
};
const SHELL: Build = { fill: 0.12, thick: 0.13, ragged: 0.35, deep: 1, tube: 0 }, RAGGED: Build = { fill: 0.35, thick: 0.25, ragged: 1.1, deep: 0.85, tube: 0 };
const THREADS: Build = { fill: 0.45, thick: 0.12, ragged: 0.9, deep: 1, tube: 0 }, TUBE: Build = { fill: 0.6, thick: 0.3, ragged: 0.8, deep: 1, tube: 0.7 };
/** Two lobes that a star blew out to opposite sides. The blown-up outline makes them round, and a little too deep. */
const LOBES: Build = { fill: 0.6, thick: 0.25, ragged: 0.6, deep: 0.8, tube: 0 };
const TWO_LOBED = ["Butterfly Nebula", "Ant Nebula", "Twin Jet Nebula", "Red Spider Nebula", "NGC 2440", "Hubble 5", "Egg Nebula", "Red Rectangle Nebula", "Calabash Nebula", "Westbrook Nebula", "Homunculus Nebula", "Celestial Snow Angel", "L1527", "HH 211", "Engraved Hourglass Nebula", "Crimson Butterfly Nebula"];
const BUILDS: Readonly<Record<string, Build>> = {
  "Bubble Nebula": SHELL, "Crescent Nebula": SHELL, "Rosette Nebula": { ...RAGGED, tube: 0.45 },
  "Ring Nebula": TUBE, "Helix Nebula": { ...TUBE, tube: 0.55 }, "Southern Ring Nebula": TUBE, "Eskimo Nebula": TUBE, "Crab Nebula": THREADS,
  // These two and the Crab are filled with a wind from the crushed star in their middle.
  "3C 58": THREADS, "Kes 75": THREADS, "W49B": { ...THREADS, fill: 0.7 }, "Vela Supernova Remnant": { ...SHELL, ragged: 0.8 },
  // Abell 39 is the roundest there is. SuWt 2 is a ring and no ball, and of Abell 30 one sees the knots inside.
  "Abell 39": { ...SHELL, fill: 0.05, ragged: 0.03 }, "SuWt 2": { ...SHELL, deep: 0.25 }, "Abell 30": RAGGED,
  ...Object.fromEntries(TWO_LOBED.map((name) => [name, LOBES])),
  // A clumpy ball of gas, thrown off by the star in its middle.
  "M1-67": { ...SHELL, fill: 0.35, thick: 0.2, ragged: 0.8 },
};
/** Clouds that are nearly round about a line: how that lies, in degrees from the picture's right by way of the top, and a place on it, right and up in half widths. Found by folding each picture over until its halves matched, or by eye. */
const ABOUT_A_LINE: Readonly<Record<string, readonly [number, number, number]>> = {
  "Butterfly Nebula": [-7, -0.105, 0.016], "Ant Nebula": [96, 0.01, -0.01], "Twin Jet Nebula": [89, -0.01, -0.004],
  "Red Spider Nebula": [-35, 0.08, -0.09], "NGC 2440": [-45, 0.026, 0.0], "Hubble 5": [-12, 0.008, 0.004], "Egg Nebula": [105, -0.016, 0.026],
  "Red Rectangle Nebula": [103, -0.006, 0.02], "Calabash Nebula": [-67, -0.116, 0.26], "Westbrook Nebula": [6, 0.026, 0.01],
  "Homunculus Nebula": [43, 0.026, -0.08], "Celestial Snow Angel": [-73, -0.063, 0.105], "L1527": [5, -0.037, 0.0], "HH 211": [26, 0.04, 0.026],
  "Engraved Hourglass Nebula": [61, 0.04, 0.04], "Crimson Butterfly Nebula": [74, -0.053, -0.026],
};
/** And those that are nearly round about the middle of their picture. */
const ABOUT_A_POINT = ["Little Ghost Nebula", "Spirograph Nebula", "Skull Nebula", "Abell 39", "Bubble Nebula", "M1-67", "Tycho's Supernova", "SN 1006", "Kepler's Supernova", "Cassiopeia A", "Owl Nebula"];
/** How the photograph of a cloud may be turned round to give its depth; null where nothing says that it is round in any way. */
export function turnOf(name: string): Turn | null {
  const line = ABOUT_A_LINE[name];
  if (line !== undefined) return { angle: (line[0] * Math.PI) / 180, middle: [line[1], line[2]], point: false };
  return ABOUT_A_POINT.includes(name) ? { angle: 0, middle: [0, 0], point: true } : null;
}
export const buildOf = (c: Cloud): Build => BUILDS[c.name] ?? (c.kind === "hii" || c.kind === "dust" ? RAGGED : SHELL);

export function parsePhotos(json: unknown): ReadonlyMap<string, Photo> {
  const bad = (why: string): never => { throw new DataError(PHOTOS_FILE, "shape", why); };
  const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
  if (!isRecord(json) || json.format !== "star-search-nebula-photos" || json.version !== 1 || !isRecord(json.surveys) || !Array.isArray(json.photos) || json.photos.length > 500) return bad("not a version 1 star-search-nebula-photos file");
  const { surveys } = json;
  const text = (v: unknown, most: number): string => (typeof v === "string" && v.length > 0 && v.length <= most ? v : bad("a text"));
  const real = (v: unknown, lo: number, hi: number): number => (typeof v === "number" && v >= lo && v <= hi ? v : bad("a number out of range"));
  return new Map(json.photos.map((p: unknown) => {
    if (!Array.isArray(p)) return bad("a photograph");
    const name = text(p[0], 80), of = surveys[text(p[5], 80).split("/")[0]];
    if (!isRecord(of)) return bad(`${name}: which survey`);
    const about = turnOf(name);
    return [name, { name, ...(about === null ? {} : { round: about.point ? "point" as const : "line" as const }), ra: real(p[1], 0, 360), dec: real(p[2], -90, 90), half: real(p[3], 0.01, 600), credit: text(p[6], 400), survey: text(of.name, 120), licence: text(of.licence, 60), turn: p[7] === undefined ? 0 : real(p[7], -360, 360) }] as const;
  }));
}
/** The name of its file, made from a name on our own list. */
export const fileOf = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/_$/, "");
/** Half the width of the picture at the cloud, in light years. */
export const photoRadius = (p: Photo, ly: number): number => Math.tan((p.half / 60) * (Math.PI / 180)) * ly;
/** The cloud as its photograph lays it: its middle, and its own axes to the west, to the north and to us. */
export function bodyOf(c: Cloud, p: Photo, north: Vec3): Pick<Guest, "at" | "radiusLy" | "axes"> {
  const way = fromSky(p.ra, p.dec), [near, west, up] = skyFrame(way, north, 0);
  return { at: scaled(way, c.ly), radiusLy: photoRadius(p, c.ly), axes: [west, up, near] };
}

/** Which way is up in the photograph as it was published. A horse's head stands upright there, and lies on its side with north up. */
export function upOf(p: Photo, north: Vec3): Vec3 {
  const [, west, up] = skyFrame(fromSky(p.ra, p.dec), north, 0), t = p.turn * (Math.PI / 180);
  return plus(scaled(up, Math.cos(t)), scaled(west, Math.sin(t)));
}

/** Pixels along one side of every photograph, and fields along one side of the map of depths. */
export const [PIXELS, DEPTHS] = [1024, 64] as const;
/** An outline that holds less than this share of what a band round it would hold is broken. Of our photographs the broken ones hold 0.54 to 0.68 of it, all others 0.93 and more. */
const BROKEN = 0.8;
const count = (fields: Uint8Array, what: number): number => fields.reduce((sum, v) => sum + (v === what ? 1 : 0), 0);
/** 1 for each field inside a tight band round all those with more light than `least` (the convex hull, by Andrew's way of walking it from left to right and back). */
function inBand(light: ArrayLike<number>, least: number, n: number): Uint8Array {
  const spots: [number, number][] = [];
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) if (light[y * n + x] > least) spots.push([x, y]);
  const side = ([ax, ay]: [number, number], [bx, by]: [number, number], x: number, y: number): number => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  const walk = (way: [number, number][]): [number, number][] => {
    const band: [number, number][] = [];
    for (const p of way) {
      while (band.length > 1 && side(band[band.length - 2], band[band.length - 1], ...p) <= 0) band.pop();
      band.push(p);
    }
    return band.slice(0, -1);
  };
  const band = [...walk(spots), ...walk(spots.reverse())];
  return Uint8Array.from({ length: n * n }, (_, i) => (band.length > 2 && band.every((p, k) => side(p, band[(k + 1) % band.length], i % n, Math.floor(i / n)) >= 0) ? 1 : 0));
}
/**
 * How deep a cloud is behind each field of its picture, in half widths of the picture: `light` is how bright each field
 * is, 0 to 255, line by line. Successive over-relaxation: each field moves past the mean of its four neighbours, which
 * settles in about as many rounds as there are fields along a side.
 */
export function blownUp(light: ArrayLike<number>, n = DEPTHS): Float32Array {
  const most = Math.max(...Array.from(light)), rim = Math.max(4, 0.07 * most);
  // Outside is what can be reached from the edge of the picture without crossing light.
  const outside = new Uint8Array(n * n), todo: number[] = [];
  const reach = (i: number): void => { if (outside[i] === 0 && light[i] < rim) { outside[i] = 1; todo.push(i); } };
  for (let k = 0; k < n; k++) for (const i of [k, n * (n - 1) + k, n * k, n * k + n - 1]) { outside[i] = 1; todo.push(i); }
  for (let i = todo.pop(); i !== undefined; i = todo.pop()) {
    const x = i % n;
    if (x > 0) reach(i - 1);
    if (x < n - 1) reach(i + 1);
    if (i >= n) reach(i - n);
    if (i < n * (n - 1)) reach(i + n);
  }
  // A shell of which only some threads shine (the Veil, Cassiopeia A) has holes in its outline, and all of it would count as outside.
  // Its body is then what a band round all the bright threads would hold.
  const held = inBand(light, 0.2 * most, n);
  if (count(outside, 0) < BROKEN * count(held, 1)) for (let i = 0; i < n * n; i++) outside[i] = 1 - held[i];
  const u = new Float32Array(n * n), push = 4 * (2 / n) ** 2, over = 2 / (1 + Math.PI / n);
  for (let round = 0; round < 2.5 * n; round++) for (let i = n; i < n * (n - 1); i++) if (outside[i] === 0) u[i] += over * ((u[i - 1] + u[i + 1] + u[i - n] + u[i + n] + push) / 4 - u[i]);
  return u.map((v) => Math.sqrt(Math.max(0, v)));
}

/** How a cloud is round, and what that says of its depth. */
export type Round = { readonly map: WebGLTexture; readonly turn: Turn };
type Kept = { texture: WebGLTexture; depth: WebGLTexture; round: Round | null; at: number; used: number };
/** At most so many photographs stay on the card. */
const KEEP = 5;
/** Milliseconds that one takes to come up. */
const RISE = 500;

/** The photographs on the card. */
export class Photos {
  private readonly gl: GL;
  private readonly kept = new Map<string, Kept | "wait" | "lost">();
  private readonly here: () => void;
  constructor(gl: GL, here: () => void) {
    this.gl = gl;
    this.here = here;
  }
  /** The photograph of a cloud and how far it has come up, "lost" if there is none to be had, and null while it is on its way. */
  of(name: string): { readonly texture: WebGLTexture; readonly depth: WebGLTexture; readonly round: Round | null; readonly share: number } | "lost" | null {
    const have = this.kept.get(name);
    if (have === "lost") return have;
    if (have === undefined) this.fetch(name);
    if (have === undefined || have === "wait") return null;
    have.used = performance.now();
    return { ...have, share: Math.min(1, (have.used - have.at) / RISE) };
  }
  /** True while one is coming up. */
  get rising(): boolean {
    const now = performance.now();
    return [...this.kept.values()].some((k) => typeof k !== "string" && now - k.at < RISE + 50 && now - k.used < 200);
  }
  private fetch(name: string): void {
    this.kept.set(name, "wait");
    loadPicture(this.gl, `/data/space/nebulae/${fileOf(name)}.webp`).then((texture) => {
      const now = performance.now();
      this.kept.set(name, { texture, depth: this.depthOf(texture), round: this.roundOf(name, texture), at: now, used: now });
      const all = [...this.kept].flatMap(([k, v]) => (typeof v === "string" ? [] : [{ k, v }])).sort((a, b) => b.v.used - a.v.used);
      for (const { k, v } of all.slice(KEEP)) {
        this.gl.deleteTexture(v.texture);
        this.gl.deleteTexture(v.depth);
        if (v.round !== null) this.gl.deleteTexture(v.round.map);
        this.kept.delete(k);
      }
      this.here();
    }, (e: unknown) => {
      console.warn(`the photograph of the ${name} is not here`, e); // the drawn cloud stands in its place
      this.kept.set(name, "lost");
      this.here();
    });
  }
  /** How bright each field of the photograph is, 0 to 255, line by line from the top, from its smaller copy with `n` pixels to a side. */
  private lightOf(texture: WebGLTexture, n: number): number[] {
    const { gl } = this, frame = gl.createFramebuffer(), before = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null, pixels = new Uint8Array(4 * n * n);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, Math.log2(PIXELS / n));
    gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER, before);
    gl.deleteFramebuffer(frame);
    return Array.from({ length: n * n }, (_, i) => Math.max(pixels[4 * i], pixels[4 * i + 1], pixels[4 * i + 2]));
  }
  private map(wide: number, high: number, inside: number, kind: number, values: Float32Array): WebGLTexture {
    const { gl } = this, map = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, map);
    // why 16 bits: whole bytes would leave steps on the skin, and 32 the card cannot blend.
    gl.texImage2D(gl.TEXTURE_2D, 0, inside, wide, high, 0, kind, gl.FLOAT, values);
    for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, what, how);
    return map;
  }
  private depthOf(texture: WebGLTexture): WebGLTexture {
    return this.map(DEPTHS, DEPTHS, this.gl.R16F, this.gl.RED, blownUp(this.lightOf(texture, DEPTHS)));
  }
  private roundOf(name: string, texture: WebGLTexture): Round | null {
    const turn = turnOf(name);
    return turn === null ? null : { turn, map: this.map(ACROSS, UP, this.gl.RG16F, this.gl.RG, turned(this.lightOf(texture, 2 * DEPTHS), 2 * DEPTHS, turn)) };
  }
}
