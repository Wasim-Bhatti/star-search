// Study tier: SUPPORTING
//
// The cosmic web as a body: a glow where galaxies crowd, hollows where they are missing, and a hatched
// veil where nobody has looked.
//
// Approach and trade-offs:
//   Half a million points show where galaxies are, but not where they are missing: a void and a place no
//   telescope pointed at are the same black. Here each line of sight is walked through the measured
//   crowding (crowding.ts), so that the three can be told apart. The glow stands for a number, not for light: between
//   the galaxies there is gas and dark matter that follow them, and neither shines like this. The page
//   says so. The galaxies on top are real, one by one.
//   What lies much farther than the thing looked at would add up to a fog, so the glow thins out beyond about
//   twice that distance.
//   Asked to (`voids`), the hollows are filled with blue, as deep as they are empty.
//   Lengths here are in millions of light years.
import { BLOCK, CROWD, VOID, type Crowding } from "../crowding";
import { bind, NOISE, Program, SCREEN_VERTEX, type GL, type Target } from "./kit";
import { scaled } from "../camera";
import { length, minus, type Vec3 } from "../frame";
import { CUBES, UNIT } from "../galaxytiles";
import { inCubes } from "./crowd";
import { DOT, MOST_DRESSED, type Dressed, type PointView } from "./points";
import { Steady } from "./steady";

const CROWDING = `
uniform highp sampler3D uFine, uWide;
/** x: galaxies beside the usual number. y: how far to trust that. */
vec2 crowding(vec3 p) {
  vec3 a = abs(p) / ${(BLOCK.near / 1e6).toFixed(1)};
  float inside = smoothstep(0.98, 0.80, max(max(a.x, a.y), a.z));
  vec2 f = textureLod(uWide, p / ${((2 * BLOCK.far) / 1e6).toFixed(1)} + 0.5, 0.0).rg;
  if (inside > 0.0) {
    vec2 n = textureLod(uFine, p / ${((2 * BLOCK.near) / 1e6).toFixed(1)} + 0.5, 0.0).rg;
    float w = inside * smoothstep(0.2, 0.8, n.y);
    f = vec2(mix(f.x, n.x, max(w, step(f.y, 0.3) * step(0.01, inside))), max(f.y, w));
  }
  return vec2(${BLOCK.least.toFixed(6)} * pow(${(BLOCK.most / BLOCK.least).toFixed(1)}, f.x), smoothstep(0.35, 0.65, f.y));
}`;
const WEB = `
in vec2 vUv; out vec4 o;
${NOISE}
${CROWDING}
uniform vec3 uEye, uRight, uUp, uAhead; uniform vec2 uFocal, uShift, uNudge; uniform float uShake, uReach, uVoids; uniform vec4 uBall; uniform int uSteps;
void main() {
  vec2 q = (vUv * 2.0 - 1.0 + uNudge - uShift) / uFocal;
  vec3 d = normalize(uAhead + q.x * uRight + q.y * uUp);
  float mid = -dot(uEye, d), gap = dot(uEye, uEye) - mid * mid, R = 2640.0;
  if (gap > R * R) { o = vec4(0.0); return; }
  float half_ = sqrt(R * R - gap), t0 = max(mid - half_, 0.0), t1 = min(mid + half_, t0 + uReach * 6.0 + 60.0);
  if (t1 <= t0) { o = vec4(0.0); return; }
  float shake = fract(uShake + 52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 light = vec3(0.0); float through = 1.0, blind = 0.0, before = t0;
  float first = 0.05 * uReach + 2.0, reach = log(1.0 + (t1 - t0) / first);
  for (int i = 0; i < uSteps; i++) {
    float t = t0 + first * (exp((float(i) + shake) / float(uSteps) * reach) - 1.0), dt = (t - before) / uReach;
    before = t;
    vec3 p = uEye + d * t;
    vec2 c = crowding(p);
    float near = exp(-pow(t / (2.2 * uReach), 2.0));
    // Finer than the measured numbers there is only a gentle unevenness, or the glow would look like cotton wool.
    float rough = 0.7 + 0.6 * noise4(p * (9.0 / uReach) + 3.0).x;
    float crowd = smoothstep(1.2, ${(CROWD * 2.4).toFixed(2)}, c.x) * c.y * rough;
    float hollow = smoothstep(${VOID.toFixed(3)}, ${(VOID * 0.35).toFixed(3)}, c.x) * c.y;
    // The void that is looked at: blue where it is empty, clear where galaxies stand in it after all.
    float within = uBall.w <= 0.0 ? 0.0 : smoothstep(1.0, 0.45, length(p - uBall.xyz) / uBall.w) * (1.0 - smoothstep(0.5, 1.3, c.x) * c.y);
    hollow = max(hollow, within);
    float fill = max(uVoids, within);
    vec3 glow = mix(vec3(0.46, 0.30, 0.95), vec3(1.0, 0.62, 0.30), smoothstep(0.25, 0.9, crowd)) * crowd * 0.55;
    glow += vec3(0.06, 0.22, 0.62) * hollow * mix(fill, uVoids, step(uVoids, within) * 0.45) * 0.5;
    light += through * near * glow * dt;
    blind += through * near * (1.0 - c.y) * dt;
    through *= exp(-dt * (0.55 * crowd + fill * 0.9 * hollow));
  }
  // The veil: slanted lines fixed to the sky, so that it reads as a mark on the map and not as a thing out there.
  float turn = dot(d, normalize(vec3(0.62, 0.41, 0.67))) * 34.0, line = smoothstep(0.34, 0.10, abs(fract(turn) - 0.5));
  light += (1.0 - exp(-1.1 * blind)) * vec3(0.105, 0.100, 0.125) * (0.18 + 0.30 * line) * (0.36 + 0.7 * uVoids);
  o = vec4(light, 1.0);
}`;

/** Each galaxy in the colour of its surroundings: blue where it is alone, gold in a crowd, grey where nobody can say. As the background of a nearer view (`uPlain`) it keeps its own. */
const DRESS = `
${CROWDING}
uniform float uVoids, uDeep, uPlain; uniform vec4 uBall;
void dress(vec3 at, inout vec3 colour, inout float power) {
  vec2 c = crowding(at * 1e-6);
  float x = log(c.x) * 0.4343; // powers of ten: -0.5 is a void, 0 is usual, 1 a cluster
  vec3 tone = x < 0.15 ? mix(vec3(0.42, 0.60, 1.0), vec3(0.80, 0.66, 1.0), smoothstep(-0.7, 0.15, x)) : mix(vec3(0.80, 0.66, 1.0), vec3(1.0, 0.80, 0.52), smoothstep(0.15, 0.75, x));
  colour = mix(mix(vec3(0.72), mix(tone, vec3(0.92), 0.2), c.y), colour, uPlain);
  power *= mix(0.5, mix(0.22, ${MOST_DRESSED}, smoothstep(-0.55, 0.85, x)), c.y) * (1.0 - 0.5 * uVoids) * exp(-pow(length(at) * 1e-6 / uDeep, 2.0));
  // Round a void only its walls are shown, or the galaxies far behind it would seem to stand in it.
  if (uBall.w > 0.0) power *= exp(-pow(max(length(at * 1e-6 - uBall.xyz) / uBall.w - 1.0, 0.0) / 1.5, 2.0));
}`;

/** A void that is looked at. */
type Ball = { readonly at: Vec3; readonly radiusLy: number };
const inMillions = (b: Ball | null): number[] => (b === null ? [0, 0, 0, 0] : [...b.at, b.radiusLy].map((x) => x / 1e6));

export class Web {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly dots: Program;
  private readonly steady: Steady;
  private readonly noise: WebGLTexture;
  private readonly blocks: readonly [WebGLTexture, WebGLTexture];

  constructor(gl: GL, noise: WebGLTexture, c: Crowding) {
    this.gl = gl;
    this.noise = noise;
    this.program = new Program(gl, SCREEN_VERTEX, WEB);
    this.dots = new Program(gl, inCubes(CUBES, UNIT, DRESS), DOT);
    this.steady = new Steady(gl);
    const n = BLOCK.cubes;
    const send = (bytes: Uint8Array): WebGLTexture => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_3D, texture);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, n, n, n, 0, gl.RG, gl.UNSIGNED_BYTE, bytes);
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_3D, name, value);
      return texture;
    };
    this.blocks = [send(c.near), send(c.far)];
  }
  get busy(): boolean {
    return this.steady.busy;
  }
  rest(): void {
    this.steady.rest();
  }

  /** `reach` in light years is how far off the thing looked at is; `voids`, 0 to 1, fills the hollows with colour; `ball` is a void to fill whatever the rest does. */
  draw(v: PointView, into: Target, reach: number, share: number, voids: number, small: boolean, ball: Ball | null): void {
    const { gl } = this;
    const e = v.look.eye;
    const R = Math.max(reach / 1e6, 1);
    this.steady.draw(into, v, `${voids} ${ball?.at.join() ?? ""}`, Math.min(1, (small ? 560 : 900) / Math.max(into.width, into.height)), 0.45, reach * 0.4, share, (nudge, shake) => {
      this.program.use({
        uNoise: bind(gl, 0, this.noise, gl.TEXTURE_3D), ...this.maps(),
        uEye: [e[0] / 1e6, e[1] / 1e6, e[2] / 1e6], uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift, uNudge: nudge, uShake: shake,
        uReach: R, uVoids: voids, uBall: inMillions(ball), uSteps: small ? 36 : 52,
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }, { at: scaled(v.look.ahead, reach), up: v.look.ahead }); // what we look at stands still in the picture while we go round it, so the web there must too
  }
  private maps() {
    return { uFine: bind(this.gl, 1, this.blocks[0], this.gl.TEXTURE_3D), uWide: bind(this.gl, 2, this.blocks[1], this.gl.TEXTURE_3D) };
  }
  /** How much of its light a point keeps when dressed: the same sums as in DRESS, but for the soft edge of what is known. */
  left(at: Vec3, crowding: number | null, voids: number, deep = 1e12, ball: Ball | null = null): number {
    const x = Math.max(0, Math.min(1, (Math.log10(crowding ?? 1) + 0.55) / 1.4));
    const round = ball === null ? 0 : Math.max(length(minus(at, ball.at)) / ball.radiusLy - 1, 0) / 1.5;
    return (crowding === null ? 0.5 : 0.22 + (MOST_DRESSED - 0.22) * x * x * (3 - 2 * x)) * (1 - 0.5 * voids) * Math.exp(-((length(at) / deep) ** 2) - round * round);
  }
  /** For the points of the galaxies: each in the colour of its surroundings, or its own when `plain`. Those farther than about `deep` light years are left out: only near us did a survey see the whole sky. */
  dressed(voids: number, plain: boolean, deep = 1e12, ball: Ball | null = null): Dressed {
    return { program: this.dots, values: { ...this.maps(), uVoids: voids, uDeep: deep / 1e6, uPlain: plain ? 1 : 0, uBall: inMillions(ball) } };
  }
}
