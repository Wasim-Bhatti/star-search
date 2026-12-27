// Study tier: SUPPORTING
//
// Draws the 61,000 named galaxies near us, and those of the 1.65 million in cubes (galaxies.ts) that are near enough to be more
// than a point, each as a disc or ball of light standing at its true angle in space and wearing a photograph.
//
// Approach and trade-offs:
//   A flat picture that always faces you would be cheaper and wrong: fly round Andromeda and it
//   has to turn edge-on. So each galaxy is one square, just big enough to cover it, and for each
//   pixel we work out where the line of sight crosses the galaxy's own plane, and read the
//   photograph there. Position is measured, and size, tilt and type
//   for those that have them; the others get usual ones (models/gaps.ts). The photograph is that of a
//   real galaxy of the same type, borrowed (galaxyphotos.py), because most of these have never
//   been pictured well; the page says so.
//   Those that look wide in our sky wear their own. A photograph is what we see from here, so each point of the
//   disc takes the colour of the spot of sky it covers: from the Earth it looks as in the picture.
//   Round (elliptical) galaxies are balls, so they look the same from every side, which real ones
//   do not quite.
//   A galaxy smaller than a pixel is drawn as one pixel with its light spread thinner, or it
//   would flicker as you move. Far behind what is looked at the points of gl/crowd.ts show those, and the discs leave them out. From far off they are drawn a few times too big (swell), and the
//   page says that too.
//   They stand in a tree (tree.ts), and lie on the graphics card in the tree's order, once and for all. For each picture
//   we walk the tree, leave out what is beside the picture or too faint from here, and give the card only the numbers of
//   the first and the last of each stretch that is left. Sending those in view each time took it 1.7 MB a picture. They
//   lie in a texture and not in a list of corners, because a drawing in WebGL2 cannot start in the middle of such a list.
//   Each cube has a tree and eight lines of the texture of its own, so that one more or less changes nothing for the others.
//   One that fills more than a few dozen pixels gives way to a solid model (galaxy.ts), because a
//   photograph 125 pixels wide has nothing more to show close up.
import type { Vec3 } from "../frame";
import type { Finder } from "../pointing";
import { TILES } from "../startiles";
import { FACING, type Portrait } from "../models/portraits";
import { grow, nearestIn, walk, type Tree } from "../tree";
import { bind, Program, type GL } from "./kit";
import { UNFILMED } from "./post";
import type { PointView } from "./points";

/** The spaces between galaxies are some 20 times their size, so from a few million light years true ones would be specks. */
const [TRUE, POWER, WIDEST, BEHIND] = [1e6, 0.7, 24, 4];
/**
 * How many times wider than it is a galaxy is drawn that is `off` light years away, or less (`drawnWidth`). Up to a million light years it is as wide as it is. From there on the factor grows with the distance to the
 * power 0.7, so that its angle still grows, as the distance to the power 0.3, all the way to it: with a power of one it would
 * keep its size while you come, and with more it would shrink. The shader has the same rule, for all galaxies, models and pictures.
 */
const swell = (off: number): number => Math.min(WIDEST, Math.max(1, (off / TRUE) ** POWER));
/**
 * The same for a galaxy `far` light years off while we look at something `away` light years off. Beside a galaxy the others stand
 * as wide as they are, as in a photograph; the farther we look, the more they are helped. Those behind what we look at are helped
 * up to four times its distance, since with no more help than it gets they would go out as specks.
 */
export const drawnWidth = (far: number, away: number): number => swell(Math.min(far, BEHIND * away));
/** From far off, how bright a galaxy looks hangs less on its distance: 0 up to a million light years, 1 from 3.5 million on. */
function farness(away: number): number {
  const t = Math.max(0, Math.min(1, Math.log(Math.max(away, 1) / TRUE) / Math.log(3.5)));
  return t * t * (3 - 2 * t);
}

/** The outskirts of a disc, and a little room round it: the square is this many times wider than the galaxy. */
const ROOM = 1.3 * 1.12;
/** Less light than this is not drawn. */
const LEAST = 0.0012;
/** Less than this is not seen, and so not pointed at. */
const SEEN = 0.02;
/** A galaxy is eight numbers of 32 bits, and so many of them lie side by side in the texture. */
const [WORDS, ACROSS] = [8, 1024];
/** Stretches with fewer galaxies than this between them are drawn as one: starting anew costs more than a few that nobody sees. */
const GAP = 64;
/** The lines of the texture that a cube takes. */
const LINES = TILES.most / ACROSS;
/** Behind what we look at the points show the small galaxies: from so many times its distance on, and wholly from there (`near` of the points). */
export const DOTTED = [3, 9] as const;
/** The least and the greatest width, in the smallest that is drawn, between which a disc comes up out of its point. */
const [SPECK, DISC] = [0.8, 2];

/** Dwarfs without a clear centre are ghosts beside a big galaxy (recipe.ts says how much), but at a tenth they would not be seen at all. */
const PALE = "0.3";

const VERTEX = `
#define ACROSS ${ACROSS}
uniform highp usampler2D uAll; uniform int uFirst;
uniform vec3 uEye, uRight, uUp, uAhead, uNorth; uniform vec2 uFocal, uShift; uniform float uGain, uPixelAngle, uReach, uAway, uFade, uDots; uniform int uHero[3]; uniform float uGone[3]; uniform vec2 uWorn; // how far each sheet of photographs has come over the borrowed ones
out vec3 vSpot; flat out vec3 vCentre, vAxis, vEast, vTop; flat out vec4 vLook; flat out float vRadius, vPhoto, vTurn, vWorn; flat out ivec2 vOwn;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  int one = uFirst + gl_InstanceID;
  ivec2 seat = ivec2(2 * (one % ACROSS), one / ACROSS);
  uvec4 a = texelFetch(uAll, seat, 0);
  uvec4 b = texelFetch(uAll, seat + ivec2(1, 0), 0);
  vec3 aAt = uintBitsToFloat(a.xyz), aAxis = (vec3(uvec3(a.w, a.w >> 8, a.w >> 16) & 255u) - 128.0) / 127.0;
  vec2 aKind = vec2(a.w >> 24, b.x); uint aId = b.y;
  if (aKind.x < 0.5) return;
  vec3 v = aAt - uEye;
  vec3 c = vec3(dot(v, uRight), dot(v, uUp), dot(v, uAhead));
  float far = max(length(c), 1e-3);
  float d = length(aAt); vec3 dir = aAt / d;
  float radius = 100.0 * pow(10.0, aKind.x / 20.0) * 1.3;
  // A photograph of its own: x says how it lies (0 none, 1 and 2 in the disc from the first and the second sheet, 5 and 6 flat from them), y which field.
  vOwn = ivec2(b.z >> 16, b.z & 65535u); vWorn = 0.0;
  if (vOwn.x > 0) {
    radius = d * tan(uintBitsToFloat(b.w));
    vWorn = (vOwn.x & 3) == 1 ? uWorn.x : uWorn.y;
    if (vOwn.x > 4) vWorn *= smoothstep(${FACING[0]}, ${FACING[1]}, abs(dot(v, dir)) / max(length(v), 1e-3));
  }
  radius *= clamp(pow(min(${BEHIND.toFixed(1)} * uAway, far) / ${TRUE.toFixed(1)}, ${POWER}), 1.0, ${WIDEST}.0);
  if (c.z < -radius) return;
  float smallest = uPixelAngle * far * 1.2;
  float size = max(radius, smallest);
  float thin = (radius / size) * (radius / size);
  float closeness = min(uReach / far, 4.0);
  // Among the nearest galaxies the ones behind them stay almost as bright, as in a long exposure. In wider views they would be a fog.
  float light = uGain * thin * min(pow(closeness, uFade), 1.0) * (aKind.y == 11.0 ? ${PALE} : 1.0);
  light *= 1.0 - uDots * smoothstep(${DOTTED[0].toFixed(1)}, ${DOTTED[1].toFixed(1)}, far / uAway) * (1.0 - smoothstep(${SPECK.toFixed(1)}, ${DISC.toFixed(1)}, radius / smallest));
  for (int i = 0; i < 3; i++) if (uHero[i] == int(aId)) light *= 1.0 - uGone[i]; // its model takes over (models/show.ts)
  if (light < ${LEAST}) return;
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  // The square faces the eye, so it covers the galaxy at any tilt.
  vec3 ahead = c / far, side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), top = cross(side, ahead);
  vec3 p = c + (corner.x * side + corner.y * top) * size * 1.12;
  // A corner may lie behind the eye when one is in the galaxy: the card cuts there. Leaving out that corner alone would draw the rest with a width of nothing, which is no number.
  vSpot = p;
  vCentre = c; vRadius = size;
  vAxis = normalize(vec3(dot(aAxis, uRight), dot(aAxis, uUp), dot(aAxis, uAhead)));
  float any = fract(sin(float(int(aId)) * 78.233) * 43758.5453), kind = floor(aKind.y / 10.0), stage = mod(aKind.y, 10.0);
  // Which photograph: eight each of round, lens-shaped, barred and shapeless, and 32 spirals from tightly wound to ragged.
  vPhoto = kind < 1.5 ? floor(any * 8.0) : kind < 2.5 ? 8.0 + floor(any * 8.0) : kind < 3.5 ? 16.0 + floor(clamp((stage - 1.0) / 6.0, 0.0, 1.0) * 23.0 + any * 8.99) : kind < 4.5 ? 48.0 + floor(any * 8.0) : 56.0 + floor(any * 8.0);
  vTurn = any * 40.0;
  vec3 north = normalize(uNorth - dir * dot(uNorth, dir)), east = cross(uNorth, dir) / length(cross(uNorth, dir));
  vEast = vec3(dot(east, uRight), dot(east, uUp), dot(east, uAhead)); vTop = vec3(dot(north, uRight), dot(north, uUp), dot(north, uAhead));
  vLook = vec4(light, kind, 0.0, size > radius ? 1.0 : 0.0);
  gl_Position = vec4(p.xy * uFocal + uShift * p.z, 0.0, p.z);
}`;
const FRAGMENT = `
in vec3 vSpot; flat in vec3 vCentre, vAxis, vEast, vTop; flat in vec4 vLook; flat in float vRadius, vPhoto, vTurn, vWorn; flat in ivec2 vOwn; out vec4 o;
uniform sampler2D uTypical, uFamous, uSmall; uniform float uLines;
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }${UNFILMED}
vec3 typical(vec2 at, float lod) {
  if (dot(at, at) >= 0.98) return vec3(0.0);
  vec2 cell = vec2(mod(vPhoto, 8.0), floor(vPhoto / 8.0));
  return linear(textureLod(uTypical, (cell + 0.5 + at * 0.49) / 8.0, lod).rgb);
}
vec3 mine(vec3 p, float wide) {
  vec2 at = vec2(-dot(p, vEast), -dot(p, vTop)) / vRadius;
  if (dot(at, at) >= 0.98) return vec3(0.0);
  bool first = (vOwn.x & 3) == 1; int across = first ? 4 : 16;
  vec2 place = vec2(float(vOwn.y % across), float(vOwn.y / across)) + 0.5 + at * 0.49;
  if (first) return unfilmed(linear(textureLod(uFamous, place / vec2(4.0, 2.0), max(0.0, log2(wide * 251.0) - 0.4)).rgb));
  return unfilmed(linear(textureLod(uSmall, place / vec2(16.0, uLines), clamp(log2(wide * 31.0) - 0.4, 0.0, 4.0)).rgb));
}
void main() {
  vec3 ray = normalize(vSpot);
  float along = dot(vCentre, ray);
  vec3 near = ray * along - vCentre;           // the line of sight's closest point to the middle
  float r = length(near) / vRadius, kind = vLook.y;
  if (r > 1.0) discard;
  // How many pixels of the photograph fall on one of the screen's.
  // why max: inside a galaxy its middle may lie behind the eye. The logarithm of less than nothing is no number, and the glow of bright things would spread it over the whole picture.
  float wide = length(fwidth(vSpot.xy / vSpot.z)) * max(vCentre.z, 0.02 * vRadius) / vRadius;
  vec3 c;
  if (vLook.w > 0.5) c = exp(-3.0 * r * r) * (kind < 2.5 ? vec3(0.5, 0.38, 0.26) : vec3(0.45, 0.42, 0.36));
  else {
    float lod = max(0.0, log2(wide * 125.0) - 0.4);
    float tilt = dot(ray, vAxis);
    vec3 own = vec3(0.0);
    if (vOwn.x > 4 && vWorn > 0.0) own = mine(near, wide);
    if (kind < 1.5 && vWorn < 1.0) {
      vec3 u = normalize(cross(ray, abs(ray.x) < 0.9 ? vec3(1, 0, 0) : vec3(0, 1, 0))), w = cross(ray, u);
      c = typical(vec2(dot(near, u), dot(near, w)) / vRadius, lod);
      c = dot(c, vec3(0.30, 0.59, 0.11)) * vec3(1.32, 0.92, 0.57) * 1.35; // the light and the colour of the model that takes over: one of these photographs is greenish, another red
    } else {
      // Seven samples through the disc, gathered where the line of sight crosses its middle plane.
      // A thin sheet would be simpler, but it vanishes when you see it from the side.
      float safe = abs(tilt) < 0.03 ? (tilt < 0.0 ? -0.03 : 0.03) : tilt;
      float middleOf = clamp(-dot(near, vAxis) / safe, -1.1 * vRadius, 1.1 * vRadius);
      float spread = min(1.05, 0.07 / max(abs(tilt), 0.05)) * vRadius;
      vec3 u = normalize(cross(vAxis, abs(vAxis.x) < 0.9 ? vec3(1, 0, 0) : vec3(0, 1, 0))), w = cross(vAxis, u);
      float ct = cos(vTurn), st = sin(vTurn), sum = 0.0;
      float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
      c = vec3(0.0);
      for (int i = 0; i < 7; i++) {
        vec3 p = near + ray * (middleOf + spread * (float(i) - 3.0 + shake) / 3.0);
        float h = dot(p, vAxis) / vRadius, weight = exp(-abs(h) / 0.022);
        vec2 q = vec2(dot(p, u), dot(p, w)) / vRadius;
        if (vWorn < 1.0) c += weight * typical(vec2(q.x * ct - q.y * st, q.x * st + q.y * ct), lod) * (1.0 - vWorn);
        if (vWorn > 0.0 && vOwn.x < 4) c += weight * mine(p, wide) * vWorn;
        sum += weight;
      }
      // From the side we look through more of it, so it is brighter, but not without end.
      c *= (1.0 / max(sum, 1e-3)) * min(1.0 + 0.8 * (1.0 - abs(tilt)), 1.8) * min(sum, 1.0);
      // The bulge is a ball, and stays round from every side.
      if (kind < 4.5) c += typical(vec2(0.0), 5.0) * exp(-r * 22.0) * 1.2 * (1.0 - abs(tilt)) * (1.0 - vWorn);
    }
    c += own * vWorn;
  }
  o = vec4(c * vLook.x, 1.0);
}`;

/** All that is worked out once for a set of galaxies, so that it can be done beside the page (growing.worker.ts). */
export type Arranged = {
  /** Three numbers a galaxy, in light years. */
  readonly at: Float64Array | Float32Array;
  readonly radii: Float64Array;
  /** 1, or less for the pale ones. */
  readonly bright: Float32Array;
  readonly tree: Tree;
  /** The texture: the galaxies in the tree's order. */
  readonly words: Uint32Array;
};
/** `shapes` holds five numbers a galaxy: its axis, its size and its kind. `row` is the number of the first. */
export function arrange(at: Float64Array | Float32Array, shapes: Int8Array, row = 0): Arranged {
  const n = at.length / 3;
  // One without a size is drawn elsewhere, and must not be found here.
  const radii = Float64Array.from({ length: n }, (_, i) => (shapes[5 * i + 3] > 0 ? 100 * 10 ** (shapes[5 * i + 3] / 20) : 0));
  const bright = Float32Array.from({ length: n }, (_, i) => (shapes[5 * i + 4] === 11 ? Number(PALE) : 1));
  const tree = grow(at, (i) => radii[i]);
  const words = new Uint32Array(Math.ceil(n / ACROSS) * ACROSS * WORDS);
  const places = new Float32Array(words.buffer);
  tree.order.forEach((i, k) => {
    const from = k * WORDS;
    places.set(at.subarray(3 * i, 3 * i + 3), from);
    const [x, y, z, size, kind] = shapes.subarray(5 * i, 5 * i + 5);
    words[from + 3] = (x + 128) | ((y + 128) << 8) | ((z + 128) << 16) | (Math.max(0, size) << 24);
    [words[from + 4], words[from + 5]] = [Math.max(0, kind), row + i];
  });
  return { at, radii, bright, tree, words };
}
/** Some galaxies that are on the card: from which line of the texture on, and which number the first of them has. */
type Lot = Arranged & { readonly line: number; readonly first: number };
const NAMED = "";

export class Discs {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly vao: WebGLVertexArrayObject;
  private all: WebGLTexture;
  private first: WebGLUniformLocation | null = null;
  /** The named galaxies, and those of each cube by its key. */
  private readonly lots = new Map<string, Lot>();
  /** The first lines of the texture that are free for a cube. */
  private free: number[] = [];
  /** How the last picture was exposed; null when it had no galaxies. */
  private shown: { readonly reach: number; readonly gain: number; readonly pixelAngle: number; readonly away: number; readonly fade: number; readonly dots: boolean } | null = null;
  /** How many the last picture asked the card for, in how many stretches. For measuring. */
  drawn = 0;
  stretches = 0;

  constructor(gl: GL) {
    this.gl = gl;
    this.program = new Program(gl, VERTEX, FRAGMENT);
    this.vao = gl.createVertexArray();
    this.all = gl.createTexture();
  }

  /** Takes in the named galaxies, numbered from 0, and makes room for so many cubes. */
  set(named: Arranged, room: number): void {
    const { gl } = this;
    const lines = named.words.length / WORDS / ACROSS;
    this.lots.clear();
    this.lots.set(NAMED, { ...named, line: 0, first: 0 });
    this.free = Array.from({ length: room }, (_, i) => lines + LINES * (room - 1 - i));
    gl.deleteTexture(this.all);
    this.all = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.all);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, 2 * ACROSS, lines + LINES * room);
    this.send(named, 0);
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.NEAREST);
  }
  private send({ words }: Arranged, line: number): void {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.all);
    if (words.length > 0) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, line, 2 * ACROSS, words.length / WORDS / ACROSS, gl.RGBA_INTEGER, gl.UNSIGNED_INT, words);
  }
  /** Takes in the galaxies of one more cube, if there is room; the first of them has the number `first`. */
  add(key: string, cube: Arranged, first: number): void {
    const line = this.free.pop();
    if (line === undefined) return;
    this.send(cube, line);
    this.lots.set(key, { ...cube, words: new Uint32Array(0), line, first }); // the card has the words now
  }
  drop(key: string): void {
    const lot = this.lots.get(key);
    if (lot === undefined) return;
    this.lots.delete(key);
    this.free.push(lot.line);
  }
  /** How far the nearest is, in light years. */
  nearest(eye: Vec3): number {
    let best = Infinity;
    for (const { tree, at } of this.lots.values()) best = nearestIn(tree, at, eye, best);
    return best;
  }
  /** Names those that look wider than `least` (radius against distance), drawn as wide as they are when we look at something `away` light years off. */
  wide(eye: Vec3, least: number, away: number, each: (i: number, share: number) => void): void {
    for (const { tree, at, radii, first } of this.lots.values())
      walk(tree, eye, (x, y, z, round, most) => {
        const far = Math.hypot(x, y, z);
        return most * drawnWidth(far + round, away) > least * (far - round);
      }, (a, b) => {
        for (let k = a; k < b; k++) {
          const i = tree.order[k];
          const far = Math.hypot(at[3 * i] - eye[0], at[3 * i + 1] - eye[1], at[3 * i + 2] - eye[2]);
          const share = (drawnWidth(far, away) * radii[i]) / far;
          if (share > least) each(first + i, share);
        }
      });
  }

  /** The most light that a galaxy can send that is drawn no wider than `radius` and is no nearer than `near` light years. The same sums as in the shader. */
  private light(radius: number, near: number): number {
    const { reach, gain, pixelAngle, away, fade, dots } = this.shown!;
    const wide = (radius * 1.3) / (pixelAngle * near * 1.2);
    if (dots && wide < SPECK && near > DOTTED[1] * away) return 0;
    const spread = Math.min(1, wide);
    return gain * spread * spread * Math.min(1, Math.min(reach / near, 4) ** fade);
  }

  /** Offers those in the last picture that the pointer could mean (pointing.ts). */
  offer<T>(finder: Finder<T>, eye: Vec3, make: (i: number) => T): void {
    if (this.shown === null) return;
    const { away } = this.shown;
    for (const lot of this.lots.values()) this.offerLot(lot, finder, eye, away, (i) => make(lot.first + i));
  }
  private offerLot<T>({ tree, at, radii, bright }: Arranged, finder: Finder<T>, eye: Vec3, away: number, make: (i: number) => T): void {
    finder.through(tree, (x, y, z, round, most) => {
      const far = Math.hypot(x, y, z);
      const radius = most * drawnWidth(far + round, away);
      return finder.meets(x, y, z, round, radius) && this.light(radius, Math.max(far - round, 1)) >= SEEN;
    }, (i) => {
      const [x, y, z] = [at[3 * i] - eye[0], at[3 * i + 1] - eye[1], at[3 * i + 2] - eye[2]];
      const far = Math.max(Math.hypot(x, y, z), 1);
      const radius = radii[i] * drawnWidth(far, away);
      if (finder.meets(x, y, z, 0, radius) && this.light(radius, far) * bright[i] >= SEEN) finder.offer([at[3 * i], at[3 * i + 1], at[3 * i + 2]], radius, 0, () => make(i));
    });
  }
  /** Tells the card which of the named galaxies have a photograph of their own, and where it lies. */
  wearOwn(portraits: ReadonlyMap<number, Portrait>): void {
    const { gl } = this, named = this.lots.get(NAMED);
    if (named === undefined) return;
    gl.bindTexture(gl.TEXTURE_2D, this.all);
    named.tree.order.forEach((row, k) => {
      const p = portraits.get(row);
      if (p === undefined) return;
      const words = named.words.slice(k * WORDS + 4, (k + 1) * WORDS);
      words[2] = ((p.sheet + (p.flat ? 5 : 1)) << 16) | p.cell;
      new Float32Array(words.buffer)[3] = p.half;
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 2 * (k % ACROSS) + 1, Math.floor(k / ACROSS), 1, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, words);
    });
  }
  /** Says that this picture has none. */
  rest(): void {
    this.shown = null;
  }

  /** `away` is how far what we look at is; `dots` says that the points of the cubes are in this picture; `pixelAngle` the size of one screen pixel in radians; `sheets` the photographs of their own and how far those have come over the borrowed ones, 0 to 1. */
  draw(v: PointView, reach: number, gain: number, pixelAngle: number, away: number, dots: boolean, typical: WebGLTexture | null, sheets: readonly { readonly texture: WebGLTexture | null; readonly worn: number }[], lines: number, north: Vec3, heroes: readonly { readonly index: number; readonly share: number }[]): void {
    this.drawn = this.stretches = 0;
    this.shown = null;
    if (this.lots.size === 0 || typical === null || gain < 1e-4) return;
    const { gl } = this;
    const fade = 2 - 1.85 * farness(away) * (1 - Math.max(0, Math.min(1, Math.log(away / 1.5e7) / Math.log(7))));
    this.shown = { reach, gain, pixelAngle, away, fade, dots };
    this.program.use({
      uEye: v.look.eye, uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift,
      uGain: gain, uPixelAngle: pixelAngle, uReach: reach, uAway: away, uFade: fade, uDots: dots ? 1 : 0, uNorth: north,
      uTypical: bind(gl, 0, typical), uFamous: bind(gl, 1, sheets[0].texture ?? typical), uAll: bind(gl, 2, this.all), uSmall: bind(gl, 3, sheets[1].texture ?? typical), uLines: Math.max(1, lines),
      uWorn: sheets.map(({ texture, worn }) => (texture === null ? 0 : worn)),
      uHero: [0, 1, 2].map((i) => heroes[i]?.index ?? -1), uGone: [0, 1, 2].map((i) => heroes[i]?.share ?? 0),
    });
    gl.bindVertexArray(this.vao);
    this.first ??= gl.getUniformLocation(this.program.handle, "uFirst");
    const send = (from: number, to: number): void => {
      if (to <= from) return;
      gl.uniform1i(this.first, from);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
      this.drawn += to - from;
      this.stretches++;
    };
    // The cone round the whole picture, corners too.
    const [ax, ay, az] = v.look.ahead;
    const cone = Math.hypot((1 + Math.abs(v.shift[0])) / v.focal[0], (1 + Math.abs(v.shift[1])) / v.focal[1]);
    const slant = Math.hypot(1, cone);
    let [start, end] = [0, 0];
    const may = (x: number, y: number, z: number, round: number, most: number): boolean => {
      const deep = x * ax + y * ay + z * az;
      const far = Math.sqrt(x * x + y * y + z * z);
      const radius = most * drawnWidth(far + round, away);
      const room = (round + radius * ROOM) * slant;
      return deep > -room && far * far - deep * deep <= ((deep > 0 ? deep * cone : 0) + room) ** 2 && this.light(radius, Math.max(far - round, 1)) >= LEAST;
    };
    for (const { tree, line } of this.lots.values())
      walk(tree, v.look.eye, may, (from, to) => {
        const seat = line * ACROSS;
        if (seat + from < end || seat + from - end > GAP) {
          send(start, end);
          start = seat + from;
        }
        end = seat + to;
      });
    send(start, end);
    gl.bindVertexArray(null);
  }
}
