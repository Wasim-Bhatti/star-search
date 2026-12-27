// Study tier: SUPPORTING
//
// A cloud that wears its photograph, in GLSL: each pixel's light shared out along its line of sight (models/worn.ts).
//
// Approach and trade-offs:
//   As in `gas.ts` we walk along the eye's ray in short steps and add up light. What glows at a place is the pixel of the
//   photograph that lies before it, times how much of that pixel's light sits at this depth. Those shares add up to one
//   along the line to the Earth, so from there the walk gives the photograph back, whatever the shares are.
//   That holds for an eye very far away. From close by the front of a cloud looks larger than its back, and the same star
//   cloud would be seen twice, side by side. So the body is pressed flat for an eye that stands on our side of the cloud, and swells
//   as the eye goes round it or into it (`flatness`). Pressed flat, the picture is as sharp as the photograph.
//   Finer than the photograph's own pixels there is only noise, which says "gas" and not what is really there.
import { UNFILMED } from "./post";
import type { Vec3 } from "../frame";
import { REACH } from "../models/turned";
import type { Build, Round } from "../models/worn";
import { bind, NOISE, Program, SCREEN_VERTEX, type GL } from "./kit";
import type { GasShot } from "./gas";

const WORN = `
in vec2 vUv; out vec4 o;
${NOISE}
uniform sampler2D uPhoto, uDepth, uTurned; uniform vec3 uAxis; uniform vec2 uMiddle; // uAxis: its way in the picture, and 1 where the cloud is round about it
uniform vec3 uFrom, uRight, uUp, uAhead, uSpot; uniform vec2 uFocal, uShift, uNudge;
uniform float uFlat, uFill, uThick, uRagged, uDeep, uTube, uShake, uSeed, uShare, uGlare, uPixelAngle, uStar;
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }${UNFILMED}
const float LEFT = 0.03, REACH = ${REACH.toFixed(1)};
/** Light of the skin r from the axis, and all that one sees looking through there. h is how far along the axis. */
vec2 turned(float h, float r) { return texture(uTurned, vec2(r, 0.5 * h + 0.5 * REACH) / REACH).rg; }
float gauss(float x) { return exp(-x * x) * 0.5641896; }
/** The light at p, with p.z already swollen back to the full depth. */
vec3 glow(vec3 p, float wide) {
  // Straight lines away from us would give the trick away to an eye at the side. So what lies deeper is shifted a little, and not at all while the body is pressed flat.
  p.xy += uFlat * uRagged * (0.16 * (noise4(vec3(p.xy * 1.7, p.z * 2.6) + uSeed * 5.0).xy - 0.5) + 0.07 * (noise4(vec3(p.xy * 5.0, p.z * 7.0) + uSeed * 3.0).xy - 0.5));
  vec2 at = vec2(0.5 + 0.5 * p.x, 0.5 - 0.5 * p.y);
  float skin = texture(uDepth, at).r * uDeep;
  vec4 n = noise4(vec3(p.xy * 3.1, uSeed * 31.0));
  float deep = mix(skin, max(skin, uTube * (0.75 + 0.5 * n.w)), smoothstep(0.05, 0.3, skin));
  // Faint light outside the outline fills some depth too, or it would lie in one plane, which is a bright line from the side.
  float rim = 1.0 - smoothstep(0.02, 0.25, skin);
  deep += 0.06 + 0.3 * rim;
  float high = p.z;
  // The body bends to and fro, or its front and its back would mirror each other from the side.
  p.z -= deep * uRagged * 0.8 * (noise4(vec3(p.xy * 1.3 + 9.0, uSeed * 17.0)).x - 0.5);
  bool outside = abs(p.z) > deep * (1.0 + 2.0 * uThick);
  vec3 seen = textureLod(uPhoto, at, max(0.0, log2(wide * 512.0))).rgb;
  // Round about an axis: how much light there is at this distance from it, over all that lies on this line towards the Earth.
  vec2 off = p.xy - uMiddle, side = vec2(-uAxis.y, uAxis.x), here = vec2(0.0);
  float h = dot(off, uAxis.xy), aside = dot(off, side), from = length(vec2(aside, high)), r = from, there = 0.0, uneven = uFlat * clamp(uRagged / 0.6, 0.15, 1.0);
  if (uAxis.z > 0.5) {
    there = turned(h, abs(aside)).g;
    // No cloud is quite round. Each side of it has the picture a little shifted, or every thread would become a hoop.
    vec3 place = vec3(h, aside, high);
    vec2 stray = uneven * (0.34 * (noise4(place * 1.5 + uSeed * 23.0).xy - 0.5) + 0.16 * (noise4(place * 4.3 + uSeed * 11.0).zw - 0.5));
    h += stray.x;
    r *= 1.0 + 1.2 * stray.y;
    here = turned(h, r);
  }
  if (here.r < 0.0008 && (outside || seen.r + seen.g + seen.b < 0.012)) return vec3(0.0);
  vec4 m = noise4(vec3(p.xy * 9.7, uSeed * 13.0 + 5.0));
  // How much of it lies on the near sheet, and where the two sheets hang. A smooth shell shines on both sides. A thread hangs on one,
  // or from the side each would be there twice, as in a mirror.
  float even = mix(0.4, 0.05, min(1.0, 2.0 * uRagged)), before = smoothstep(0.5 - even, 0.5 + even, mix(n.x, m.x, 0.5)), thick = uThick * deep + 0.012;
  float front = deep * (1.0 - uRagged * (0.75 * n.y + 0.45 * m.y)), back = -deep * (1.0 - uRagged * (0.75 * n.z + 0.45 * m.z));
  float sheets = (before * gauss((p.z - front) / thick) + (1.0 - before) * gauss((p.z - back) / thick)) / thick;
  float body = smoothstep(deep, deep * 0.3, abs(p.z)) / (1.3 * deep);
  // Lumps along the line, or what fills the body would be drawn out into straight threads.
  float lumps = fbmFine(vec3(p.xy * 4.0, p.z * 5.0) + uSeed * 7.0, 4, wide * 5.0);
  body *= mix(1.0, max(0.0, 1.0 + 2.2 * lumps), uFlat);
  // Closer than the photograph can show.
  float close = 1.0 - smoothstep(0.5, 1.5, wide * 512.0);
  float finer = close > 0.0 ? max(0.0, 1.0 + close * 1.4 * fbmFine(p * 70.0 + uSeed, 5, wide * 70.0)) : 1.0;
  float cushion = outside ? 0.0 : mix(sheets, body, max(uFill, rim));
  vec3 own = unfilmed(linear(seen));
  if (uAxis.z < 0.5) return own * cushion * finer;
  float round_ = here.r * max(0.0, 1.0 + 3.0 * uneven * lumps);
  // Seen from another side the picture itself is turned round the axis, or each of its pixels would be drawn out into a bar.
  vec2 foot = uMiddle + h * uAxis.xy;
  float turn = (uFlat - 0.02) / 0.98, level = max(0.0, log2(wide * 512.0));
  vec3 left = textureLod(uPhoto, vec2(0.5, 0.5) + vec2(0.5, -0.5) * (foot - side * r), level).rgb, right = textureLod(uPhoto, vec2(0.5, 0.5) + vec2(0.5, -0.5) * (foot + side * r), level).rgb;
  vec3 spun = unfilmed(linear(mix(left, right, 0.5 + 0.5 * aside / max(from, 1e-4))));
  // Light that no round body accounts for stays in the cushion.
  return (round_ * mix(own / (there + LEFT), spun / (here.g + LEFT), turn) + own * cushion * LEFT / (there + LEFT)) * finer;
}
void main() {
  vec2 s = (vUv * 2.0 - 1.0 + uNudge - uShift) / uFocal;
  vec3 ray = normalize(uAhead + s.x * uRight + s.y * uUp);
  o = vec4(0.0);
  // The flat box that holds the pressed body.
  vec3 size = vec3(1.0, 1.0, max((max(uDeep, 1.25 * uTube) + 0.06) * (1.0 + 2.0 * uThick + 0.4 * uRagged), 1.1 * uAxis.z) * uFlat);
  vec3 inv = 1.0 / (ray + vec3(equal(ray, vec3(0.0))) * 1e-6), t0 = (-size - uFrom) * inv, t1 = (size - uFrom) * inv;
  vec3 lo = min(t0, t1), hi = max(t0, t1);
  float a = max(max(lo.x, lo.y), max(lo.z, 0.0)), b = min(hi.x, min(hi.y, hi.z));
  vec3 light = vec3(0.0);
  if (b > a) {
    const int STEPS = 48;
    float shake = fract(uShake + fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))));
    float dt = (b - a) / float(STEPS);
    for (int i = 0; i < STEPS; i++) {
      float t = a + (float(i) + shake) * dt;
      vec3 p = uFrom + ray * t;
      light += uGlare * glow(vec3(p.xy, p.z / uFlat), uPixelAngle * t) * smoothstep(0.0, 0.12, t) * dt;
    }
    light /= uFlat;
  }
  // The star that lights it, which was painted out of the photograph.
  vec3 to = uSpot - uFrom;
  float along = dot(to, ray), gap = length(to - ray * along) / max(uPixelAngle * along, 1e-6);
  if (along > 0.0 && uStar > 0.0) light += vec3(0.72, 0.84, 1.0) * uStar * (2.2 * exp(-gap * gap / 2.4) + 0.10 * exp(-gap / 7.0));
  o = vec4(light, 0.0) * uShare;
}`;

const smooth = (x: number, a: number, b: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How deep the body is drawn, 0.02 (pressed flat) to 1: `from` is the eye along the cloud's axes, the third towards the Earth, in half widths of the picture. */
export const flatness = (from: Vec3): number => {
  const far = Math.hypot(...from), aside = Math.hypot(from[0], from[1]) / Math.max(far, 1e-9);
  return Math.max(0.02, 1 - (1 - smooth(aside, 0.05, 0.55)) * smooth(far, 1.1, 2.4));
};

export type WornShot = GasShot & { readonly worn: { readonly texture: WebGLTexture; readonly depth: WebGLTexture; readonly build: Build; readonly round: Round | null } };

export class Worn {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly noise: WebGLTexture;
  constructor(gl: GL, noise: WebGLTexture) {
    this.gl = gl;
    this.noise = noise;
    this.program = new Program(gl, SCREEN_VERTEX, WORN);
  }
  paint(s: WornShot, sample: number, width: number, height: number): void {
    const { gl } = this, { build, texture, depth, round } = s.worn;
    const part = (k: number): number => (sample * k) % 1;
    gl.blendFunc(gl.ONE, gl.ONE);
    this.program.use({
      uNoise: bind(gl, 0, this.noise, gl.TEXTURE_3D), uPhoto: bind(gl, 1, texture), uDepth: bind(gl, 2, depth), uTurned: bind(gl, 3, round?.map ?? depth), uMiddle: round?.turn.middle ?? [0, 0],
      uAxis: round === null ? [1, 0, 0] : [Math.cos(round.turn.angle), Math.sin(round.turn.angle), 1], uFrom: s.from, uRight: s.right, uUp: s.up, uAhead: s.ahead, uFocal: s.focal, uShift: s.shift, uPixelAngle: s.pixelAngle,
      uNudge: sample === 0 ? [0, 0] : [(2 * part(0.754878) - 1) / width, (2 * part(0.569841) - 1) / height], uShake: part(0.618034), uSeed: s.seed, uShare: s.share,
      // Inside there is light on every side and the eye narrows, as in gas.ts.
      uGlare: 0.4 + 0.6 * smooth(Math.hypot(...s.from), 0.4, 2.2), uSpot: [0, 0, 0], uStar: s.recipe.star,
      uFlat: flatness(s.from), uFill: build.fill, uThick: build.thick, uRagged: build.ragged, uDeep: build.deep, uTube: build.tube,
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
