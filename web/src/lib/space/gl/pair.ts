// Study tier: SUPPORTING
//
// Two stars that circle each other, close enough to pull each other out of shape, in GLSL.
//
// Approach and trade-offs:
//   Close stars are not balls. Gas lies still where the pull of both stars and the turning add up to
//   the same everywhere, so each star's surface is a level of that sum (Roche's). One formula gives
//   round stars far apart, a teardrop where one fills its share of space, and two stars in one skin
//   where they touch. For each pixel we look along the line of sight for the place deepest inside,
//   and if that is inside we close in on the surface from the front by halving. A star is hollow
//   nowhere, so there is one deepest place and the search cannot miss.
//   Real: the shapes, that a surface under weaker pull is cooler (von Zeipel, Lucy), that each star
//   warms the side it shows the other, and that the edges are darker. Bent, so that the eye can see
//   both: a star of half the temperature gives a tenth of the light or less, and is drawn with about
//   half. The grain on the cooler stars is ours.
//   Where one star overflows, the way of the falling gas is worked out from the same pulls. That gas
//   falls there is measured in many such pairs; how bright it is here is ours.
//   A black hole can stand in the hot star's place (`meal`). It has no surface to draw, only a disc of
//   gas in the plane of the orbit, and the same pulls give the star its shape and the gas its way. The
//   disc of a real one is millions of times wider than the hole, and its inner edge thousands of times
//   hotter than its rim. No screen can show that at once, so the colours go by what is in view: blue-white
//   for the middle of the picture, red for its edges, at any distance. Clumps are laid out by the logarithm
//   of the radius for the same reason: there is always something to see. Near the hole gl/hole.ts takes over.
//   Lengths are in units of the distance between the stars, the hot one sits at 0 and the cool at x = 1.
import type { Vec3 } from "../frame";
import { bytesTexture, bind, HEAT, NOISE, Program, SCREEN_VERTEX, type GL } from "./kit";
import type { Ball, Bodies, Shot } from "./bodies";
import { bentShare, dazzle, HOLE_REACH } from "../models/recipe";
import { lightColour } from "../starlook";

const STREAM = 16;

const [COLD, HOT] = [2000, 50_000];

const PAIR = `
in vec2 vUv; out vec4 o;
${NOISE}
uniform vec3 uRight, uUp, uAhead, uCentre; uniform vec2 uFocal, uShift; uniform float uPixelAngle, uClock;
uniform float uWeights, uNeck, uTouch, uFlow, uShow; uniform vec2 uLevel, uBound, uWide, uKelvin, uPull;
uniform vec3 uDisc; uniform float uWind, uSeed, uBent; uniform sampler2D uHeat; uniform vec3 uStream[${STREAM}];
vec3 eye, ray;
${HEAT}
float level(vec3 p) {
  vec2 c = p.xy - vec2(uWeights / (1.0 + uWeights), 0.0);
  return 1.0 / length(p) + uWeights / length(p - vec3(1.0, 0.0, 0.0)) + 0.5 * (1.0 + uWeights) * dot(c, c);
}
vec3 slope(vec3 p) {
  vec3 d = p - vec3(1.0, 0.0, 0.0); float a = length(p), b = length(d);
  return -p / (a * a * a) - uWeights * d / (b * b * b) + (1.0 + uWeights) * vec3(p.x - uWeights / (1.0 + uWeights), p.y, 0.0);
}
/** Over 0 inside star k. Each star keeps to its own side of the neck. */
float within(int k, float t) {
  vec3 p = eye + ray * t;
  float side = k == 0 ? uNeck + uTouch - p.x : p.x - uNeck + uTouch;
  return min(level(p) - uLevel[k], side * 40.0);
}
/** How far off the surface of star k is, and how much of this pixel it covers. */
float meet(int k, out float cover) {
  vec3 c = vec3(float(k), 0.0, 0.0) - eye;
  float along = dot(c, ray), gap = length(c - ray * along), bound = uBound[k];
  cover = 0.0;
  if (gap > bound) return -1.0;
  float h = sqrt(bound * bound - gap * gap), a = max(along - h, 0.0), b = along + h, start = a;
  if (b <= 0.0) return -1.0;
  for (int i = 0; i < 15; i++) {
    float u = mix(a, b, 0.42), v = mix(a, b, 0.58);
    if (within(k, u) < within(k, v)) a = u; else b = v;
  }
  float t = 0.5 * (a + b), deep = within(k, t);
  cover = clamp(0.5 + deep / (length(slope(eye + ray * t)) * uPixelAngle * t), 0.0, 1.0);
  if (deep <= 0.0) return t;
  a = start; b = t;
  for (int i = 0; i < 13; i++) { float m = 0.5 * (a + b); if (within(k, m) > 0.0) b = m; else a = m; }
  return b;
}
vec3 colour(float t) { vec3 c = texture(uHeat, vec2(log(t / ${COLD.toFixed(1)}) / log(${(HOT / COLD).toFixed(1)}), 0.5)).rgb; return pow(c * c, vec3(uDisc.x > 0.0 ? mix(1.4, 0.95, smoothstep(6000.0, 12000.0, t)) : 1.7)); }
/** Brightness for the eye: the hotter star is 1. */
float strong(float t) { return uDisc.x > 0.0 ? pow(t / (uKelvin.y * 1.15), 2.0) : pow(t / max(uKelvin.x, uKelvin.y), 1.05); }
vec3 skin(int k, float t) {
  vec3 p = eye + ray * t, mid = vec3(float(k), 0.0, 0.0), g = slope(p), n = -normalize(g);
  float own = uKelvin[k], other = uKelvin[1 - k], hot = smoothstep(5500.0, 8500.0, own);
  float kelvin = own * pow(clamp(length(g) / uPull[k], 0.12, 1.6), mix(0.08, 0.25, hot));
  vec3 to = vec3(float(1 - k), 0.0, 0.0) - p; float far = length(to), wide = uWide[1 - k] / far;
  float lit = max(0.0, (dot(n, to / far) + wide) / (1.0 + wide));
  kelvin = pow(pow(kelvin, 4.0) + 0.7 * pow(other, 4.0) * wide * wide * lit, 0.25);
  float mu = max(0.0, -dot(n, ray));
  vec3 q = (p - mid) / uWide[k] * mix(9.0, 5.0, hot) + float(k) * 7.0;
  float fine = uPixelAngle * t / uWide[k] * 9.0 / max(mu, 0.15);
  float cells = 1.0 - ridges(q + vec3(0.0, 0.0, uClock * 0.12) + fbm(q * 0.6, 2), 4) * 1.06;
  kelvin *= 1.0 + (1.0 - hot) * (cells * 0.30 - 0.01) * (1.0 - smoothstep(0.25, 0.9, fine)) + 0.16 * hot * fbmFine(q * 1.4 + uClock * 0.05, 4, fine);
  float dark = uDisc.x > 0.0 ? mix(0.74, 0.58, hot) : mix(0.60, 0.56, hot), limb = 1.0 - dark * (1.0 - mu) - 0.2 * dark * (1.0 - mu) * (1.0 - mu);
  // Towards the edge we look through more and more of the glow that lies over the star, so no dark ring parts the two.
  return colour(kelvin * mix(1.0, limb, 0.30)) * strong(kelvin) * limb * 0.66 + colour(own) * strong(own) * 0.24 * pow(1.0 - mu, 4.0);
}
/** The disc round a black hole where we look through its plane: light, and how much it hides. uDisc: its rim, where gl/hole.ts takes over, and what counts as the middle of the picture. */
vec4 dish(float t) {
  vec3 p = eye + ray * t; float r = length(p.xy);
  if (t <= 0.0 || r > uDisc.x || r < uDisc.y * 0.07) return vec4(0.0);
  float a = atan(p.y, p.x), l = log(r), fine = uPixelAngle * t / r / max(abs(ray.z), 0.04);
  // Two arms, wound by the star's pull, and clumps drawn out along the turning gas.
  float w = a + 2.6 * l - uClock * 0.05, arms = 0.5 + 0.5 * cos(2.0 * (a + 3.4 * l));
  vec3 q = vec3(cos(w), sin(w), 0.0);
  float arcs = fbm(q * 1.7 + vec3(0.0, 0.0, l * 3.2 + uSeed * 20.0), 5), thin = fbmFine(q * 0.9 + vec3(3.0, 0.0, l * 17.0 + uSeed * 9.0), 4, fine * 17.0);
  float solid = smoothstep(uDisc.x, uDisc.x * 0.86, r), gas = clamp(0.62 + 0.4 * arms + 1.3 * arcs + 0.8 * thin, 0.05, 1.7) * solid;
  float warm = min(pow(uDisc.z / r, 0.75), 1.3);
  // Light that passes close to the hole is bent, and gl/hole.ts has drawn all that it meets on its way, this disc too.
  float along = -dot(eye, ray), show = 1.0 - uBent * (1.0 - smoothstep(0.5, 0.98, length(eye + ray * along) / uDisc.y)); // the same edge as there
  return vec4(heat(max(2.35 * warm + 0.35 * arcs, 0.0)) * (pow(warm, 2.4) * 1.5 + 0.05) * gas, solid) * show;
}
void main() {
  vec2 s = (vUv * 2.0 - 1.0 - uShift) / uFocal;
  ray = normalize(uAhead + s.x * uRight + s.y * uUp); eye = -uCentre;
  float cover[2], t[2]; vec3 skins[2];
  int first = uDisc.x > 0.0 ? 1 : 0;
  cover[0] = 0.0; t[0] = 1e9; skins[0] = vec3(0.0);
  for (int k = first; k < 2; k++) { t[k] = meet(k, cover[k]); skins[k] = cover[k] > 0.0 ? skin(k, t[k]) : vec3(0.0); }
  int near = cover[1] > 0.0 && (cover[0] <= 0.0 || t[1] < t[0]) ? 1 : 0, back = 1 - near;
  vec3 c = skins[near] * cover[near] + skins[back] * cover[back] * (1.0 - cover[near]);
  float hidden = 1.0 - (1.0 - cover[0]) * (1.0 - cover[1]), front = cover[near] > 0.5 ? t[near] : cover[back] > 0.5 ? t[back] : 1e9;
  for (int k = first; k < 2; k++) {
    vec3 m = vec3(float(k), 0.0, 0.0) - eye; float along = dot(m, ray); vec3 off = ray * along - m;
    float h = max(length(off) / uWide[k] - 1.0, 0.0);
    if (h > 14.0 || along < 0.0) continue;
    float beams = 0.62 + 0.9 * fbm(normalize(off) * 2.2 + float(k) * 9.0 + vec3(0.0, 0.0, uClock * 0.03), 4);
    float gas = max(beams, 0.05) * (0.30 * exp(-h * 9.0) + 0.05 * exp(-h * 1.9) + 0.006 / (1.0 + h * h * 0.8));
    c += colour(uKelvin[k]) * strong(uKelvin[k]) * gas * (front < along ? 0.0 : 1.0 - cover[k]);
  }
  if (uFlow > 0.0) {
    // The stream is a chain of short lines, and the one we pass nearest is the one we see: a sum of all would show the joints.
    float at = 0.0, side = 1e9;
    for (int i = 0; i < ${STREAM - 1}; i++) {
      vec3 a = uStream[i] - eye, b = uStream[i + 1] - eye, u = a - ray * dot(a, ray), w = b - ray * dot(b, ray);
      float part = clamp(-dot(u, w - u) / max(dot(w - u, w - u), 1e-9), 0.0, 1.0), here = (float(i) + part) / ${(STREAM - 1).toFixed(1)};
      if (dot(mix(a, b, part), ray) > front + 0.01) continue;
      vec3 off = mix(u, w, part);
      float s = length(off) / (uDisc.x > 0.0 ? 0.015 - 0.009 * here : 0.010 + 0.016 * here);
      if (s < abs(side)) { side = dot(off, cross(ray, b - a)) < 0.0 ? -s : s; at = here; }
    }
    if (abs(side) < 7.0) {
      // Threads drawn out along the fall, in a veil that thins out sideways: gas has no hard sides.
      float fall = at * 7.0 - uClock * 0.8;
      float threads = clamp(0.55 + 1.5 * fbm(vec3(fall * 0.6, side * 1.7, 3.0), 4), 0.05, 1.6), wisps = clamp(0.6 + 1.6 * fbm(vec3(fall, side * 0.5, 8.0), 4), 0.0, 1.6);
      float gas = exp(-side * side * 1.4) * threads + 0.22 * exp(-side * side * 0.16) * wisps;
      // It leaves as cool as its star and heats up on the way down.
      c += (uDisc.x > 0.0 ? vec3(1.0, 0.52, 0.22) : mix(vec3(1.0, 0.44, 0.22), 0.4 + 0.6 * colour(uKelvin.x), at * at * at)) * uFlow * gas * mix(0.20, 0.50, at * at);
    }
  }
  if (uDisc.x > 0.0) {
    float at = -eye.z / (abs(ray.z) < 1e-6 ? 1e-6 : ray.z);
    vec4 d = dish(at);
    // The star's edge is soft, so what is behind it shows through by just that much.
    if (at < front) { c = c * (1.0 - d.a) + d.rgb; hidden = 1.0 - (1.0 - hidden) * (1.0 - d.a); }
    else { c += d.rgb * (1.0 - hidden); hidden = 1.0 - (1.0 - hidden) * (1.0 - d.a); }
    float along = -dot(eye, ray), off = length(eye + ray * along), far = length(eye);
    if (along > 0.0) {
      // The heart of the disc, too small and too bright to show: a gleam, until we are near enough to see into it.
      float gleam = smoothstep(0.02, 0.6, far) * (front < along ? 0.0 : 1.0);
      c += vec3(0.62, 0.78, 1.0) * gleam * (0.9 * exp(-off * off * 900.0) + 0.012 / (off + 0.03));
      if (uWind > 0.0) {
        // The star's wind, drawn together on the side of the hole: a fan from the star's tip to the disc.
        float s = 0.0;
        for (int i = 0; i < 12; i++) {
          float x = (float(i) + 0.5) / 12.0 * uNeck; vec3 m = vec3(x, 0.10 * (1.0 - x / uNeck) * (x / uNeck) * 4.0, 0.0) - eye;
          float al = dot(m, ray), gap = length(m - ray * al), wide = 0.05 + 0.13 * x / uNeck;
          if (al > 0.0 && al < front) s += exp(-gap * gap / (wide * wide)) * (0.7 + 0.9 * fbm((eye + ray * al) * vec3(5.0, 13.0, 13.0) + vec3(uClock * 0.5, 0.0, uSeed), 4));
        }
        c += vec3(0.42, 0.62, 1.0) * uWind * max(s, 0.0) * 0.045;
      }
    }
  }
  o = vec4(c, hidden) * uShow;
}`;

/** What the drawing needs of a pair at one moment. Radii in units of `apartLy`. */
export type PairShape = { readonly wide: readonly [number, number]; readonly kelvin: readonly [number, number]; readonly weights: number; readonly touching: boolean; readonly flows: boolean; /** A black hole in the hot star's place. */ readonly meal?: Meal };
/** The disc round a black hole, in units of `apartLy`: its rim, and the hole's radius. `wind` from 0 to 1. */
export type Meal = { readonly rim: number; readonly hole: number; readonly wind: number; readonly seed: number };

const levelAt = (w: number, x: number, y: number, z = 0): number => 1 / Math.hypot(x, y, z) + w / Math.hypot(x - 1, y, z) + ((1 + w) / 2) * ((x - w / (1 + w)) ** 2 + y * y);
const slopeAt = (w: number, x: number, y: number): readonly [number, number] => {
  const [a, b] = [Math.hypot(x, y) ** 3, Math.hypot(x - 1, y) ** 3];
  return [-x / a - (w * (x - 1)) / b + (1 + w) * x - w, -y / a - (w * y) / b + (1 + w) * y];
};
/** The place between the stars where neither wins. */
export function neck(w: number): number {
  let [low, high] = [0.02, 0.98];
  for (let i = 0; i < 50; i++) {
    const m = (low + high) / 2;
    if (slopeAt(w, m, 0)[0] < 0) low = m; else high = m;
  }
  return (low + high) / 2;
}

/** The way of gas that falls from the neck towards the hot star, in the turning view: evenly spaced points. */
export function stream(w: number, wide: number): Vec3[] {
  let [x, y] = [neck(w) - 0.004, 0];
  let [u, v] = [-0.03, 0];
  const turn = 2 * Math.sqrt(1 + w);
  const way: Vec3[] = [[x + 0.02, 0, 0]];
  const dt = 0.002;
  for (let i = 0; i < 4000 && Math.hypot(x, y) > wide * 0.97; i++) {
    const [gx, gy] = slopeAt(w, x, y);
    // The middle of the step decides, which keeps the energy steady.
    const [um, vm] = [u + (gx + turn * v) * dt / 2, v + (gy - turn * u) * dt / 2];
    const [hx, hy] = slopeAt(w, x + um * dt / 2, y + vm * dt / 2);
    [u, v] = [u + (hx + turn * vm) * dt, v + (hy - turn * um) * dt];
    [x, y] = [x + um * dt, y + vm * dt];
    way.push([x, y, 0]);
    if (Math.atan2(y, x) < 0 && i > 900) break; // round once: from there it would meet itself and spread into a ring
  }
  return Array.from({ length: STREAM }, (_, i) => way[Math.round((i / (STREAM - 1)) * (way.length - 1))]);
}

export class Pairs {
  private readonly bodies: Bodies;
  private readonly program: Program;
  private readonly heat: WebGLTexture;

  constructor(bodies: Bodies) {
    this.bodies = bodies;
    const gl: GL = bodies.gl;
    this.program = new Program(gl, SCREEN_VERTEX, PAIR);
    const n = 128;
    const ramp = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) ramp.set([...lightColour(COLD * (HOT / COLD) ** ((i + 0.5) / n)).map((v) => Math.round(Math.sqrt(v) * 255)), 255], i * 4); // a square root keeps the dark reds apart
    this.heat = bytesTexture(gl, n, 1, ramp);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  }

  /** This one again, if it was made for the same graphics card. */
  of(bodies: Bodies): Pairs | null {
    return bodies === this.bodies ? this : null;
  }

  /** `b.from` leads to the hot star, `b.radiusLy` is how far apart they are now, and `b.axes` are: towards the cool star, the way it moves, the pole. */
  draw(s: Shot, b: Ball, p: PairShape): void {
    if (!this.bodies.frame(s, b, 2.4)) return;
    const { weights: w, wide } = p;
    const x = neck(w);
    const most = levelAt(w, x, 0);
    const surface = (k: 0 | 1): number => (p.touching ? most - 0.035 * (1 + w) : Math.max(most * 1.0005, levelAt(w, k, wide[k])));
    const m = p.meal;
    const far = Math.hypot(...b.from) / b.radiusLy;
    const level = [surface(0), surface(1)];
    // The ball that holds each star: out to its tip, which points at the other.
    const bound = ([0, 1] as const).map((k) => {
      let [low, high] = [wide[k] * 0.5, k === 0 ? x : 1 - x];
      if (p.touching) return high * 1.12 + 0.02;
      for (let i = 0; i < 24; i++) {
        const m = (low + high) / 2;
        if (levelAt(w, k === 0 ? m : 1 - m, 0) > level[k]) low = m; else high = m;
      }
      return high * 1.02;
    });
    const pull = ([0, 1] as const).map((k) => Math.hypot(...slopeAt(w, k, wide[k])));
    this.program.use({
      ...this.bodies.common(s, b, 1).values, uHeat: bind(this.bodies.gl, 1, this.heat), uWeights: w, uNeck: x, uTouch: p.touching ? 0.03 : 0, uLevel: level, uBound: bound,
      uWide: wide, uKelvin: p.kelvin, uPull: pull, uFlow: p.flows ? 1 : 0, uStream: p.flows ? stream(w, wide[0]).flat() : new Float32Array(3 * STREAM), uShow: 1,
      uDisc: m === undefined ? [0, 0, 0] : [m.rim, m.hole * HOLE_REACH, Math.min(m.rim * 0.3, m.hole * dazzle(far / m.hole))], uWind: m?.wind ?? 0, uBent: m === undefined ? 0 : bentShare((m.hole * HOLE_REACH) / far / s.pixelAngle), uSeed: m?.seed ?? 0,
    });
    this.bodies.done();
  }
}
