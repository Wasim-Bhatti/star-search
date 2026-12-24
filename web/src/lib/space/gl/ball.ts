// Study tier: SUPPORTING
//
// The geometry every ball shares, in GLSL: where a line of sight meets it, how much of the map
// one pixel covers there, and what is seen when the ball is cut open.
//
// Approach and trade-offs:
//   Neither stars nor worlds are meshes of triangles. For each pixel we work out where the line
//   of sight meets a perfect, slightly flattened ball, so the edge is smooth at any size.
//   Everything is done in the ball's own axes (pole along z), in units of its widest radius;
//   flattening is undone by stretching space along the pole until the ball is round.
//
//   How sharp a map must be is worked out from the geometry (`footprint`) and not asked of the
//   graphics card (`dFdx`). The card's answer compares neighbouring pixels, which goes wrong
//   where one of them misses the ball, at the date line and inside an `if`; every card goes
//   wrong differently, and that was the flicker near the ground.
//
//   Cut open, a wedge is taken out along the pole, turned so that it always faces you, and the
//   innermost part stays whole. The colours of the layers are ours; the radii are measured.
export const MAX_LAYERS = 8;
/** Half of the opening, in radians, when it is wide open. */
export const HALF_CUT = 0.82;

export const BALL = `
#define PI 3.14159265359
in vec2 vUv; out vec4 o;
uniform vec3 uRight, uUp, uAhead; uniform vec2 uFocal, uShift;
uniform vec3 uCentre;           // from the eye to the middle
uniform float uFlat;            // height over width of the ball
uniform float uPixelAngle;
vec3 ray, at, normal; float miss, edge, reach;
/** Finds the place on the ball under this pixel, or the nearest miss. */
bool meet() {
  vec2 p = (vUv * 2.0 - 1.0 - uShift) / uFocal;
  ray = normalize(uAhead + p.x * uRight + p.y * uUp);
  vec3 tall = vec3(1.0, 1.0, 1.0 / uFlat), r = ray * tall, c = uCentre * tall;
  float rr = dot(r, r), along = dot(c, r) / rr, away = dot(c, c);
  vec3 closest = r * along - c;       // why this way round: it keeps its digits when the ball is far off
  miss = length(closest);
  edge = 0.0; reach = 0.0;
  if (along <= 0.0 && away > 1.0) { miss = 1e6; return false; }
  edge = clamp((1.0 - miss) / max(uPixelAngle * sqrt(max(away - 1.0, 1e-4)), 1e-7) + 0.5, 0.0, 1.0);
  bool hit = miss < 1.0;
  float back = hit ? sqrt((1.0 - miss * miss) / rr) : 0.0;
  reach = max(along - back, 0.0);
  vec3 q = closest - r * back;
  at = hit ? q / tall : q / (miss * tall);
  normal = normalize(at * tall * tall);
  return edge > 0.0;
}
/** True when the eye itself is inside the ball, which it can only be through the opening. */
bool within() { vec3 c = uCentre * vec3(1.0, 1.0, 1.0 / uFlat); return dot(c, c) < 1.0; }
vec2 onMap(vec3 p) { return vec2(atan(p.y, p.x) / (2.0 * PI) + 0.5, 0.5 - atan(p.z, length(p.xy)) / PI); }
/** How far one pixel to the right and one up reach over the map. */
void footprint(vec3 p, vec3 n, float far, out vec2 gx, out vec2 gy) {
  float slant = min(dot(n, ray), -0.06), h2 = max(dot(p.xy, p.xy), 1e-6), h = sqrt(h2), all = h2 + p.z * p.z;
  for (int i = 0; i < 2; i++) {
    vec3 d = (i == 0 ? uRight : uUp) * uPixelAngle;
    vec3 s = far * (d - ray * (dot(n, d) / slant));
    float dh = dot(p.xy, s.xy) / h;
    vec2 g = vec2((p.x * s.y - p.y * s.x) / h2 / (2.0 * PI), -(s.z * h - p.z * dh) / all / PI);
    g = clamp(g, vec2(-0.25), vec2(0.25));
    if (i == 0) gx = g; else gy = g;
  }
}`;

/** Needs BALL and NOISE. `inside` gives the colour behind the cut, or alpha 0 where the line goes through. */
export const INSIDE = `
uniform float uOpen, uCutLon, uSoft, uClock; uniform int uLayers;
uniform vec4 uShell[${MAX_LAYERS}];   // colour, outer radius
uniform vec2 uMatter[${MAX_LAYERS}];  // how much it glows, how much it flows
bool inWedge(vec3 p) {
  float a = mod(atan(p.y, p.x) - uCutLon + 3.0 * PI, 2.0 * PI) - PI;
  return abs(a) < uOpen * ${HALF_CUT.toFixed(3)};
}
vec3 matter(vec3 p, float r, float grain) {
  vec3 c = vec3(0.0); float inner = 0.0;
  for (int i = 0; i < uLayers; i++) {
    float outer = uShell[i].a, last = i == uLayers - 1 ? 1.0 : 0.0;
    float soft = max(uSoft * (outer - inner) * 0.6, grain);
    float part = smoothstep(inner - (i == 0 ? 1.0 : soft), inner + soft, r) * (1.0 - smoothstep(outer - soft, outer + soft, r) * (1.0 - last));
    float deep = clamp((outer - r) / max(outer - inner, 1e-4), 0.0, 1.0);
    vec3 cell = p * 5.0 / max(outer - inner, 0.12);
    float flow = uMatter[i].y;
    float curl = fbm(cell + vec3(0.0, 0.0, uClock * 0.10 * flow) + 9.0 * float(i), 3);
    float swirl = fbm(cell * 1.3 + 2.6 * curl * flow + vec3(uClock * 0.07 * flow, 0.0, float(i) * 5.0), 4);
    float tone = 0.80 + 0.30 * deep + swirl * mix(0.22, 0.75, flow);
    c += part * uShell[i].rgb * max(tone, 0.1) * (0.62 + uMatter[i].x);
    // A fine dark line where one layer ends and the next begins, unless they melt into each other.
    if (uSoft < 0.01 && last < 0.5) c *= 1.0 - 0.45 * smoothstep(1.6 * grain, 0.4 * grain, abs(r - outer));
    inner = outer;
  }
  return c;
}
vec4 inside() {
  vec3 tall = vec3(1.0, 1.0, 1.0 / uFlat), eye = -uCentre;
  float best = 1e9; vec3 face = vec3(0.0); vec4 found = vec4(0.0);
  for (int k = -1; k < 2; k += 2) {
    float a = uCutLon + float(k) * uOpen * ${HALF_CUT.toFixed(3)};
    vec3 d = vec3(cos(a), sin(a), 0.0), n = vec3(d.y, -d.x, 0.0) * float(k);
    float along = dot(ray, n);
    if (along > -1e-5) continue;
    float t = -dot(eye, n) / along;
    vec3 p = eye + ray * t;
    if (t > 0.0 && t < best && dot(p, d) >= 0.0 && dot(p * tall, p * tall) < 1.0) { best = t; face = n; }
  }
  vec3 r = ray * tall, c = uCentre * tall;
  float core = uShell[0].a, rr = dot(r, r), mid = dot(c, r) / rr, gap = length(r * mid - c);
  if (gap < core) {
    float t = mid - sqrt((core * core - gap * gap) / rr);
    vec3 p = eye + ray * t;
    if (t > 0.0 && t < best && inWedge(p)) {
      vec3 n = normalize(p * tall * tall);
      float mu = max(0.0, -dot(n, ray));
      return vec4(matter(p * 0.999, core * 0.6, 1e-4) * (0.55 + 0.6 * mu), 1.0);
    }
  }
  if (best > 1e8) return vec4(0.0);
  vec3 p = eye + ray * best;
  float grain = uPixelAngle * best / max(-dot(ray, face), 0.15);
  float light = 0.72 + 0.34 * max(0.0, -dot(ray, face));
  // The core's glow falls on the cut faces round it.
  float rad = length(p * tall);
  return vec4(matter(p, rad, grain) * light, 1.0);
}`;
