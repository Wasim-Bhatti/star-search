// Study tier: SUPPORTING
//
// The three things that surround you: Gaia's photograph-like map of the whole sky, the Milky
// Way seen as a solid body of light and dust, and the oldest light at the edge of everything.
//
// Approach and trade-offs:
//   Gaia's map is a picture taken from the Sun, so it is only right near the Sun. From 800 light
//   years out it gives way to a model of the Milky Way that can be seen from anywhere. The model
//   is worked out for each pixel by walking along the line of sight and adding up starlight while
//   dust takes some away (redder light passes through better, which is why the dust lanes are
//   brown). Its sizes are measured ones: the Sun 27,000 light years from the middle, a disc whose
//   light falls by a factor e every 8,500 light years, a bar half as long as our distance from
//   the centre and turned 28 degrees from us, and arms where radio telescopes traced them
//   (`arms.ts`). Its clumps are invented. Nobody has seen our galaxy from outside, and
//   the page says that this is a model wherever it shows it.
//   Walking costs time, so this one layer is drawn at a third of the resolution and smoothed.
import { ARM_MAP, armMap } from "../arms";
import { bind, bytesTexture, freeTarget, makeTarget, NOISE, Program, SCREEN_VERTEX, type GL, type Target } from "./kit";
import type { PointView } from "./points";

const RAY = `
in vec2 vUv; out vec4 o;
uniform vec3 uRight, uUp, uAhead; uniform vec2 uFocal, uShift; uniform float uShare;
vec3 lineOfSight() { vec2 p = (vUv * 2.0 - 1.0 - uShift) / uFocal; return normalize(uAhead + p.x * uRight + p.y * uUp); }`;
const SKY = `${RAY}
uniform sampler2D uSky;
void main() {
  vec3 d = lineOfSight();
  float l = atan(d.y, d.x) / 6.283185307179586, b = asin(clamp(d.z, -1.0, 1.0)) / 3.141592653589793;
  // why textureLod with a width worked out by hand: at the seam the card would guess wrongly and draw a line.
  float lod = log2(max(length(dFdx(d)), length(dFdy(d))) * float(textureSize(uSky, 0).x) / 6.283);
  vec3 c = textureLod(uSky, vec2(0.5 - l, 0.5 - b), max(lod, 0.0)).rgb;
  // The picture was stretched so that faint gas shows. This undoes most of that.
  float grey = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(vec3(grey), c, 0.62);
  c = pow(max(c - 0.2, 0.0) * 1.25, vec3(2.5));
  o = vec4(c * uShare, 1.0);
}`;
const OLDEST = `${RAY}
uniform sampler2D uMap; uniform vec3 uEyeShare; // where the eye is, in units of the shell's radius
vec3 heat(float t) {
  vec3 cold = vec3(0.02, 0.09, 0.34), middle = vec3(0.62, 0.58, 0.5), hot = vec3(0.86, 0.23, 0.05);
  return t < 0.5 ? mix(cold, middle, smoothstep(0.0, 1.0, t * 2.0)) : mix(middle, hot, smoothstep(0.0, 1.0, t * 2.0 - 1.0));
}
void main() {
  vec3 d = lineOfSight();
  float b = dot(uEyeShare, d), c = dot(uEyeShare, uEyeShare) - 1.0, h = b * b - c;
  if (h < 0.0) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float t = -b + sqrt(h);                    // the far wall: from outside we look into the bowl
  if (t < 0.0) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec3 p = uEyeShare + d * t;
  float l = atan(p.y, p.x) / 6.283185307179586, lat = asin(clamp(p.z, -1.0, 1.0)) / 3.141592653589793;
  float v = textureLod(uMap, vec2(0.5 - l, 0.5 - lat), 0.5).r;
  float edge = c > 0.0 ? 1.0 + 1.6 * pow(1.0 - abs(dot(p, d)), 3.0) : 1.0;
  o = vec4(heat(clamp((v - 0.5) * 1.25 + 0.5, 0.0, 1.0)) * uShare * edge, 1.0);
}`;
/** Light years: the Milky Way's measured sizes, used by the model below. */
export const MILKY_WAY = { sunToCentre: 26_996, discScale: 8_500, discHeight: 980, barHalf: 15_000, barAngleDeg: 28 } as const;
const GALAXY = `${RAY}
${NOISE}
uniform vec3 uFrom;  // the eye in thousands of light years, from the galaxy's middle, in its own axes
uniform vec3 uAxisX, uAxisY, uAxisZ; uniform sampler2D uArms;
void main() {
  vec3 w = lineOfSight();
  vec3 d = vec3(dot(w, uAxisX), dot(w, uAxisY), dot(w, uAxisZ));
  // Only a flat box round the disc holds anything: find where the line enters and leaves it.
  vec3 box = vec3(62.0, 62.0, 9.0);
  vec3 a = (-box - uFrom) / d, b = (box - uFrom) / d;
  vec3 lo = min(a, b), hi = max(a, b);
  float t0 = max(max(max(lo.x, lo.y), lo.z), 0.0), t1 = min(min(hi.x, hi.y), hi.z);
  if (t1 <= t0) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  const int STEPS = 56;
  vec3 light = vec3(0.0), through = vec3(1.0);
  float before = t0;
  float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) ;
  for (int i = 0; i < STEPS; i++) {
    // Short steps near the eye and long ones far off, when the eye is inside.
    float s = (float(i) + shake) / float(STEPS);
    float t = t0 + (t1 - t0) * (t0 > 0.0 ? s : s * s);
    float dt = t - before; before = t;
    vec3 p = uFrom + d * t;
    float r = length(p.xy), z = abs(p.z);
    if (r > 60.0) continue;
    float turn = atan(p.y, p.x);
    vec4 n = noise4(vec3(p.xy * 0.55, p.z * 1.5));
    float fine = fbm(vec3(p.xy * 1.7, p.z * 3.0), 3);
    // The arms wander a little (n), or they would look drawn with a compass.
    vec3 mapped = textureLod(uArms, vec2(turn / 6.283185307 + 0.004 * (n.x - 0.5), (r + 1.3 * (n.y - 0.5)) / 60.0), 0.0).rgb;
    float arm = mapped.r, lane = mapped.g;
    float disc = exp(-r / 8.5) * smoothstep(60.0, 44.0, r);
    float old = disc * exp(-z / 1.0) * 1.25;
    float young = disc * arm * exp(-z / 0.42) * max(0.0, 1.0 + 1.9 * fine) * 5.5;
    vec2 q = vec2(p.x * ${Math.cos((MILKY_WAY.barAngleDeg * Math.PI) / 180).toFixed(4)} - p.y * ${Math.sin((MILKY_WAY.barAngleDeg * Math.PI) / 180).toFixed(4)}, p.x * ${Math.sin((MILKY_WAY.barAngleDeg * Math.PI) / 180).toFixed(4)} + p.y * ${Math.cos((MILKY_WAY.barAngleDeg * Math.PI) / 180).toFixed(4)});
    float bar = length(vec3(q.x / 9.0, q.y / 3.6, p.z / 2.6));
    float bulge = exp(-bar * 2.6) * 4.6 + exp(-length(p) / 0.7) * 6.0;
    float dust = (lane * 1.3 + 0.28 * disc * 3.0) * exp(-z / 0.3) * exp(-r / 22.0) * smoothstep(1.5, 7.0, r) * max(0.0, 0.75 + 2.6 * fbm(vec3(p.xy * 0.9, p.z * 2.0) + 40.0, 3));
    float knots = young * smoothstep(0.62, 0.9, n.z) * 0.9;
    vec3 glow = old * 0.55 * vec3(1.0, 0.82, 0.62) + young * 1.35 * vec3(0.5, 0.7, 1.0) + knots * vec3(1.0, 0.32, 0.42) + bulge * vec3(1.0, 0.76, 0.5);
    light += through * glow * dt;
    through *= exp(-dust * dt * vec3(0.42, 0.62, 0.9));
  }
  o = vec4(light * 0.055 * uShare, 1.0);
}`;
const SPREAD = `
in vec2 vUv; out vec4 o; uniform sampler2D uFrom; uniform vec2 uStep;
void main() {
  vec3 c = vec3(0.0); float sum = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float w = (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); c += w * texture(uFrom, vUv + vec2(x, y) * uStep * 0.75).rgb; sum += w; }
  o = vec4(c / sum, 1.0);
}`;

export class Backdrop {
  private readonly gl: GL;
  private readonly sky: Program;
  private readonly oldest: Program;
  private readonly galaxy: Program;
  private readonly spread: Program;
  private readonly noise: WebGLTexture;
  private readonly arms: WebGLTexture;
  private small: Target | null = null;

  constructor(gl: GL, noise: WebGLTexture) {
    this.gl = gl;
    this.noise = noise;
    this.arms = bytesTexture(gl, ARM_MAP.angles, ARM_MAP.radii, armMap());
    this.sky = new Program(gl, SCREEN_VERTEX, SKY);
    this.oldest = new Program(gl, SCREEN_VERTEX, OLDEST);
    this.galaxy = new Program(gl, SCREEN_VERTEX, GALAXY);
    this.spread = new Program(gl, SCREEN_VERTEX, SPREAD);
  }

  private rays = (v: PointView) => ({ uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift });

  drawSky(v: PointView, picture: WebGLTexture, share: number): void {
    this.sky.use({ ...this.rays(v), uSky: bind(this.gl, 0, picture), uShare: share });
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  drawOldest(v: PointView, picture: WebGLTexture, radiusLy: number, share: number): void {
    const e = v.look.eye;
    this.oldest.use({ ...this.rays(v), uMap: bind(this.gl, 0, picture), uShare: share, uEyeShare: [e[0] / radiusLy, e[1] / radiusLy, e[2] / radiusLy] });
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  /** The Milky Way model. `into` is the picture being drawn; the model takes a detour through a small one. */
  drawGalaxy(v: PointView, into: Target, share: number, detail: number): void {
    const { gl } = this;
    const [w, h] = [Math.max(2, Math.round(into.width * detail)), Math.max(2, Math.round(into.height * detail))];
    if (this.small?.width !== w || this.small.height !== h) {
      freeTarget(gl, this.small);
      this.small = makeTarget(gl, w, h, true);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.small.frame);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    // The model's own axes: x from the middle towards the Sun, z to the north pole.
    const e = v.look.eye;
    this.galaxy.use({
      ...this.rays(v), uNoise: bind(gl, 0, this.noise, gl.TEXTURE_3D), uArms: bind(gl, 1, this.arms), uShare: share,
      uFrom: [(MILKY_WAY.sunToCentre - e[0]) / 1000, -e[1] / 1000, e[2] / 1000], uAxisX: [-1, 0, 0], uAxisY: [0, -1, 0], uAxisZ: [0, 0, 1],
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.frame);
    gl.viewport(0, 0, into.width, into.height);
    gl.enable(gl.BLEND);
    this.spread.use({ uFrom: bind(gl, 0, this.small.texture), uStep: [1 / w, 1 / h] });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
