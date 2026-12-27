// Study tier: SUPPORTING
//
// Any galaxy as a solid body of stars, gas and dust, which holds up at every distance: from outside,
// from inside its disc, and down to its middle.
//
// Approach and trade-offs:
//   A photograph has only as much detail as it was taken with, so close up it turns to a blur. Here
//   a galaxy is a recipe (models/recipe.ts), and each pixel is worked out by walking along the line
//   of sight, adding light and taking away what dust hides. Finer clumps are added as you come
//   closer, each only while it is wider than a pixel, so there is always something to see.
//   The ball of old stars in the middle needs no walking: the light of a Plummer ball along any line
//   has a formula. Eight of them inside each other, each a third as wide, make the steep rise
//   towards the middle that real galaxies have.
//   The arms are logarithmic spirals: they cross every circle at the same angle, as most real ones
//   nearly do. Clumps are looked up in coordinates that wind with the arms, so they are drawn out
//   along them, as turning draws out real gas.
//   Eight famous galaxies keep their own photograph for everything as big as its pixels, and take
//   from the model only what is finer. So the large shapes there are real.
//   Single stars are points. Far off, they are a fair sample of the disc. Close in, space is cut
//   into cubes round the eye, in several sizes at once, with at most one star in each: few big cubes for the
//   rare bright stars, many small ones for the common faint ones. As you move in, smaller cubes
//   take over, so there are always new stars ahead, at no cost in memory. All of them are invented;
//   nobody has a list of the stars in another galaxy but for the brightest of the nearest few.
import type { Vec3 } from "../frame";
import { ALONG, CLOSEST_AT, CUBE_GAIN, SAMPLE, sampleShare, saltOf, sizesAt, type Cube } from "../models/invented";
import type { GalaxyRecipe } from "../models/recipe";
import { bind, NOISE, Program, SCREEN_VERTEX, type GL } from "./kit";

/** Where the arms run; used by the gas and by the stars alike, or they would come apart. */
const SHAPE = `
uniform float uArms, uWind, uBar, uBroken, uSeed, uBulgeWide, uCore, uThick, uForm, uBent; uniform vec3 uFrom; uniform vec3 uTint;
/** A neighbour has pulled at it: the farther out, the more it lies to one side. */
vec2 pulled(vec2 p) { return p - uBent * 0.2 * dot(p, p) * vec2(cos(uSeed * 17.0), sin(uSeed * 17.0)); }
/** How strong the arms are at a place in the plane: x the arm, y the dust lane on its inner edge. */
vec2 armsAt(vec2 p, float wander) {
  if (uArms < 0.5) return vec2(0.55, 0.3);
  float r = length(p), u = atan(p.y, p.x) - log(max(r, 0.01)) * uWind + uSeed * 6.28 + wander;
  float sharp = mix(3.2, 1.3, uBroken);
  float start = uBar > 0.0 ? uBar * 0.9 : uBulgeWide * 1.2;
  float on = smoothstep(start * 0.7, start * 1.35, r);
  return vec2(pow(0.5 + 0.5 * cos(uArms * u), sharp), pow(0.5 + 0.5 * cos(uArms * u + 0.95), 5.0)) * on;
}`;

const LIGHT = `
in vec2 vUv; out vec4 o;
${NOISE}
${SHAPE}
uniform vec3 uRight, uUp, uAhead, uEast, uTop; uniform vec2 uFocal, uShift, uNudge; uniform float uPixelAngle, uShare, uShake, uBulge, uFlat, uDust, uGas, uOwn, uOwnWide, uOwnPixels, uTilt; uniform vec4 uOwnPart;
uniform sampler2D uFamous;
float upTo(float t, float A) { return t * (3.0 * A + 2.0 * t * t) / (3.0 * A * A * pow(A + t * t, 1.5)); }
/** The middle's light between two places on the line. */
float ball(vec3 d, float from, float to) {
  vec3 squash = vec3(1.0, 1.0, 1.0 / uFlat), e = uFrom * squash, w = d * squash;
  float k = length(w); w /= k;
  float along = dot(e, w), miss = max(dot(e, e) - along * along, 0.0), sum = 0.0, a = uBulgeWide, share = 0.62;
  float t0 = from * k + along, t1 = min(to * k, 40.0) + along;
  for (int i = 0; i < 8; i++) {
    float A = miss + a * a;
    sum += share * a * a * max(upTo(t1, A) - upTo(t0, A), 0.0);
    a *= 0.32; share *= uCore;
  }
  return sum / k;
}
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 photo(vec3 p, float wide) {
  vec2 at = vec2(-dot(p, uEast), -dot(p, uTop)) / uOwnWide;
  if (dot(at, at) >= 0.98) return vec3(0.0);
  return linear(textureLod(uFamous, uOwnPart.xy + (0.5 + at * 0.49) * uOwnPart.zw, max(0.0, log2(wide / uOwnWide * uOwnPixels * 0.49))).rgb) * smoothstep(0.98, 0.7, dot(at, at));
}
/** What is finer than the photograph's pixels, made up: uneven gas, dark threads of dust, and clusters of new stars where the photograph is blue. */
vec3 finer(vec3 c, vec3 p, float wide) {
  float f = uOwnPixels / uOwnWide * 0.12; // four of its pixels to a clump
  wide *= f;
  if (wide > 0.7) return c;
  vec3 q = vec3(p.xy, p.z * 1.6) * f + uSeed;
  q += (noise4(q * 0.37).xyz - 0.5) * 0.9; // or the clumps would all be round
  float seen = 1.0 - smoothstep(0.25, 0.7, wide), light = dot(c, vec3(0.3, 0.6, 0.1)) + 1e-5;
  float thread = ridges(q * 0.8, 3) / 0.875, blue = smoothstep(-0.05, 0.35, (c.b - c.r) / light);
  float knot = smoothstep(0.66, 0.84, noise4(q * 2.1).z) * (1.0 - smoothstep(0.12, 0.35, wide));
  vec3 left = mix(vec3(1.0), vec3(0.62, 0.50, 0.40), seen * smoothstep(0.72, 0.95, thread) * (1.0 - 0.5 * blue));
  return c * max(0.0, 1.0 + 1.3 * fbmFine(q, 6, wide)) * left + light * knot * blue * vec3(1.6, 2.4, 4.2);
}
void main() {
  vec2 q = (vUv * 2.0 - 1.0 + uNudge - uShift) / uFocal;
  vec3 d = normalize(uAhead + q.x * uRight + q.y * uUp);
  // Nothing outside this ball is bright enough to see.
  float mid = -dot(uFrom, d), gap = dot(uFrom, uFrom) - mid * mid, R = 1.45;
  if (gap > R * R) { o = vec4(0.0); return; }
  float half_ = sqrt(R * R - gap), t0 = max(mid - half_, 0.0), t1 = mid + half_;
  if (t1 <= 0.0) { o = vec4(0.0); return; }
  if (uOwn > 0.5) { // a flat picture that faces our home
    vec3 home = cross(uEast, uTop);
    float t = -dot(uFrom, home) / dot(d, home);
    o = vec4(t > 0.0 ? photo(uFrom + d * t, uPixelAngle * t) * 0.95 * uShare : vec3(0.0), 0.0);
    return;
  }
  vec3 old = vec3(1.0, 0.66, 0.36);
  if (uForm < 0.5) { // round: nothing but old stars
    o = vec4(ball(d, 0.0, 1e3) * smoothstep(R * R, 0.5, gap) * mix(old, vec3(1.0, 0.8, 0.58), 0.3) * 0.42 * uShare, 0.0);
    return;
  }
  vec3 light = vec3(0.0), through = vec3(1.0);
  // A photograph's light keeps to the disc. A model has old stars far above it.
  float H = uThick * (uOwn >= 0.0 ? 3.2 : 6.0), dusty = 0.0, dustAt = 0.0;
  // The part of the line inside the flat box that holds the disc.
  float a = (-H - uFrom.z) / d.z, b = (H - uFrom.z) / d.z;
  if (abs(d.z) < 1e-5) { a = -1e3; b = 1e3; }
  float s0 = max(t0, min(a, b)), s1 = min(t1, max(a, b));
  if (s1 > s0) {
    // One sample in each of so many equal parts of the walk, at a place in its part that differs from pixel to pixel and from
    // picture to picture. The parts are short where the gas is: near the eye when it is in the disc, and else round the middle
    // of the disc. Each sample counts for the length its part has there (the slope of t), so the mean over many pictures is
    // the true sum, however few samples each takes.
    bool within = s0 < 1e-4;
    float crossing = abs(d.z) < 1e-5 ? -1.0 : -uFrom.z / d.z, wholeWay = s1 - s0;
    bool across = !within && crossing > s0 && crossing < s1;
    int steps = across ? (uOwn >= 0.0 ? 12 : 16) : (uOwn >= 0.0 ? 18 : 22);
    float jitter = fract(uShake + fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))));
    for (int i = 0; i < steps; i++) {
      float s = (float(i) + jitter) / float(steps), t, dt;
      if (across) {
        float x = 2.0 * s - 1.0, side = x < 0.0 ? crossing - s0 : s1 - crossing;
        t = crossing + side * x * (0.25 + 0.75 * x * x);
        dt = 2.0 * side * (0.25 + 2.25 * x * x) / float(steps);
      } else {
        t = s0 + wholeWay * (within ? s * s * s : s);
        dt = wholeWay * (within ? 3.0 * s * s : 1.0) / float(steps);
      }
      vec3 p = uFrom + d * t;
      float edge = uBent > 0.0 ? smoothstep(1.42, 0.95, length(p.xy)) : 1.0; // where the walk ends, whatever is pulled out to there
      if (uOwn < 0.0) p.xy = pulled(p.xy);
      float r = length(p.xy), z = abs(p.z);
      if (r > 1.42) continue;
      if (z > uThick * 2.2 && uOwn < 0.0) { // above the gas there are only old stars, and they are smooth
        light += through * old * vec3(1.0, 1.06, 1.18) * exp(-r / 0.30) * smoothstep(1.42, 0.95, r) * edge * exp(-z / uThick) / uThick * 0.13 * (1.0 - uBulge * 0.6) * dt;
        continue;
      }
      float wide = max(uPixelAngle * t, within ? dt * 0.05 : 0.0);
      vec3 shown = vec3(0.0);
      // Its own photograph spread through the disc, with only what is finer than its pixels added.
      if (uOwn >= 0.0) shown = finer(photo(p, wide), p, wide) * exp(-z / (uThick * 0.6)) / (1.2 * uThick) * uTilt * 0.95;
      bool clear = z > uThick * 1.3; // too high for dust
      if (uOwn >= 0.0 && clear) {
        light += through * shown * dt;
        continue;
      }
      vec4 n = noise4(vec3(p.xy * 2.6, uSeed * 31.0));
      float wander = (n.x - 0.5) * mix(0.5, 1.5, uBroken) + (n.y - 0.5) * 0.25;
      vec2 arm = armsAt(p.xy, wander);
      // Clumps in coordinates that wind with the arms.
      float u = atan(p.y, p.x) - log(max(r, 0.01)) * uWind;
      vec3 wound = vec3(cos(u) * 5.0, sin(u) * 5.0, log(max(r, 0.01)) * 3.6 + uSeed * 9.0);
      float feather = fbmFine(uArms > 0.5 ? wound : vec3(p.xy * 4.0, uSeed * 9.0), 4, wide * (uArms > 0.5 ? 6.0 / max(r, 0.05) : 4.0));
      float fine = fbmFine(vec3(p.xy, p.z * 1.6) * 15.0 + uSeed * 5.0, 8, wide * 15.0);
      float strength = mix(arm.x, smoothstep(-0.12, 0.42, feather) * (0.35 + 0.65 * arm.x), uBroken * 0.8);
      float off = uForm > 1.5 ? length(p.xy - 0.18 * vec2(cos(uSeed * 40.0), sin(uSeed * 40.0))) : r;
      float fall = exp(-off / 0.30) * smoothstep(1.42, 0.95, r) * edge;
      float core = uBar > 0.0 ? smoothstep(uBar * 0.55, uBar * 1.2, r) : smoothstep(uBulgeWide * 0.5, uBulgeWide * 2.4, r);
      float clump = max(0.0, 0.62 + 1.25 * fine + 0.7 * feather);
      float sheet = exp(-z / (uThick * 0.4)) / uThick;
      vec3 glow = shown;
      if (uOwn < 0.0) {
        float dim = 1.0 - uBulge * 0.6;
        glow = old * vec3(1.0, 1.06, 1.18) * fall * exp(-z / uThick) / uThick * 0.15 * dim * (0.6 + 0.5 * strength);
        glow += vec3(0.30, 0.52, 1.0) * fall * sheet * strength * clump * clump * core * uGas * 0.95;
        // Clouds lit from inside by newborn stars, pink with hydrogen's light.
        float knot = smoothstep(0.60, 0.86, noise4(vec3(p.xy * 34.0, uSeed * 7.0)).z) * smoothstep(0.35, 0.8, strength) * (1.0 - smoothstep(0.2, 0.6, wide * 34.0));
        glow += vec3(1.0, 0.24, 0.36) * knot * max(0.0, 0.6 + 1.6 * fine) * sheet * smoothstep(1.1, 0.8, r) * core * uGas * 0.5 * exp(-r * 1.2);
        if (uBar > 0.0) {
          float turn = uSeed * 6.28; // the arms start where the bar ends
          vec2 w = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p.xy;
          float along = log(uBar) * uWind; w = mat2(cos(along), -sin(along), sin(along), cos(along)) * w;
          float bar = exp(-pow(abs(w.x) / uBar, 4.0)) * exp(-abs(w.y) / (uBar * 0.16));
          glow += old * bar * exp(-z / (uThick * 1.2)) / uThick * 0.42;
          arm.y = max(arm.y, exp(-pow(abs(w.x) / uBar, 6.0)) * smoothstep(uBar * 0.10, 0.0, abs(abs(w.y) - uBar * 0.09)) * step(0.0, w.x * w.y));
        }
      }
      float cloud = max(0.0, 0.42 + 1.9 * (clear ? 0.0 : ridges(vec3(p.xy * 11.0, p.z * 14.0) + uSeed * 3.0, 3)) - 1.45 + 0.9 * fine + 0.5 * feather);
      float dust = (arm.y * 1.5 + 0.34 + 0.3 * strength) * cloud * exp(-z / (uThick * 0.32)) / uThick * smoothstep(1.15, 0.7, r) * smoothstep(0.0, uBulgeWide * 1.6 + 0.02, r) * uDust * 1.9;
      if (uOwn >= 0.0) dust *= 0.28; // the photograph has its dust already
      vec3 left = exp(-dust * dt * vec3(0.62, 0.95, 1.4));
      light += through * (0.5 + 0.5 * left) * glow * dt; // the light of a part comes through half of its dust
      dusty += dust * dt; dustAt += dust * dt * t;
      through *= left;
    }
  }
  // The ball in the middle: what is on our side of the dust is clear, and what is behind it is dimmed.
  float cut = dusty > 1e-6 ? dustAt / dusty : 1e3;
  float mine = uOwn >= 0.0 ? 0.10 : 1.0;
  light += uBulge * mine * 0.62 * smoothstep(R * R, 0.4, gap) * old * vec3(1.0, 1.05, 1.1) * (ball(d, 0.0, cut) + through * (cut < 1e3 ? ball(d, cut, 1e3) : 0.0));
  o = vec4(light * (uOwn >= 0.0 ? vec3(1.0) : uTint) * uShare, 0.0);
}`;

const DICE = `
uvec4 dice(uvec4 v) { // four even random numbers from four whole ones (pcg4d, Jarzynski & Olano 2020)
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> 16u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return v;
}
vec4 share(uvec4 v) { return vec4(v >> 8u) / 16777216.0; }`;
const STARS = `
${SHAPE}
${DICE}
uniform vec3 uRight, uUp, uAhead; uniform vec2 uFocal, uShift; uniform float uPixel, uGain, uGas, uBulge, uFlat, uCell, uEnds, uSize, uRadiusLy; uniform ivec3 uBase, uSkip; uniform vec3 uRest; uniform int uMode, uSkips; uniform uint uSalt;
out vec4 vColour;
const int N = ${ALONG};
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0;
  vec3 v; float light; vec4 r, k;
  if (uMode == 0) {
    // A fair sample of the whole disc: its light falls off as e to the minus radius.
    r = share(dice(uvec4(uint(gl_VertexID), uSalt, 7u, 1u))); k = share(dice(uvec4(uint(gl_VertexID), uSalt, 9u, 2u)));
    float far = -0.30 * log(max(r.x * r.y, 1e-6)), turn = 6.2831853 * r.z;
    if (far > 1.35) return;
    vec3 p = vec3(far * cos(turn), far * sin(turn), 0.0);
    float arm = uForm < 0.5 ? 0.0 : armsAt(pulled(p.xy), 0.0).x;
    if (uForm < 0.5) { float up = 2.0 * k.x - 1.0; p = far * 1.2 * vec3(sqrt(1.0 - up * up) * vec2(cos(turn), sin(turn)), up * uFlat); }
    else { if (r.w > 0.12 + 0.88 * arm) return; p.z = uThick * 0.5 * sign(k.x - 0.5) * -log(max(1.0 - abs(2.0 * k.x - 1.0), 1e-3)); }
    v = p - uFrom;
    float d = length(v);
    light = uGain * (0.12 / (k.y + 0.03)) / (d * d);
    k.z *= 0.4 + 0.6 * arm;
  } else {
    ivec3 i = ivec3(gl_VertexID % N, (gl_VertexID / N) % N, gl_VertexID / (N * N)) - N / 2;
    ivec3 cube = uBase + i;
    if (uSkips == 1 && cube == uSkip) return; // we are so near that it is a ball
    r = share(dice(uvec4(uvec3(cube), uSalt)));
    k = share(dice(uvec4(uvec3(cube), uSalt + 77u)));
    v = (vec3(i) - uRest + r.xyz) * uCell;
    vec3 p = uFrom + v;
    // How many sizes wider this cube is than the smallest at its place, by the rule in models/invented.ts.
    float far = length(p) * uRadiusLy, larger = uSize - ${CLOSEST_AT};
    if (larger < 0.0) return;
    float flat_ = length(p.xy), ball = length(vec3(p.xy, p.z / uFlat));
    float arm = uForm < 0.5 ? 0.0 : armsAt(pulled(p.xy), 0.0).x;
    float full = uForm < 0.5 ? 0.0 : exp(-flat_ / 0.4) * exp(-abs(p.z) / uThick) * (0.45 + 0.9 * arm);
    full += uBulge * 1.6 * pow(1.0 + ball * ball / (uBulgeWide * uBulgeWide), -1.6);
    if (r.w > full) return;
    float d = length(v) / uCell;
    // Thin out towards the last cubes, or their edge would show as a box round the eye.
    light = uGain * uEnds * (0.12 / (k.y + 0.03)) * 60.0 / (d * d) * smoothstep(12.0, 7.0, d);
    k.z *= 0.35 + 0.65 * arm * step(uBulgeWide * 1.5, flat_);
    // The commonest stars are small and red, and only the rarer, brighter ones can be blue.
    if (larger < 2.5) k.z = 0.0;
    if (larger < 1.5) k.w = 1.0;
  }
  vec3 s = vec3(dot(v, uRight), dot(v, uUp), dot(v, uAhead));
  float seen = pow(min(light, 1e6), 0.42);
  if (s.z <= 0.0 || seen < 0.02) return;
  gl_Position = vec4(s.xy * uFocal + uShift * s.z, 0.0, s.z);
  gl_PointSize = clamp(1.7 + 1.3 * max(0.0, seen - 0.4), 1.7, 7.0) * 1.6 * uPixel;
  vec3 colour = k.z * uGas > 0.32 ? vec3(0.62, 0.76, 1.0) : k.w > 0.5 ? vec3(1.0, 0.80, 0.56) : vec3(1.0, 0.92, 0.82);
  vColour = vec4(colour * colour * min(seen, 1.0 + 0.3 * seen), 1.0);
}`;
const DOT = `
in vec4 vColour; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r2 = dot(p, p); if (r2 > 1.0) discard; o = vec4(vColour.rgb * exp(-4.5 * r2) * 1.5, 1.0); }`;

/** How wide the glare of a quasar is drawn, in pixels of the page, where its light is 9. A brighter one blinds farther out, as the root of its light. */
const GLARE = 420;
const HEART = `
uniform vec3 uFrom, uRight, uUp, uAhead; uniform vec2 uFocal, uShift, uSize; uniform float uPixel, uLight; out vec2 vAt; out float vWide;
void main() {
  vec3 s = vec3(dot(-uFrom, uRight), dot(-uFrom, uUp), dot(-uFrom, uAhead));
  // Two triangles and not a point: some cards draw no point over 511 pixels, and none whose middle has left the picture.
  vec2 corner = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2.0 - 1.0;
  vWide = ${GLARE / 2}.0 * sqrt(max(uLight / 9.0, 1.0));
  vAt = corner;
  gl_Position = s.z > 0.0 ? vec4(s.xy * uFocal + uShift * s.z + corner * vWide * uPixel * 2.0 / uSize * s.z, 0.0, s.z) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const GLOW = `
in vec2 vAt; in float vWide; uniform float uLight; uniform vec3 uTint; out vec4 o;
void main() {
  float r = length(vAt);
  if (r > 1.0) discard;
  float at = r * vWide; // pixels from the middle
  // A point, and round it the glare that every eye and lens adds, which falls with the square of the distance.
  float point = exp(-at * at / 5.0) * 2.5, glare = 0.9 / (1.0 + at * at / 60.0);
  o = vec4((point + glare) * uLight * (1.0 - smoothstep(0.2, 1.0, r)) * mix(uTint, mix(uTint, vec3(1.0), 0.78), exp(-at / 6.0)), 1.0);
}`;

/** A photograph on the card, and the part of it that shows one galaxy: its corner and its width and height, from 0 to 1. */
export type Own = { readonly picture: WebGLTexture; readonly part: readonly [number, number, number, number]; readonly pixels: number };
/** A galaxy as the eye sees it: everything in the galaxy's own axes and in radii of its disc. */
export type GalaxyShot = {
  readonly recipe: GalaxyRecipe;
  /** 0 to 1: where its arms start and which clumps it has. */
  readonly seed: number;
  readonly from: Vec3; readonly right: Vec3; readonly up: Vec3; readonly ahead: Vec3;
  readonly focal: readonly [number, number]; readonly shift: readonly [number, number];
  readonly pixelAngle: number; readonly pixel: number;
  /** How strongly it is drawn, 0 to 1. */
  readonly share: number;
  /** The same for its single stars, which glare does not hide. */
  readonly starShare: number;
  readonly radiusLy: number;
  /** How bright the feeding hole in its middle looks beside it, as the eye sees it; 0 for all but quasars. */
  readonly heart: number;
  /** The colour of the glare round its bright middle. */
  readonly tint: Vec3;
  /** Invent no stars farther apart than this many light years: the brighter ones are real there. Null where all are invented. */
  readonly apart: number | null;
  /** An invented star that is drawn as a ball instead. */
  readonly skip: { readonly size: number; readonly cube: Cube } | null;
  /** For one with a photograph: the picture and the part of it, how many pixels wide that is, half its width in radii, and east and north there. `flat` is null for one laid on the disc; one that only faces our home takes so much of the model's place, 0 to 1. */
  readonly own: Own & { readonly wide: number; readonly east: Vec3; readonly north: Vec3; readonly tilt: number; readonly flat: number | null } | null;
};

export class Galaxies {
  private readonly gl: GL;
  private readonly light: Program;
  private readonly stars: Program;
  private readonly heart: Program;
  private readonly noise: WebGLTexture;
  private readonly none: WebGLVertexArrayObject;

  constructor(gl: GL, noise: WebGLTexture) {
    this.gl = gl;
    this.noise = noise;
    this.light = new Program(gl, SCREEN_VERTEX, LIGHT);
    this.stars = new Program(gl, STARS, DOT);
    this.heart = new Program(gl, HEART, GLOW);
    this.none = gl.createVertexArray();
  }

  private shape(g: GalaxyShot) {
    const { recipe: r } = g;
    return {
      uFrom: g.from, uRight: g.right, uUp: g.up, uAhead: g.ahead, uFocal: g.focal, uShift: g.shift, uForm: r.form === "round" ? 0 : r.form === "disc" ? 1 : 2,
      uArms: r.arms, uWind: r.pitch > 0 ? 1 / Math.tan((r.pitch * Math.PI) / 180) : 0, uBar: r.bar, uBroken: r.broken, uBent: g.own === null ? r.bent : 0, /* a photograph is out of shape by itself */ uSeed: g.seed, uBulge: r.bulge, uBulgeWide: r.bulgeWide, uCore: r.core,
      uFlat: r.flat, uThick: r.form === "ragged" ? 0.05 : 0.016, uGas: r.gas, uDust: r.dust, uTint: r.tint,
    };
  }

  /** One sample of the gas and the unresolved stars, into whatever is being drawn. `nudge` moves it by a part of a pixel, `shake` (0 to 1) moves the walk's steps. */
  paint(g: GalaxyShot, blank: WebGLTexture, nudge: readonly [number, number], shake: number): void {
    this.light.use({
      ...this.shape(g), uNoise: bind(this.gl, 0, this.noise, this.gl.TEXTURE_3D), uFamous: bind(this.gl, 1, g.own?.picture ?? blank), uShare: g.share, uShake: shake,
      uNudge: nudge, uPixelAngle: g.pixelAngle,
      uOwn: g.own === null ? -1 : g.own.flat === null ? 0 : 1, uOwnWide: g.own?.wide ?? 1, uOwnPart: g.own?.part ?? [0, 0, 1, 1], uOwnPixels: g.own?.pixels ?? 1, uEast: g.own?.east ?? [1, 0, 0], uTop: g.own?.north ?? [0, 1, 0], uTilt: g.own?.tilt ?? 1,
    });
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  /** The heart of a quasar: light from a place no wider than our solar system, so a point with glare from everywhere. */
  drawHeart(g: GalaxyShot): void {
    if (g.heart <= 0) return;
    this.gl.bindVertexArray(this.none);
    this.heart.use({ uFrom: g.from, uRight: g.right, uUp: g.up, uAhead: g.ahead, uFocal: g.focal, uShift: g.shift, uPixel: g.pixel, uLight: g.heart, uTint: g.tint, uSize: [this.gl.drawingBufferWidth, this.gl.drawingBufferHeight] });
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);
    this.gl.bindVertexArray(null);
  }

  /** The stars one by one: a sample of the whole from afar, and cubes of them round the eye (models/invented.ts has the same stars for the pointer). */
  drawStars(g: GalaxyShot): void {
    const { gl } = this;
    gl.bindVertexArray(this.none);
    const far = Math.hypot(...g.from);
    const common = { ...this.shape(g), uPixel: g.pixel };
    const some = sampleShare(g, far);
    if (some > 0) {
      this.stars.use({ ...common, uMode: 0, uGain: g.starShare * some * (g.own === null ? 1 : 0.6), uCell: 1 });
      gl.uniform1ui(gl.getUniformLocation(this.stars.handle, "uSalt"), saltOf(g, 0));
      gl.drawArrays(gl.POINTS, 0, SAMPLE);
    }
    for (const { k, ends } of sizesAt(g, g.from)) {
      const cell = 2 ** k / g.radiusLy;
      const base = g.from.map((x) => Math.floor(x / cell)) as [number, number, number];
      this.stars.use({ ...common, uMode: 1, uGain: g.starShare * CUBE_GAIN, uCell: cell, uRest: g.from.map((x, i) => x / cell - base[i]), uEnds: ends, uSize: k, uRadiusLy: g.radiusLy, uSkips: g.skip?.size === k ? 1 : 0 });
      if (g.skip?.size === k) gl.uniform3i(gl.getUniformLocation(this.stars.handle, "uSkip"), ...g.skip.cube);
      gl.uniform3i(gl.getUniformLocation(this.stars.handle, "uBase"), ...base);
      gl.uniform1ui(gl.getUniformLocation(this.stars.handle, "uSalt"), saltOf(g, k));
      gl.drawArrays(gl.POINTS, 0, ALONG ** 3);
    }
    gl.bindVertexArray(null);
  }
}
