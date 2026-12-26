// Study tier: SUPPORTING
//
// Two pictures of the whole sky: Gaia's, as it looks from the Sun, and the oldest light, at the edge of
// everything.
//
// Approach and trade-offs:
//   Gaia's map is a picture taken from the Sun, so it is only right near the Sun. A few dozen light years
//   out it begins to give way to the galaxy as a body (gl/milky.ts), which is right from anywhere but has
//   less detail. The oldest light is the same from everywhere; from outside its shell you look into a bowl.
import { bind, Program, SCREEN_VERTEX, type GL } from "./kit";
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
/** Light years: the Milky Way's measured sizes, used by its model (gl/milky.ts). */
export const MILKY_WAY = { sunToCentre: 26_996, discScale: 8_500, discHeight: 980, barHalf: 15_000, barAngleDeg: 28 } as const;

export class Backdrop {
  private readonly gl: GL;
  private readonly sky: Program;
  private readonly oldest: Program;

  constructor(gl: GL) {
    this.gl = gl;
    this.sky = new Program(gl, SCREEN_VERTEX, SKY);
    this.oldest = new Program(gl, SCREEN_VERTEX, OLDEST);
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
}
