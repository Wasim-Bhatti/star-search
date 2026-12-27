// Study tier: SUPPORTING
//
// The look of a star close up, in GLSL.
//
// Approach and trade-offs:
//   A star's look follows from numbers we have for it. Its colour is its temperature's. Its edge
//   is darker than its middle, more so for cool stars, because at the edge we see higher, cooler
//   gas (limb darkening). Its surface boils in cells: about a million small ones on the Sun, a
//   handful of giant ones on a red supergiant, because a cell is as wide as the gas is "tall"
//   (its scale height), and that grows as gravity falls. Hot stars have no boiling skin and stay
//   smooth at first sight. A layer that boils under their skin and waves from deep inside reach
//   it as broad, faint patches. The brightest blow off gas in a wind, which winds up into spiral
//   arms as the star turns; those arms are read from the light of most such stars, and where they
//   lie on this one is ours. Around some, gas circles in a disc. Dark spots are common on cool, small stars and rare on hot ones. The pattern itself
//   is ours: nobody has photographed the surface of any but a few dozen stars. The page labels
//   it "drawn from its numbers".
//   The Sun is the exception: where its spots and bright patches are is measured, from NASA's
//   map of its magnetic field. A strong field holds hot gas down, which makes a dark spot; a
//   weaker one opens a window to hotter gas, a bright patch best seen near the edge.
//   The wind of a hot star and the disc of gas round a few of them are layers round the waist. How bright they are from
//   above is as before; how thick they are is ours: a disc spreads by a few degrees, a usual value and not measured for
//   each star, and the wind by some fifteen. Nine steps along the line of sight cost about a sixth more for such a star.
//   Every pattern fades out before it gets finer than a pixel. Without that, cells smaller than
//   a pixel flash on and off as the star turns.
import { BALL, INSIDE } from "./ball";
import { NOISE } from "./kit";

export const STAR = `${BALL}
${NOISE}
${INSIDE}
uniform sampler2D uField; uniform float uHasField, uUltra;
uniform vec3 uColour, uPole, uWaist; uniform vec2 uBright; uniform float uCells, uBoil, uSpots, uDark, uTime, uSeed, uCorona, uLight, uRagged;
uniform vec4 uSpotAt[14]; uniform float uStain, uWave, uBeat, uHot, uWind, uDisc;
// The gas that leaves a hot star or circles it lies in a layer round its waist, thicker the farther out. Drawn as a plane
// without thickness it was a hard line with dashes from its edge. So the line of sight is followed through the layer.
const int STEPS = 9;
struct Layer { float nearest, wide, from, upto, thin, pixel; vec3 middle; };
Layer layer(float thin, float far, float end) {
  float nearest = dot(uCentre, ray), wide = max(length(ray * nearest - uCentre), 0.7), pixel = uPixelAngle * length(uCentre);
  float half_ = sqrt(max(far * far - wide * wide, 0.0)), from = max(nearest - half_, 0.0), upto = min(nearest + half_, end);
  // From above only the short way through the layer counts.
  float cross_ = uCentre.z / (abs(ray.z) < 1e-5 ? 1e-5 : ray.z), r = min(length(ray * cross_ - uCentre), far);
  float deep = 2.2 * max(thin * r, pixel) / max(abs(ray.z), 1e-5);
  from = max(from, cross_ - deep); upto = min(upto, cross_ + deep);
  // Steps of the same angle as seen from the star are short where the gas is thick.
  Layer l = Layer(nearest, wide, atan((from - nearest) / wide), atan((upto - nearest) / wide), thin, pixel, vec3(0.0));
  l.middle = ray * (nearest + wide * tan(0.5 * (l.from + l.upto))) - uCentre;
  return l;
}
// How much of the whole layer, as counted from above, lies in step i; and where that step is, from the star's middle.
float share(Layer l, int i, out vec3 to) {
  float turn = mix(l.from, l.upto, (float(i) + 0.5) / float(STEPS)), t = tan(turn);
  to = ray * (l.nearest + l.wide * t) - uCentre;
  float thick = max(l.thin * length(to.xy), l.pixel), z = to.z / thick;
  return max(l.upto - l.from, 0.0) / float(STEPS) * l.wide * (1.0 + t * t) * exp(-z * z) / (1.7725 * thick);
}
void main() {
  bool hit = meet();
  vec3 c = vec3(0.0);
  if (within()) { o = inside(); return; }
  if (hit && uOpen > 0.0 && miss < 1.0 && inWedge(at)) {
    vec4 i = inside();
    if (i.a > 0.0) { o = vec4(i.rgb * edge, edge); return; }
    hit = false; edge = 0.0;
  }
  if (hit) {
    vec3 n = normal;
    float mu = max(0.0, -dot(n, ray));
    float wide = uPixelAngle * reach / max(mu, 0.12);   // one pixel on the ground, in radii
    vec3 q = n * uCells + uSeed;
    vec3 drift = vec3(0.0, 0.0, uTime * 0.18);
    float seen = 1.0 - smoothstep(0.25, 0.9, wide * uCells);
    // Too small to see one by one, the cells still leave a fine, uneven weave.
    float boil = uBoil * 0.22 * step(90.0, uCells) * fbmFine(n * 70.0 + uSeed + drift * 0.3, 5, wide * 70.0);
    if (seen > 0.0) {
      // Granules: bright middles and dark lanes, at two sizes, slowly changing.
      float warp = fbm(q * 0.6 + drift, 2);
      float cells = 1.0 - ridges(q + warp * 1.4 + drift, 4) * 1.06;
      float small = fbm(q * 3.1 - drift * 1.7, 3) * (1.0 - smoothstep(0.08, 0.3, wide * uCells));
      boil += uBoil * seen * (cells * 1.7 - 0.05 + small * 0.55);
    }
    float spot, faculae, soft = 0.0;
    if (uHasField > 0.5) {
      vec2 gx, gy; footprint(at, n, reach, gx, gy);
      float f = textureGrad(uField, onMap(at), gx, gy).r; f *= f; // stored as a square root
      soft = textureGrad(uField, onMap(at), gx * 5.0 + vec2(0.0015, 0.0), gy * 5.0 + vec2(0.0, 0.003)).r;
      spot = smoothstep(0.42, 0.72, f) + 0.30 * smoothstep(0.24, 0.40, f);
      faculae = smoothstep(0.02, 0.16, f) * (1.0 - min(1.0, spot * 1.5)) * pow(1.0 - mu, 1.3) * 0.75;
    } else {
      // Spots keep away from the poles and the equator, as the Sun's do.
      float belt = smoothstep(0.02, 0.25, abs(n.z)) * smoothstep(0.85, 0.5, abs(n.z));
      float blotch = fbm(n * mix(9.0, 2.6, smoothstep(0.15, 0.7, uSpots)) + uSeed * 3.0 + uTime * 0.01, 4);
      spot = smoothstep(0.40 - uSpots * 0.50, 0.46 - uSpots * 0.46, blotch) * belt * step(0.001, uSpots);
      faculae = smoothstep(0.12, 0.3, blotch) * (1.0 - spot) * pow(1.0 - mu, 1.5) * uSpots * 1.2;
    }
    if (uStain > 0.0) {
      // How dark each side is comes from the star's own light curve; the single patches are drawn.
      float ragged = 0.30 * fbmFine(n * 7.0 + uSeed * 3.0, 5, wide * 7.0) + 0.10 * fbmFine(n * 40.0, 3, wide * 40.0);
      float core = 0.0, rim = 0.0, soft = 1.0 - min(1.0, uStain), grown = 0.0;
      for (int i = 0; i < 14; i++) {
        float gap = distance(n, uSpotAt[i].xyz) / uSpotAt[i].w + ragged;
        core = max(core, smoothstep(0.62 + 0.4 * soft, 0.50 - 0.4 * soft, gap));
        rim = max(rim, smoothstep(1.02 + 0.4 * soft, 0.92 - 0.4 * soft, gap));
        grown = max(grown, smoothstep(2.2, 1.0, gap));
      }
      spot = (0.36 * rim + 0.64 * core) * uStain;
      faculae = grown * (1.0 - rim) * pow(1.0 - mu, 1.5) * uStain;
    }
    // Waves: two warm sides and two cool ones run round the star. How many there really are is not known.
    float rock = uWave * sin(2.0 * atan(n.y, n.x) - 2.0 * PI * uBeat) * (1.0 - n.z * n.z);
    if (uHot > 0.0) {
      // Two sets of waves cross each other, and where they meet the skin is hotter.
      float swell = fbm(n * 2.1 + uSeed + drift * 0.12, 3), rise = fbmFine(n * vec3(7.0, 7.0, 11.0) + swell * 2.2 - uSeed + drift * 0.25, 4, wide * 11.0);
      rock += uHot * (0.13 * smoothstep(-0.2, 0.45, swell) - 0.075 + 0.10 * rise);
    }
    float heat = 1.0 + rock + boil * 0.20 - spot * 0.36 + faculae * 0.12;
    float limb = 1.0 - uDark * (1.0 - mu) - uDark * 0.22 * (1.0 - mu) * (1.0 - mu);
    // A star that spins fast is cooler and darker at its waist (models/spun.ts). In others both are the same.
    float high = n.z * n.z; vec3 own = mix(uWaist, uPole, high);
    // Cooler gas is dimmer by the fourth power of its temperature, and redder.
    vec3 tint = pow(own, mix(vec3(1.0, 1.35, 1.9), vec3(1.9, 1.35, 1.0), step(uColour.r, uColour.b)) + (1.0 - heat * limb) * vec3(0.2, 1.5, 3.4));
    // The edge is darker still in blue than in red, so it turns golden.
    c = tint * pow(vec3(max(limb, 0.02)), vec3(0.0, 0.40, 1.05) * clamp(uDark * 2.2 - 0.66, 0.0, 1.0)) * pow(max(heat, 0.05), 4.0) * limb * uLight * mix(uBright.y, uBright.x, high) * edge;
    if (uUltra > 0.5) {
      // In ultraviolet the thin, million-degree gas shines, and it is brightest where the magnetic
      // field is strong. Where, is measured; the fine threads are drawn. The colour is the one
      // NASA gives its pictures of this light, which no eye can see.
      float threads = ridges(n * 9.0 + uSeed + 0.6 * fbm(n * 4.0 + drift * 0.4, 3), 5);
      float gas = 0.10 + 0.30 * threads * threads + 0.95 * soft + 2.2 * smoothstep(0.22, 0.6, soft) * (0.6 + 0.8 * threads);
      gas *= 0.75 + 1.5 * pow(1.0 - mu, 2.2);
      gas *= 1.0 - 0.42 * smoothstep(0.08, 0.42, fbm(n * vec3(2.2, 2.2, 5.0) + uSeed * 1.7, 4));
      c = mix(vec3(1.0, 0.20, 0.02), vec3(1.0, 0.62, 0.22), clamp(gas * 0.8, 0.0, 1.0)) * gas * 1.05 * edge;
    }
  }
  // The faint outer gas: streamers held up by the magnetic field, fading fast with height.
  float h = max(miss - 1.0, 0.0);
  if (h < 14.0) {
    float beams = hit && miss < 1.0 ? 1.0 : 0.62 + 0.9 * fbm(vec3(normal * 2.2 + uSeed) + vec3(0.0, 0.0, uTime * 0.03), 4) + 0.35 * fbm(normal * 9.0 + uSeed, 3);
    float gas = uCorona * max(beams, 0.05) * (0.30 * exp(-h * 9.0) + 0.05 * exp(-h * 1.9) + 0.006 / (1.0 + h * h * 0.8));
    float loops = uCorona * uRagged * smoothstep(0.35, 0.62, fbm(normal * 5.0 + uSeed * 2.0 + uTime * 0.02, 4) + 0.36 - h * 5.0) * exp(-h * 14.0) * step(1.0, miss);
    c += (uColour * gas + vec3(1.0, 0.33, 0.16) * loops * 0.7) * uLight * (hit ? 1.0 - edge : 1.0);
  }
  if (uWind > 0.0) {
    vec3 to; Layer l = layer(0.28, 15.0, hit ? reach : 1e9);
    float gas = 0.0, rough = fbm(vec3(l.middle.xy * 1.3, l.middle.z * 1.3 + uTime * 0.05) + uSeed, 3);
    for (int i = 0; i < STEPS; i++) {
      float part = share(l, i, to), r = length(to);
      if (part <= 0.0) continue;
      float arms = pow(0.5 + 0.5 * cos(2.0 * atan(to.y, to.x) + 1.5 * (r - 1.0) - uTime * 0.16 + rough * 1.4 + uSeed), 3.0);
      gas += part * smoothstep(15.0, 9.0, r) * smoothstep(1.0, 1.7, r) * (0.04 + 0.36 * arms) * exp(-0.30 * (r - 1.0)) / r;
    }
    c += uColour * uWind * 0.72 * gas * (0.8 + rough) * uLight;
  }
  if (uDisc > 0.0) {
    // Star-coloured near the star, the red of glowing hydrogen farther out. Its one thick side goes round in years.
    vec3 to; Layer l = layer(0.03, uDisc, hit ? reach : 1e9);
    float m = length(l.middle), uneven = 0.5 * smoothstep(0.03, 0.3, abs(ray.z)) * fbm(vec3(m * 5.0 + uSeed, l.middle.xy / m * 0.9), 3); // from the edge one looks through all rings at once
    for (int i = 0; i < STEPS; i++) {
      float part = share(l, i, to), r = length(to);
      if (part <= 0.0) continue;
      float lane = 0.75 + 0.35 * cos(atan(to.y, to.x) - 0.6 * r + uSeed - uTime * 0.02) + uneven;
      float gas = smoothstep(1.02, 1.35, r) * smoothstep(uDisc, uDisc * 0.45, r) * pow(r, -1.5) * max(lane, 0.1);
      c += mix(uColour, vec3(1.0, 0.16, 0.13), smoothstep(1.0, 2.6, r)) * gas * part * 0.62 * uLight;
    }
  }
  if (uUltra > 0.5 && miss >= 1.0) c = c.r * vec3(1.6, 0.42, 0.07);
  o = vec4(c, hit ? edge : 0.0);
}`;
