// Study tier: SUPPORTING
//
// The Milky Way as a body of light and dust that you can be anywhere in: the sky seen from any star, and
// the whole galaxy seen from outside, are the same sum along each line of sight.
//
// Approach and trade-offs:
//   A photograph of the sky is right from one place only. Here every pixel walks away from the eye,
//   adds the light of the stars it passes and takes away what the dust before them hides. So the dark
//   rift in Cygnus is dark because there is dust there, and it moves when you fly past it.
//   Within 9,800 light years of the Sun the dust is measured: Vergely and others (2022) worked out where
//   it is from the reddening of 40 million stars (dust.ts). What is finer than their map, 65 light years,
//   is added as threads that change no average. Farther out nobody has such a map: there the dust and the
//   young stars follow the arms that radio telescopes traced (arms.ts), and the clumps are invented.
//   The stars' light is a smooth law, with measured sizes: a thin disc and a thick one (Juric and others
//   2008), and the bar. It stands for the stars too faint to be drawn one by one.
//   Dust also shines: it scatters the light that falls on it. That is why the space between bright places
//   is not black in deep pictures, and it is worked out here from the same two numbers.
//   Lengths are in thousands of light years, with the Sun in the middle and x towards the galaxy's.
import { ARM_MAP, armMap } from "../arms";
import { DUST } from "../dust";
import { MILKY_WAY } from "./backdrop";
import { bind, bytesTexture, NOISE, Program, SCREEN_VERTEX, type GL } from "./kit";
import type { PointView } from "./points";

const CENTRE = (MILKY_WAY.sunToCentre / 1000).toFixed(3);
const turn = (MILKY_WAY.barAngleDeg * Math.PI) / 180;
/** Half the measured box, in thousands of light years, and what one unit of its numbers means: optical depth a thousand light years, in green. */
const HALF = [DUST.across / 2, DUST.across / 2, DUST.tall / 2].map((x) => (x / 1000).toFixed(4)).join(", ");
/** From the box's edges to the middles of its outermost numbers. */
const TEXELS = `vec3(${[DUST.wide, DUST.wide, DUST.high].map((n) => ((n - 1) / n / 2).toFixed(6)).join(", ")})`;
const DEEP = (DUST.mostMagPerLy * 1000 * 0.921).toFixed(4);

export const DUSTY = `
uniform highp sampler3D uDust; uniform float uKnown;
/** Dust at a place, as optical depth over a thousand light years: x the measured part, y how far we are inside the map (0 to 1). */
vec2 measured(vec3 p) {
  vec3 half_ = vec3(${HALF}), q = p / half_;
  float inside = smoothstep(1.0, 0.86, max(abs(q.x), abs(q.y))) * uKnown;
  if (inside <= 0.0) return vec2(0.0);
  float v = textureLod(uDust, vec3(q.xy, clamp(q.z, -1.0, 1.0)) * ${TEXELS} + 0.5, 0.0).r;
  return vec2(v * v * ${DEEP} * exp(-max(abs(p.z) - half_.z, 0.0) / 0.3), inside);
}`;

const MILKY = `
in vec2 vUv; out vec4 o;
${NOISE}
${DUSTY}
uniform vec3 uEye, uRight, uUp, uAhead; uniform vec2 uFocal, uShift, uNudge; uniform float uShake, uPixelAngle, uStars, uRound; uniform sampler2D uArms; uniform int uSteps;
void main() {
  vec3 d;
  if (uRound > 0.5) { float l = (0.5 - vUv.x) * 6.283185307, b = (vUv.y - 0.5) * 3.141592654; d = vec3(cos(b) * cos(l), cos(b) * sin(l), sin(b)); }
  else { vec2 q = (vUv * 2.0 - 1.0 + uNudge - uShift) / uFocal; d = normalize(uAhead + q.x * uRight + q.y * uUp); }
  // Only a flat box round the disc holds anything: find where the line enters and leaves it.
  vec3 from = uEye - vec3(${CENTRE}, 0.0, 0.0), box = vec3(58.0, 58.0, 10.0);
  vec3 a = (-box - from) / d, b = (box - from) / d, lo = min(a, b), hi = max(a, b);
  float t0 = max(max(max(lo.x, lo.y), lo.z), 0.0), t1 = min(min(hi.x, hi.y), hi.z);
  if (t1 <= t0) { o = vec4(0.0); return; }
  bool within = t0 <= 0.0;
  float shake = fract(uShake + 52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 light = vec3(0.0), through = vec3(1.0);
  float before = t0, steps = float(uSteps);
  // From inside, steps grow with distance: a cloud beside you needs short ones, one across the galaxy does not.
  // From outside, half of them go to the thin sheet that holds the gas, and the rest to the haze above and below.
  float reach = log(1.0 + (t1 - t0) / 0.12);
  float s0 = (-0.55 - from.z) / d.z, s1 = (0.55 - from.z) / d.z, near = clamp(min(s0, s1), t0, t1), far = clamp(max(s0, s1), t0, t1);
  if (abs(d.z) < 1e-4) { near = t0; far = t1; }
  for (int i = 0; i < uSteps; i++) {
    float s = (float(i) + shake) / steps, t;
    if (within) t = 0.12 * (exp(s * reach) - 1.0);
    else t = s < 0.15 ? mix(t0, near, s / 0.15) : s < 0.85 ? mix(near, far, (s - 0.15) / 0.7) : mix(far, t1, (s - 0.85) / 0.15);
    float dt = max(t - before, 0.0); before = t;
    vec3 p = uEye + d * t, g = vec3(p.x - ${CENTRE}, p.y, p.z);
    float r = length(g.xy), z = abs(g.z);
    if (r > 58.0) continue;
    float wide = max(uPixelAngle * t, dt * 0.05);
    float rim = smoothstep(58.0, 42.0, r);
    // Old stars: the thin disc, the thick one, the bar and the ball round the middle.
    float old = (exp(-(r - 27.0) / 8.5) * exp(-z / ${(MILKY_WAY.discHeight / 1000).toFixed(2)}) + 0.12 * exp(-(r - 27.0) / 11.7) * exp(-z / 2.9)) * rim;
    vec2 w = vec2(g.x * ${Math.cos(turn).toFixed(4)} + g.y * ${Math.sin(turn).toFixed(4)}, g.y * ${Math.cos(turn).toFixed(4)} - g.x * ${Math.sin(turn).toFixed(4)});
    old *= mix(0.45, 1.0, smoothstep(6.0, 15.0, r));
    float bar = exp(-2.4 * length(vec3(w.x / 8.0, w.y / 3.2, g.z / 2.6))) * 68.0 + exp(-length(g) / 0.6) * 160.0;
    vec3 glow = 0.8 * old * vec3(1.0, 0.90, 0.78) + bar * vec3(1.0, 0.74, 0.47);
    float dust = 0.0;
    if (z < 1.9) {
      vec2 known = measured(p);
      vec4 n = noise4(vec3(g.xy * 0.42, 3.0));
      float turned = atan(-g.y, -g.x);
      // The arms wander a little, or they would look drawn with a compass.
      vec3 mapped = textureLod(uArms, vec2(turned / 6.283185307 + 0.006 * (n.x - 0.5), (r + 1.5 * (n.y - 0.5)) / ${ARM_MAP.edgeKly}.0), 0.0).rgb;
      // Clumps in coordinates that wind with the arms (12 degrees), so that they are drawn out along them.
      float u = turned + log(max(r, 0.5)) * 4.7;
      vec3 wound = vec3(cos(u) * 5.5, sin(u) * 5.5, log(max(r, 0.5)) * 4.2);
      float feather = fbmFine(wound, 4, wide * 5.5 / max(r, 2.0));
      vec3 bent = vec3(p.xy, p.z * 1.5) + 1.6 * vec3(n.zw - 0.5, 0.0); // pushed about, or the clumps would sit in a row like beads
      float fine = fbmFine(bent * 0.6 + 7.0, 7, wide * 0.6);
      float patchy = smoothstep(0.22, 0.72, noise4(vec3(g.xy * 0.13, 21.0)).x); // some stretches of an arm make stars and others rest
      float arm = clamp(mapped.r * (0.35 + 0.95 * patchy) * (1.0 + 1.1 * feather), 0.0, 1.6);
      float clump = max(0.0, 0.55 + 1.5 * fine + 0.6 * feather);
      float young = exp(-(r - 27.0) / 9.5) * smoothstep(54.0, 33.0, r) * smoothstep(8.0, 14.0, r) * exp(-z / 0.33);
      glow += young * (0.12 + 14.0 * arm * arm * clump * clump) * vec3(0.50, 0.69, 1.0);
      // Clouds lit from inside by newborn stars. Near the Sun the real ones are drawn on their own (models/clouds.ts).
      float knot = smoothstep(0.66, 0.90, noise4(vec3(g.xy * 2.1, 9.0)).z) * smoothstep(0.35, 0.9, arm) * (1.0 - 0.9 * known.y) * (1.0 - smoothstep(0.2, 0.7, wide * 2.1));
      glow += young * knot * max(0.0, 0.5 + 1.8 * fine) * 11.0 * vec3(1.0, 0.25, 0.36);
      // Dust: the map where there is one, with finer threads added, and the arms' inner edges elsewhere.
      float guess = 1.5 * exp(-(r - 27.0) / 13.0) * smoothstep(9.0, 14.0, r) * exp(-z / 0.32) * (0.3 + 3.2 * mapped.g + 0.4 * mapped.r) * max(0.0, 0.5 + 2.2 * (ridges(vec3(bent.xy * 0.7, g.z * 2.2), 4) - 0.55) + 1.4 * fine + 0.6 * feather);
      guess += 3.0 * exp(-r / 2.0) * exp(-z / 0.15);
      if (known.y > 0.0) {
        // Threads: ridges for the walls between hollows, clumps for what is in them.
        float threads = fbmFine(p * 8.0 + 3.0, 6, wide * 8.0), walls = (1.0 - smoothstep(0.02, 0.12, wide)) * (ridges(p * 6.0 + 1.5 * threads, 3) - 0.62);
        known.x *= exp(2.6 * threads + 3.2 * walls - 0.4);
      }
      dust = mix(guess, known.x, known.y);
      // What it scatters: the light that comes to it from all round, a little bluer than it was.
      glow += dust * uStars * 0.42 * (0.7 * exp(-(r - 27.0) / 9.0) * vec3(0.72, 0.82, 1.0)) * rim;
    }
    vec3 hides = vec3(0.80, 1.03, 1.33) * dust;
    // The light of one step is dimmed by the dust in it as well: this is the exact sum for an even step.
    vec3 pass = exp(-hides * dt);
    light += through * glow * mix(vec3(dt), (1.0 - pass) / max(hides, 1e-5), step(1e-4, hides * dt));
    through *= pass;
    if (through.r < 0.004) break;
  }
  light = max(mix(vec3(dot(light, vec3(0.3, 0.59, 0.11))), light, within ? 1.15 : 1.4), 0.0); // as strong in colour as astronomers print it
  o = vec4(light * 0.022, 1.0);
}`;

export class Milky {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly noise: WebGLTexture;
  private readonly arms: WebGLTexture;
  private readonly none: WebGLTexture;
  private dust: WebGLTexture | null = null;

  constructor(gl: GL, noise: WebGLTexture) {
    this.gl = gl;
    this.noise = noise;
    this.arms = bytesTexture(gl, ARM_MAP.angles, ARM_MAP.radii, armMap());
    this.program = new Program(gl, SCREEN_VERTEX, MILKY);
    this.none = block(gl, 1, 1, new Uint8Array(1));
  }
  /** Takes the measured dust, and gives back its copy on the card for others to use. */
  setDust(bytes: Uint8Array): WebGLTexture {
    return (this.dust = block(this.gl, DUST.wide, DUST.high, bytes));
  }

  /** One sample into whatever is being drawn. `round` draws the whole sky unrolled, for checking against photographs. */
  paint(v: PointView, nudge: readonly [number, number], shake: number, pixelAngle: number, steps: number, round = false): void {
    const { gl } = this;
    const e = v.look.eye;
    this.program.use({
      uNoise: bind(gl, 0, this.noise, gl.TEXTURE_3D), uDust: bind(gl, 1, this.dust ?? this.none, gl.TEXTURE_3D), uArms: bind(gl, 2, this.arms), uKnown: this.dust === null ? 0 : 1,
      uEye: [e[0] / 1000, e[1] / 1000, e[2] / 1000], uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift,
      uNudge: nudge, uShake: shake, uPixelAngle: pixelAngle, uStars: 1, uSteps: steps, uRound: round ? 1 : 0,
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/** A block of single bytes, smooth in between. */
export function block(gl: GL, wide: number, high: number, bytes: Uint8Array): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, wide, wide, high, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_3D, name, value);
  return texture;
}
