// Study tier: SUPPORTING
//
// The faces of worlds nobody has seen, in GLSL: giants, misty worlds, bare rock, molten rock, seas and ice.
//
// Approach and trade-offs:
//   A face follows from heat more than from anything else, so each kind asks first how hot the ground or the cloud tops
//   are at the place it draws. Heat decides where rock melts, where water freezes, where minerals make clouds, and
//   where a world shines by itself. How hot each side is comes from models/otherworlds.ts: measured for some, worked
//   out for the rest.
//   The shine of hot ground is counted against the starlight beside it, by Planck's law. Below about 2,000 K that
//   leaves next to nothing, and yet an eye in the dark sees iron glow from about 800 K on. So a dull red is laid over it, as an eye would
//   see that has got used to the dark. How strong it is, is our choice.
//   A storm turns the place that is looked up in the clouds round its own middle. So the belts wind up in it, and it needs
//   no picture.
//   These faces are longer than all the rest of the planets' shader, so they are a file of their own that comes with the
//   first such world. Until it is here, a second or so, the world is a plain ball in its own colour.
//   Everything finer than what heat explains (belts, craters, coasts) is made up, and the same on every visit.

import { BALL } from "./ball";
import { STORMS } from "./bodies";
import { NOISE } from "./kit";

export const OTHER_WORLDS = `
uniform vec3 uColourC, uHot; uniform vec4 uHeat; uniform vec4 uStorms[${STORMS}]; uniform float uStir, uVeil;
/** Planck's law for red, green and blue light: how bright a surface of this heat is, on no particular scale. */
vec3 planck(float kelvin) { return 1.0 / (exp(vec3(23600.0, 26200.0, 30900.0) / max(kelvin, 300.0)) - 1.0); }
/** The light of ground or cloud this hot. uHeat: hottest, coldest, the star's heat (0: it hardly lights this world), and the usual heat. */
vec3 ownLight(float kelvin, float day) {
  vec3 tint = planck(kelvin) / planck(5772.0);
  tint /= max(max(tint.r, tint.g), tint.b);
  // Far from any star there is nothing to compare it with, and the eye opens until it sees the world by its own light.
  if (uHeat.z <= 0.0) return tint * min(0.5 * pow(kelvin / uHeat.w, 6.0), 1.6);
  float share = uHeat.w / uHeat.z;
  float real = planck(kelvin).g / planck(uHeat.z).g / (4.0 * share * share * share * share);
  float dull = 0.8 * pow(clamp((kelvin - 750.0) / 1650.0, 0.0, 1.0), 1.5) * mix(1.0, smoothstep(1500.0, 2300.0, kelvin), smoothstep(-0.12, 0.38, day)); // by day the starlight outshines it
  // The film curve takes colour out of what is bright, so it goes in twice.
  return tint * mix(vec3(1.0), tint, 0.6) * max(dull, min(0.8 * pow(real, 0.7), 1.7));
}
/** Like fbmFine and ridges, but each finer part is turned against the last. Ground has no belts, and without this its coasts and cracks run along the grid of the noise. */
const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
float rough(vec3 p, int octaves, float wide) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < octaves; i++) {
    float keep = 1.0 - smoothstep(0.25, 0.7, wide);
    if (keep <= 0.0) break;
    p = TURN * p;
    sum += keep * size * (noise4(p).x * 2.0 - 1.0); p = p * 2.03 + 17.1; size *= 0.5; wide *= 2.03;
  }
  return sum;
}
float cracked(vec3 p, int octaves) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < octaves; i++) { p = TURN * p; sum += size * (1.0 - abs(noise4(p).y * 2.0 - 1.0)); p = p * 2.03 + 11.7; size *= 0.5; }
  return sum;
}
/** Heat under a sky that carries it round: soft from the hottest place to the coldest. */
float airHeat(vec3 p) { float c = clamp((dot(p, uHot) + 0.3) / 1.3, 0.0, 1.0); return mix(uHeat.y, uHeat.x, c * (1.6 - 0.6 * c)); }
/** Heat of bare ground, which nothing carries away: by the height of the star alone. */
float groundHeat(vec3 p) { return max(uHeat.y, uHeat.x * pow(max(dot(p, uHot), 0.0), 0.25)); }
/** Clouds of rock dust: where it is cool enough for them, or, at a veil of 1, where they were seen: over the half of the day that lies west of noon. */
float dusty(vec3 p, float kelvin, float torn) {
  if (uVeil < 1.0) return uVeil * smoothstep(1900.0, 1450.0, kelvin + 700.0 * torn);
  return smoothstep(-0.12, 0.38, dot(p, normalize(vec3(uSun.y, -uSun.x, 1e-5))) + 1.1 * torn);
}
/** Where the clouds of this place came from, once every storm has turned them; and how deep in a storm it is. */
vec3 stormed(vec3 p, out float eye) {
  eye = 0.0;
  for (int i = 0; i < ${STORMS}; i++) {
    vec4 s = uStorms[i];
    if (s.w <= 0.0 || dot(p, s.xyz) < 0.3) continue;
    vec3 east = normalize(vec3(-s.y, s.x, 1e-5)), north = cross(s.xyz, east), d = p - s.xyz;
    vec2 q = vec2(dot(d, east) * 0.58, dot(d, north)) / s.w;
    float r2 = dot(q, q);
    if (r2 > 8.0) continue;
    float a = 5.0 * exp(-r2 * 1.1), c = cos(a), n = sin(a);
    vec2 t = vec2(c * q.x - n * q.y, n * q.x + c * q.y) - q;
    p += (east * t.x / 0.58 + north * t.y) * s.w;
    eye = max(eye, exp(-r2 * r2 * 0.8));
  }
  return p;
}
/** Craters of one size: how the ground leans, and in w how fresh and bright it is. */
vec4 craters(vec3 p, float size) {
  vec3 q = p * size, home = floor(q - 0.5), lean = vec3(0.0);
  float bright = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 cell = home + vec3(i & 1, (i >> 1) & 1, i >> 2);
    vec4 dice = texelFetch(uNoise, ivec3(mod(cell + floor(uSeed * 3.0), 32.0)), 0);
    if (dice.w < 0.42) continue;
    vec3 d = q - (cell + 0.5 + (dice.xyz - 0.5) * 0.5);
    float wide = 0.12 + 0.36 * pow(fract(dice.w * 7.3), 2.0), r = length(d) / wide;
    if (r > 1.9) continue;
    // A bowl, a sharp rim, and a skirt of what was thrown out.
    float slope = r < 1.0 ? 1.5 * r * r * smoothstep(1.02, 0.9, r) - 0.25 * smoothstep(0.25, 0.0, r) : -1.1 * exp(-(r - 1.0) * 4.5);
    lean += d / max(length(d), 1e-4) * slope;
    bright += (dice.x > 0.8 ? 0.5 : 0.08) * smoothstep(1.9, 0.6, r);
  }
  return vec4(lean, bright);
}
struct Face { vec3 base; vec3 glow; vec3 normal; };
Face giant(vec3 p, float fine, float mu) {
  Face f; f.normal = p; f.glow = vec3(0.0);
  float eye, kelvin = airHeat(p);
  vec3 q = stormed(p, eye);
  float turn = uTime * 0.004;
  float slow = fbm(vec3(q.xy * 2.0, q.z * uBands * 0.8) + uSeed + turn, 3);
  float curl = fbmFine(vec3(q.xy * 4.5, q.z * uBands * 2.0) + uSeed * 1.7 + 1.7 * slow - turn, 6, fine * 3.0 * uBands);
  float z = q.z * uBands + (0.5 * slow + 0.3 * curl) * uStir;
  float wide = noise4(vec3(uSeed, 1.7, z)).x, thin = noise4(vec3(uSeed, 9.3, z * 2.6)).y;
  float streak = fbmFine(vec3(q.xy * 3.0, z * 5.0) + uSeed + 1.5 * curl, 6, fine * 7.0 * uBands);
  float belt = smoothstep(0.28, 0.72, 0.72 * wide + 0.28 * thin + 0.16 * curl);
  f.base = mix(uColourA, uColourB, belt);
  f.base = mix(f.base, uColourC, 0.55 * smoothstep(0.58, 0.85, thin) * (1.0 - belt));
  float pole = smoothstep(0.70, 0.96, abs(p.z));
  f.base = mix(f.base, mix(uColourA, uColourC, 0.35) * (1.0 + 0.8 * curl), 0.65 * pole);
  f.base *= 1.0 + 0.42 * streak + 0.18 * curl;
  f.base = mix(f.base, uColourC * (1.05 + 0.7 * curl), 0.75 * eye);
  // Minerals make clouds where it is cool enough: over the night, and where the night's air blows into the day.
  if (uVeil > 0.0) {
    float cloud = dusty(p, kelvin, 0.6 * streak + 0.4 * curl);
    f.base = mix(f.base, vec3(0.66, 0.62, 0.58) * (1.0 + 0.5 * streak), cloud);
    kelvin *= 1.0 - 0.22 * cloud; // one sees their cool tops, and not the heat below
  }
  if (uHeat.x > 750.0) f.glow = ownLight(kelvin * (1.0 + 0.16 * curl + 0.12 * streak + 0.13 * (0.5 - belt)), dot(p, uSun)) * (0.45 + 0.55 * mu);
  return f;
}
Face misty(vec3 p, float fine, float mu) {
  Face f; f.normal = p;
  float eye, kelvin = airHeat(p);
  vec3 q = stormed(p, eye);
  float slow = fbm(vec3(q.xy * 1.3, q.z * uBands) + uSeed + 0.7 * fbm(q * 1.7 + uSeed, 3), 4);
  float wisp = fbmFine(vec3(q.xy * 2.6, q.z * uBands * 3.4) + uSeed * 1.3 + 1.2 * slow + uTime * 0.003, 7, fine * 6.0 * uBands);
  f.base = mix(uColourA, uColourB, clamp(0.5 + 1.1 * slow + 0.25 * wisp, 0.0, 1.0));
  f.base = mix(f.base, uColourC, uStir * smoothstep(0.10, 0.42, wisp + 0.25 * slow)); // high, thin cloud
  f.base = mix(f.base, uColourA * 0.55, 0.7 * eye);
  f.base = mix(f.base, mix(uColourB, uColourC, 0.4), 0.5 * smoothstep(0.62, 0.95, abs(p.z) + 0.06 * wisp));
  if (uVeil > 0.0) { float cloud = dusty(p, kelvin, 0.6 * wisp + 0.4 * slow); f.base = mix(f.base, vec3(0.80, 0.78, 0.75) * (1.0 + 0.4 * wisp), cloud); kelvin *= 1.0 - 0.22 * cloud; }
  f.glow = uHeat.x > 750.0 ? ownLight(kelvin * (1.0 + 0.10 * wisp), dot(p, uSun)) * (0.5 + 0.5 * mu) : vec3(0.0);
  return f;
}
Face rocky(vec3 p, float fine) {
  Face f; f.glow = vec3(0.0);
  float broad = fbm(p * 1.6 + uSeed, 4), high = rough(p * 3.1 + uSeed, 9, fine * 3.1), grain = rough(p * 17.0 + uSeed, 6, fine * 17.0);
  float plain = smoothstep(0.02, 0.16, broad + 0.25 * high); // smooth seas of old lava lie dark and hide the craters
  vec4 pits = craters(p, 2.3) + 0.85 * craters(p + 0.37, 5.1) * (1.0 - 0.6 * plain) + 0.7 * craters(p + 0.71, 11.0) * (1.0 - 0.7 * plain) * smoothstep(0.05, 0.015, fine);
  f.base = mix(mix(uColourA, uColourB, smoothstep(-0.3, 0.35, high)), uColourC, plain * 0.8);
  f.base *= 1.0 + 0.5 * grain + 0.5 * pits.w * (1.0 - 0.4 * plain);
  f.normal = normalize(p + uStir * 0.55 * pits.xyz + 0.35 * uStir * (noise4(p * 21.0 + uSeed).xyz - 0.5) * (1.0 - smoothstep(0.01, 0.04, fine)));
  return f;
}
Face molten(vec3 p, float fine) {
  Face f;
  float kelvin = groundHeat(p), high = rough(p * 2.6 + uSeed, 8, fine * 2.6), grain = rough(p * 13.0 + uSeed, 6, fine * 13.0);
  vec3 q = p + 0.05 * vec3(high, grain, -high);
  float seam = pow(cracked(q * 3.6 + uSeed, 5), 5.0), web = pow(cracked(q * 8.5 + uSeed + uTime * 0.002, 4), 4.0);
  // Rock melts between about 1,300 and 1,700 K. Slabs of crust still swim where the sea of lava ends.
  float sea = smoothstep(1300.0, 1620.0, kelvin + 900.0 * high);
  float lake = kelvin * (0.90 + 0.55 * web + 0.10 * grain);
  float crust = max(kelvin * 0.70, 1750.0 * smoothstep(0.10, 0.34, seam) * smoothstep(500.0, 1250.0, kelvin));
  f.glow = ownLight(mix(crust, lake, sea), dot(p, uSun));
  f.base = mix(uColourA, uColourB, smoothstep(-0.25, 0.3, high)) * (1.0 + 0.6 * grain) * (1.0 - 0.7 * sea);
  f.base = mix(f.base, uColourC, 0.35 * smoothstep(-0.05, 0.42, grain) * (1.0 - sea));
  f.normal = normalize(p + (1.0 - sea) * (0.45 * craters(p, 4.3).xyz + 0.5 * (noise4(p * 11.0 + uSeed).xyz - 0.5)));
  return f;
}
Face watery(vec3 p, float fine, float day, vec3 ray) {
  Face f; f.normal = p;
  // A world that keeps one side to its star is warm under it. Any other is warm at its waist.
  float kelvin = dot(uHot, uHot) > 0.5 ? uHeat.y + (uHeat.x - uHeat.y) * pow(max(dot(p, uHot), 0.0), 0.6) : mix(uHeat.x, uHeat.y, p.z * p.z);
  float eye;
  vec3 q = stormed(p, eye);
  float shore = rough(p * 1.8 + uSeed, 9, fine * 1.8), grain = rough(p * 12.0 + uSeed, 6, fine * 12.0);
  float land = smoothstep(0.075, 0.095, shore), cold = kelvin + 40.0 * rough(p * 5.0 + uSeed, 8, fine * 5.0) + 26.0 * shore;
  float dry = smoothstep(-0.05, 0.2, fbm(p * 2.7 + uSeed * 1.9, 4));
  vec3 ground = mix(uColourB, uColourC, dry) * (1.0 + 0.9 * grain);
  vec3 sea = mix(uColourA, uColourA * 2.6 + vec3(0.0, 0.02, 0.02), smoothstep(-0.02, 0.075, shore));
  f.base = mix(sea, ground, land);
  float ice = smoothstep(mix(272.0, 267.0, land), mix(258.0, 253.0, land), cold);
  float crack = pow(cracked(p * 6.0 + uSeed, 5), 7.0);
  f.base = mix(f.base, vec3(0.70, 0.78, 0.84) * (1.0 + 0.25 * grain) * (1.0 - 0.75 * crack * (1.0 - land)), ice);
  float weather = fbmFine(vec3(q.xy * 2.3, q.z * 3.6) + uSeed * 2.0 + uTime * 0.003 + 0.8 * fbm(q * 1.6 + uSeed, 3), 8, fine * 3.6);
  float over = dot(uHot, uHot) > 0.5 ? 0.30 * smoothstep(0.35, 0.95, dot(p, uHot)) - 0.14 * ice : 0.10 * (1.0 - abs(abs(p.z) - 0.55) * 2.4);
  float torn = fbmFine(vec3(q.xy * 8.0, q.z * 11.0) + uSeed + 1.4 * weather, 7, fine * 11.0);
  float cloud = smoothstep(0.04, 0.52, weather + over + 0.55 * torn + 0.26 * eye * (0.6 + weather)) * (1.0 - 0.45 * ice);
  f.glow = (1.0 - land) * (1.0 - ice) * (1.0 - cloud) * pow(max(dot(reflect(ray, p), uSun), 0.0), 60.0) * vec3(0.35) * step(0.0, day);
  f.base = mix(f.base, vec3(0.86, 0.87, 0.88) * (0.80 + 0.35 * weather + 0.45 * torn), cloud * 0.94);
  return f;
}
Face icy(vec3 p, float fine) {
  Face f; f.glow = vec3(0.0);
  float broad = rough(p * 1.9 + uSeed, 8, fine * 1.9), grain = rough(p * 15.0 + uSeed, 6, fine * 15.0);
  vec3 q = p + 0.12 * vec3(broad, -broad, grain * 0.3);
  float long1 = pow(1.0 - abs(noise4(q * 2.1 + uSeed).x * 2.0 - 1.0), 26.0) + pow(1.0 - abs(noise4(q * 3.7 + uSeed * 1.3).y * 2.0 - 1.0), 30.0);
  float small = pow(cracked(q * 7.0 + uSeed, 5), 7.0);
  f.base = mix(uColourA, uColourB, smoothstep(-0.3, 0.3, broad)) * (1.0 + 0.3 * grain);
  f.base = mix(f.base, uColourC, clamp(0.75 * long1 + 0.8 * small + 0.5 * smoothstep(0.12, 0.35, broad), 0.0, 0.85));
  vec4 pits = 0.7 * craters(p, 3.7);
  f.base *= 1.0 + 0.5 * pits.w;
  f.normal = normalize(p + uStir * (0.35 * pits.xyz + 0.25 * (noise4(p * 13.0 + uSeed).xyz - 0.5)));
  return f;
}
Face face(vec3 p, float fine, float mu, float day, vec3 ray) {
  if (uLook == 4) return giant(p, fine, mu);
  if (uLook == 5) return icy(p, fine);
  if (uLook == 6) return rocky(p, fine);
  if (uLook == 7) return molten(p, fine);
  if (uLook == 8) return watery(p, fine, day, ray);
  return misty(p, fine, mu);
}`;


/** Dust that streams off a crumbling world, along its orbit. The line of sight is walked in steps that lie closest where it passes the
 * stream nearest, so that few are enough, from far off and from within. */
export const TAIL = `${BALL}
${NOISE}
uniform vec3 uSun, uSunColour; uniform vec2 uTail; uniform float uTime;
const mat3 LEAN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60); // or the grid of the noise would show as edges across the stream
void main() {
  meet();
  float size = abs(uTail.x), s = 0.0, thin, middle, dust = 0.0;
  vec3 ahead = cross(uSun, vec3(0.0, 0.0, 1.0)) * sign(uTail.x), star = uCentre + uTail.y * uSun;
  for (int i = 0; i < 6; i++) {
    float turn = s / uTail.y;
    vec3 way = cos(turn) * ahead + sin(turn) * uSun, off = star + uTail.y * (sin(turn) * ahead - cos(turn) * uSun);
    float lean = dot(way, ray);
    thin = max(1.0 - lean * lean, 0.03);
    middle = max(dot(off, ray), 0.0);
    // Nearest to each other of two straight lines: the line of sight, and the orbit as it runs here.
    s = clamp(s + (lean * dot(off, ray) - dot(off, way)) / thin, -size * 4.0, size * 4.0);
  }
  // Along the stream itself nothing is nearest: there the steps begin at the eye and widen, as what they show grows smaller.
  float sure = smoothstep(0.03, 0.35, thin), scale = mix(8.0, (1.2 + 0.05 * abs(s)) / sqrt(thin), sure);
  middle *= sure;
  float from = atan(-middle / scale);
  float each = (atan(((edge > 0.5 ? reach : middle + size * 4.0) - middle) / scale) - from) / 40.0; // the world hides what is behind it
  for (float i = 0.5; i < 40.0; i++) {
    float a = from + i * each, c = cos(a);
    vec3 q = ray * (middle + scale * tan(a)) - star;
    float along = atan(dot(q, ahead), -dot(q, uSun)) * uTail.y, d = abs(along), wide = 1.2 + 0.05 * d;
    vec2 side = vec2(length(q.xy) - uTail.y, q.z) / wide;
    float here = exp(-d / size - dot(side, side) - (along > 0.0 ? 0.0 : uTail.x > 0.0 ? min(d, 1.0) : d * d)) / (wide * wide);
    if (here > 1e-5) dust += here * max(0.0, 1.0 + (0.4 + 2.2 * sure) * fbm(LEAN * vec3(d * 0.2 - uTime * 0.12, side * 1.7), 4)) * scale / (c * c);
  }
  // Such dust sends most light onwards, so it is brightest when its star is behind it.
  float part = 1.0 - exp(-0.4 * dust * each);
  o = vec4(vec3(1.0, 0.80, 0.62) * uSunColour * (0.55 + 1.6 * pow(max(dot(ray, uSun), 0.0), 6.0)) * part, part);
}`;
