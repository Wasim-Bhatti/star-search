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
//   it is from the reddening of 40 million stars (dust.ts), and within 4,000 light years Edenhofer and
//   others (2024) did so four times finer (finedust.ts). What is finer than the map at hand is added as
//   threads that change no average, and what is coarser is left as measured, but for a quarter at most.
//   Farther out nobody has such a map: there the dust and the young stars follow the arms that radio
//   telescopes traced (arms.ts), and the clumps are invented.
//   The stars' light is a smooth law, with measured sizes: a thin disc and a thick one (Juric and others
//   2008), and the bar. It stands for the stars too faint to be drawn one by one.
//   Dust also shines: it scatters the light that falls on it. That is why the space between bright places
//   is not black in deep pictures, and it is worked out here from the same two numbers.
//   The clumps and threads are worked out once (baked.ts) and only read here. A line of sight takes as many steps as
//   it needs: few straight up out of the disc, where all is behind you after 2,000 light years, and many along it.
//   Lengths are in thousands of light years, with the Sun in the middle and x towards the galaxy's.
import { ARM_MAP, armMap } from "../arms";
import { DUST } from "../dust";
import { FINE } from "../finedust";
import { MILKY_WAY } from "./backdrop";
import { bake, DISC_HALF, GRAIN, type Baked } from "./baked";
import { bind, block, bytesTexture, Program, SCREEN_VERTEX, type GL } from "./kit";
import type { PointView } from "./points";

const CENTRE = (MILKY_WAY.sunToCentre / 1000).toFixed(3);
const turn = (MILKY_WAY.barAngleDeg * Math.PI) / 180;
/** Half the measured box, in thousands of light years, and what one unit of its numbers means: optical depth a thousand light years, in green. */
const HALF = [DUST.across / 2, DUST.across / 2, DUST.tall / 2].map((x) => (x / 1000).toFixed(4)).join(", ");
/** From the box's edges to the middles of its outermost numbers. */
const TEXELS = `vec3(${[DUST.wide, DUST.wide, DUST.high].map((n) => ((n - 1) / n / 2).toFixed(6)).join(", ")})`;
const DEEP = (DUST.mostMagPerLy * 1000 * 0.921).toFixed(4);

/** The mean of the walls in the block of grain (baked.ts), and the logarithm of the mean of the small threads as they are used below; both summed over two million places. */
const [WALLS, THREADS_MEAN] = ["0.504", "0.235"];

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

/** The same dust in finer steps near the Sun (finedust.ts): x as in \`measured\`, y how much of it counts, for a look this many thousand light years wide. */
const FINER = `
uniform highp sampler3D uFine; uniform float uFiner;
vec2 sharper(vec3 p, float wide) {
  vec3 q = p / vec3(${FINE.half.map((x) => (x / 1000).toFixed(5)).join(", ")});
  // Both maps agree at the rim, but the threads we add do not, so the change is spread over the last tenth.
  float share = uFiner * (1.0 - smoothstep(0.9, 1.0, max(max(abs(q.x), abs(q.y)), abs(q.z)))) * (1.0 - smoothstep(0.02, 0.06, wide));
  if (share <= 0.0) return vec2(0.0);
  float v = textureLod(uFine, q * vec3(${[FINE.wide, FINE.wide, FINE.high].map((n) => ((n - 1) / n / 2).toFixed(6)).join(", ")}) + 0.5, 0.0).r;
  return vec2(v * v * ${(FINE.mostMagPerLy * 1000 * 0.921).toFixed(4)}, share);
}`;

const MILKY = `
in vec2 vUv; out vec4 o;
${DUSTY}
${FINER}
uniform vec3 uEye, uRight, uUp, uAhead; uniform vec2 uFocal, uShift, uNudge; uniform float uShake, uPixelAngle, uStars, uRound; uniform sampler2D uDisc; uniform highp sampler3D uGrain; uniform float uStep; uniform int uSteps;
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
  // From outside, a few go to the haze above and below, and the rest to the thin sheet that holds the gas: more when it is seen from its edge.
  float reach = log(1.0 + (t1 - t0) / 0.12);
  float s0 = (-0.55 - from.z) / d.z, s1 = (0.55 - from.z) / d.z, near = clamp(min(s0, s1), t0, t1), far = clamp(max(s0, s1), t0, t1);
  if (abs(d.z) < 1e-4) { near = t0; far = t1; }
  float sheet = clamp(10.0 + 5.0 * sqrt(far - near), 14.0, steps - 8.0);
  steps = within ? clamp(ceil(steps * reach / 6.2), 14.0, steps) : ceil(sheet) + 8.0;
  float aslant = within ? 0.6 : 0.0;
  for (int i = 0; i < int(steps); i++) {
    float s = float(i) + shake, t;
    if (within) t = 0.12 * (exp(s / steps * reach) - 1.0);
    else t = s < 4.0 ? mix(t0, near, s / 4.0) : s < steps - 4.0 ? mix(near, far, (s - 4.0) / (steps - 8.0)) : mix(far, t1, (s - steps + 4.0) / 4.0);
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
      vec3 kept = textureLod(uDisc, (g.xy + aslant * g.z * vec2(1.0, -0.7)) / ${2 * DISC_HALF}.0 + 0.5, log2(max(wide / uStep, 1.0))).rgb;
      kept *= kept * vec3(4.0, 8.0, 2.0);
      // Threads: clumps, and the walls between hollows. Two sizes of the same block, each gone where it is finer than a pixel.
      vec2 grain = vec2(0.0), large = vec2(0.0), small = vec2(0.0);
      if (wide < 0.5) {
        vec3 q = p * ${GRAIN.perKly.toFixed(3)};
        vec2 a = textureLod(uGrain, q, log2(max(wide * ${(GRAIN.perKly * GRAIN.size).toFixed(1)}, 1.0))).rg, b = textureLod(uGrain, q * 4.0 + 0.37, log2(max(wide * ${(4 * GRAIN.perKly * GRAIN.size).toFixed(1)}, 1.0))).rg;
        large = vec2(2.0 * a.x - 1.0, a.y - ${WALLS});
        small = vec2(2.0 * b.x - 1.0, b.y - ${WALLS});
        grain = large + 0.25 * small;
      }
      float finer = max(0.0, 1.0 + 1.6 * grain.x);
      float young = exp(-(r - 27.0) / 9.5) * smoothstep(54.0, 33.0, r) * smoothstep(8.0, 14.0, r) * exp(-z / 0.33);
      glow += young * (0.12 + 14.0 * kept.r * kept.r * finer * finer) * vec3(0.50, 0.69, 1.0);
      // Clouds lit from inside by newborn stars. Near the Sun the real ones are drawn on their own (models/clouds.ts).
      glow += young * kept.b * finer * (1.0 - 0.9 * known.y) * (1.0 - smoothstep(0.2, 0.7, wide * 2.1)) * 11.0 * vec3(1.0, 0.25, 0.36);
      // Dust: the map where there is one, with finer threads added, and the arms' inner edges elsewhere.
      float guess = 1.5 * exp(-(r - 27.0) / 13.0) * smoothstep(9.0, 14.0, r) * exp(-z / 0.32) * kept.g * finer + 3.0 * exp(-r / 2.0) * exp(-z / 0.15);
      // What the map could have shown, 60 light years and up, we change by a quarter at most. Below that the threads are free,
      // and are divided by their mean, so that the dust of any one cloud stays as much as was measured.
      float close = 1.0 - smoothstep(0.02, 0.12, wide);
      // Where the finer map is, threads of that size are measured, and only the smallest are left to us.
      vec2 sharp = sharper(p, wide);
      close *= 1.0 - 0.7 * sharp.y;
      known.x = mix(known.x, sharp.x, sharp.y) * exp((1.0 - sharp.y) * dot(large, vec2(0.2, 0.2)) + close * dot(small, vec2(2.6, 3.2)) - close * close * ${THREADS_MEAN});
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
  /** The finer map near the Sun, once it is here. */
  fine: WebGLTexture | null = null;
  private baked: Baked | null = null;
  private readonly across: number;

  /** `across`: how fine the picture of the clumps is, in pixels a side. */
  constructor(gl: GL, noise: WebGLTexture, across: number) {
    this.gl = gl;
    this.across = across;
    this.noise = noise;
    this.arms = bytesTexture(gl, ARM_MAP.angles, ARM_MAP.radii, armMap());
    this.program = new Program(gl, SCREEN_VERTEX, MILKY);
    this.none = block(gl, 1, 1, new Uint8Array(1));
  }
  /** Takes the measured dust, and gives back its copy on the card for others to use. */
  setDust(bytes: Uint8Array): WebGLTexture {
    return (this.dust = block(this.gl, DUST.wide, DUST.high, bytes));
  }

  /** Works out the clumps, if that has not been done. Call before the frame to draw into is set. */
  prepare(): void {
    this.baked ??= bake(this.gl, this.noise, this.arms, this.across);
  }

  /** One sample into whatever is being drawn. `round` draws the whole sky unrolled, for checking against photographs. */
  paint(v: PointView, nudge: readonly [number, number], shake: number, pixelAngle: number, steps: number, round = false): void {
    const { gl } = this;
    const { baked } = this;
    if (baked === null) return;
    const e = v.look.eye;
    this.program.use({
      uGrain: bind(gl, 0, baked.grain, gl.TEXTURE_3D), uDust: bind(gl, 1, this.dust ?? this.none, gl.TEXTURE_3D), uDisc: bind(gl, 2, baked.disc), uFine: bind(gl, 3, this.fine ?? this.none, gl.TEXTURE_3D), uFiner: this.fine === null ? 0 : 1, uStep: baked.step, uKnown: this.dust === null ? 0 : 1,
      uEye: [e[0] / 1000, e[1] / 1000, e[2] / 1000], uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift,
      uNudge: nudge, uShake: shake, uPixelAngle: pixelAngle, uStars: 1, uSteps: steps, uRound: round ? 1 : 0,
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
