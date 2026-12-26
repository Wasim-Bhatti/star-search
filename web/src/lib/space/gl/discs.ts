// Study tier: SUPPORTING
//
// Draws the 56,000 galaxies near us with a measured distance, and 78,000 of the cosmic web (outer.ts), each as a disc or ball
// of light standing at its true angle in space and wearing a photograph.
//
// Approach and trade-offs:
//   A flat picture that always faces you would be cheaper and wrong: fly round Andromeda and it
//   has to turn edge-on. So each galaxy is one square, just big enough to cover it, and for each
//   pixel we work out where the line of sight crosses the galaxy's own plane, and read the
//   photograph there. Position is measured, and size, tilt and type
//   for the half that has them; the others get usual ones (models/show.ts). The photograph is that of a
//   real galaxy of the same type, borrowed (galaxyphotos.py), because most of these have never
//   been pictured well; the page says so.
//   Eight famous ones wear their own. A photograph is what we see from here, so each point of the
//   disc takes the colour of the spot of sky it covers: from the Earth it looks as in the picture.
//   Round (elliptical) galaxies are balls, so they look the same from every side, which real ones
//   do not quite.
//   A galaxy smaller than a pixel is drawn as one pixel with its light spread thinner, or it
//   would flicker as you move. From far off they are drawn a few times too big (swell), and the
//   page says that too.
//   Only those inside the picture go to the graphics card. Picking them out here takes about two milliseconds, and saves
//   it the work for the nine in ten that nobody would see.
//   One that fills more than a few dozen pixels gives way to a solid model (galaxy.ts), because a
//   photograph 125 pixels wide has nothing more to show close up.
import type { Vec3 } from "../frame";
import { bind, Program, type GL } from "./kit";
import type { PointView } from "./points";

/** The famous ones, in the order of their photographs, with half the width of each (degrees). */
export const FAMOUS: readonly (readonly [string, number])[] = [
  ["Andromeda Galaxy", 1.55], ["Triangulum Galaxy", 0.52], ["Large Magellanic Cloud", 4.2], ["Small Magellanic Cloud", 2.4],
  ["Whirlpool Galaxy", 0.115], ["Pinwheel Galaxy", 0.22], ["Sombrero Galaxy", 0.09], ["Centaurus A", 0.2],
];

/** The spaces between galaxies are some 20 times their size, so from a few million light years true ones would be
 *  specks. From there on they are drawn this many times wider, and nearer than the first distance as wide as they are. */
export const SWELL = 4;
const SWELLS = [1e6, 3.5e6] as const;
/** How many times too wide a galaxy is drawn that is `off` light years away: the lesser of its own distance and that of what we look at. */
export function swell(off: number): number {
  const t = Math.max(0, Math.min(1, Math.log(Math.max(off, 1) / SWELLS[0]) / Math.log(SWELLS[1] / SWELLS[0])));
  return 1 + (SWELL - 1) * t * t * (3 - 2 * t);
}

const WORDS = 6;
/** The most room a galaxy can take on the picture, as a share of its radius: 24 times too wide (below), and 1.3 and 1.12 for its outskirts. */
const MOST = 24 * 1.3 * 1.12;

/** Dwarfs without a clear centre are ghosts beside a big galaxy (recipe.ts says how much), but at a tenth they would not be seen at all. */
const PALE = "0.3";

const VERTEX = `
in vec3 aAt, aAxis; in vec2 aKind; in uint aId;
uniform vec3 uEye, uRight, uUp, uAhead, uNorth; uniform vec2 uFocal, uShift; uniform float uGain, uPixelAngle, uReach, uAway, uFade, uWide; uniform int uHero[3]; uniform float uGone[3]; uniform int uOwn[8]; uniform float uWidth[8];
out vec2 vAt; flat out vec3 vCentre, vAxis, vEast, vTop; flat out vec4 vLook; flat out float vRadius, vPhoto, vTurn; flat out int vOwn;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (aKind.x < 0.5) return;
  vec3 v = aAt - uEye;
  vec3 c = vec3(dot(v, uRight), dot(v, uUp), dot(v, uAhead));
  float far = max(length(c), 1e-3);
  float d = length(aAt); vec3 dir = aAt / d;
  float radius = 100.0 * pow(10.0, aKind.x / 20.0) * 1.3;
  vOwn = -1;
  for (int i = 0; i < 8; i++) if (uOwn[i] == int(aId)) { vOwn = i; radius = d * tan(uWidth[i]); }
  float off = min(uAway, far), swell = 1.0 + ${(SWELL - 1).toFixed(1)} * smoothstep(${Math.log(SWELLS[0]).toFixed(4)}, ${Math.log(SWELLS[1]).toFixed(4)}, log(off));
  radius *= vOwn < 0 ? min(max(swell * mix(1.0, sqrt(max(far / 4.4e6, 1.0)), uWide), off / 4.4e6), 24.0) : swell;
  if (c.z < -radius) return;
  float smallest = uPixelAngle * far * 1.2;
  float size = max(radius, smallest);
  float thin = (radius / size) * (radius / size);
  float closeness = min(uReach / far, 4.0);
  // Among the nearest galaxies the ones behind them stay almost as bright, as in a long exposure. In wider views they would be a fog.
  float light = uGain * thin * min(pow(closeness, uFade), 1.0) * (aKind.y == 11.0 ? ${PALE} : 1.0);
  for (int i = 0; i < 3; i++) if (uHero[i] == int(aId)) light *= 1.0 - uGone[i]; // its model takes over (models/show.ts)
  if (light < 0.0012) return;
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  // The square faces the eye, so it covers the galaxy at any tilt.
  vec3 ahead = c / far, side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), top = cross(side, ahead);
  vec3 p = c + (corner.x * side + corner.y * top) * size * 1.12;
  if (p.z < 1e-6 * far) return;
  vAt = p.xy / p.z;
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
in vec2 vAt; flat in vec3 vCentre, vAxis, vEast, vTop; flat in vec4 vLook; flat in float vRadius, vPhoto, vTurn; flat in int vOwn; out vec4 o;
uniform sampler2D uTypical, uFamous;
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 typical(vec2 at, float lod) {
  if (dot(at, at) >= 0.98) return vec3(0.0);
  vec2 cell = vec2(mod(vPhoto, 8.0), floor(vPhoto / 8.0));
  return linear(textureLod(uTypical, (cell + 0.5 + at * 0.49) / 8.0, lod).rgb);
}
vec3 famous(vec3 p, float lod) {
  vec2 at = vec2(-dot(p, vEast), -dot(p, vTop)) / vRadius;
  if (dot(at, at) >= 0.98) return vec3(0.0);
  vec2 cell = vec2(float(vOwn % 4), float(vOwn / 4));
  return linear(textureLod(uFamous, (cell + 0.5 + at * 0.49) / vec2(4.0, 2.0), lod).rgb);
}
void main() {
  vec3 ray = normalize(vec3(vAt, 1.0));
  float along = dot(vCentre, ray);
  vec3 near = ray * along - vCentre;           // the line of sight's closest point to the middle
  float r = length(near) / vRadius, kind = vLook.y;
  if (r > 1.0) discard;
  // How many pixels of the photograph fall on one of the screen's.
  float wide = length(fwidth(vAt)) * vCentre.z / vRadius;
  vec3 c;
  if (vLook.w > 0.5) c = exp(-3.0 * r * r) * (kind < 2.5 ? vec3(0.5, 0.38, 0.26) : vec3(0.40, 0.42, 0.46));
  else {
    float lod = max(0.0, log2(wide * (vOwn < 0 ? 125.0 : 251.0)) - 0.4);
    float tilt = dot(ray, vAxis);
    if (kind < 1.5 && vOwn < 0) {
      vec3 u = normalize(cross(ray, abs(ray.x) < 0.9 ? vec3(1, 0, 0) : vec3(0, 1, 0))), w = cross(ray, u);
      c = typical(vec2(dot(near, u), dot(near, w)) / vRadius, lod);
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
        c += weight * (vOwn < 0 ? typical(vec2(q.x * ct - q.y * st, q.x * st + q.y * ct), lod) : famous(p, lod));
        sum += weight;
      }
      // From the side we look through more of it, so it is brighter, but not without end.
      c *= (1.0 / max(sum, 1e-3)) * min(1.0 + 0.8 * (1.0 - abs(tilt)), 1.8) * min(sum, 1.0);
      // The bulge is a ball, and stays round from every side.
      if (vOwn < 0 && kind < 4.5) c += typical(vec2(0.0), 5.0) * exp(-r * 22.0) * 1.2 * (1.0 - abs(tilt));
    }
  }
  o = vec4(c * vLook.x, 1.0);
}`;

export class Discs {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  /** Six numbers of 32 bits a galaxy: its place, its axis and kind in five bytes, and which one it is. */
  private all = new Uint32Array(0);
  private places = new Float32Array(0);
  /** The most room each can take. */
  private rooms = new Float32Array(0);
  private seen = new Uint32Array(0);

  constructor(gl: GL) {
    this.gl = gl;
    this.program = new Program(gl, VERTEX, FRAGMENT);
    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const column = (name: string, set: (at: number) => void) => {
      const at = gl.getAttribLocation(this.program.handle, name);
      gl.enableVertexAttribArray(at);
      set(at);
      gl.vertexAttribDivisor(at, 1);
    };
    column("aAt", (at) => gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 4 * WORDS, 0));
    column("aAxis", (at) => gl.vertexAttribPointer(at, 3, gl.BYTE, true, 4 * WORDS, 12));
    column("aKind", (at) => gl.vertexAttribPointer(at, 2, gl.BYTE, false, 4 * WORDS, 15));
    column("aId", (at) => gl.vertexAttribIPointer(at, 1, gl.UNSIGNED_INT, 4 * WORDS, 20));
    gl.bindVertexArray(null);
  }

  /** `at` holds three numbers a galaxy, in light years. */
  set(at: Float64Array, shapes: Int8Array): void {
    const n = at.length / 3;
    this.all = new Uint32Array(n * WORDS);
    this.seen = new Uint32Array(n * WORDS);
    this.places = new Float32Array(this.all.buffer);
    this.rooms = Float32Array.from({ length: n }, (_, i) => 100 * 10 ** (Math.max(0, shapes[5 * i + 3]) / 20) * MOST);
    const bytes = new Int8Array(this.all.buffer);
    for (let i = 0; i < n; i++) {
      this.places.set(at.subarray(3 * i, 3 * i + 3), i * WORDS);
      bytes.set(shapes.subarray(5 * i, 5 * i + 5), 4 * WORDS * i + 12);
      this.all[i * WORDS + 5] = i;
    }
  }

  /** Puts those that can be in the picture on the card, and says how many. Most are behind us or to the side, and each would cost it as much as one we see. */
  private sift(v: PointView): number {
    const { all, places, rooms, seen } = this;
    const [[ex, ey, ez], [ax, ay, az]] = [v.look.eye, v.look.ahead];
    // The cone round the whole picture, corners too.
    const wide = Math.hypot((1 + Math.abs(v.shift[0])) / v.focal[0], (1 + Math.abs(v.shift[1])) / v.focal[1]);
    let n = 0;
    const slant = Math.hypot(1, wide);
    for (let i = 0, one = 0; i < all.length; i += WORDS, one++) {
      const x = places[i] - ex, y = places[i + 1] - ey, z = places[i + 2] - ez;
      const deep = x * ax + y * ay + z * az;
      const room = rooms[one] * slant;
      if (deep < -room) continue;
      const reach = (deep > 0 ? deep * wide : 0) + room;
      if (x * x + y * y + z * z - deep * deep > reach * reach) continue;
      for (let k = 0; k < WORDS; k++) seen[n + k] = all[i + k];
      n += WORDS;
    }
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, seen.subarray(0, n), this.gl.DYNAMIC_DRAW);
    return n / WORDS;
  }

  /** `away` is how far what we look at is; `pixelAngle` the size of one screen pixel in radians; `own` the rows of the famous ones, -1 where not known yet. */
  draw(v: PointView, reach: number, gain: number, pixelAngle: number, away: number, typical: WebGLTexture | null, famous: WebGLTexture | null, own: readonly number[], north: Vec3, heroes: readonly { readonly index: number; readonly share: number }[]): void {
    if (this.all.length === 0 || typical === null || gain < 1e-4) return;
    const count = this.sift(v);
    const wide = (swell(away) - 1) / (SWELL - 1);
    this.program.use({
      uEye: v.look.eye, uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift,
      uGain: gain, uPixelAngle: pixelAngle, uReach: reach, uAway: away, uWide: wide, uFade: 2 - 1.85 * wide * (1 - Math.max(0, Math.min(1, Math.log(away / 1.5e7) / Math.log(7)))), uNorth: north,
      uTypical: bind(this.gl, 0, typical), uFamous: bind(this.gl, 1, famous ?? typical), uOwn: famous === null ? FAMOUS.map(() => -1) : own, uWidth: FAMOUS.map((f) => (f[1] * Math.PI) / 180),
      uHero: [0, 1, 2].map((i) => heroes[i]?.index ?? -1), uGone: [0, 1, 2].map((i) => heroes[i]?.share ?? 0),
    });
    this.gl.bindVertexArray(this.vao);
    this.gl.drawArraysInstanced(this.gl.TRIANGLE_STRIP, 0, 4, count);
  }
}
