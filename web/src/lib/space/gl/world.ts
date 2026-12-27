// Study tier: SUPPORTING
//
// The look of a world close up, in GLSL.
//
// Approach and trade-offs:
//   Worlds of the Solar System wear maps made from spacecraft photographs and are lit from where
//   the Sun really is. How the ground sends light back differs, and the eye notices: the Moon is
//   as bright at its edge as in its middle (dust sends light back where it came from), a cloudy
//   giant darkens towards its edge, and hills only show where the Sun is low.
//   Air is worked out and not painted on. Each colour of light has a chance of being scattered on
//   its way down and up; blue has five times that of red. From this one rule follow the blue veil
//   over the Earth, its thin bright edge and the red ring at sunset. The same rule with dust gives
//   Mars its pale edge.
//   Sunlight mirrored in the sea is spread by waves: the slopes of a sea in a fresh breeze
//   (Cox and Munk 1954) say how wide the glint is.
//   City lights are drawn far brighter than an eye would see them beside daylight.
//   For planets of other stars nobody has a picture. They get a look worked out from their size
//   and warmth, and the page calls it an artist's impression.
//   The numbers that come out are meant for the eye as they are, so the film curve that is laid
//   over the whole picture at the end (gl/post.ts) is undone here first.
import { BALL, INSIDE } from "./ball";
import { NOISE } from "./kit";
import { INNER, RIM_PIXELS, TILE_PIXELS } from "./tiles";

/** What a world is made to look like. The first three have photographs; the rest are worked out. */
export const LOOKS = ["ground", "earth", "clouds", "haze", "gas", "ice", "rock", "lava", "sea"] as const;
export type WorldLook = (typeof LOOKS)[number];

export const WORLD = `${BALL}
${NOISE}
${INSIDE}
uniform vec2 uHeat;
uniform sampler2D uMap, uRelief, uClouds, uNight, uRingMap, uIndex; uniform highp sampler2DArray uTiles, uExtra;
uniform int uLook, uPlanes; uniform vec2 uGrid;
uniform vec3 uSun, uSunColour, uColourA, uColourB, uAirDepth, uAirColour;
uniform float uSeed, uTime, uBands, uAirHeight, uAirLobe, uAmbient, uLight, uLimb, uSteep, uRings, uCloudy;
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec2 mapAt, gx, gy;
/** Which tile covers a place: where on it, its layer, and how far it has faded in. */
vec4 tile(vec2 uv) {
  if (uGrid.x < 1.0) return vec4(0.0);
  vec2 g = vec2(fract(uv.x), clamp(uv.y, 0.0, 0.99999)) * uGrid, i = floor(g);
  vec4 w = texelFetch(uIndex, ivec2(i), 0);
  return vec4(((g - i) * ${INNER}.0 + ${RIM_PIXELS}.0) / ${TILE_PIXELS}.0, floor(w.r * 255.0 + 0.5), w.a);
}
vec2 zoomed(vec2 g) { return g * uGrid * ${(INNER / TILE_PIXELS).toFixed(6)}; }
vec3 colourAt(vec2 uv) {
  vec3 c = textureGrad(uMap, uv, gx, gy).rgb;
  vec4 t = tile(uv);
  if (t.w > 0.0) c = mix(c, textureGrad(uTiles, t.xyz, zoomed(gx), zoomed(gy)).rgb, t.w);
  return linear(c);
}
float cloudAt(vec2 uv) {
  float c = textureGrad(uClouds, uv, gx, gy).r;
  vec4 t = tile(uv);
  if (t.w > 0.0) c = mix(c, textureGrad(uExtra, vec3(t.xy, t.z * float(uPlanes)), zoomed(gx), zoomed(gy)).r, t.w);
  return c * c;
}
/** The slope of the ground to the east and to the north. */
vec2 slopeAt(vec2 uv) {
  float v = clamp(uv.y, 0.0005, 0.9995) * 0.5;
  vec2 k = vec2(1.0, 0.5);
  vec2 s = vec2(textureGrad(uRelief, vec2(uv.x, v), gx * k, gy * k).r, textureGrad(uRelief, vec2(uv.x, v + 0.5), gx * k, gy * k).r);
  vec4 t = tile(uv);
  if (t.w > 0.0) {
    vec2 a = zoomed(gx), b = zoomed(gy);
    s = mix(s, vec2(textureGrad(uExtra, vec3(t.xy, t.z * 2.0), a, b).r, textureGrad(uExtra, vec3(t.xy, t.z * 2.0 + 1.0), a, b).r), t.w);
  }
  s = (s * 255.0 - 128.0) / 127.0;
  return sign(s) * s * s * uSteep;
}
/** How many times more air a slanting path crosses than a straight one (Kasten and Young 1989). */
float slanting(float mu) { float z = degrees(acos(clamp(mu, 0.0, 1.0))); return 1.0 / (max(mu, 0.0) + 0.50572 * pow(96.07995 - z, -1.6364)); }
float scatter(float c) { return uAirLobe > 0.0 ? 0.12 + 0.88 * (1.0 - uAirLobe * uAirLobe) / pow(1.0 + uAirLobe * uAirLobe - 2.0 * uAirLobe * c, 1.5) : 0.75 * (1.0 + c * c); }
/** Light sent our way by the air itself; day is the height of the Sun there (sine). */
vec3 airlight(vec3 depth, float day, float slantOut, float angle) {
  // After sunset only the air above the Earth's shadow is still lit.
  float shadow = day < 0.0 ? exp(-(1.0 / sqrt(max(1.0 - day * day, 0.02)) - 1.0) / max(uAirHeight, 1e-5)) : 1.0;
  float in1 = slanting(max(day, 0.0)) * (1.0 + 3.0 * smoothstep(0.0, -0.12, day));
  vec3 gone = 1.0 - exp(-depth * (slantOut + in1));
  return uAirColour * 0.25 * scatter(angle) * slantOut / (slantOut + in1) * gone * shadow * mix(vec3(1.0), exp(-depth * in1 * 0.5), smoothstep(0.35, 0.0, day));
}
/** The film curve of the finished picture, backwards. */
vec3 unfilm(vec3 y) {
  y = min(y, vec3(0.985));
  vec3 a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y;
  return (-b + sqrt(max(b * b + 0.56 * a * y, 0.0))) / (2.0 * a) / 0.8;
}
vec4 ringAt(float r, float wide) {
  float u = (r * 60268.0 - 74000.0) / 67000.0;
  vec2 g = vec2(wide * 60268.0 / 67000.0, 0.0);
  float inRange = step(0.0, u) * step(u, 1.0);
  bool front = uSun.z * -uCentre.z > 0.0;
  vec3 c = linear(textureGrad(uRingMap, vec2(u, front ? 0.125 : 0.375), g, vec2(0.0)).rgb);
  return vec4(c, linear(textureGrad(uRingMap, vec2(u, 0.625), g, vec2(0.0)).rgb).r) * inRange;
}
/** Planck's law for red, green and blue light: how bright a surface of this heat is, on no particular scale. */
vec3 planck(float kelvin) { return 1.0 / (exp(vec3(23600.0, 26200.0, 30900.0) / kelvin) - 1.0); }
/** The light of a world's own heat, counted in the starlight that falls on it. The day is the height of its star. */
vec3 ownLight(float day, float uneven) {
  // Hottest under its star, as if no wind carried heat away; the night is half as hot, as measured on KELT-9 b.
  float kelvin = uHeat.x * 1.28 * max(pow(max(day, 0.0), 0.25), 0.5) * (1.0 + 0.09 * uneven);
  float share = uHeat.x / uHeat.y; // its fourth power, times 4, is how wide the star stands in its sky, squared
  float light = planck(kelvin).g / planck(uHeat.y).g / (4.0 * share * share * share * share);
  vec3 tint = planck(kelvin) / planck(5772.0);
  tint /= tint.r;
  // The film curve takes colour out of what is bright, so it goes in twice. The root of the light lets the eye get used to the dark side.
  return 1.25 * tint * tint * pow(light, 0.7);
}
void main() {
  bool hit = meet();
  vec3 c = vec3(0.0); float cover = 0.0;
  if (within()) { vec4 i = inside(); o = vec4(unfilm(min(i.rgb, vec3(0.98))), i.a); return; }
  if (hit && uOpen > 0.0 && miss < 1.0 && inWedge(at)) {
    vec4 i = inside();
    if (i.a > 0.0) { o = vec4(unfilm(min(i.rgb, vec3(0.98))) * edge, edge); return; }
    hit = false; edge = 0.0; miss = 0.9;
  }
  float angle = dot(ray, uSun);
  if (hit) {
    vec3 n = normal;
    float day = dot(n, uSun), mu = max(0.02, -dot(n, ray));
    mapAt = onMap(at); footprint(at, n, reach, gx, gy);
    vec3 east = normalize(vec3(-at.y, at.x, 1e-5)), north = cross(n, east);
    float fine = uPixelAngle * reach / max(mu, 0.12);
    vec3 base = vec3(0.5), extra = vec3(0.0);
    float lit = max(day, 0.0), dim = 1.0;
    float limb = uLimb;
    if (uLook == 0) {
      base = colourAt(mapAt);
      if (uSteep > 0.0) {
        vec2 s = slopeAt(mapAt);
        // Finer than the map: small rough ground of our own making, which only shows close up.
        float near = smoothstep(9e-4, 2.5e-4, fine);
        if (near > 0.0) {
          vec2 rough = vec2(0.0);
          float f = 260.0, a = 0.16;
          for (int k = 0; k < 4; k++) { rough += (noise4(at * f + 7.0 * float(k)).xy - 0.5) * a * (1.0 - smoothstep(0.25, 0.7, fine * f)); f *= 2.3; a *= 0.8; }
          s += rough * near * (0.4 + 1.6 * min(length(s) * 2.0, 1.0));
          base *= 1.0 + 0.25 * near * fbmFine(at * 420.0, 4, fine * 420.0);
        }
        vec3 hill = normalize(n - east * s.x - north * s.y);
        lit = max(dot(hill, uSun), 0.0) * smoothstep(-0.03, 0.05, day);
      }
    } else if (uLook == 1) {
      vec3 raw = textureGrad(uMap, mapAt, gx, gy).rgb;
      base = colourAt(mapAt);
      float water = smoothstep(0.0, 0.05, raw.b - raw.g) * smoothstep(0.35, 0.2, raw.g);
      base = mix(base, vec3(0.004, 0.012, 0.028), water * 0.85);
      float cloud = cloudAt(mapAt) * uCloudy;
      float near = smoothstep(9e-4, 2.5e-4, fine);
      // Finer than the photograph: the ragged edges of clouds are ours.
      if (near > 0.0) cloud = clamp(cloud + near * 1.5 * cloud * (1.0 - cloud) * fbmFine(at * 340.0, 6, fine * 340.0) * 2.0, 0.0, 1.0);
      // One step towards the Sun: a cloud there throws a shadow here, and tells which side of a cloud is lit.
      vec2 way = vec2(dot(uSun, east) / max(length(at.xy), 0.05) / (2.0 * PI), -dot(uSun, north) / PI) * 0.0016 / max(day, 0.2);
      float before = cloudAt(mapAt + way) * uCloudy;
      dim = 1.0 - 0.45 * before * (1.0 - cloud);
      vec3 half1 = normalize(uSun - ray);
      float up = max(dot(half1, n), 1e-3), slope2 = (1.0 - up * up) / (up * up);
      float mirror = 0.02 + 0.98 * pow(1.0 - max(dot(half1, uSun), 0.0), 5.0);
      extra += water * (1.0 - cloud) * mirror * exp(-slope2 / 0.038) / (0.038 * 4.0 * max(mu, 0.12) * pow(up, 4.0)) * step(0.0, day);
      float puff = clamp(1.0 + 0.55 * (cloud - before), 0.7, 1.25);
      base = mix(base, vec3(0.86, 0.87, 0.88) * puff, smoothstep(0.0, 1.0, cloud));
      extra += linear(textureGrad(uNight, mapAt, gx, gy).rrr) * vec3(1.0, 0.72, 0.38) * smoothstep(0.02, -0.14, day) * (1.0 - 0.75 * cloud) * 0.9;
    } else if (uLook == 2) base = colourAt(mapAt);
    else if (uLook == 3) {
      float streak = fbm(vec3(at.xy * 1.1, at.z * uBands) + uSeed + 0.7 * fbm(at * 1.7 + uSeed, 3), 4);
      base = mix(uColourA, uColourB, clamp(0.5 + 0.8 * streak, 0.0, 1.0));
    } else if (uLook == 4) {
      float swirl = fbm(vec3(at.xy * 2.2, at.z * uBands) + uSeed + vec3(uTime * 0.01, 0.0, 0.0), 4);
      float band = noise4(vec3(uSeed, 1.7, at.z * uBands + swirl * 0.55)).x;
      float storm = smoothstep(0.80, 0.86, noise4(at * vec3(3.0, 3.0, 6.0) + uSeed * 2.0).z);
      base = mix(uColourA, uColourB, smoothstep(0.25, 0.75, band + swirl * 0.35)) * (0.86 + 0.28 * fbmFine(vec3(at.xy * 5.0, at.z * uBands * 3.0) + uSeed, 6, fine * 14.0));
      base = mix(base, uColourB * 1.2, storm * 0.5);
      if (uHeat.x > 0.0) extra += ownLight(day, swirl) * (0.55 + 0.45 * mu) / uSunColour; // darker towards the edge, as on a star
    } else if (uLook == 5) {
      float cracks = pow(ridges(at * 5.0 + uSeed, 5), 6.0);
      base = mix(uColourA, uColourB, smoothstep(-0.2, 0.35, fbmFine(at * 2.0 + uSeed, 8, fine * 2.0))) * (1.0 - 0.6 * cracks);
    } else if (uLook < 8) {
      float high = fbmFine(at * 2.3 + uSeed, 9, fine * 2.3);
      float pits = smoothstep(0.55, 0.95, ridges(at * 7.0 + uSeed, 4));
      base = mix(uColourA, uColourB, smoothstep(-0.25, 0.3, high)) * (0.72 + 0.5 * pits);
      float relief = fbmFine(at * 14.0 + uSeed, 7, fine * 14.0);
      lit *= 1.0 + 0.7 * relief;
      if (uLook == 7) { float melt = smoothstep(0.50, 0.72, ridges(at * 3.4 + uSeed, 5)); extra += melt * vec3(0.95, 0.30, 0.05) * (0.7 + 0.5 * relief); base *= 1.0 - 0.6 * melt; }
    } else {
      float land = smoothstep(0.08, 0.11, fbmFine(at * 1.9 + uSeed, 9, fine * 1.9));
      vec3 wind = vec3(uTime * 0.004, 0.0, 0.0);
      float cloud = smoothstep(0.02, 0.45, fbmFine(at * vec3(2.6, 2.6, 4.0) + uSeed * 2.0 + wind + 0.6 * fbm(at * 1.5 + uSeed, 3), 8, fine * 4.0));
      base = mix(uColourA, uColourB, land);
      extra += (1.0 - land) * (1.0 - cloud) * pow(max(dot(reflect(ray, n), uSun), 0.0), 60.0) * 0.3 * step(0.0, day);
      base = mix(base, vec3(0.86), cloud * 0.9);
    }
    // How light comes back. 0: evenly spread (Lambert). 1: like the Moon's dust, flat to the edge.
    // Above 1: like deep cloud, darker towards the edge (Minnaert).
    float back = limb <= 1.0 ? mix(lit, 2.0 * lit / (lit + mu), limb) : pow(lit * mu, limb - 0.5) / mu * 1.0;
    vec3 surface = base * (back * dim * uSunColour + uAmbient);
    if (uRings > 0.5) {
      float t = -at.z / uSun.z;
      if (t > 0.0) surface *= 1.0 - 0.92 * ringAt(length((at + uSun * t).xy), fine).a;
    }
    c = surface;
    if (uAirDepth.b > 0.0) {
      float out1 = slanting(mu), in1 = slanting(max(day, 0.0));
      c *= exp(-uAirDepth * (out1 + in1) * 0.75);
      c += airlight(uAirDepth, day, out1, angle) * uSunColour;
    }
    c += extra * uSunColour;
    c *= uLight * edge;
    cover = edge;
  }
  // Air seen past the edge, thinner with height.
  if (uAirDepth.b > 0.0 && !(uOpen > 0.0 && inWedge(normal)) && miss >= 1.0 && miss < 1.0 + 14.0 * uAirHeight) {
    float h = (miss - 1.0) / uAirHeight;
    vec3 thick = uAirDepth * exp(-h) * sqrt(2.0 * PI / uAirHeight);
    c += airlight(uAirDepth * exp(-h), dot(normal, uSun), sqrt(2.0 * PI / uAirHeight), angle) * uSunColour * uLight * (1.0 - edge);
  }
  c = unfilm(c);
  if (uRings > 0.5) {
    vec3 eye = -uCentre;
    float t = -eye.z / ray.z;
    if (t > 0.0) {
      vec3 p = eye + ray * t;
      float r = length(p.xy), wide = uPixelAngle * t * mix(1.0, 1.0 / max(abs(ray.z), 0.02), abs(dot(normalize(p.xy), normalize(ray.xy))));
      vec4 ring = ringAt(r, wide);
      bool behind = hit && miss < 1.0 && t > reach;
      if (ring.a > 0.002 && !behind) {
        vec3 tall = vec3(1.0, 1.0, 1.0 / uFlat), s = uSun * tall, q = p * tall;
        float along = -dot(q, s) / dot(s, s);
        float shadow = along > 0.0 ? smoothstep(0.990, 1.004, length(q + s * along)) : 1.0;
        // Seen at a slant, the same ring hides more.
        float a = 1.0 - pow(max(1.0 - ring.a, 0.0), min(1.0 / max(abs(ray.z), 0.12), 5.0) * 0.6 + 0.4);
        vec3 light = unfilm(ring.rgb * uSunColour * uLight * 1.05 * (shadow * 0.985 + 0.015));
        c = c * (1.0 - a) + light * max(a, 0.0);
        cover = max(cover, a);
      }
    }
  }
  o = vec4(c, cover);
}`;
