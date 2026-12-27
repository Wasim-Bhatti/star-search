// Study tier: SUPPORTING
//
// Glowing gas that can be flown through: clouds lit by young stars, what exploded stars left, and the
// shells of dying ones, in GLSL.
//
// Approach and trade-offs:
//   For each pixel we walk along the line of sight in short steps and add up the light of the gas on the
//   way, less what the dust before it swallows. One density formula serves all four forms: a shell or a
//   hollow ball, squeezed at the waist or open at the ends, torn by noise. What differs is the texture:
//   lumps with bright rims towards the star, thin threads, or a cage of threads round a pale glow.
//   The colours are those of the gases' own light, as cameras record them: oxygen green-blue, hydrogen
//   red with a little blue, nitrogen and sulphur a deeper red at the outer edge. To the eye all but the
//   brightest clouds are grey, because at night our eyes see no colour. The page says so.
//   Forty steps are too few for a smooth picture, so each starts at a random depth and `Patient` adds up
//   several pictures once the view is still.
import type { Vec3 } from "../frame";
import type { Recipe } from "../models/clouds";
import { bind, NOISE, Program, SCREEN_VERTEX, type GL } from "./kit";

/** The cloud ends here, in radii. */
const EDGE = 1.18;

const GAS = `
in vec2 vUv; out vec4 o;
${NOISE}
uniform vec3 uFrom, uRight, uUp, uAhead; uniform vec2 uFocal, uShift, uNudge; uniform int uForm;
uniform float uGlare, uShake, uSeed, uShare, uPixelAngle, uSlim, uShell, uThick, uWaist, uOpen, uOxygen, uTorn, uStar;
vec3 seed;
/** Dust: thick clumps in the outer parts, a little drawn out away from the star, which burns off what is beside them, and dark lanes across. */
float dustAt(vec3 p, float r, float wide) {
  vec3 q = normalize(p) * pow(max(r, 0.02), 0.7) * 3.0;
  float clumps = smoothstep(0.06, 0.30, fbmFine(q + seed * 1.7, 5, wide * 3.0)) * smoothstep(0.25, 0.70, r);
  float lanes = smoothstep(0.80, 0.93, ridges(p * 1.25 + seed * 0.6, 4)) * smoothstep(0.12, 0.45, r);
  return max(clumps, lanes * 0.9);
}
/** What glows here: x the amount, y how far out it lies as the star's light sees it, z the dust, w the pale glow of a pulsar. */
vec4 gasAt(vec3 p, float wide) {
  vec3 q = p / vec3(uSlim, 1.0, 1.0);
  vec3 warp = noise4(q * 1.3 + seed).xyz * 2.0 - 1.0;
  q += warp * 0.16 * uTorn;
  float r = length(q), up = abs(q.z) / max(r, 1e-3);
  float lobe = mix(uWaist, 1.0, smoothstep(0.0, 0.85, up));
  float s = r / lobe;
  float ends = 1.0 - uOpen * smoothstep(0.55, 0.92, up);
  float d = (s - uShell) / uThick;
  float shell = exp(-d * d) * ends, rim = smoothstep(${EDGE.toFixed(2)}, 0.92, r);
  if (rim <= 0.0) return vec4(0.0);
  if (uForm == 0) {
    float broad = fbmFine(p * 1.35 + seed * 0.7, 3, wide), n = fbmFine(p * 2.8 + seed + warp * 0.5, 6, wide * 2.8);
    float e = s + 0.75 * broad + 0.30 * n;
    float body = smoothstep(uShell - 0.55, uShell - 0.08, e) * smoothstep(1.02, 0.52, e);
    float thin = clamp(exp(4.2 * n + 1.2 * broad) - 0.22, 0.0, 3.2);
    // Bright folds: sheets of gas seen edge-on, fine enough to show that the cloud is torn and not smoke.
    thin *= mix(0.45, 2.1, smoothstep(0.70, 0.95, ridges(p * 3.1 + seed * 1.3 + warp * 0.9, 6)));
    float dust = dustAt(p, s, wide);
    // The side of a dense clump that faces the star shines brightest: there its light eats into the gas.
    float face = clamp((dust - dustAt(p * (1.0 - 0.045 / max(s, 0.25)), s, wide)) * 2.4, 0.0, 1.0);
    float veil = 0.10 * smoothstep(1.1, 0.4, s);
    return vec4((body * thin * (1.0 - 0.8 * dust) + body * face * 1.7 + veil) * rim, e + 0.10, dust * smoothstep(1.12, 0.75, e) * rim, 0.0);
  }
  if (uForm == 3) {
    float n = fbmFine(p * 5.0 + seed, 5, wide * 5.0);
    // Knots with tails, blown away from the star, on the inner side of the shell.
    float rays = ridges(normalize(q) * 6.0 + seed, 4);
    float inner = exp(-pow((s - uShell * 0.52) / (uThick * 0.9), 2.0)) * 0.22 * ends;
    float halo = 0.045 * smoothstep(1.1, 0.7, r) * (0.5 + rays);
    float fill = 0.16 * smoothstep(uShell, 0.1, s);
    return vec4((shell * (0.65 + 0.9 * n + 0.75 * smoothstep(0.65, 0.95, rays)) + inner + halo + fill) * rim, s + 0.12 * n, 0.0, 0.0);
  }
  // Threads: thin sheets seen edge-on. Two sets, since oxygen and hydrogen shine at different depths of the shock.
  float a = ridges(q * 2.6 + seed + warp * 0.8, 5), b = ridges(q * 5.4 + seed * 2.0 + warp, 4);
  float threads = smoothstep(0.74, 0.97, a) * 1.6 + smoothstep(0.76, 0.98, b) * 0.7;
  float patchy = smoothstep(-0.32, 0.30, fbm(normalize(q) * 1.5 + seed * 3.0, 3));
  if (uForm == 1) return vec4(shell * (0.10 + threads) * mix(0.18, 1.25, patchy) * rim, a, 0.0, uStar * 0.10 * exp(-s * s * 7.0));
  float cage = smoothstep(0.30, 0.55, s) * smoothstep(1.08, 0.80, s);
  float fibres = fbmFine(q * vec3(4.0, 4.0, 9.0) + seed, 5, wide * 9.0);
  return vec4(cage * threads * 1.5 * rim, 0.62 + 0.5 * a, 0.0, smoothstep(0.92, 0.10, s) * (0.55 + 0.9 * fibres) * 0.9);
}
void main() {
  vec2 s = (vUv * 2.0 - 1.0 + uNudge - uShift) / uFocal;
  vec3 ray = normalize(uAhead + s.x * uRight + s.y * uUp);
  seed = vec3(uSeed * 31.0, uSeed * 17.0 + 3.0, uSeed * 23.0 + 7.0);
  float along = -dot(uFrom, ray), miss2 = dot(uFrom, uFrom) - along * along, h2 = ${(EDGE * EDGE).toFixed(4)} - miss2;
  o = vec4(0.0);
  if (h2 <= 0.0 || along + sqrt(h2) <= 0.0) return;
  float a = max(along - sqrt(h2), 0.0), b = along + sqrt(h2);
  const int STEPS = 40;
  float shake = fract(uShake + fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))));
  float dt = (b - a) / float(STEPS);
  vec3 light = vec3(0.0), through = vec3(1.0);
  // The star itself, behind whatever lies before it.
  float gap = sqrt(max(miss2, 0.0)) / max(uPixelAngle * max(along, 0.02), 1e-6);
  bool passed = along <= 0.0 || uStar <= 0.0;
  for (int i = 0; i < STEPS; i++) {
    float t = a + (float(i) + shake) * dt;
    if (!passed && t > along) { passed = true; light += through * vec3(0.72, 0.84, 1.0) * uStar * (2.2 * exp(-gap * gap / 2.4) + 0.10 * exp(-gap / 7.0)); }
    vec3 p = uFrom + ray * t;
    // The gas near the eye is left out little by little, or flying through it would be a flicker.
    float near = smoothstep(0.0, 0.10, t);
    vec4 g = gasAt(p, uPixelAngle * t);
    if (g.x + g.z + g.w <= 0.0) continue;
    float r = g.y;
    vec3 oxygen = vec3(0.09, 0.60, 0.52), hydrogen = vec3(1.0, 0.13, 0.19), sulphur = vec3(1.0, 0.22, 0.05), tone;
    if (uForm == 1) tone = uOxygen <= 0.0 ? mix(hydrogen, sulphur, 0.35) : mix(oxygen * 1.25, hydrogen, smoothstep(0.42, 0.62, noise4(p * 1.7 + seed).z + 0.25 * (r - 0.8)));
    else if (uForm == 2) tone = mix(vec3(1.0, 0.42, 0.14), mix(oxygen, vec3(1.0, 0.20, 0.10), 0.35), smoothstep(0.55, 0.75, noise4(p * 2.3 + seed).z));
    else {
      float cool = smoothstep(uOxygen - 0.20, uOxygen + 0.20, r);
      tone = mix(uForm == 3 ? mix(vec3(0.16, 0.38, 0.95), oxygen * 1.1, smoothstep(0.10, uOxygen * 0.75, r)) : mix(oxygen, hydrogen, 0.12), hydrogen, cool);
      tone = mix(tone, sulphur, smoothstep(0.78, 1.05, r) * 0.75);
    }
    vec3 glow = tone * g.x + vec3(0.42, 0.56, 1.0) * g.w;
    // Close to the star there is more light to be turned into colour.
    if (uForm == 0) glow *= 0.40 + 0.26 / (0.45 + 2.2 * dot(p, p));
    light += through * glow * near * dt * (uForm == 3 ? 0.95 : 1.55) * uGlare;
    through *= exp(-(vec3(1.0, 1.45, 2.0) * g.z * 6.5 + g.x * 0.28) * near * dt);
  }
  float hides = 1.0 - (through.r + through.g + through.b) / 3.0;
  o = vec4(light, hides) * uShare;
}`;

export type GasShot = {
  readonly recipe: Recipe; readonly seed: number; readonly radiusLy: number; readonly share: number;
  readonly from: Vec3; readonly right: Vec3; readonly up: Vec3; readonly ahead: Vec3;
  readonly focal: readonly [number, number]; readonly shift: readonly [number, number]; readonly pixelAngle: number;
};

export class Gas {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly noise: WebGLTexture;

  constructor(gl: GL, noise: WebGLTexture) {
    this.gl = gl;
    this.noise = noise;
    this.program = new Program(gl, SCREEN_VERTEX, GAS);
  }

  paint(s: GasShot, sample: number, width: number, height: number): void {
    const { gl } = this;
    const part = (k: number): number => (sample * k) % 1;
    const r = s.recipe;
    gl.blendFunc(gl.ONE, gl.ONE);
    this.program.use({
      uNoise: bind(gl, 0, this.noise, gl.TEXTURE_3D), uFrom: s.from, uRight: s.right, uUp: s.up, uAhead: s.ahead, uFocal: s.focal, uShift: s.shift, uPixelAngle: s.pixelAngle,
      uNudge: sample === 0 ? [0, 0] : [(2 * part(0.754878) - 1) / width, (2 * part(0.569841) - 1) / height], uShake: part(0.618034), uSeed: s.seed, uShare: s.share,
      // Inside there is light on every side and the eye narrows, so the darks stay dark.
      uGlare: 0.30 + 0.70 * Math.min(1, Math.max(0, (Math.hypot(...s.from) - 0.4) / 1.8)),
      uForm: r.form, uSlim: r.slim, uShell: r.shell, uThick: r.thick, uWaist: r.waist, uOpen: r.open, uOxygen: r.oxygen, uTorn: r.torn, uStar: r.star,
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
