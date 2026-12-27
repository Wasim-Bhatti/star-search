// Study tier: SUPPORTING
//
// A black hole: its shadow, the hot gas round it, and the sky behind it bent out of shape.
//
// Approach and trade-offs:
//   Light does not travel straight here, so a ball with a ring round it would be wrong. For each
//   pixel we follow the light backwards from the eye, step by step, bending it as Einstein's
//   equations say for a hole that does not spin (Schwarzschild). With the hole's radius as 1 the
//   whole of that is one line: the pull is 1.5 h^2 / r^4 inwards, h being the light's angular
//   momentum, which never changes. Everything famous about the picture comes out by itself: the
//   shadow 2.6 times wider than the hole, the ring of light round it, and the far side of the disc
//   standing up over the top.
//   The gas goes round as fast as it must so as not to fall. On the side that comes towards us it is
//   brighter and bluer, on the other dimmer and redder, by the usual formula. Inside three radii no
//   circle is stable, so there the disc ends.
//   A hole that feeds well has a thin, solid disc: we find where the light goes through its plane and
//   paint that place, so its edges are sharp however long the steps are. Its warmth is the standard
//   one for such a disc: nothing at the inner edge, most at 1.36 times that, then falling slowly.
//   Stars behind keep their size, because they are points; what the bending changes is how much of
//   their light arrives. So each is drawn a pixel wide on the screen and made brighter or dimmer. For
//   holes near us the sky behind is Gaia's own picture, bent; the single stars in it are invented.
//   Not in here: spin, which real holes have, and which squashes the shadow a little and lets the
//   gas come nearer. A thin bright disc stands for a hole that feeds well, and a thick dim one for a
//   hole that starves, as ours does. In the middle of a galaxy the thin one has the colour of its own
//   heat (`discKelvin` in models/recipe.ts): blue, and white round the heaviest holes, whose gas is cooler.
//   Beside a star the gas is some hundred times hotter still and would be one even blue, so there the
//   colours are steps the eye can tell apart. The brightness is softened in both: the bright side would
//   be thousands of times the other. The thick disc has the colours that the Event Horizon Telescope's
//   pictures were given, since it shines in radio light.
import type { Vec3 } from "../frame";
import { DISC_FED, HOLE_REACH } from "../models/recipe";
import { bind, HEAT, NOISE, Program, SCREEN_VERTEX, type GL } from "./kit";

/** The pull on light at a place, times its distance: the one line of physics, here for the tests too. */
export const BEND = 1.5;

const HOLE = `
in vec2 vUv; out vec4 o;
${NOISE}
uniform vec3 uFrom, uRight, uUp, uAhead; uniform vec2 uFocal, uShift, uNudge; uniform float uShake, uFed, uTime, uSeed, uShare, uPixelAngle, uSkyShare, uOut, uDazzle, uHot;
uniform sampler2D uSky; uniform mat3 uOwn;
const float REACH = ${HOLE_REACH.toFixed(1)}, IN = 3.0;
${HEAT}
/** What lies behind, in the direction d; dx and dy say how d changes from one pixel to the next. */
vec3 behind(vec3 d, vec3 dx, vec3 dy) {
  vec3 sum = vec3(0.0);
  float a = dot(dx, dx), b = dot(dx, dy), c = dot(dy, dy), det = max(a * c - b * b, 1e-16);
  // How much of the sky this pixel covers, against a pixel with nothing in the way.
  float more = min(uPixelAngle * uPixelAngle / sqrt(det), 9.0);
  if (max(a, c) < 0.01) for (int k = 0; k < 3; k++) {
    float cells = k == 0 ? 22.0 : k == 1 ? 48.0 : 90.0;
    vec3 q = d * cells + uSeed * 50.0, i = floor(q);
    vec4 n = textureLod(uNoise, (i + 0.5) / 32.0, 0.0);
    vec3 gap = normalize((i + 0.25 + 0.5 * n.xyz - uSeed * 50.0) / cells) - d;
    float u = dot(gap, dx), w = dot(gap, dy);
    vec2 px = vec2(c * u - b * w, a * w - b * u) / det;
    sum += step(0.89, n.w) * exp(-dot(px, px) * 1.3) * more * mix(vec3(1.0, 0.74, 0.50), vec3(0.72, 0.84, 1.0), n.x) * (0.04 + 1.5 * n.y * n.y * n.y * n.y * n.y * n.y);
  }
  if (uSkyShare > 0.0) {
    vec3 s = uOwn * d;
    float lod = log2(max(sqrt(max(a, c)), 1e-6) * float(textureSize(uSky, 0).x) / 6.283);
    vec3 m = textureLod(uSky, vec2(0.5 - atan(s.y, s.x) / 6.283185307, 0.5 - asin(clamp(s.z, -1.0, 1.0)) / 3.14159265), max(lod, 0.0)).rgb;
    m = mix(vec3(dot(m, vec3(0.3, 0.55, 0.15))), m, 0.62);
    sum += pow(max(m - 0.2, 0.0) * 1.25, vec3(2.5)) * uSkyShare;
  } else sum += vec3(0.016, 0.011, 0.007) * (0.8 + 0.5 * fbm(d * 3.0 + uSeed, 3));
  return sum;
}
/** The thin disc where the light goes through it: its light, and how much it hides. */
vec4 sheet(vec3 c, vec3 way) {
  float r = length(c.xy);
  if (r < IN || r > uOut) return vec4(0.0);
  // Gas nearer in goes round faster, so clumps are drawn out into arcs.
  float a = atan(c.y, c.x) - uTime * 1.414 * pow(r, -1.5) + 5.0 * pow(r, -0.5);
  vec3 q = vec3(cos(a), sin(a), 0.0);
  float arcs = fbm(q * 1.7 + vec3(0.0, 0.0, r * 1.6 + uSeed * 20.0), 5), fine = fbm(q * 0.8 + vec3(3.0, 0.0, r * 9.0), 3);
  float gas = smoothstep(IN, IN + 0.12, r) * smoothstep(uOut, uOut * 0.41, r) * clamp(0.75 + 1.5 * arcs + 0.8 * fine, 0.04, 1.6);
  float beta = sqrt(0.5 / (r - 1.0));
  float shift = sqrt(1.0 - 1.0 / r) * sqrt(1.0 - beta * beta) / (1.0 + beta * dot(vec3(-c.y, c.x, 0.0) / r, way));
  float warm = pow(IN / r, 0.75) * pow(max(1.0 - sqrt(IN / r), 0.0), 0.25) / 0.488;
  if (uDazzle > 0.0) warm = min(warm * pow(uDazzle / 7.8, 0.75), 1.3);
  // By its true heat the colour goes from orange at 2,500 K over white at 5,000 to blue-white at 10,000, and on to the clear blue that nothing hot gets past, at some 30,000.
  float colour = uHot > 0.0 ? 1.0 + log2(max(uHot * warm * shift, 1.0) / 2500.0) : 2.35 * warm * shift;
  vec3 glow = uHot > 0.0 ? mix(heat(max(colour, 0.0)), vec3(0.36, 0.53, 1.0), smoothstep(2.6, 4.6, colour)) : heat(colour);
  return vec4(glow * (pow(warm, 2.4) * 1.9 + (uOut > 20.0 ? 0.05 : 0.0)) * pow(shift, 2.6) * gas, uOut > 20.0 ? 1.0 : min(gas * 1.5, 0.96));
}
/** The thick, thin-spread gas round a starving hole, for one step of length dt. It holds itself up partly
 *  by its own heat, so it goes round slower than a free orbit and the two sides differ less. */
vec4 haze(vec3 p, vec3 way, float dt) {
  float r = length(p.xy), tall = 0.45 * max(r, 0.5), up = p.z / tall;
  float full = exp(-0.5 * up * up) * smoothstep(1.5, 2.6, length(p)) * smoothstep(10.0, 3.0, length(p));
  if (full < 0.004) return vec4(0.0);
  // Wound up more the nearer in, as the faster inner gas draws the clumps out.
  float turn = 5.0 * pow(max(r, 0.5), -0.5) - uTime * pow(max(r, 0.5), -1.5), c = cos(turn), s = sin(turn);
  float wisps = exp(2.6 * fbm(vec3(c * p.x + s * p.y, c * p.y - s * p.x, p.z) * 0.55 + uSeed * 20.0, 5));
  float beta = 0.6 * sqrt(0.5 / max(r - 1.0, 0.7));
  float shift = sqrt(max(1.0 - 1.0 / max(length(p), 1.02), 0.02)) * sqrt(1.0 - beta * beta) / (1.0 + beta * dot(vec3(-p.y, p.x, 0.0) / max(r, 0.1), way));
  return vec4(heat(1.25 * shift * pow(2.6 / max(r, 2.0), 0.4) + 0.25 * wisps - 0.2) * full * wisps * pow(shift, 2.8) * pow(2.6 / max(r, 2.0), 2.3) * 0.50, full * 0.05) * dt;
}
void main() {
  vec2 q = (vUv * 2.0 - 1.0 + uNudge - uShift) / uFocal;
  vec3 v = normalize(uAhead + q.x * uRight + q.y * uUp), p = uFrom;
  vec3 first = v;
  float along = -dot(p, v), miss2 = max(dot(p, p) - along * along, 0.0);
  bool past = miss2 > REACH * REACH || (along < 0.0 && dot(p, p) > REACH * REACH);
  if (!past && dot(p, p) > REACH * REACH) p += v * (along - sqrt(REACH * REACH - miss2));
  vec3 turn = cross(p, v); float h2 = dot(turn, turn);
  vec3 light = vec3(0.0); float through = 1.0; bool fell = false;
  float shake = fract(uShake + fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))));
  bool solid = uFed > ${DISC_FED.toFixed(1)}, thin = uFed > 0.0 && !solid;
  if (solid && !past && uFrom.z * p.z < 0.0) { vec4 s = sheet(mix(uFrom, p, uFrom.z / (uFrom.z - p.z)), v); light = s.rgb; through = 1.0 - s.a; }
  if (!past) for (int i = 0; i < 260; i++) {
    float r = length(p);
    if (r < 1.0) { fell = true; break; }
    if (r > REACH * 1.01 && dot(p, v) > 0.0) break;
    float dt = 0.08 * r;
    if (thin && r < 11.0) dt = min(dt, 0.05 * r + 0.05) * (i == 0 ? shake + 0.05 : 1.0);
    // Half a push, a step, half a push: this keeps the light's energy steady (leapfrog).
    v -= 0.5 * dt * ${BEND.toFixed(1)} * h2 * p / (r * r * r * r * r);
    vec3 was = p;
    p += v * dt;
    r = length(p);
    v -= 0.5 * dt * ${BEND.toFixed(1)} * h2 * p / (r * r * r * r * r);
    if (solid && was.z * p.z < 0.0) {
      vec4 s = sheet(mix(was, p, was.z / (was.z - p.z)), normalize(v));
      light += through * s.rgb;
      through *= 1.0 - s.a;
    }
    if (thin && r > 1.02 && r < 11.0) {
      vec4 s = haze(p, normalize(v), dt);
      light += through * s.rgb;
      through *= exp(-s.a);
    }
    if (through < 0.01) break;
  }
  // Every pixel asks how its neighbours' light went, so this stands outside all the branches above.
  vec3 d = normalize(v), dx = dFdx(d), dy = dFdy(d);
  if (past) { o = vec4(0.0); return; }
  float edge = 1.0 - smoothstep(REACH * 0.5, REACH * 0.98, sqrt(miss2));
  // A disc that goes on far beyond our reach can still be met out there.
  if (!fell && solid && uOut > 20.0 && p.z * d.z < 0.0) { vec4 s = sheet(p - d * p.z / d.z, d); light += through * s.rgb; through *= 1.0 - s.a; }
  if (!fell) light += through * behind(d, dx, dy) * edge;
  // gl/pair.ts lays its own disc over the outer part of ours. Where both have one, ours stays solid, or the sky would show through the seam.
  if (uOut > 20.0 && uFrom.z * first.z < 0.0) edge = max(edge, 1.0 - through); else if (uOut > 20.0 && !fell) light *= edge;
  o = vec4(light, edge) * uShare;
}`;

export type HoleShot = {
  readonly from: Vec3; readonly right: Vec3; readonly up: Vec3; readonly ahead: Vec3;
  readonly focal: readonly [number, number]; readonly shift: readonly [number, number]; readonly pixelAngle: number;
  readonly fed: number; /** See `dazzle` in models/recipe.ts; 0 for a disc that is seen whole. */ readonly dazzle: number; /** The heat of its hottest ring in kelvins, if its colours follow that; 0 for colours in steps. */ readonly hot: number; /** Where its thin disc ends, in radii of the hole; past 20 it counts as one that gl/pair.ts goes on with. */ readonly out: number; readonly seed: number; readonly share: number;
  /** The axes of the hole in the map's own directions, and the picture of the sky with how bright it is behind this. */
  readonly own: readonly number[]; readonly sky: number;
};

export class Holes {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly noise: WebGLTexture;

  constructor(gl: GL, noise: WebGLTexture) {
    this.gl = gl;
    this.noise = noise;
    this.program = new Program(gl, SCREEN_VERTEX, HOLE);
  }

  paint(h: HoleShot, sky: WebGLTexture, time: number, sample: number, width: number, height: number): void {
    const part = (k: number): number => (sample * k) % 1;
    this.program.use({
      uNoise: bind(this.gl, 0, this.noise, this.gl.TEXTURE_3D), uFrom: h.from, uRight: h.right, uUp: h.up, uAhead: h.ahead, uFocal: h.focal, uShift: h.shift, uPixelAngle: h.pixelAngle,
      uNudge: sample === 0 ? [0, 0] : [(2 * part(0.754878) - 1) / width, (2 * part(0.569841) - 1) / height], uShake: part(0.618034), uFed: h.fed, uOut: h.out, uDazzle: h.dazzle, uHot: h.hot, uSeed: h.seed, uShare: h.share, uTime: time,
      uSky: bind(this.gl, 1, sky), uSkyShare: h.sky, uOwn: h.own,
    });
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }
}
