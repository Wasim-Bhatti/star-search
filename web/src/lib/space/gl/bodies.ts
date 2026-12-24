// Study tier: SUPPORTING
//
// Draws a star or a world close up. Neither is a mesh of triangles: for each pixel we work out
// where the line of sight meets a perfect ball, so the edge is smooth at any size.
//
// Approach and trade-offs:
//   A star's look follows from numbers we have for it. Its colour is its temperature's. Its edge
//   is darker than its middle, more so for cool stars, because at the edge we see higher, cooler
//   gas (limb darkening). Its surface boils in cells: about a million small ones on the Sun, a
//   handful of giant ones on a red supergiant, because a cell is as wide as the gas is "tall"
//   (its scale height), and that grows as gravity falls. Hot stars have no boiling skin and stay
//   smooth. Dark spots are common on cool, small stars and rare on hot ones. The pattern itself
//   is ours: nobody has photographed the surface of any but a few dozen stars. The page labels
//   it "drawn from its numbers".
//   Worlds of the Solar System wear maps made from spacecraft photographs, lit from where the
//   Sun really is. For planets of other stars nobody has a picture. They get a look worked out
//   from their size and warmth, and the page calls it an artist's impression.
import type { Look } from "../camera";
import type { Vec3 } from "../frame";
import { bind, NOISE, plainTexture, Program, SCREEN_VERTEX, type GL } from "./kit";
import type { PointView } from "./points";

const BALL = `
in vec2 vUv; out vec4 o;
uniform vec3 uRight, uUp, uAhead; uniform vec2 uFocal, uShift;
uniform vec3 uCentre;           // from the eye to the middle, in radii of the ball
uniform mat3 uTurn;             // from space to the ball's own axes: pole along z
uniform float uPixelAngle;
vec3 ray; float miss; float edge; vec3 normal;
/** Sets the closest miss distance and, where the line meets the ball, the point it meets. */
bool meet() {
  vec2 p = (vUv * 2.0 - 1.0 - uShift) / uFocal;
  ray = normalize(uAhead + p.x * uRight + p.y * uUp);
  float along = dot(uCentre, ray);
  vec3 closest = ray * along - uCentre;     // why this way round: it keeps its digits when the ball is far off
  miss = length(closest);
  if (along <= 0.0 && dot(uCentre, uCentre) > 1.0) { miss = 1e6; return false; }
  edge = clamp((1.0 - miss) / max(uPixelAngle * length(uCentre), 1e-6) + 0.5, 0.0, 1.0);
  if (miss >= 1.0) { normal = closest / miss; return edge > 0.0; }
  normal = closest - ray * sqrt(1.0 - miss * miss);
  return true;
}`;
const STAR = `${BALL}
${NOISE}
uniform vec3 uColour; uniform float uHeat, uCells, uBoil, uSpots, uDark, uTime, uSeed, uCorona, uLight, uRagged;
void main() {
  bool hit = meet();
  vec3 c = vec3(0.0);
  if (hit) {
    vec3 n = uTurn * normal;
    float mu = max(0.0, -dot(normal, ray));
    // Granules: bright middles and dark lanes, at two sizes, slowly changing.
    vec3 q = n * uCells + uSeed;
    vec3 drift = vec3(0.0, 0.0, uTime * 0.18);
    float warp = fbm(q * 0.6 + drift, 2);
    float cells = 1.0 - ridges(q + warp * 1.4 + drift, 4) * 1.06;
    float small = fbm(q * 3.1 - drift * 1.7, 3);
    float boil = uBoil * (cells * 1.7 - 0.05 + small * 0.55);
    // Spots keep away from the poles and the equator, as the Sun's do.
    float belt = smoothstep(0.02, 0.25, abs(n.z)) * smoothstep(0.85, 0.5, abs(n.z));
    float blotch = fbm(n * mix(9.0, 2.6, smoothstep(0.15, 0.7, uSpots)) + uSeed * 3.0 + uTime * 0.01, 4);
    float spot = smoothstep(0.30 - uSpots * 0.34, 0.36 - uSpots * 0.30, blotch) * belt * step(0.001, uSpots);
    float faculae = smoothstep(0.12, 0.3, blotch) * (1.0 - spot) * pow(1.0 - mu, 1.5) * uSpots * 1.2;
    float heat = 1.0 + boil * 0.20 - spot * 0.38 + faculae * 0.12;
    float limb = 1.0 - uDark * (1.0 - mu) - uDark * 0.22 * (1.0 - mu) * (1.0 - mu);
    // Cooler gas is dimmer by the fourth power of its temperature, and redder.
    vec3 tint = pow(uColour, vec3(1.0, 1.35, 1.9) + (1.0 - heat * limb) * vec3(0.2, 1.3, 2.6));
    c = tint * pow(max(heat, 0.05), 4.0) * limb * uLight * edge;
  }
  // The faint outer gas: streamers held up by the magnetic field, fading fast with height.
  float h = max(miss - 1.0, 0.0);
  if (h < 14.0) {
    vec3 out3 = uTurn * normal;
    float beams = hit && miss < 1.0 ? 1.0 : 0.62 + 0.9 * fbm(vec3(out3 * 2.2 + uSeed) + vec3(0.0, 0.0, uTime * 0.03), 4) + 0.35 * fbm(out3 * 9.0 + uSeed, 3);
    float gas = uCorona * max(beams, 0.05) * (0.30 * exp(-h * 9.0) + 0.05 * exp(-h * 1.9) + 0.006 / (1.0 + h * h * 0.8));
    float loops = uCorona * uRagged * smoothstep(0.35, 0.62, fbm(out3 * 5.0 + uSeed * 2.0 + uTime * 0.02, 4) + 0.36 - h * 5.0) * exp(-h * 14.0) * step(1.0, miss);
    c += (uColour * gas + vec3(1.0, 0.33, 0.16) * loops * 0.7) * uLight * (hit ? 1.0 - edge : 1.0);
  }
  o = vec4(c, hit ? edge : 0.0);
}`;
/** What a world is made to look like. "map" has a photograph; the rest are worked out. */
export const LOOKS = ["map", "earth", "gas", "ice", "rock", "lava", "haze", "sea"] as const;
export type WorldLook = (typeof LOOKS)[number];
const WORLD = `${BALL}
${NOISE}
uniform sampler2D uMap, uMore; uniform int uLook; uniform vec3 uSun; uniform vec3 uSunColour; uniform vec3 uColourA, uColourB, uAir;
uniform float uSeed, uTime, uBands, uAirDepth, uAmbient, uLight; uniform vec2 uRings; uniform float uSquash;
vec2 onMap(vec3 n) { return vec2(atan(n.y, n.x) / 6.283185307 + 0.5, 0.5 - asin(clamp(n.z, -1.0, 1.0)) / 3.141592654); }
vec3 look(sampler2D m, vec3 n) {
  vec2 uv = onMap(n);
  float lod = log2(max(length(dFdx(n)), length(dFdy(n))) * float(textureSize(m, 0).x) / 6.283);
  return textureLod(m, uv, clamp(lod, 0.0, 8.0)).rgb;
}
vec3 linear(vec3 c) { return pow(c, vec3(2.2)); }
/** Saturn's rings by distance from its centre in planet radii: C, B, Cassini's gap, A with Encke's gap. */
float ring(float r) {
  float grain = 0.72 + 0.28 * noise4(vec3(r * 260.0, 3.3, 7.7)).x + 0.18 * (noise4(vec3(r * 60.0, 1.3, 2.7)).y - 0.5);
  float c = smoothstep(1.239, 1.25, r) * step(r, 1.527) * 0.16;
  float b = smoothstep(1.52, 1.535, r) * step(r, 1.951) * 0.92;
  float a = smoothstep(2.022, 2.028, r) * step(r, 2.269) * 0.62 * (1.0 - step(abs(r - 2.2166), 0.003));
  float gap = step(1.951, r) * step(r, 2.025) * 0.06;
  return (c + b + a + gap) * grain;
}
void main() {
  bool hit = meet();
  vec3 sun = uSun, c = vec3(0.0); float cover = 0.0;
  if (hit) {
    vec3 n = uTurn * normal;
    float day = dot(normal, sun), mu = max(0.0, -dot(normal, ray));
    float lit = max(0.0, day);
    vec3 base; vec3 extra = vec3(0.0);
    float soft = 0.0;
    if (uLook == 0) { base = linear(look(uMap, n)); lit = pow(lit, 0.8); }
    else if (uLook == 1) {
      base = linear(look(uMap, n));
      vec3 more = look(uMore, n);
      float cloud = linear(vec3(more.g)).r * 1.15, water = more.b;
      vec3 shine = reflect(ray, normal);
      extra += water * (1.0 - cloud) * pow(max(dot(shine, sun), 0.0), 90.0) * vec3(1.0, 0.86, 0.66) * 1.6 * step(0.0, day);
      base = mix(base, vec3(0.92), clamp(cloud, 0.0, 0.95));
      extra += linear(vec3(more.r)) * vec3(1.0, 0.72, 0.36) * smoothstep(0.02, -0.16, day) * 1.6 * (1.0 - 0.7 * cloud);
    } else if (uLook == 2) {
      float swirl = fbm(vec3(n.xy * 2.2, n.z * uBands) + uSeed + vec3(uTime * 0.01, 0.0, 0.0), 4);
      float band = noise4(vec3(uSeed, 1.7, n.z * uBands + swirl * 0.55)).x;
      float storm = smoothstep(0.80, 0.86, noise4(n * vec3(3.0, 3.0, 6.0) + uSeed * 2.0).z);
      base = mix(uColourA, uColourB, smoothstep(0.25, 0.75, band + swirl * 0.35)) * (0.86 + 0.28 * fbm(vec3(n.xy * 5.0, n.z * uBands * 3.0) + uSeed, 3));
      base = mix(base, uColourB * 1.2, storm * 0.5);
    } else if (uLook == 3) {
      float cracks = pow(ridges(n * 5.0 + uSeed, 5), 6.0);
      base = mix(uColourA, uColourB, smoothstep(-0.2, 0.35, fbm(n * 2.0 + uSeed, 5))) * (1.0 - 0.6 * cracks);
    } else if (uLook == 4 || uLook == 5) {
      float high = fbm(n * 2.3 + uSeed, 6);
      float pits = smoothstep(0.55, 0.95, ridges(n * 7.0 + uSeed, 4));
      base = mix(uColourA, uColourB, smoothstep(-0.25, 0.3, high)) * (0.72 + 0.5 * pits);
      float relief = fbm(n * 14.0 + uSeed, 4);
      lit *= 1.0 + 0.7 * relief;
      if (uLook == 5) { float melt = smoothstep(0.50, 0.72, ridges(n * 3.4 + uSeed, 5)); extra += melt * vec3(3.2, 0.75, 0.12) * (0.7 + 0.5 * relief); base *= 1.0 - 0.6 * melt; }
    } else if (uLook == 6) {
      base = mix(uColourA, uColourB, 0.5 + 0.7 * fbm(vec3(n.xy * 1.2, n.z * uBands) + uSeed, 4)); soft = 0.12;
    } else {
      float land = smoothstep(0.08, 0.13, fbm(n * 1.9 + uSeed, 6));
      float cloud = smoothstep(0.02, 0.45, fbm(n * vec3(2.6, 2.6, 4.0) + uSeed * 2.0 + uTime * 0.004, 6));
      base = mix(uColourA, uColourB, land);
      extra += (1.0 - land) * (1.0 - cloud) * pow(max(dot(reflect(ray, normal), sun), 0.0), 120.0) * 0.5 * uSunColour * step(0.0, day);
      base = mix(base, vec3(0.9), cloud * 0.85);
    }
    float shade = soft > 0.0 ? smoothstep(-soft, 1.0, day) : lit;
    // A ring's shadow on the ball.
    if (uRings.x > 0.5) {
      vec3 s = uTurn * sun;
      float t = -n.z / s.z;
      if (t > 0.0) shade *= 1.0 - 0.85 * min(1.0, ring(length((n + s * t).xy)) * 1.1);
      shade *= 0.55 + 0.45 * mu;
    }
    c = (base * (shade * uSunColour + uAmbient) + extra) * uLight;
    // Air: thicker where we look through it sideways, and lit where the Sun is up.
    float air = uAirDepth * pow(1.0 - mu, 3.4);
    c = mix(c, uAir * uSunColour * smoothstep(-0.25, 0.55, day) * uLight, clamp(air, 0.0, 0.95));
    vec3 dusk = vec3(1.0, 0.35, 0.12) * exp(-pow((day - 0.03) * 13.0, 2.0)) * uAirDepth * 0.13;
    c += dusk * uSunColour * uLight * (0.3 + 0.7 * pow(1.0 - mu, 1.5));
    cover = edge;
    c *= edge;
  }
  if (uAirDepth > 0.0 && miss >= 1.0 && miss < 1.2) {
    float h = (miss - 1.0) / 0.022;
    float day = dot(normal, sun);
    c += uAir * uSunColour * exp(-h) * smoothstep(-0.35, 0.5, day) * uAirDepth * 0.75 * uLight * (1.0 - edge);
  }
  if (uRings.x > 0.5) {
    vec3 eye = uTurn * -uCentre, d = uTurn * ray, s = uTurn * sun;
    float t = -eye.z / d.z;
    if (t > 0.0) {
      vec3 p = eye + d * t;
      float r = length(p.xy), thick = ring(r);
      // Behind the ball the ring is hidden; in front of it, it covers the ball.
      bool behind = hit && miss < 1.0 && t > dot(uCentre, ray);
      if (thick > 0.003 && !behind) {
        float along = dot(p, s);
        float shadow = along < 0.0 ? smoothstep(0.985, 1.01, length(p - s * along)) : 1.0;
        bool sameSide = s.z * eye.z > 0.0;
        vec3 ringColour = mix(vec3(0.62, 0.53, 0.42), vec3(0.86, 0.77, 0.63), smoothstep(1.3, 1.8, r)) * uLight * uSunColour;
        vec3 lightOnRing = ringColour * shadow * (sameSide ? 0.8 : 0.32 * (1.0 - thick) + 0.05);
        float a = clamp(thick, 0.0, 1.0);
        c = mix(c, lightOnRing, a);
        cover = max(cover, a);
      }
    }
  }
  o = vec4(c, cover);
}`;

export type StarLook = { colour: Vec3; cells: number; boil: number; spots: number; dark: number; seed: number; corona: number; ragged: number; light: number };
export type WorldStyle = {
  look: WorldLook; colourA: Vec3; colourB: Vec3; air: Vec3; airDepth: number; bands: number; seed: number; rings: boolean;
};
export type Ball = { /** From the eye to the middle, in light years. */ from: Vec3; radiusLy: number; /** Rows: the ball's own x, y and z (pole) in space. */ axes: readonly [Vec3, Vec3, Vec3] };

export class Bodies {
  private readonly gl: GL;
  private readonly star: Program;
  private readonly world: Program;
  private readonly noise: WebGLTexture;
  private readonly blank: WebGLTexture;

  constructor(gl: GL, noise: WebGLTexture) {
    this.gl = gl;
    this.noise = noise;
    this.star = new Program(gl, SCREEN_VERTEX, STAR);
    this.world = new Program(gl, SCREEN_VERTEX, WORLD);
    this.blank = plainTexture(gl, [90, 90, 90, 255]);
  }

  /** Only the part of the screen a ball can touch is worked on. False when it is out of sight. */
  private frame(v: PointView, b: Ball, reach: number, width: number, height: number): boolean {
    const { gl } = this;
    const [x, y, z] = b.from;
    const L: Look = v.look;
    const [sx, sy, sz] = [L.right, L.up, L.ahead].map((a) => a[0] * x + a[1] * y + a[2] * z);
    const r = b.radiusLy * reach;
    if (sz < -r) return false;
    let box: [number, number, number, number] = [0, 0, width, height];
    if (sz > r * 1.5) {
      const spread = r / Math.sqrt(Math.max(sz * sz - r * r, 1e-300));
      const [cx, cy] = [(((sx / sz) * v.focal[0] + v.shift[0]) * 0.5 + 0.5) * width, (((sy / sz) * v.focal[1] + v.shift[1]) * 0.5 + 0.5) * height];
      // 1.6: a ball off to the side is stretched by the flat screen.
      const [hx, hy] = [spread * v.focal[0] * 0.5 * width * 1.6 + 3, spread * v.focal[1] * 0.5 * height * 1.6 + 3];
      box = [Math.max(0, cx - hx), Math.max(0, cy - hy), Math.min(width, cx + hx), Math.min(height, cy + hy)];
      if (box[2] <= box[0] || box[3] <= box[1]) return false;
    }
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.floor(box[0]), Math.floor(box[1]), Math.ceil(box[2] - box[0]) + 1, Math.ceil(box[3] - box[1]) + 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }

  private done(): void {
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
    this.gl.disable(this.gl.SCISSOR_TEST);
    this.gl.blendFunc(this.gl.ONE, this.gl.ONE);
  }

  private common(v: PointView, b: Ball, pixelAngle: number) {
    const k = 1 / b.radiusLy;
    const [a, c, d] = b.axes;
    return {
      uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift, uPixelAngle: pixelAngle,
      uCentre: [b.from[0] * k, b.from[1] * k, b.from[2] * k],
      uTurn: [a[0], c[0], d[0], a[1], c[1], d[1], a[2], c[2], d[2]],
      uNoise: bind(this.gl, 0, this.noise, this.gl.TEXTURE_3D),
    };
  }

  drawStar(v: PointView, b: Ball, s: StarLook, time: number, pixelAngle: number, width: number, height: number): void {
    if (!this.frame(v, b, 15, width, height)) return;
    this.star.use({
      ...this.common(v, b, pixelAngle), uColour: s.colour, uCells: s.cells, uBoil: s.boil, uSpots: s.spots, uDark: s.dark,
      uTime: time, uSeed: s.seed, uCorona: s.corona, uRagged: s.ragged, uLight: s.light,
    });
    this.done();
  }

  /** `sun` is the direction to the world's star; `light` how bright its day side is drawn. */
  drawWorld(v: PointView, b: Ball, w: WorldStyle, maps: readonly [WebGLTexture | null, WebGLTexture | null], sun: Vec3, sunColour: Vec3, light: number, time: number, pixelAngle: number, width: number, height: number): void {
    if (!this.frame(v, b, w.rings ? 2.4 : 1.25, width, height)) return;
    this.world.use({
      ...this.common(v, b, pixelAngle), uMap: bind(this.gl, 1, maps[0] ?? this.blank), uMore: bind(this.gl, 2, maps[1] ?? this.blank),
      uLook: LOOKS.indexOf(w.look), uSun: sun, uSunColour: sunColour, uColourA: w.colourA, uColourB: w.colourB, uAir: w.air, uAirDepth: w.airDepth,
      uBands: w.bands, uSeed: w.seed, uTime: time, uAmbient: 0.004, uLight: light, uRings: [w.rings ? 1 : 0, 0],
    });
    this.done();
  }
}
