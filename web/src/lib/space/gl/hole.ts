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
//   Not in here: spin, which real holes have, and which squashes the shadow a little and lets the
//   gas come nearer. A thin bright disc stands for a hole that feeds well, and a thick dim one for a
//   hole that starves, as ours does. The colours of the thin one are those of heat; the thick one
//   has the colours that the Event Horizon Telescope's pictures were given, since it shines in radio light.
import type { Vec3 } from "../frame";
import { bind, NOISE, Program, SCREEN_VERTEX, type GL } from "./kit";

/** How far out the bending is followed, in radii of the hole. */
export const HOLE_REACH = 42;
/** The pull on light at a place, times its distance: the one line of physics, here for the tests too. */
export const BEND = 1.5;

const HOLE = `
in vec2 vUv; out vec4 o;
${NOISE}
uniform vec3 uFrom, uRight, uUp, uAhead; uniform vec2 uFocal, uShift, uNudge; uniform float uShake, uFed, uTime, uSeed, uShare, uPixelAngle;
const float REACH = ${HOLE_REACH.toFixed(1)};
vec3 heat(float t) { return t < 1.0 ? mix(vec3(0.5, 0.06, 0.01), vec3(1.0, 0.46, 0.14), t) : t < 2.0 ? mix(vec3(1.0, 0.46, 0.14), vec3(1.0, 0.88, 0.74), t - 1.0) : mix(vec3(1.0, 0.88, 0.74), vec3(0.66, 0.80, 1.0), min(t - 2.0, 1.0)); }
/** Invented stars behind the hole, so that there is something to bend. */
vec3 sky(vec3 d) {
  vec3 sum = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    float cells = k == 0 ? 26.0 : 60.0;
    vec3 q = d * cells + uSeed * 50.0, i = floor(q);
    vec4 n = textureLod(uNoise, (i + 0.5) / 32.0, 0.0);
    vec3 at = normalize((i + 0.25 + 0.5 * n.xyz - uSeed * 50.0) / cells);
    float gap = distance(at, d), wide = max(uPixelAngle * 1.1, 0.0009);
    sum += step(0.86, n.w) * exp(-gap * gap / (wide * wide)) * mix(vec3(1.0, 0.72, 0.46), vec3(0.75, 0.85, 1.0), n.x) * (0.10 + 1.5 * n.y * n.y * n.y);
  }
  return sum + vec3(0.016, 0.011, 0.007) * (0.8 + 0.5 * fbm(d * 3.0 + uSeed, 3));
}
void main() {
  vec2 q = (vUv * 2.0 - 1.0 + uNudge - uShift) / uFocal;
  vec3 v = normalize(uAhead + q.x * uRight + q.y * uUp), p = uFrom;
  float along = -dot(p, v), miss2 = max(dot(p, p) - along * along, 0.0);
  if (miss2 > REACH * REACH || (along < 0.0 && dot(p, p) > REACH * REACH)) { o = vec4(0.0); return; }
  if (dot(p, p) > REACH * REACH) p += v * (along - sqrt(REACH * REACH - miss2));
  vec3 turn = cross(p, v); float h2 = dot(turn, turn);
  float thick = mix(0.42, 0.035, smoothstep(0.1, 0.45, uFed)), thin = 1.0 - smoothstep(0.1, 0.45, uFed);
  float inner = mix(3.0, 2.2, thin), outer = mix(17.0, 9.0, thin);
  vec3 light = vec3(0.0); float through = 1.0; bool fell = false;
  float shake = fract(uShake + fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))));
  for (int i = 0; i < 260; i++) {
    float r = length(p);
    if (r < 1.0) { fell = true; break; }
    if (r > REACH * 1.01 && dot(p, v) > 0.0) break;
    float flat_ = length(p.xy), tall = max(thick * flat_, 0.02);
    float dt = 0.09 * r * (i == 0 ? shake + 0.05 : 1.0);
    // Small steps near the hole, and near the disc so that none jumps over it.
    if (uFed > 0.0 && flat_ < outer * 1.1) dt = min(dt, max(0.45 * tall, 0.55 * abs(p.z)));
    dt = max(dt, 0.012);
    // Half a push, a step, half a push: this keeps the light's energy steady (leapfrog).
    v -= 0.5 * dt * ${BEND.toFixed(1)} * h2 * p / (r * r * r * r * r);
    p += v * dt;
    r = length(p);
    v -= 0.5 * dt * ${BEND.toFixed(1)} * h2 * p / (r * r * r * r * r);
    flat_ = length(p.xy);
    if (uFed > 0.0 && flat_ > inner * 0.85 && flat_ < outer && r > 1.02) {
      float up = p.z / max(thick * flat_, 0.02);
      float full = exp(-0.5 * up * up) * smoothstep(inner * 0.88, inner * 1.18, flat_) * smoothstep(outer, outer * 0.45, flat_);
      if (full > 0.004) {
        // Gas nearer in goes round faster, so clumps are drawn out into arcs.
        float speed = 0.7071 * pow(flat_, -1.5), a = atan(p.y, p.x) - uTime * speed * 2.0;
        float streak = 0.5 + 0.85 * fbm(mix(vec3(cos(a) * 2.2, sin(a) * 2.2, flat_ * 1.9 + uSeed * 20.0), vec3(cos(a), sin(a), 0.0) * flat_ * 0.7 + vec3(0.0, 0.0, p.z * 0.7 + uSeed * 20.0), thin), 5) + 0.35 * (1.0 - thin) * fbm(vec3(cos(a) * 0.9, sin(a) * 0.9, flat_ * 7.0), 3);
        float beta = sqrt(0.5 / max(flat_ - 1.0, 0.6));
        vec3 way = vec3(-p.y, p.x, 0.0) / flat_;
        // Doppler and the pull of the hole together: over 1 the light is bluer and stronger.
        float shift = sqrt(max(1.0 - 1.0 / flat_, 0.02)) * sqrt(1.0 - min(beta * beta, 0.9)) / (1.0 + beta * dot(way, normalize(v)));
        float warm = mix(3.4 * pow(inner / flat_, 0.75), 1.25, thin) * shift;
        float strong = full * max(streak, 0.03) * pow(shift, 3.0) * mix(pow(inner / flat_, 2.2) * 5.0, pow(inner / flat_, 2.6) * 0.62, thin);
        light += through * heat(warm) * strong * dt / max(tall, 0.05) * mix(1.0, 1.1, thin);
        through *= exp(-full * dt / max(tall, 0.05) * mix(1.5, 0.05, thin));
      }
    }
  }
  float miss = sqrt(miss2), edge = 1.0 - smoothstep(REACH * 0.5, REACH * 0.98, miss);
  if (!fell) light += through * sky(normalize(v)) * edge;
  o = vec4(light, edge) * uShare;
}`;

export type HoleShot = {
  readonly from: Vec3; readonly right: Vec3; readonly up: Vec3; readonly ahead: Vec3;
  readonly focal: readonly [number, number]; readonly shift: readonly [number, number]; readonly pixelAngle: number;
  readonly fed: number; readonly seed: number; readonly share: number;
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

  paint(h: HoleShot, time: number, sample: number, width: number, height: number): void {
    const part = (k: number): number => (sample * k) % 1;
    this.program.use({
      uNoise: bind(this.gl, 0, this.noise, this.gl.TEXTURE_3D), uFrom: h.from, uRight: h.right, uUp: h.up, uAhead: h.ahead, uFocal: h.focal, uShift: h.shift, uPixelAngle: h.pixelAngle,
      uNudge: sample === 0 ? [0, 0] : [(2 * part(0.754878) - 1) / width, (2 * part(0.569841) - 1) / height], uShake: part(0.618034), uFed: h.fed, uSeed: h.seed, uShare: h.share, uTime: time,
    });
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }
}
