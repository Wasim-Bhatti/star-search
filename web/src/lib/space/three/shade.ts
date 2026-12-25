// Study tier: SUPPORTING
//
// How a world is lit, in WGSL, the language of WebGPU: its ground, sea, clouds and air, and the
// shadow another world throws on it.
//
// Approach and trade-offs:
//   Everything is in the world's own axes and radii, so the numbers stay small and the ground
//   never trembles. Light is worked out as light and turned into screen colours once, at the end.
//   The air is added up along the line of sight in a few steps. At each step two things matter:
//   how much sunlight got there and how much of what is scattered there gets out. The way in is a
//   sum with a known answer for air that thins evenly with height (Chapman's function, here in
//   Schueler's short form), which saves a second loop. Blue skies, red sunsets, the pale edge and
//   the blue last light past the terminator all come out of that one sum; none is painted.
//   Light scattered twice or more is left out but for a small even share.
//   An eclipse is two discs in the sky, the Sun and whatever is in front of it: the share of the
//   one that the other covers dims the ground.
export const HELPERS = /* wgsl */ `
const PI: f32 = 3.14159265;
fn toLight(c: vec3f) -> vec3f { return select(pow((c + 0.055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(0.04045)); }
fn toScreen(x: vec3f) -> vec3f {
  let y = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0));
  return select(1.055 * pow(y, vec3f(1.0 / 2.4)) - 0.055, y * 12.92, y <= vec3f(0.0031308));
}
fn hash3(p: vec3f) -> f32 { let q = fract(p * vec3f(0.1031, 0.1030, 0.0973)); let r = q + dot(q, q.yxz + 33.33); return fract((r.x + r.y) * r.z); }
fn grain(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  let a = mix(mix(hash3(i), hash3(i + vec3f(1, 0, 0)), u.x), mix(hash3(i + vec3f(0, 1, 0)), hash3(i + vec3f(1, 1, 0)), u.x), u.y);
  let b = mix(mix(hash3(i + vec3f(0, 0, 1)), hash3(i + vec3f(1, 0, 1)), u.x), mix(hash3(i + vec3f(0, 1, 1)), hash3(i + vec3f(1, 1, 1)), u.x), u.y);
  return mix(a, b, u.z) - 0.5;
}
// Finer and finer grain, each size faded out before it is smaller than a pixel.
fn rough(p: vec3f, pixel: f32) -> f32 {
  var sum = 0.0; var f = 1.0; var a = 0.5;
  for (var k = 0; k < 6; k++) { sum += a * grain(p * f + f32(k) * 17.0) * (1.0 - smoothstep(0.3, 0.8, pixel * f)); f *= 2.13; a *= 0.55; }
  return sum;
}
// Air crossed from height h (in scale heights, on a ball X scale heights wide) towards a sun at angle c, against a straight way down.
fn wayIn(X: f32, h: f32, c: f32) -> f32 {
  let s = sqrt(X + h);
  if (c >= 0.0) { return s / (s * c + 1.0) * exp(-h) * 1.2533; }
  let low = sqrt(max(1.0 - c * c, 0.0)) * (X + h);
  return min(2.0 * sqrt(low) * exp(min(X - low, 60.0)) * 1.2533 - s / (1.0 - s * c) * exp(-h) * 1.2533, 1e4);
}
fn phase(lobe: f32, c: f32) -> f32 {
  if (lobe <= 0.0) { return 0.1875 * (1.0 + c * c); }
  return 0.25 * (0.12 + 0.88 * (1.0 - lobe * lobe) / pow(1.0 + lobe * lobe - 2.0 * lobe * c, 1.5));
}
struct Air { glow: vec3f, left: vec3f };
fn along(eye: vec3f, ray: vec3f, t0: f32, t1: f32, steps: i32, sun: vec3f, flat1: f32, depth: vec4f, haze: vec4f, tint: vec3f) -> Air {
  var out: Air; out.glow = vec3f(0.0); out.left = vec3f(1.0);
  let H = depth.w; let X = 1.0 / H; let c = dot(ray, sun);
  let clear = phase(haze.y, c); let dusty = phase(0.78, c);
  let step1 = (t1 - t0) / f32(steps);
  var gone = vec3f(0.0);
  for (var i = 0; i < steps; i++) {
    let p = (eye + ray * (t0 + (f32(i) + 0.5) * step1)) * vec3f(1.0, 1.0, 1.0 / flat1);
    let r = length(p); let h = max(r - 1.0, 0.0) * X;
    let thick = exp(-h) * step1 * X; // against the whole way down
    let dust = exp(-h * 6.0) * step1 * X * 6.0 * haze.x;
    let here = depth.rgb * thick + dust;
    let mid = gone + 0.5 * here;
    let inward = depth.rgb * wayIn(X, h, dot(p, sun) / r);
    let lit = exp(-inward - mid);
    out.glow += (depth.rgb * thick * (clear + 0.035) + dust * dusty) * lit;
    gone += here;
  }
  out.glow *= tint; out.left = exp(-gone);
  return out;
}
// Where a line meets a ball of radius R, flattened: near and far, or (1, -1).
fn meets(eye: vec3f, ray: vec3f, R: f32, flat1: f32) -> vec2f {
  let k = vec3f(1.0, 1.0, 1.0 / flat1); let o = eye * k; let d = ray * k;
  let a = dot(d, d); let b = dot(o, d) / a; let gap = o - d * b; let left = R * R - dot(gap, gap);
  if (left < 0.0) { return vec2f(1.0, -1.0); }
  let w = sqrt(left / a); return vec2f(-b - w, -b + w);
}
fn hidden(at: vec3f, sun: vec3f, body: vec4f, sunWide: f32) -> f32 {
  if (body.w <= 0.0) { return 0.0; }
  let to = body.xyz - at; let far = length(to); let c = dot(to / far, sun);
  if (c <= 0.0) { return 0.0; }
  let apart = asin(clamp(length(cross(to / far, sun)), 0.0, 1.0)); let wide = asin(min(body.w / far, 1.0));
  return smoothstep(sunWide + wide, abs(wide - sunWide), apart) * min(1.0, (wide * wide) / (sunWide * sunWide));
}
`;

/**
 * The ground of a world. `raw` is the photograph, `slope` the relief map's two planes, `cloud` the
 * cloud here, a step to the east, a step to the north and a step towards the Sun.
 * `kind`: 1 with seas and clouds, 0 without. `limb` and `steep` as in worlds.ts.
 */
export const GROUND = /* wgsl */ `
fn ground(at: vec3f, eye: vec3f, sun: vec3f, raw: vec3f, slope: vec2f, cloud: vec4f, night: f32, flat1: f32, depth: vec4f, haze: vec4f, tint: vec3f, form: vec4f, bodyA: vec4f, bodyB: vec4f, bodyC: vec4f, bodyD: vec4f, sunWide: f32, pixel: f32) -> vec4f {
  let way = at - eye; let far = length(way); let ray = way / far;
  let n = normalize(at * vec3f(1.0, 1.0, 1.0 / (flat1 * flat1)));
  let east = normalize(vec3f(-at.y, at.x, 1e-5)); let north = cross(n, east);
  let mu = max(-dot(n, ray), 0.02); let day = dot(n, sun); let fine = pixel * far / max(mu, 0.15);
  var base = toLight(raw); var hill = n; var add = vec3f(0.0); var lit = max(day, 0.0);
  let kind = form.x; let limb = form.y; let steep = form.z;
  let bare = 1.0 - max(max(hidden(at, sun, bodyA, sunWide), hidden(at, sun, bodyB, sunWide)), max(hidden(at, sun, bodyC, sunWide), hidden(at, sun, bodyD, sunWide)));
  if (steep > 0.0) {
    var s = (slope * 255.0 - 128.0) / 127.0; s = sign(s) * s * s * steep;
    // Below the size of the map's own dots the small rough ground is ours, and only shows close up.
    let near = smoothstep(1.2e-3, 3e-4, fine);
    if (near > 0.0) {
      let q = at * 300.0; let w = fine * 300.0;
      let g = vec2f(rough(q + east * 0.35, w) - rough(q - east * 0.35, w), rough(q + north * 0.35, w) - rough(q - north * 0.35, w));
      s += g * near * (0.35 + 1.5 * min(length(s) * 2.0, 1.0)); base *= 1.0 + 0.3 * near * rough(q * 1.7, w * 1.7);
    }
    hill = normalize(n - east * s.x - north * s.y);
    lit = max(dot(hill, sun), 0.0) * smoothstep(-0.02, 0.04, day);
  }
  var cover = 0.0;
  if (kind > 0.5) {
    // The sea is where blue leads both others; forest is dark too, but green leads there.
    let water = smoothstep(0.02, 0.07, raw.b - raw.g) * smoothstep(0.0, 0.06, raw.b - raw.r) * smoothstep(0.36, 0.2, raw.g);
    let shallow = smoothstep(0.10, 0.34, raw.g);
    // From above, forest is duller than its photograph from close by.
    let leaf = smoothstep(0.015, 0.07, raw.g - raw.b) * smoothstep(0.34, 0.16, raw.g);
    base = mix(base, dot(base, vec3f(0.3, 0.6, 0.1)) * vec3f(1.12, 1.0, 0.62), 0.6 * leaf);
    base = mix(base * 1.05, mix(vec3f(0.0035, 0.0145, 0.042), vec3f(0.012, 0.075, 0.095), shallow), water * 0.9);
    // Light on the sea: many small waves, each a mirror.
    let half1 = normalize(sun - ray); let up = max(dot(half1, n), 1e-3); let tilt = (1.0 - up * up) / (up * up);
    let bounce = 0.02 + 0.98 * pow(1.0 - max(dot(half1, sun), 0.0), 5.0);
    let mirror = bounce * exp(-tilt / 0.034) / (0.034 * 4.0 * max(mu, 0.1) * pow(up, 4.0)) * step(0.0, day);
    let skyward = 0.02 + 0.98 * pow(1.0 - mu, 5.0);
    let edgeNoise = rough(at * 420.0, fine * 420.0) * smoothstep(1.2e-3, 3e-4, fine);
    cover = clamp(cloud.x + 2.4 * cloud.x * (1.0 - cloud.x) * edgeNoise, 0.0, 1.0);
    let dense = pow(smoothstep(0.03, 1.02, cover), 1.35); // thin cloud lets the sea through
    // The shadow falls from a cloud nearer the Sun; that same cloud's own side towards the Sun is the brighter one.
    let shade = 1.0 - 0.62 * smoothstep(0.05, 0.8, cloud.w) * (1.0 - dense);
    add += (water * mirror * 0.9 + water * skyward * vec3f(0.10, 0.20, 0.38) * lit) * (1.0 - dense) * shade * bare;
    let bump = normalize(n - (east * (cloud.y - cloud.x) + north * (cloud.z - cloud.x)) * 2.6 * (0.4 + mu));
    let side = max(dot(bump, sun), 0.0) * smoothstep(-0.04, 0.10, day);
    let ground1 = base * lit * shade; let top = vec3f(0.93, 0.945, 0.96) * mix(lit, side, 0.75) * (0.86 + 0.14 * cover);
    base = mix(ground1, top, dense) / max(lit, 1e-3);
    add += toLight(vec3f(night)) * vec3f(1.0, 0.66, 0.30) * smoothstep(0.03, -0.13, day) * (1.0 - 0.8 * dense) * 1.5;
  }
  // How ground sends light back: evenly (0), like dust that stays bright to the edge (1), or like deep cloud (above 1).
  var back = lit;
  if (limb <= 1.0) { back = mix(lit, 2.0 * lit / (lit + mu + 1e-4), limb); } else { back = pow(max(lit * mu, 1e-5), limb - 0.5) / mu; }
  var c = base * back * bare;
  // In the Earth's shadow the Moon is lit by every sunset on Earth at once.
  c += base * lit * (1.0 - bare) * vec3f(0.16, 0.034, 0.009) * form.w; // shown as in a long exposure
  if (depth.b > 0.0) {
    let shell = meets(eye, ray, 1.0 + 9.0 * depth.w, flat1); let from1 = max(shell.x, 0.0);
    let inward = exp(-depth.rgb * wayIn(1.0 / depth.w, 0.0, max(day, 0.0)));
    let air = along(eye, ray, from1, far, 12, sun, flat1, depth, haze, tint);
    c = (c * inward + base * depth.rgb * 0.42 * smoothstep(-0.12, 0.35, day) * bare + add * mix(vec3f(1.0), inward, step(0.0, day))) * air.left + air.glow * mix(0.25, 1.0, bare);
  } else { c += add; }
  return vec4f(toScreen(c * haze.z), 1.0);
}`;

/** The air seen past a world's edge. */
export const EDGE = /* wgsl */ `
fn edge(at: vec3f, eye: vec3f, sun: vec3f, flat1: f32, depth: vec4f, haze: vec4f, tint: vec3f) -> vec4f {
  let ray = normalize(at - eye);
  let shell = meets(eye, ray, 1.0 + 9.0 * depth.w, flat1);
  if (shell.y <= max(shell.x, 0.0)) { return vec4f(0.0); }
  let ball = meets(eye, ray, 1.0, flat1);
  let end = select(shell.y, ball.x, ball.y > ball.x && ball.x > 0.0);
  let air = along(eye, ray, max(shell.x, 0.0), end, 24, sun, flat1, depth, haze, tint);
  let c = toScreen(air.glow * haze.z);
  return vec4f(c, clamp(1.0 - dot(air.left, vec3f(0.333)), 0.0, 1.0));
}`;
