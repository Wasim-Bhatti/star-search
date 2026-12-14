// Builds version 2 of the Star Search map concept: Earth at the centre.
//
// Study tier: PLUMBING (a drawing script for a design concept; no product code depends on it)
//
//   node docs/design/concept/source/build-concept-v2.mjs                         writes project/V2-*.dc.html
//   PREVIEW_DIR=/tmp/x SATOSHI=... NEWSREADER=... node ...                         also writes previews, fonts inlined
//
// Everything drawn is illustrative. The population of stars is generated from a fixed seed with a rough
// luminosity function and a catalogue brightness limit (magnitude 12), so that far views thin out the way
// real catalogues do. Named stars use rounded textbook values. The ASCII portrait follows the rule written
// in docs/design/MAP_CONCEPT.md ("The portrait rule"); portrait() below is that rule.

import fs from "node:fs";
import path from "node:path";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const PROJECT = path.resolve(HERE, "..", "project");
const PREVIEW = process.env.PREVIEW_DIR || null;
const BLOB = { sans: "/_blob/e2c1c262afdcc5392cfecafe1efb403a", serif: "/_blob/923d4c2d00df8eb59407a67068868446" };

const T = {
  ground: "#11110f", text: "#edebe6", muted: "#a9a59d", faint: "#807c75", line: "#3a3935", accent: "#e3c58a",
  sky: "#0c0c0b", veil: "rgba(17,17,15,.88)", selected: "#2a2925",
};
const SANS = "Satoshi, system-ui, sans-serif";
const SERIF = "Newsreader, Georgia, serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, 'DejaVu Sans Mono', monospace"; // single quotes: it sits inside a style attribute

/* ---------- numbers and colour ---------- */

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const f1 = (v) => Math.round(v * 10) / 10;
const lerp = (a, b, t) => a + (b - a) * t;
const BLACKBODY = [
  [3000, [255, 180, 107]], [3500, [255, 195, 138]], [4000, [255, 206, 166]], [4500, [255, 218, 187]],
  [5000, [255, 228, 206]], [5500, [255, 237, 222]], [6000, [255, 243, 239]], [6500, [255, 249, 253]],
  [7000, [245, 243, 255]], [8000, [227, 232, 255]], [10000, [204, 219, 255]], [13000, [188, 208, 255]], [20000, [168, 197, 255]],
];
function starColour(k) {
  const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  if (k <= BLACKBODY[0][0]) return hex(BLACKBODY[0][1]);
  for (let i = 1; i < BLACKBODY.length; i++) {
    const [k1, c1] = BLACKBODY[i], [k0, c0] = BLACKBODY[i - 1];
    if (k <= k1) return hex(c0.map((v, j) => lerp(v, c1[j], (k - k0) / (k1 - k0))));
  }
  return hex(BLACKBODY.at(-1)[1]);
}
const fmt = (n) => n.toLocaleString("en-GB");

/* ---------- the population ---------- */

// Wasim's classes (2026-12-13): sure when the parallax is at least 10 times its error, rough at 3 to 10,
// unknown below 3. frac is error / parallax, so sure is frac <= 0.1 and unknown is frac > 1/3.
const dclass = (s) => (s.frac <= 0.1 ? "sure" : s.frac <= 1 / 3 ? "rough" : "unknown");
const rangeOf = (s) => s.range || [s.d / (1 + s.frac), s.d / (1 - s.frac)];

// Rough classes: share of stars, luminosity range (Sun = 1), temperature range (K).
// Radius always follows from luminosity and temperature (Stefan-Boltzmann), so size, colour and brightness agree.
const CLASSES = [
  ["red dwarf", 0.7, [0.0008, 0.07], [2800, 3900]],
  ["orange dwarf", 0.13, [0.1, 0.6], [3900, 5200]],
  ["Sun-like", 0.08, [0.6, 1.6], [5200, 6000]],
  ["yellow-white", 0.04, [1.6, 6], [6000, 7500]],
  ["white", 0.015, [6, 40], [7500, 10000]],
  ["blue-white", 0.004, [40, 20000], [10000, 25000]],
  ["giant", 0.025, null, null],
  ["white dwarf", 0.0055, null, null],
  ["supergiant", 0.0005, null, null],
];
const gaussFrom = (rng) => () => Math.sqrt(-2 * Math.log(Math.max(rng(), 1e-9))) * Math.cos(2 * Math.PI * rng());
function makeStar(rng, d) {
  const g = gaussFrom(rng);
  let r = rng(), cls = CLASSES[0];
  for (const c of CLASSES) if ((r -= c[1]) < 0) { cls = c; break; }
  const t = rng();
  let L, teff;
  if (cls[0] === "giant") {
    if (rng() < 0.35) { teff = 4750 + g() * 90; L = 50 * 10 ** (g() * 0.08); } // the red clump
    else { teff = 5100 - 1350 * t + g() * 80; L = 10 ** (1.3 + 1.6 * t + g() * 0.15); }
  } else if (cls[0] === "white dwarf") {
    teff = Math.exp(lerp(Math.log(6000), Math.log(22000), t)); L = 0.012 ** 2 * (teff / 5772) ** 4 * 10 ** (g() * 0.1);
  } else if (cls[0] === "supergiant") {
    teff = Math.exp(lerp(Math.log(3500), Math.log(20000), rng())); L = 10 ** lerp(4, 5.2, t);
  } else {
    L = 10 ** (lerp(Math.log10(cls[2][0]), Math.log10(cls[2][1]), t) + g() * 0.12);
    teff = lerp(cls[3][0], cls[3][1], t) * (1 + g() * 0.025);
  }
  const R = Math.sqrt(L) * (5772 / teff) ** 2;
  const m = 4.83 - 2.5 * Math.log10(L) + 5 * Math.log10(d / 3.2616 / 10);
  const plx = 1000 / (d / 3.2616); // milliarcseconds
  let sigma = m < 3 ? 0.2 + rng() * 0.6 : 0.02 + 0.06 * rng();
  if (rng() < 0.03) sigma = plx * (0.4 + rng()); // a companion without its own good parallax
  return { d, l: rng() * 360, teff, L, R, m, frac: sigma / plx, curve: rng() < 0.06, cls: cls[0] };
}
// Distance drawn from the volume around us: a sphere out to 500 ly, then the Galaxy's disc (about 1,000 ly thick).
function sampleDistance(rng, Rmax) {
  const A = (4 / 3) * Math.PI * Math.min(Rmax, 500) ** 3;
  const B = Rmax > 500 ? Math.PI * 1000 * (Rmax ** 2 - 500 ** 2) : 0;
  const u = rng() * (A + B);
  return u < A ? Math.cbrt(u / ((4 / 3) * Math.PI)) : Math.sqrt(500 ** 2 + (u - A) / (Math.PI * 1000));
}
const DENSITY = 0.003; // stars per cubic light year near the Sun (rounded; illustrative)
// The stars a view would show: a catalogue to magnitude 12, plus every star within 40 ly. Subsampled evenly
// to at most `cap` so a phone could draw it; relative densities stay true.
function viewStars(v, cap, seed = 1) {
  const W = v.mapW || v.W;
  const Rmax = Math.max(...[[0, 0], [W, 0], [0, v.H], [W, v.H]].map(([x, y]) => Math.hypot(x - v.cx, y - v.cy))) / v.s;
  const rng = mulberry32(seed + Math.round(Rmax));
  const volume = (4 / 3) * Math.PI * Math.min(Rmax, 500) ** 3 + (Rmax > 500 ? Math.PI * 1000 * (Rmax ** 2 - 500 ** 2) : 0);
  const pilot = [];
  for (let i = 0; i < 20000; i++) { const d = sampleDistance(rng, Rmax); const s = makeStar(rng, d); if (d > 0.5 && (s.m < 12 || d < 40)) pilot.push(1); }
  const expected = DENSITY * volume * (pilot.length / 20000);
  const n = Math.min(cap, Math.round(expected));
  const out = [];
  for (let tries = 0; out.length < n && tries < 3e6; tries++) {
    const d = sampleDistance(rng, Rmax);
    if (d < 0.5) continue;
    const s = makeStar(rng, d);
    if (s.m > 12 && d > 40) continue;
    const [x, y] = place(v, s);
    if (x < -10 || y < -10 || x > W + 10 || y > v.H + 10) continue;
    out.push(s);
  }
  return out;
}

// The first release's selection (MAP_DATA.md): every star within 100 light years, or brighter than
// magnitude 6.5. 11,756 stars in the real build; the drawing generates the same number by the same rule.
function genBase() {
  // Counts per distance shell, and the sure / rough / unknown mix in each, are the real base catalogue's
  // (docs/data/MAP_DATA.md, observed 2026-12-14). Positions, colours and brightnesses are generated.
  const SHELLS = [
    [0.5, 10, [11, 0, 0]], [10, 100, [3853, 11, 332]], [100, 1000, [6347, 82, 35]], [1000, 10000, [941, 114, 18]], [10000, 15000, [2, 3, 6]],
  ];
  const rng = mulberry32(2026);
  const out = [];
  for (const [a, b, mix] of SHELLS) {
    const total = mix[0] + mix[1] + mix[2];
    let n = 0;
    for (let t = 0; n < total && t < 3e7; t++) {
      const d = sampleDistance(rng, b);
      if (d <= a) continue;
      const s = makeStar(rng, d);
      if (b <= 100 ? !(s.m < 11.5 || d < 20) : s.m > 6.5) continue;
      const k = n < mix[0] ? 0 : n < mix[0] + mix[1] ? 1 : 2; // the shell's real mix of classes
      s.frac = k === 0 ? 0.005 + 0.09 * rng() : k === 1 ? 0.11 + 0.2 * rng() : 0.4 + rng();
      out.push(s);
      n++;
    }
  }
  return out;
}

let BASE_CACHE = null;
const BASE_STARS = () => (BASE_CACHE ||= genBase());
function inViewBase(v, cap) {
  const W = v.mapW || v.W;
  const rng = mulberry32(77);
  const all = BASE_STARS().filter((s) => { const [x, y] = place(v, s); return x > -10 && y > -10 && x < W + 10 && y < v.H + 10; });
  return all.length > cap ? all.filter(() => rng() < cap / all.length) : all;
}

// Rounded textbook values, for the drawing only. l is galactic longitude in degrees (approximate).
const NAMED = [
  { name: "Proxima Centauri", d: 4.2, l: 313.9, teff: 3000, R: 0.15, L: 0.0017, m: 11.1, frac: 0.001 },
  { name: "Alpha Centauri", d: 4.4, l: 315.7, teff: 5800, R: 1.2, L: 1.5, m: -0.3, frac: 0.002 },
  { name: "Barnard’s Star", d: 6.0, l: 31.0, teff: 3200, R: 0.19, L: 0.0035, m: 9.5, frac: 0.001 },
  { name: "Wolf 359", d: 7.9, l: 244.0, teff: 2800, R: 0.16, L: 0.001, m: 13.5, frac: 0.002 },
  { name: "Lalande 21185", d: 8.3, l: 185.1, teff: 3500, R: 0.39, L: 0.02, m: 7.5, frac: 0.001 },
  { name: "Sirius", d: 8.6, l: 227.2, teff: 9900, R: 1.7, L: 25, m: -1.46, frac: 0.004 },
  { name: "Epsilon Eridani", d: 10.5, l: 195.8, teff: 5100, R: 0.74, L: 0.34, m: 3.7, frac: 0.002 },
  { name: "Procyon", d: 11.5, l: 213.7, teff: 6500, R: 2.0, L: 7, m: 0.34, frac: 0.004 },
  { name: "Tau Ceti", d: 11.9, l: 173.1, teff: 5300, R: 0.79, L: 0.52, m: 3.5, frac: 0.002 },
  { name: "Altair", d: 16.7, l: 47.7, teff: 7700, R: 1.8, L: 10, m: 0.77, frac: 0.005 },
  { name: "Vega", d: 25, l: 67.4, teff: 9600, R: 2.4, L: 40, m: 0.03, frac: 0.005 },
  { name: "Arcturus", d: 37, l: 15.1, teff: 4300, R: 25, L: 170, m: -0.05, frac: 0.008 },
  { name: "Aldebaran", d: 65, l: 181.0, teff: 3900, R: 44, L: 400, m: 0.86, frac: 0.02 },
  { name: "Algol", d: 90, l: 149.0, teff: 13000, R: null, L: null, m: 2.1, frac: 0.01, curve: true },
  { name: "Polaris", d: 430, l: 123.3, teff: 6000, R: 37, L: 1260, m: 2.0, frac: 0.06 },
  { name: "Betelgeuse", d: 498, l: 199.8, teff: 3600, R: 760, L: 90000, m: 0.5, frac: 0.2, range: [415, 620] },
  { name: "Rigel", d: 863, l: 209.2, teff: 12100, R: 79, L: 120000, m: 0.13, frac: 0.09 },
  { name: "Deneb", d: 1412, l: 84.3, teff: 8500, R: 200, L: 200000, m: 1.25, frac: 0.25, range: [1130, 1880] },
];
const byName = (n) => NAMED.find((s) => s.name === n);
const ALGOL = byName("Algol");

// Algol's ten closest by fingerprint, among stars that have a light curve: placed by hand for the drawing.
const MATCHES = [
  [60, 262], [140, 35], [210, 118], [330, 300], [480, 190], [650, 72], [820, 236], [1300, 160], [1900, 335], [2400, 20],
].map(([d, l], i) => ({ d, l, teff: [11000, 9500, 15000, 7800, 12500, 6200, 10500, 18000, 8800, 14000][i], m: 5 + i * 0.5, frac: d > 1000 ? 0.14 : 0.03, curve: true, match: i + 1 }));
const NOTES = ["Deep, short dip", "Faint second dip", "A little shallower", "Clear second dip", "Shallower", "Deep, longer dip", "Shallower", "Deep, short dip", "Faint second dip", "Shallower"];

/* ---------- light curve (illustrative shape) ---------- */

const ALGOL_CURVE = { period: 2.867, depth: 0.68, width: 0.07, second: 0.04, t0: 0.6 };
function eclipse(phase, p) {
  const d = Math.min(phase, 1 - phase), d2 = Math.abs(phase - 0.5);
  const dip = (x, w) => Math.max(0, 1 - (x / w) ** 2) ** 1.5;
  return 1 - p.depth * dip(d, p.width) - p.second * dip(d2, p.width * 1.05) - 0.008 * Math.cos(4 * Math.PI * phase);
}
const flux = (p, t) => eclipse((((t - p.t0) / p.period) % 1 + 1) % 1, p);
function chart({ w, h, days = 7, playhead = false }) {
  const L = 40, R = 6, Tp = 8, B = 24, pw = w - L - R, ph = h - Tp - B, range = [0.25, 1.08];
  const X = (v) => L + v * pw, Y = (v) => Tp + (1 - (v - range[0]) / (range[1] - range[0])) * ph;
  const rng = mulberry32(99);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(rng(), 1e-9))) * Math.cos(2 * Math.PI * rng());
  let dots = "";
  for (let i = 0; i < 700; i++) { const u = i / 699; dots += `<circle cx="${f1(X(u))}" cy="${f1(Y(flux(ALGOL_CURVE, u * days) + g() * 0.008))}" r="1"></circle>`; }
  let ax = [[1, "100%"], [0.5, "50%"]].map(([v, t]) => `<line x1="${L}" x2="${w - R}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="${T.line}"></line><text x="${L - 8}" y="${f1(Y(v) + 4)}" text-anchor="end">${t}</text>`).join("");
  for (let d = 0; d < days; d++) ax += `<text x="${f1(X(d / days))}" y="${h - 6}" text-anchor="${d ? "middle" : "start"}">${d}</text>`;
  ax += `<text x="${w - R}" y="${h - 6}" text-anchor="end">${days} days</text>`;
  const head = playhead ? `<g class="playhead"><line x1="${L}" x2="${L}" y1="${Tp}" y2="${Tp + ph}" stroke="${T.accent}" opacity="0.8"></line></g>` : "";
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Algol's brightness over ${days} days: steady, with a deep dip about every three days. Illustrative." style="display: block; overflow: visible"><g fill="${T.faint}" font-family="${SANS}" font-size="11">${ax}</g><g fill="${T.text}" opacity="0.78">${dots}</g>${head}</svg>`;
}

/* ---------- the ASCII portrait: a fixed rule, repeatable from the data ---------- */

const GLYPHS = " .·:+*"; // the home page galaxy's ramp, faintest to brightest
function hashId(id) { let h = 2166136261; for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
function noise(c, r) { const n = Math.sin(c * 127.1 + r * 311.7) * 43758.5453; return n - Math.floor(n); }
export function portrait({ teff, radius, luminosity, id }, { cols = 31, rows = 15 } = {}) {
  const cx = (cols - 1) / 2, cy = (rows - 1) / 2;
  const colour = teff ? starColour(teff) : T.muted; // no temperature: neutral grey, said in words beside it
  const lines = [];
  if (!radius) { // width unknown: an outline at the Sun's size, never a guessed disc
    const R = Math.min(3.8, cy - 0.6);
    for (let r = 0; r < rows; r++) {
      let line = "";
      for (let c = 0; c < cols; c++) { const d = Math.hypot((c - cx) * 0.6, r - cy); line += Math.abs(d - R) < 0.42 ? "·" : " "; }
      lines.push(line.replace(/\s+$/, ""));
    }
    return { text: lines.join("\n"), colour, form: "width unknown" };
  }
  const R = clamp(3.8 + 1.6 * Math.log10(radius), 1.6, cy - 0.6); // disc: log of the radius, in rows
  const G = luminosity ? 0.35 + 0.45 * Math.log10(luminosity + 1) : 0; // glow: log of the true brightness; none if unknown
  const salt = hashId(id) % 997; // texture only: decorative, like the galaxy's grain
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      const x = (c - cx) * 0.6, y = r - cy, d = Math.hypot(x, y); // 0.6: a character is narrower than a line is tall
      const I = d <= R ? 0.55 + 0.45 * Math.sqrt(1 - (d / R) ** 2) : G ? 0.5 * Math.exp(-(d - R) / G) : 0;
      const grain = 0.86 + 0.14 * noise(c + salt, r);
      line += GLYPHS[clamp(Math.floor(I * grain * GLYPHS.length), 0, GLYPHS.length - 1)];
    }
    lines.push(line.replace(/\s+$/, ""));
  }
  return { text: lines.join("\n"), colour, form: luminosity ? "full" : "glow unknown" };
}

function portraitBlock(star, opts = {}, size = 11) {
  const p = portrait({ teff: star.teff, radius: star.R, luminosity: star.L, id: star.tic || star.name }, opts);
  const what = p.form === "width unknown" ? "an outline: its width is not yet known" : "drawn in characters from its temperature, width and true brightness";
  return `<pre class="${opts.cls || ""}" role="img" aria-label="Portrait of ${star.name}, ${what}" style="margin: 0; color: ${p.colour}; font: ${size}px/${size}px ${MONO}; letter-spacing: 0; white-space: pre">${p.text}</pre>`;
}

/* ---------- markup pieces ---------- */

const ICON = {
  search: '<circle cx="8.5" cy="8.5" r="5.5"></circle><path d="M12.6 12.6 17 17"></path>',
  plus: '<path d="M10 4v12M4 10h12"></path>', minus: '<path d="M4 10h12"></path>',
  pause: '<path d="M7.5 5v10M12.5 5v10"></path>', close: '<path d="M5 5l10 10M15 5 5 15"></path>',
  sound: '<path d="M3.5 8h3l4-3.2v10.4l-4-3.2h-3z"></path><path d="M13.5 7.2a4 4 0 0 1 0 5.6"></path>',
  around: '<circle cx="10" cy="10" r="1.4"></circle><circle cx="10" cy="10" r="4.5"></circle><circle cx="10" cy="10" r="8" stroke-dasharray="1.5 2.5"></circle>',
  sky: '<circle cx="5" cy="6" r="1.3"></circle><circle cx="13.5" cy="4.5" r="1"></circle><circle cx="9.5" cy="11" r="1.6"></circle><circle cx="15" cy="14.5" r="1"></circle><circle cx="4.5" cy="15" r="0.9"></circle>',
  hr: '<path d="M3 3v14h14"></path><circle cx="7" cy="7" r="1"></circle><circle cx="10" cy="10" r="1"></circle><circle cx="13" cy="13" r="1"></circle><circle cx="14" cy="6" r="1.3"></circle>',
  size: '<circle cx="6" cy="13" r="2"></circle><circle cx="13" cy="9" r="5"></circle>',
  motion: '<path d="M3 14 15 6"></path><path d="M10.5 5.5 15 6l-1.2 4.4"></path>',
  light: '<path d="M2 10h4.5l1.8-4.5 2.4 9 1.8-4.5H18"></path>',
  chevron: '<path d="M6 8l4 4 4-4"></path>',
};
const icon = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
const tag = (t) => `<span style="display: inline-block; padding: 4px 8px; border: 1px solid ${T.line}; border-radius: 16px; color: ${T.faint}; font-size: 12px; line-height: 1; white-space: nowrap">${t}</span>`;
const circleButton = (label, n) => `<button type="button" aria-label="${label}" title="${label}" style="display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 1px solid ${T.line}; border-radius: 50%; background: ${T.veil}; color: ${T.muted}; cursor: pointer">${icon(n)}</button>`;
function pill(label, { strong = false, iconName = null } = {}) {
  return `<button type="button" style="display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 18px; box-sizing: border-box; border: 1px solid ${strong ? T.muted : T.line}; border-radius: 22px; background: ${T.veil}; color: ${T.text}; font: 500 15px/1 ${SANS}; white-space: nowrap; cursor: pointer">${iconName ? icon(iconName, 16) : ""}${label}</button>`;
}
const textLink = (l, size = 15) => `<a href="#" style="color: ${T.text}; font-size: ${size}px; text-decoration: underline 1px ${T.line}; text-underline-offset: 0.3em; white-space: nowrap">${l}</a>`;
const wordmark = (s = 22) => `<a href="#" style="color: ${T.text}; font-family: ${SERIF}; font-size: ${s}px; line-height: 1; font-weight: 500; text-decoration: none; white-space: nowrap">Star Search</a>`;
function searchField(width, id) {
  return `<div style="position: relative; width: ${width}px"><label for="${id}" style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%)">Find a star</label><span style="position: absolute; left: 16px; top: 13px; color: ${T.faint}; display: flex">${icon("search")}</span><input id="${id}" type="search" placeholder="Find a star by name or number" style="width: 100%; height: 44px; box-sizing: border-box; padding: 0 16px 0 44px; border: 1px solid ${T.line}; border-radius: 22px; background: ${T.veil}; color: ${T.text}; font: 15px ${SANS}; outline: none"></div>`;
}
const abs = (style, inner) => `<div style="position: absolute; ${style}">${inner}</div>`;
const caps = (t, size = 13, color = T.faint) => `<span style="color: ${color}; font-family: ${SERIF}; font-size: ${size}px; line-height: 20px; letter-spacing: 0.14em; text-transform: uppercase; white-space: nowrap">${t}</span>`;

const ARRANGEMENTS = [["Around us", "around"], ["Colour and brightness", "hr"]]; // first release (decided 2026-12-13)
function switcher(active) {
  const seg = (name, ic) => {
    const on = name === active;
    return `<button type="button" aria-pressed="${on}" style="display: inline-flex; align-items: center; gap: 7px; height: 36px; padding: 0 13px; border: 0; border-radius: 18px; background: ${on ? T.selected : "transparent"}; color: ${on ? T.text : T.muted}; font: 500 14px/1 ${SANS}; white-space: nowrap; cursor: pointer">${icon(ic, 16)}${name}</button>`;
  };
  return `<div role="group" aria-label="Arrange the stars by" style="display: flex; align-items: center; gap: 2px; padding: 3px; border: 1px solid ${T.line}; border-radius: 22px; background: ${T.veil}">${ARRANGEMENTS.map(([n, i]) => seg(n, i)).join("")}<span aria-hidden="true" style="width: 1px; height: 22px; margin: 0 6px; background: ${T.line}"></span>${seg("How light changes", "light")}</div>`;
}
function phoneSwitcher(active) {
  return `<button type="button" aria-haspopup="dialog" style="display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 14px 0 16px; border: 1px solid ${T.line}; border-radius: 22px; background: ${T.veil}; color: ${T.text}; font: 500 15px/1 ${SANS}; cursor: pointer"><span style="color: ${T.faint}">Arranged</span>${active}${icon("chevron", 16)}</button>`;
}
function frame(w, h, inner) {
  return `<div style="position: relative; width: ${w}px; height: ${h}px; overflow: hidden; background: ${T.sky}; color: ${T.muted}; font-family: ${SANS}; font-size: 17px; line-height: 28px; -webkit-font-smoothing: antialiased; font-synthesis: none">\n${inner}\n</div>`;
}
function topBar(w, { search = true, right = true } = {}) {
  return abs(`left: 40px; right: 40px; top: 28px; display: flex; align-items: center; justify-content: space-between`,
    `<div style="display: flex; align-items: center; gap: 32px">${wordmark()}${search ? searchField(320, "find-" + w) : ""}</div>${right ? `<nav aria-label="About" style="display: flex; align-items: center; gap: 28px">${textLink("How it works")}${textLink("About the data")}${tag("Illustrative")}</nav>` : ""}`);
}
const phoneTop = (right) => abs(`left: 20px; right: 20px; top: 22px; display: flex; align-items: center; justify-content: space-between`, `${wordmark(20)}${right ?? tag("Illustrative")}`);

/* ---------- the Earth-centred map ---------- */

// Seen from above the Milky Way's disc. Each star sits at its true distance from us, in its direction
// around the Galaxy (galactic longitude, with the Galaxy's centre straight up). Height above or below the
// disc is folded in, so distance from the centre of the screen is always the real distance.
function place(v, s) {
  const a = (s.l * Math.PI) / 180;
  return [v.cx - Math.sin(a) * s.d * v.s, v.cy - Math.cos(a) * s.d * v.s];
}
function fade(x, y, zones) {
  let f = 1;
  for (const [zx, zy, zw, zh, pad = 40] of zones) {
    const d = Math.hypot(Math.max(zx - x, 0, x - (zx + zw)), Math.max(zy - y, 0, y - (zy + zh)));
    if (d < pad) f = Math.min(f, 0.05 + 0.95 * (d / pad) ** 1.6);
  }
  return f;
}
function aroundSVG(v, { zones = [], rings = [], lastView = null, cap = 3200, dimOthers = false, highlight = [], threads = null, edgeLabels = true } = {}) {
  const { W, H } = v;
  const rest = inViewBase(v, cap);
  const named = NAMED.filter((s) => { const [x, y] = place(v, s); if (lastView && s.d < lastView) return true; return x > -10 && y > -10 && x < (v.mapW || W) + 10 && y < H + 10; });
  const halos = [], cores = [], rim = [];
  const rimR = v.rim || Math.min(v.cx, (v.mapW || W) - v.cx, v.cy, H - v.cy) - 14;
  for (const s of [...rest, ...named, ...(threads || [])]) {
    if (dclass(s) === "unknown" && !s.match) { // no false depth: direction only, on the rim
      const a = (s.l * Math.PI) / 180;
      rim.push(`<circle cx="${f1(v.cx - Math.sin(a) * rimR)}" cy="${f1(v.cy - Math.cos(a) * rimR)}" r="1.1" fill="${T.faint}" opacity="${f1(fade(v.cx - Math.sin(a) * rimR, v.cy - Math.cos(a) * rimR, zones) * 90) / 100}"></circle>`);
      continue;
    }
    const [x, y] = place(v, s);
    const f = fade(x, y, zones) * (dimOthers && !s.curve ? 0.3 : 1);
    if (lastView && s.d < lastView && !highlight.some((h) => h.star === s)) { // the last view, folded into quiet dust
      cores.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="0.5" fill="${T.muted}" opacity="${f1(0.4 * f * 100) / 100}"></circle>`);
      continue;
    }
    const r = clamp(0.55 + (12 - s.m) * 0.17, 0.55, 2.8);
    const o = (0.5 + 0.5 * clamp((12 - s.m) / 8, 0, 1)) * f;
    if (o < 0.04) continue;
    const c = starColour(s.teff);
    const cls = s.name === "Algol" ? ' class="algol"' : "";
    if (s.m < 6) halos.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 2.6)}" fill="${c}" opacity="${f1(0.2 * f * 100) / 100}"></circle>`);
    if (dclass(s) === "rough") {
      const a = (s.l * Math.PI) / 180, [lo, hi] = rangeOf(s);
      const p = (d) => [v.cx - Math.sin(a) * d * v.s, v.cy - Math.cos(a) * d * v.s];
      const [x0, y0] = p(lo), [x1, y1] = p(hi);
      if (s.name && Math.hypot(x1 - x0, y1 - y0) > 3) cores.push(`<line x1="${f1(x0)}" y1="${f1(y0)}" x2="${f1(x1)}" y2="${f1(y1)}" stroke="${c}" stroke-width="1" opacity="${f1(o * 50) / 100}"></line>`);
      cores.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(Math.max(r, 2))}" fill="${T.sky}" stroke="${c}" stroke-width="1" opacity="${f1(o * 100) / 100}"></circle>`);
    } else cores.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${c}" opacity="${f1(o * 100) / 100}"${cls}></circle>`);
    if (false) {
      const a = (s.l * Math.PI) / 180, p = (d) => [v.cx - Math.sin(a) * d * v.s, v.cy - Math.cos(a) * d * v.s];
      const [x0, y0] = p(s.range[0]), [x1, y1] = p(s.range[1]);
      cores.push(`<line x1="${f1(x0)}" y1="${f1(y0)}" x2="${f1(x1)}" y2="${f1(y1)}" stroke="${c}" stroke-width="1" stroke-dasharray="1 3" opacity="0.8"></line>`);
    }
  }
  let back = "";
  for (const ring of rings) back += `<circle cx="${v.cx}" cy="${v.cy}" r="${f1(ring * v.s)}" fill="none" stroke="${T.line}" stroke-width="1" stroke-dasharray="1 4" opacity="0.9"></circle>`;
  if (lastView) back += `<circle cx="${v.cx}" cy="${v.cy}" r="${f1(lastView * v.s)}" fill="none" stroke="${T.faint}" stroke-width="1" opacity="0.7"></circle>`;
  let front = `<circle cx="${v.cx}" cy="${v.cy}" r="9" fill="none" stroke="${T.text}" stroke-width="1" opacity="0.8"></circle><circle cx="${v.cx}" cy="${v.cy}" r="2.2" fill="${T.text}"></circle>`;
  for (const h of highlight) {
    const [x, y] = place(v, h.star);
    front += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${h.r || 13}" fill="none" stroke="${h.color || T.accent}" stroke-width="1"${h.dash ? ' stroke-dasharray="2 3"' : ""}></circle>`;
  }
  if (threads) {
    const [ax, ay] = place(v, ALGOL);
    let lines = "", marks = "";
    for (const s of threads) {
      let [x, y] = place(v, s);
      const [bx0, by0, bx1, by1] = v.clip || [8, 8, W - 8, H - 8];
      const off = x < bx0 || y < by0 || x > bx1 || y > by1;
      if (off) { // clip to the edge of the map and say how far it really is
        const t = Math.min(...[(x < bx0 ? (bx0 - ax) / (x - ax) : 1), (x > bx1 ? (bx1 - ax) / (x - ax) : 1), (y < by0 ? (by0 - ay) / (y - ay) : 1), (y > by1 ? (by1 - ay) / (y - ay) : 1)]);
        x = ax + (x - ax) * t; y = ay + (y - ay) * t;
        lines += `<line x1="${f1(ax)}" y1="${f1(ay)}" x2="${f1(x)}" y2="${f1(y)}" stroke-dasharray="3 4"></line>`;
      } else {
        lines += `<line x1="${f1(ax)}" y1="${f1(ay)}" x2="${f1(x)}" y2="${f1(y)}"></line>`;
        marks += `<circle cx="${f1(x)}" cy="${f1(y)}" r="6" fill="none" stroke="${T.accent}" opacity="0.9"></circle>`;
      }
      marks += `<text x="${f1(x + (off ? (x > ax ? -70 : 6) : 9))}" y="${f1(y + (off ? (y < ay ? 16 : -8) : -7))}" fill="${T.muted}" font-family="${SANS}" font-size="11" font-weight="500">${s.match}${off ? ` · ${fmt(s.d)} ly` : ""}</text>`;
    }
    front += `<g stroke="${T.accent}" stroke-width="1" opacity="0.55">${lines}</g>${marks}`;
  }
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position: absolute; left: 0; top: 0; display: block"><rect width="${W}" height="${H}" fill="${T.sky}"></rect>${back}<defs><filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"></feGaussianBlur></filter></defs><g filter="url(#soft)">${halos.join("")}</g><circle cx="${v.cx}" cy="${v.cy}" r="${f1(rimR)}" fill="none" stroke="${T.line}" stroke-width="1" stroke-dasharray="2 6" opacity="0.7"></circle><g>${rim.join("")}</g><g>${cores.join("")}</g>${front}</svg>`;
}
function ringLabels(v, rings, unit = "light years") {
  return rings.map((d, i) => abs(`left: ${Math.round(v.cx + 8)}px; top: ${Math.round(v.cy - d * v.s - 22)}px; color: ${T.faint}; font-size: 12px; line-height: 16px; white-space: nowrap`, `${fmt(d)}${i === rings.length - 1 ? " " + unit : ""}`)).join("");
}
function starLabel(v, s, { dx = 14, dy = -10, sub = null, size = 15, anchor = "left" } = {}) {
  const [x, y] = place(v, s);
  const pos = anchor === "left" ? `left: ${Math.round(x + dx)}px` : `right: ${Math.round(v.W - x + dx)}px; text-align: right`;
  return abs(`${pos}; top: ${Math.round(y + dy)}px; white-space: nowrap`,
    `<div style="color: ${T.text}; font-family: ${SERIF}; font-size: ${size}px; line-height: 18px; font-weight: 500">${s.name}</div>${sub !== "" ? `<div style="color: ${T.faint}; font-size: 12px; line-height: 16px">${sub ?? `${distanceText(s)}`}</div>` : ""}`);
}
function labelZone(v, s, { dx = 14, dy = -10, sub = null, size = 15, anchor = "left" } = {}) {
  const [x, y] = place(v, s);
  const t = sub ?? distanceText(s);
  const w = Math.max(s.name.length * size * 0.52, t.length * 6.3) + 6;
  return [anchor === "left" ? x + dx - 3 : x - dx - w + 3, y + dy - 2, w, t === "" ? 22 : 38, 10];
}
// The first release holds every catalogued star within 100 ly, and only naked-eye stars beyond. Say so at the edge.
function edgeNote(v, angle = 225, width = 190) {
  const a = (angle * Math.PI) / 180, r = 100 * v.s;
  const x = v.cx - Math.sin(a) * r, y = v.cy - Math.cos(a) * r;
  const left = Math.sin(a) > 0 ? x - width - 10 : x + 10;
  return {
    html: abs(`left: ${Math.round(left)}px; top: ${Math.round(y - 10)}px; width: ${width}px; color: ${T.muted}; font-size: 12px; line-height: 16px; text-align: ${Math.sin(a) > 0 ? "right" : "left"}`, "100 light years: every catalogued star inside; beyond, only stars you can see by eye"),
    zone: [left - 4, y - 14, width + 8, 44, 12],
  };
}
const captionZone = (W) => [W / 2 - 215, 92, 430, 22, 10];
function distanceText(s) {
  if (dclass(s) === "rough") { const [lo, hi] = rangeOf(s); const r2 = (n) => fmt(Number(n.toPrecision(2))); return `${r2(lo)} to ${r2(hi)} light years`; }
  const d = s.d < 20 ? s.d.toFixed(1) : fmt(Math.round(s.d / (s.d < 200 ? 1 : 10)) * (s.d < 200 ? 1 : 10));
  return `${s.frac > 0.03 ? "about " : ""}${d} light years`;
}
const centreLabel = (v, text = "Sun and Earth", dy = 14, side = "below") => side === "left"
  ? abs(`right: ${v.W - v.cx + 14}px; top: ${v.cy - 8}px; text-align: right; color: ${T.muted}; font-size: 12px; line-height: 16px; white-space: nowrap`, text)
  : abs(`left: ${v.cx - 60}px; top: ${v.cy + dy}px; width: 120px; text-align: center; color: ${T.muted}; font-size: 12px; line-height: 16px`, text);

// The ladder: where this view sits on a scale of tens. 1 to 10,000 light years.
function ladder(x, top, height, viewR, { compact = false } = {}) {
  const lo = 0, hi = 4, Y = (ly) => top + height - ((Math.log10(ly) - lo) / (hi - lo)) * height;
  let ticks = "";
  for (let k = lo; k <= hi; k++) {
    const y = Y(10 ** k);
    ticks += `<div style="position: absolute; left: ${x}px; top: ${Math.round(y) - 8}px; display: flex; align-items: center; gap: 8px; color: ${T.faint}; font-size: 12px; line-height: 16px; white-space: nowrap"><span style="display: inline-block; width: 8px; height: 1px; background: ${T.faint}"></span>${fmt(10 ** k)}${k === hi ? " ly" : ""}</div>`;
  }
  const yv = Y(viewR);
  return `<div aria-label="Scale: this view reaches ${fmt(viewR)} light years in every direction" role="img">
<div style="position: absolute; left: ${x}px; top: ${top}px; width: 1px; height: ${height}px; background: ${T.line}"></div>${ticks}
<div style="position: absolute; left: ${x - 5}px; top: ${Math.round(yv) - 5}px; width: 11px; height: 11px; box-sizing: border-box; border-radius: 50%; background: ${T.text}"></div>
${compact ? "" : `<div style="position: absolute; left: ${x - 160}px; top: ${Math.round(yv) - 22}px; width: 140px; text-align: right; color: ${T.text}; font-size: 13px; line-height: 18px">This view<br><span style="color: ${T.faint}">${fmt(viewR)} light years out</span></div>`}
<div style="position: absolute; left: ${x - 60}px; top: ${top + height + 18}px; width: 140px; color: ${T.faint}; font-size: 12px; line-height: 16px">Each step is ten times farther</div></div>`;
}
function scaleBar(left, bottom, px, label) {
  return abs(`left: ${left}px; bottom: ${bottom}px; color: ${T.faint}; font-size: 12px; line-height: 16px`,
    `<div style="width: ${Math.round(px)}px; height: 5px; border: 1px solid ${T.faint}; border-top: 0"></div><div style="margin-top: 4px">${label}</div>`);
}
function legendAround(left, top, w = 330) {
  return abs(`left: ${left}px; top: ${top}px; width: ${w}px; display: grid; grid-template-columns: 64px 1fr; column-gap: 16px; row-gap: 6px; font-size: 13px; line-height: 20px`,
    `<span style="color: ${T.faint}">Place</span><span>True distance from us, in its direction around the Galaxy</span>
<span style="color: ${T.faint}">Distance</span><span style="display: grid; grid-template-columns: 22px 1fr; row-gap: 2px; align-items: center"><svg width="18" height="10" aria-hidden="true"><circle cx="9" cy="5" r="3" fill="${T.muted}"></circle></svg><span>sure: within about 10%</span><svg width="18" height="10" aria-hidden="true"><line x1="1" y1="5" x2="17" y2="5" stroke="${T.muted}" opacity="0.6"></line><circle cx="9" cy="5" r="3" fill="${T.sky}" stroke="${T.muted}"></circle></svg><span>rough: hollow; point at it to see its range</span><svg width="18" height="10" aria-hidden="true"><circle cx="9" cy="5" r="1.2" fill="${T.faint}"></circle></svg><span>unknown: outer ring, direction only</span></span>
<span style="color: ${T.faint}">Size</span><span>How bright it looks; a glow means visible by eye</span>
<span style="color: ${T.faint}">Edge</span><span>All stars to 100 light years; beyond, only stars seen by eye</span>`);
}
const galacticNote = (v, top = 92) => abs(`left: 0; width: ${v.W}px; top: ${top}px; text-align: center`, caps("Towards the centre of the Milky Way ↑", 12));

/* ---------- boards ---------- */

const D = { W: 1440, H: 900 }, P = { W: 390, H: 844 };
const bottomDesk = (active, right = true) => abs(`left: 40px; right: 40px; bottom: 32px; display: flex; align-items: center; justify-content: space-between`,
  `${switcher(active)}${right ? `<div style="display: flex; gap: 10px">${circleButton("Hold still", "pause")}${circleButton("Zoom out", "minus")}${circleButton("Zoom in", "plus")}</div>` : ""}`);

function arriveDesktop() {
  const v = { ...D, cx: 920, cy: 440, s: 27, rim: 396 };
  const labels = [
    ["Alpha Centauri", { sub: "Three stars, about 4.2 to 4.4 light years" }], ["Barnard’s Star", { anchor: "right", dx: 14 }], ["Wolf 359", {}],
    ["Sirius", { sub: "8.6 light years · brightest in our sky" }], ["Lalande 21185", { anchor: "right", dx: 14, dy: -14 }],
    ["Epsilon Eridani", { anchor: "right", dx: 14, dy: 4 }], ["Procyon", { dy: -14 }], ["Tau Ceti", { anchor: "right", dx: 14, dy: -8 }],
  ];
  const zones = [[72, 250, 520, 380], [40, 24, 1360, 44, 24], [40, 820, 1360, 50, 24], [1230, 180, 180, 560, 20], [840, 448, 160, 40, 16], captionZone(D.W), [72, 690, 260, 40, 12],
    ...labels.map(([n, o]) => labelZone(v, byName(n), o))];
  const rings = [5, 10];
  return frame(D.W, D.H, `${aroundSVG(v, { zones, rings, highlight: [{ star: byName("Sirius"), r: 12, color: T.muted, dash: true }] })}
${topBar("a", { search: false })}
${galacticNote(v)}
${ringLabels(v, rings)}
${centreLabel(v, "Sun and Earth<br>You are here")}
${labels.map(([n, o]) => starLabel(v, byName(n), o)).join("")}
${abs(`left: 72px; top: 262px; width: 500px`, `<h1 style="margin: 0; color: ${T.text}; font-family: ${SERIF}; font-size: 44px; line-height: 52px; font-weight: 450; text-wrap: balance">You are here.</h1>
<p style="margin: 18px 0 0; color: ${T.text}; font-size: 20px; line-height: 30px">Every star around you, at its real distance, starting with the nearest.</p>
<p style="margin: 18px 0 0; width: 440px; font-size: 16px; line-height: 26px">Eleven stars lie within 10 light years. Most of our neighbours are small red stars, too faint to see without a telescope. Sirius is near and bright; most bright stars are much farther out.</p>
<div style="display: flex; align-items: center; gap: 20px; margin-top: 28px">${pill("Travel outward", { strong: true })}<span style="color: ${T.faint}; font-size: 15px">or scroll to zoom</span></div>`)}
${ladder(1346, 230, 440, 12)}
${scaleBar(72, 176, 5 * v.s, "5 light years")}
${bottomDesk("Around us")}`);
}

function stepDesktop(step) {
  const cfg = {
    1: { R: 50, rings: [10, 25, 50], last: 12, bar: [10, "10 light years"], labels: [["Altair", {}], ["Vega", { anchor: "right", dx: 14 }], ["Arcturus", {}]],
      note: ["The bright stars of our sky begin", "Vega, Arcturus and Altair are among the brightest stars you can see. Each is farther than any star on the last screen, which now fits in the small circle."] },
    2: { R: 1000, rings: [250, 500, 1000], last: 50, bar: [200, "200 light years"], labels: [["Algol", { anchor: "right", dx: 14 }], ["Polaris", {}], ["Betelgeuse", { anchor: "right", dx: 16, dy: -30 }], ["Rigel", { anchor: "right", dx: 14, dy: 4 }]],
      note: ["Bright is not near", "Rigel and Betelgeuse look about as bright as Vega, yet they are 20 to 35 times farther away. They are giants: far more light, from much farther off."] },
    3: { R: 10000, rings: [2500, 5000, 10000], last: 1000, bar: [2000, "2,000 light years"], labels: [["Deneb", { anchor: "right", dx: 14, dy: -26 }]],
      note: ["Far out, only bright giants", "The first release shows only stars you can see by eye this far out: 1,073 between 1,000 and 10,000 light years. Their distances grow less sure."] },
  }[step];
  const v = { ...D, cx: 760, cy: 470, s: 330 / cfg.R, rim: 396 };
  const zones = [[40, 24, 1360, 44, 24], [40, 820, 1360, 50, 24], [40, 250, 300, 260, 30], [40, 570, 330, 230, 24], [1230, 180, 180, 560, 20], [v.cx + 10, v.cy - 12, 180, 22, 10], captionZone(D.W),
    ...cfg.labels.map(([n, o]) => labelZone(v, byName(n), o))];
  return frame(D.W, D.H, `${aroundSVG(v, { zones, rings: cfg.rings, lastView: cfg.last })}
${topBar("s" + step)}
${galacticNote(v)}
${ringLabels(v, cfg.rings)}
${abs(`left: ${Math.round(v.cx + cfg.last * v.s + 10)}px; top: ${v.cy - 9}px; color: ${T.faint}; font-size: 12px; line-height: 16px; white-space: nowrap`, "← the last view fits in here")}
${abs(`left: ${v.cx + 296}px; top: ${v.cy + 312}px; color: ${T.faint}; font-size: 12px; line-height: 16px; width: 170px`, "Outer ring: stars whose distance is unknown, by direction only")}
${cfg.labels.map(([n, o]) => starLabel(v, byName(n), o)).join("")}
${abs(`left: 72px; top: 262px; width: 270px`, `<div style="color: ${T.faint}; font-size: 13px; line-height: 20px">Step ${step} of the journey</div><h2 style="margin: 6px 0 0; color: ${T.text}; font-family: ${SERIF}; font-size: 26px; line-height: 32px; font-weight: 500">${cfg.note[0]}</h2><p style="margin: 10px 0 0; font-size: 15px; line-height: 24px">${cfg.note[1]}</p>`)}
${legendAround(72, 578, 310)}
${ladder(1346, 230, 440, cfg.R)}
${scaleBar(1120, 166, cfg.bar[0] * v.s, cfg.bar[1])}
${bottomDesk("Around us")}`);
}

function hrView(W, H, box) {
  const [x0, y0, x1, y1] = box;
  const X = (t) => x0 + ((Math.log10(30000) - Math.log10(clamp(t, 2500, 30000))) / (Math.log10(30000) - Math.log10(2500))) * (x1 - x0);
  const Y = (L) => y1 - ((Math.log10(clamp(L, 1e-4, 1e6)) + 4) / 10) * (y1 - y0);
  return { X, Y, box };
}
const absMag = (s) => s.m - 5 * Math.log10(s.d / 3.2616 / 10);
const lumV = (s) => 10 ** ((4.83 - absMag(s)) / 2.5); // the chart's vertical scale is absolute magnitude
function hrSVG(W, H, hv, { zones = [], cap = 1800 } = {}) {
  const rng = mulberry32(9);
  let stars = BASE_STARS().filter((s) => dclass(s) !== "unknown");
  stars = stars.filter(() => rng() < cap / stars.length);
  for (let n = 0; n < 24; ) { const s = makeStar(rng, 5 + rng() * 60); if (s.cls === "white dwarf") { stars.push(s); n++; } }
  let dots = "";
  for (const s of [...stars, ...NAMED]) {
    if (dclass(s) === "unknown") continue;
    const x = hv.X(s.teff) + (rng() - 0.5) * 3, y = hv.Y(lumV(s)) + (rng() - 0.5) * 3;
    const f = fade(x, y, zones);
    const c = starColour(s.teff), r = clamp(0.8 + Math.log10((s.R || 1) + 1) * 0.9, 0.8, 3.2), o = 0.85 * f;
    dots += dclass(s) === "rough" ? `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(Math.max(r, 2))}" fill="${T.sky}" stroke="${c}" opacity="${f1(o * 100) / 100}"></circle>` : `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${c}" opacity="${f1(o * 100) / 100}"></circle>`;
  }
  const [x0, y0, x1, y1] = hv.box;
  let axes = `<line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}" stroke="${T.line}"></line><line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y1}" stroke="${T.line}"></line>`;
  for (const t of hv.box[2] - hv.box[0] < 600 ? [20000, 10000, 6000, 3000] : [20000, 10000, 6000, 4000, 3000]) axes += `<line x1="${f1(hv.X(t))}" x2="${f1(hv.X(t))}" y1="${y1}" y2="${y1 + 5}" stroke="${T.faint}"></line><text x="${f1(hv.X(t))}" y="${y1 + 20}" text-anchor="middle">${fmt(t)} K</text>`;
  for (const M of [-10, -5, 0, 5, 10]) { const L = 10 ** ((4.83 - M) / 2.5); axes += `<line x1="${x0 - 5}" x2="${x0}" y1="${f1(hv.Y(L))}" y2="${f1(hv.Y(L))}" stroke="${T.faint}"></line><text x="${x0 - 10}" y="${f1(hv.Y(L) + 4)}" text-anchor="end">${M < 0 ? "−" + -M : M}</text>`; }
  const sun = `<circle cx="${f1(hv.X(5772))}" cy="${f1(hv.Y(1))}" r="9" fill="none" stroke="${T.text}" opacity="0.8"></circle><circle cx="${f1(hv.X(5772))}" cy="${f1(hv.Y(1))}" r="2.2" fill="${T.text}"></circle>`;
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position: absolute; left: 0; top: 0; display: block"><rect width="${W}" height="${H}" fill="${T.sky}"></rect><defs><pattern id="lattice" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="0.9" fill="${T.line}"></circle></pattern></defs><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="url(#lattice)" opacity="0.6"></rect><g fill="${T.faint}" font-family="${SANS}" font-size="12">${axes}</g><g>${dots}</g>${sun}</svg>`;
}

function hrDesktop() {
  const hv = hrView(D.W, D.H, [190, 150, 1250, 740]);
  const bet = byName("Betelgeuse");
  const bx = hv.X(bet.teff), by = hv.Y(lumV(bet));
  const zones = [[40, 24, 1360, 44, 24], [40, 820, 1360, 50, 24], [bx - 290, by - 10, 262, 160, 16], [450, 96, 540, 20, 16], [hv.X(5772) + 12, hv.Y(1) - 10, 76, 20, 10], [190, 124, 470, 20, 10], [790, 124, 460, 20, 10]];
  const region = (t, x, y, w = 220) => abs(`left: ${Math.round(x - w / 2)}px; top: ${Math.round(y)}px; width: ${w}px; text-align: center`, caps(t, 13, T.muted));
  return frame(D.W, D.H, `${hrSVG(D.W, D.H, hv, { zones })}
${topBar("hr")}
${abs(`left: 0; right: 0; top: 96px; text-align: center`, caps("Arranged by colour and true brightness"))}
${abs(`right: 190px; top: 126px; text-align: right; color: ${T.faint}; font-size: 12px; line-height: 16px`, "Not shown: 392 stars without a reliable distance, and 586 without a temperature")}
${region("Main sequence", hv.X(9000) + 20, hv.Y(30) - 40)}${region("Giants", hv.X(4400), hv.Y(150) - 46, 120)}${region("Supergiants", hv.X(9000), hv.Y(150000) - 34, 160)}${region("White dwarfs", hv.X(12000), hv.Y(0.002) + 18, 160)}
${abs(`left: ${Math.round(hv.X(5772) + 14)}px; top: ${Math.round(hv.Y(1) - 8)}px; color: ${T.text}; font-family: ${SERIF}; font-size: 15px; line-height: 18px; font-weight: 500`, "The Sun")}
${abs(`left: 190px; top: 768px; width: 1060px; display: flex; justify-content: space-between; color: ${T.faint}; font-size: 13px; line-height: 20px`, `<span>← Hotter</span><span style="color: ${T.muted}">Temperature, from colour</span><span>Cooler →</span>`)}
${abs(`left: 190px; top: 124px; color: ${T.faint}; font-size: 13px; line-height: 20px`, `↑ <span style="color: ${T.muted}">True brightness</span>, as absolute magnitude: smaller numbers are brighter`)}
${abs(`left: ${Math.round(bx - 286)}px; top: ${Math.round(by - 6)}px; width: 262px; box-sizing: border-box; padding: 14px 16px 12px; border: 1px solid ${T.line}; border-radius: 8px; background: ${T.ground}`,
    `<div style="display: flex; align-items: baseline; justify-content: space-between"><span style="color: ${T.text}; font-family: ${SERIF}; font-size: 18px; line-height: 24px; font-weight: 500">Betelgeuse</span>${tag("Illustrative")}</div><div style="color: ${T.faint}; font-size: 13px; line-height: 20px">Red supergiant</div><div style="margin-top: 6px; font-size: 14px; line-height: 22px">Cool, so red; huge, so bright. Its distance is rough, so its true brightness is too: drawn hollow.</div>`)}
${abs(`left: ${Math.round(bx)}px; top: ${Math.round(by)}px; width: 0; height: 0`, "")}
${bottomDesk("Colour and brightness")}`);
}

function starDesktop() {
  const v = { ...D, cx: 470, cy: 450, s: 2.1, ranges: false, mapW: 940, seed: 4 };
  const edge = edgeNote(v, 300, 170);
  const zones = [[40, 24, 880, 44, 24], [40, 820, 880, 50, 24], edge.zone, labelZone(v, byName("Aldebaran"), {}), [v.cx - 110, v.cy - 14, 120, 28, 10], [0, 0, 0, 0]];
  const [gx, gy] = place(v, ALGOL);
  zones[5] = [gx - 82, gy - 16, 70, 30, 10];
  const rows = [
    ["Distance", "about 90 light years, ± 1 · sure", "Hipparcos"],
    ["Temperature", "about 13,000 K, so blue-white", "From colour"],
    ["Width", "not yet known", "None yet"],
    ["True brightness", "absolute magnitude −0.1", "Derived"],
    ["Variable type", "EA, every 2.87 days", "VSX"],
    ["Dims to", "about a third of its light", "Star Search, TESS"],
    ["Looks like", "magnitude 2.1", "AT-HYG"],
  ];
  const facts = `<table style="width: 100%; border-collapse: collapse; font-size: 14px; line-height: 20px"><caption style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%)">Algol's figures and where each came from</caption><tbody>${rows.map(([k, val, src]) => `<tr><th scope="row" style="padding: 2px 12px 2px 0; color: ${T.faint}; font-weight: 400; text-align: left; white-space: nowrap">${k}</th><td style="padding: 2px 12px 2px 0; color: ${T.text}">${val}</td><td style="padding: 2px 0; color: ${T.faint}; font-size: 12px; text-align: right; white-space: nowrap">${src}</td></tr>`).join("")}</tbody></table>`;
  const panel = `<aside aria-label="Algol" style="position: absolute; top: 0; right: 0; bottom: 0; width: 500px; box-sizing: border-box; padding: 22px 36px 20px 40px; border-left: 1px solid ${T.line}; background: ${T.ground}">
<div style="display: flex; align-items: center; justify-content: space-between"><span style="color: ${T.faint}; font-size: 15px">Eclipsing pair · 90 light years</span><span style="display: flex; align-items: center; gap: 10px">${tag("Illustrative values")}${circleButton("Close", "close")}</span></div>
<div style="display: flex; align-items: center; gap: 22px; margin-top: 4px">${portraitBlock(ALGOL, { cls: "algol", cols: 21, rows: 11 }, 14)}<div><h2 style="margin: 0; color: ${T.text}; font-family: ${SERIF}; font-size: 36px; line-height: 42px; font-weight: 500">Algol</h2><div style="color: ${T.faint}; font-size: 14px; line-height: 20px">(al-gol)</div><p style="margin: 10px 0 0; font-size: 14px; line-height: 22px">Its width is not yet known, so the portrait is an outline in its colour. It dims with the star.</p></div></div>
<div style="display: flex; align-items: baseline; justify-content: space-between; margin-top: 10px"><span style="color: ${T.text}; font-size: 15px; font-weight: 500">Its light over a week</span><span style="color: ${T.faint}; font-size: 12px">TESS, sector [n], one dot every 2 minutes</span></div>
<div style="margin-top: 6px">${chart({ w: 424, h: 96, playhead: true })}</div>
<div style="margin-top: 10px">${facts}</div>
<div style="margin-top: 12px; padding-top: 10px; border-top: 1px solid ${T.line}"><div style="display: flex; align-items: center; gap: 8px">${tag("Written by a model")}<span style="color: ${T.faint}; font-size: 12px">[model], [date], from the figures above only</span></div><p style="margin: 6px 0 0; font-family: ${SERIF}; font-size: 15px; line-height: 22px">A hot, blue-white eclipsing pair about 90 light years away. Every 2.87 days the dimmer star passes in front of the brighter one, and the light drops to about a third.</p></div>
<div style="display: flex; align-items: center; gap: 10px; margin-top: 12px">${pill("Find stars like this", { strong: true })}${pill("Listen", { iconName: "sound" })}</div>
<div style="display: flex; gap: 22px; margin-top: 10px">${textLink("Open the raw data", 14)}${textLink("Copy as data, with sources", 14)}</div>
</aside>`;
  return frame(D.W, D.H, `${aroundSVG(v, { zones, rings: [50, 100, 150], highlight: [{ star: ALGOL, r: 14 }] })}
${topBar("st", { right: false })}
${ringLabels(v, [50, 100, 150])}${centreLabel(v, "You are here", 0, "left")}
${abs(`left: ${Math.round(gx - 76)}px; top: ${Math.round(gy - 12)}px; color: ${T.text}; font-family: ${SERIF}; font-size: 17px; line-height: 24px; font-weight: 500`, "Algol")}
${starLabel(v, byName("Aldebaran"), {})}${edge.html}
${abs(`left: 40px; width: 860px; bottom: 32px; display: flex; align-items: center; justify-content: space-between`, `${phoneSwitcher("Around us")}<div style="display: flex; gap: 10px">${circleButton("Hold still", "pause")}${circleButton("Zoom out", "minus")}${circleButton("Zoom in", "plus")}</div>`)}
${panel}`);
}

function alikeDesktop() {
  const v = { ...D, cx: 470, cy: 470, s: 330 / 800, ranges: false, mapW: 960, clip: [48, 140, 912, 790] };
  const zones = [[40, 24, 880, 44, 24], [40, 820, 880, 50, 24], [40, 640, 300, 120, 24]];
  const rows = MATCHES.slice(0, 6).map((m, i) => `<li><button type="button" aria-pressed="${i === 0}" style="display: grid; grid-template-columns: 22px 1fr auto; align-items: center; column-gap: 12px; width: 100%; height: 44px; padding: 0 10px; box-sizing: border-box; border: 0; border-radius: 8px; background: ${i === 0 ? T.selected : "transparent"}; color: ${T.muted}; font: 14px/20px ${SANS}; text-align: left"><span style="color: ${i === 0 ? T.muted : T.faint}">${i + 1}</span><span><span style="color: ${T.text}; font-weight: 500">TIC [number]</span><span style="color: ${i === 0 ? T.muted : T.faint}"> · ${NOTES[i]}</span></span><span style="color: ${T.text}; font-variant-numeric: tabular-nums">${m.d > 1000 ? "about " : ""}${fmt(m.d)} ly</span></button></li>`).join("");
  const panel = `<aside aria-label="Stars like Algol" style="position: absolute; top: 0; right: 0; bottom: 0; width: 480px; box-sizing: border-box; padding: 28px 36px 24px 40px; border-left: 1px solid ${T.line}; background: ${T.ground}">
<div style="display: flex; align-items: center; justify-content: space-between"><span style="color: ${T.faint}; font-size: 15px">Stars like Algol</span><span style="display: flex; align-items: center; gap: 10px">${tag("Illustrative")}${circleButton("Close", "close")}</span></div>
<h2 style="margin: 6px 0 0; color: ${T.text}; font-family: ${SERIF}; font-size: 28px; line-height: 34px; font-weight: 500; text-wrap: balance">Ten stars whose light changes the way Algol’s does</h2>
<p style="margin: 10px 0 0; font-size: 15px; line-height: 24px">Alike in light, scattered in space: the nearest is about 60 light years from us, the farthest about 2,400. Only stars with a measured light curve can be matched; the rest are dimmed.</p>
<div style="display: flex; align-items: baseline; justify-content: space-between; margin-top: 18px; font-size: 13px"><span style="color: ${T.text}; font-weight: 500">Closest in light first</span><span style="color: ${T.faint}">Distance from us</span></div>
<ol role="list" style="margin: 8px -10px 0; padding: 0; list-style: none">${rows}</ol>
<div style="display: flex; justify-content: space-between; margin-top: 8px; font-size: 14px">${textLink("Show all ten", 14)}${textLink("How matching works", 14)}</div>
<div style="margin-top: 18px; padding-top: 14px; border-top: 1px solid ${T.line}; display: flex; align-items: center; justify-content: space-between; gap: 12px"><span style="font-size: 14px; line-height: 22px">See them grouped by how their light changes</span>${pill("How light changes", { iconName: "light" })}</div>
</aside>`;
  return frame(D.W, D.H, `${aroundSVG(v, { zones, rings: [200, 400, 800], dimOthers: true, threads: MATCHES, highlight: [{ star: ALGOL, r: 13 }] })}
${topBar("al", { right: false })}
${galacticNote({ W: 940 })}
${ringLabels(v, [200, 400, 800])}${centreLabel(v, "You are here", 0, "left")}
${(() => { const [x, y] = place(v, ALGOL); return abs(`left: ${Math.round(x + 14)}px; top: ${Math.round(y + 4)}px; color: ${T.text}; font-family: ${SERIF}; font-size: 16px; line-height: 20px; font-weight: 500`, "Algol"); })()}
${abs(`left: 40px; top: 646px; width: 300px; color: ${T.faint}; font-size: 13px; line-height: 20px`, `<span style="color: ${T.muted}">Gold lines join Algol to its ten closest matches in light.</span> Dashed lines run off the map to matches farther out, with their distance.`)}
${abs(`left: 40px; width: 860px; bottom: 32px; display: flex; align-items: center; justify-content: space-between`, `${phoneSwitcher("Around us")}<div style="display: flex; gap: 10px">${circleButton("Hold still", "pause")}${circleButton("Zoom out", "minus")}${circleButton("Zoom in", "plus")}</div>`)}
${panel}`);
}

/* phones */

function arrivePhone() {
  const v = { ...P, cx: 195, cy: 310, s: 17 };
  const zones = [[20, 18, 350, 44, 20], [20, 548, 350, 200, 20], [16, 770, 358, 60, 16], [20, 70, 350, 16, 12]];
  return frame(P.W, P.H, `${aroundSVG(v, { zones, rings: [5, 10], highlight: [{ star: byName("Sirius"), r: 11, color: T.muted, dash: true }] })}
${phoneTop()}
${ringLabels(v, [5, 10])}${centreLabel(v, "You are here", 12)}
${starLabel(v, byName("Alpha Centauri"), { sub: "4.4 light years", size: 14 })}${starLabel(v, byName("Sirius"), { size: 14, anchor: "right", dx: 14 })}${starLabel(v, byName("Procyon"), { size: 14, sub: "", dy: 2, anchor: "right", dx: 12 })}
${abs(`left: 24px; right: 24px; top: 556px`, `<h1 style="margin: 0; color: ${T.text}; font-family: ${SERIF}; font-size: 30px; line-height: 36px; font-weight: 450">You are here.</h1><p style="margin: 10px 0 0; font-size: 16px; line-height: 25px">Every star around you, at its real distance, nearest first. Zoom out to travel.</p><div style="margin-top: 16px">${pill("Travel outward", { strong: true })}</div>`)}
${abs(`left: 16px; right: 16px; bottom: 24px; display: flex; align-items: center; justify-content: space-between`, `${phoneSwitcher("Around us")}<div style="display: flex; gap: 8px">${circleButton("Find a star", "search")}${circleButton("Hold still", "pause")}</div>`)}
${abs(`left: 20px; top: 70px; color: ${T.faint}; font-size: 12px; line-height: 16px`, `This view reaches 12 light years. Each zoom: ten times farther.`)}`);
}

function hrPhone() {
  const hv = hrView(P.W, P.H, [66, 110, 370, 452]);
  const opts = [["Around us", "around", "Distance from us"], ["Colour and brightness", "hr", "Temperature and true brightness"]];
  const row = ([n, i, d], on) => `<li><button type="button" aria-pressed="${on}" style="display: flex; align-items: center; gap: 14px; width: 100%; min-height: 50px; padding: 5px 12px; box-sizing: border-box; border: 0; border-radius: 10px; background: ${on ? T.selected : "transparent"}; color: ${T.text}; text-align: left; font: 15px/20px ${SANS}"><span style="color: ${on ? T.text : T.muted}">${icon(i)}</span><span><span style="display: block; font-weight: 500">${n}</span><span style="display: block; color: ${on ? T.muted : T.faint}; font-size: 13px">${d}</span></span></button></li>`;
  const sheet = `<section role="dialog" aria-label="Arrange the stars by" style="position: absolute; left: 0; right: 0; bottom: 0; top: 520px; box-sizing: border-box; padding: 8px 16px 16px; border-top: 1px solid ${T.line}; border-radius: 16px 16px 0 0; background: ${T.ground}">
<div style="width: 36px; height: 4px; margin: 0 auto 10px; border-radius: 2px; background: ${T.line}"></div>
<div style="padding: 0 12px; color: ${T.faint}; font-size: 14px; line-height: 20px">Arrange the same stars by</div>
<ul role="list" style="margin: 6px 0 0; padding: 0; list-style: none">${opts.map((o) => row(o, o[0] === "Colour and brightness")).join("")}</ul>
<div style="margin: 6px 12px 0; padding-top: 8px; border-top: 1px solid ${T.line}"></div>
<ul role="list" style="margin: 0; padding: 0; list-style: none">${row(["How light changes", "light", "Star Search’s own: how often and how much"], false)}</ul>
<p style="margin: 14px 12px 0; color: ${T.faint}; font-size: 13px; line-height: 20px">More ways to arrange the stars arrive as the data allows. “How it works” lists them.</p>
</section>`;
  return frame(P.W, P.H, `${hrSVG(P.W, P.H, hv, { cap: 900, zones: [[20, 18, 350, 44, 20]] })}
${phoneTop()}
${abs(`left: 0; right: 0; top: 74px; text-align: center`, caps("Colour and true brightness", 11))}
${abs(`left: 66px; right: 20px; top: 492px; display: flex; justify-content: space-between; color: ${T.faint}; font-size: 12px; line-height: 16px`, "<span>← Hotter</span><span>Cooler →</span>")}
${sheet}`);
}

function starPhone() {
  const v = { ...P, cx: 195, cy: 122, s: 1.0, ranges: false, seed: 6 };
  const rows = [["Distance", "about 90 ly · sure", "Hipparcos"], ["Temperature", "about 13,000 K", "From colour"], ["Width", "not yet known", "None yet"]];
  const sheet = `<section aria-label="Algol" style="position: absolute; left: 0; right: 0; top: 236px; bottom: 0; box-sizing: border-box; padding: 10px 20px 20px; border-top: 1px solid ${T.line}; border-radius: 16px 16px 0 0; background: ${T.ground}">
<div style="width: 36px; height: 4px; margin: 0 auto 10px; border-radius: 2px; background: ${T.line}"></div>
<div style="display: flex; align-items: center; justify-content: space-between"><span style="color: ${T.faint}; font-size: 14px">Eclipsing pair · 90 light years</span>${tag("Illustrative values")}</div>
<div style="display: flex; align-items: center; gap: 16px; margin-top: 4px">${portraitBlock(ALGOL, { cls: "algol", cols: 21, rows: 11 }, 12)}<div><h2 style="margin: 0; color: ${T.text}; font-family: ${SERIF}; font-size: 30px; line-height: 36px; font-weight: 500">Algol</h2><div style="color: ${T.faint}; font-size: 13px">(al-gol)</div></div></div>
<p style="margin: 8px 0 0; font-size: 15px; line-height: 23px">Two stars circling each other. Every few days one passes in front, and the light drops to about a third.</p>
<div style="margin-top: 10px">${chart({ w: 350, h: 96, playhead: true })}</div>
<table style="width: 100%; margin-top: 10px; border-collapse: collapse; font-size: 14px; line-height: 20px"><tbody>${rows.map(([k, val, src]) => `<tr><th scope="row" style="padding: 2px 10px 2px 0; color: ${T.faint}; font-weight: 400; text-align: left">${k}</th><td style="padding: 2px 10px 2px 0; color: ${T.text}">${val}</td><td style="color: ${T.faint}; font-size: 12px; text-align: right">${src}</td></tr>`).join("")}</tbody></table>
<div style="margin-top: 10px; display: flex; align-items: center; gap: 8px">${tag("Written by a model")}${textLink("Read its description", 14)}</div>
<div style="display: flex; align-items: center; gap: 10px; margin-top: 14px">${pill("Find stars like this", { strong: true })}${circleButton("Listen", "sound")}</div>
</section>`;
  return frame(P.W, P.H, `${aroundSVG(v, { zones: [[20, 18, 350, 44, 20], [96, 110, 90, 24, 12], [100, 186, 60, 24, 12]], rings: [50, 100], highlight: [{ star: ALGOL, r: 12 }] })}
${phoneTop(circleButton("Close", "close"))}
${centreLabel(v, "You are here", 0, "left")}
${(() => { const [x, y] = place(v, ALGOL); return abs(`right: ${Math.round(P.W - x + 16)}px; top: ${Math.round(y - 12)}px; color: ${T.text}; font-family: ${SERIF}; font-size: 15px; font-weight: 500`, "Algol"); })()}
${sheet}`);
}

function alikePhone() {
  const v = { ...P, cx: 195, cy: 260, s: 170 / 800, ranges: false, clip: [14, 80, 376, 458] };
  const rows = MATCHES.slice(0, 4).map((m, i) => `<li><button type="button" style="display: grid; grid-template-columns: 18px 1fr auto; align-items: center; column-gap: 10px; width: 100%; height: 44px; padding: 0 8px; box-sizing: border-box; border: 0; border-radius: 8px; background: ${i === 0 ? T.selected : "transparent"}; color: ${T.text}; font: 14px/20px ${SANS}; text-align: left"><span style="color: ${i === 0 ? T.muted : T.faint}">${i + 1}</span><span style="font-weight: 500">TIC [number]</span><span style="font-variant-numeric: tabular-nums">${fmt(m.d)} ly</span></button></li>`).join("");
  const sheet = `<section aria-label="Stars like Algol" style="position: absolute; left: 0; right: 0; top: 470px; bottom: 0; box-sizing: border-box; padding: 10px 20px 20px; border-top: 1px solid ${T.line}; border-radius: 16px 16px 0 0; background: ${T.ground}">
<div style="width: 36px; height: 4px; margin: 0 auto 10px; border-radius: 2px; background: ${T.line}"></div>
<div style="display: flex; align-items: center; justify-content: space-between"><span style="color: ${T.faint}; font-size: 14px">Stars like Algol</span>${tag("Illustrative")}</div>
<h2 style="margin: 4px 0 0; color: ${T.text}; font-family: ${SERIF}; font-size: 22px; line-height: 28px; font-weight: 500; text-wrap: balance">Alike in light, scattered in space</h2>
<ol role="list" style="margin: 8px -8px 0; padding: 0; list-style: none">${rows}</ol>
<div style="display: flex; justify-content: space-between; margin-top: 6px; font-size: 14px">${textLink("Show all ten", 14)}${textLink("Group by light", 14)}</div>
</section>`;
  return frame(P.W, P.H, `${aroundSVG(v, { zones: [[20, 18, 350, 44, 20]], rings: [400, 800], dimOthers: true, threads: MATCHES, highlight: [{ star: ALGOL, r: 10 }] })}
${phoneTop()}
${ringLabels(v, [800])}
${sheet}`);
}

function portraitsBoard() {
  const five = [
    { name: "Proxima Centauri", teff: 3000, R: 0.15, L: 0.0017, note: "Small, cool, faint" },
    { name: "The Sun", teff: 5772, R: 1, L: 1, note: "For comparison" },
    { name: "Algol", teff: 13000, R: 2.7, L: 180, note: "Hot and bright" },
    { name: "Arcturus", teff: 4300, R: 25, L: 170, note: "A cool giant" },
    { name: "Betelgeuse", teff: 3600, R: 760, L: 90000, note: "A supergiant" },
  ];
  const cell = (s) => `<figure style="margin: 0; display: flex; flex-direction: column; align-items: center; gap: 14px; width: 248px"><div style="height: 240px; display: flex; align-items: center">${portraitBlock(s, { cols: 33, rows: 20 }, 12)}</div><figcaption style="text-align: center"><div style="color: ${T.text}; font-family: ${SERIF}; font-size: 18px; line-height: 24px; font-weight: 500">${s.name}</div><div style="color: ${T.faint}; font-size: 13px; line-height: 20px">${s.note}</div><div style="color: ${T.muted}; font-size: 13px; line-height: 20px; font-variant-numeric: tabular-nums">${fmt(s.teff)} K · ${s.R < 1 ? s.R : fmt(s.R)} × width · ${s.L < 0.01 ? "1/600" : fmt(s.L)} × light</div></figcaption></figure>`;
  const rule = [
    ["Colour of every character", "Temperature", "The same glowing-body colour as the map"],
    ["Size of the disc", "Width (radius)", "On a scale of tens, so a dwarf and a supergiant both fit"],
    ["Reach of the soft glow", "True brightness (luminosity)", "Also on a scale of tens"],
    ["Brightness over time", "The measured light curve", "The whole portrait dims and brightens with the star"],
    ["Grain of the texture", "Nothing measured", "Decorative, fixed by the star’s catalogue number"],
  ];
  return frame(1440, 1100, `${abs("left: 0; top: 0; width: 1440px; height: 1100px; background: " + T.ground, "")}
${abs(`left: 80px; top: 64px; width: 900px`, `<h1 style="margin: 0; color: ${T.text}; font-family: ${SERIF}; font-size: 36px; line-height: 44px; font-weight: 450">The portrait rule</h1><p style="margin: 12px 0 0; width: 760px; font-size: 17px; line-height: 28px">Every portrait is drawn by the same fixed rule from measured figures, so the same figures always give the same drawing. Nothing in it is invented to look like data. The characters are the home page galaxy’s: <span style="font-family: ${MONO}; color: ${T.text}">&nbsp;.·:+*</span>, faintest to brightest.</p>`)}
${abs(`left: 80px; top: 216px; width: 1280px; display: flex; justify-content: space-between`, five.map(cell).join(""))}
${abs(`left: 80px; top: 600px; width: 1280px`, `<table style="width: 100%; border-collapse: collapse; font-size: 15px; line-height: 24px"><thead><tr>${["In the drawing", "Driven by", "Note"].map((h) => `<th scope="col" style="padding: 6px 20px 6px 0; border-bottom: 1px solid ${T.line}; color: ${T.faint}; font-weight: 500; text-align: left">${h}</th>`).join("")}</tr></thead><tbody>${rule.map(([a, b, c]) => `<tr><td style="padding: 6px 20px 6px 0; border-bottom: 1px solid ${T.line}; color: ${T.text}">${a}</td><td style="padding: 6px 20px 6px 0; border-bottom: 1px solid ${T.line}">${b}</td><td style="padding: 6px 0; border-bottom: 1px solid ${T.line}; color: ${T.faint}">${c}</td></tr>`).join("")}</tbody></table>`)}
${abs(`left: 80px; top: 870px; width: 1280px`, `<h2 style="margin: 0; color: ${T.text}; font-family: ${SERIF}; font-size: 24px; line-height: 30px; font-weight: 500">When a figure is missing</h2><p style="margin: 8px 0 0; width: 760px; font-size: 15px; line-height: 24px">The rule never fills a gap with a guess. In the first release most stars have no measured width yet, so most portraits are outlines.</p>`)}
${abs(`left: 80px; top: 960px; width: 1280px; display: flex; gap: 72px`, [
    [{ name: "Width unknown", teff: 13000, R: null, L: null }, "An outline at the Sun’s size, in its colour. Most stars in the first release"],
    [{ name: "Brightness unknown", teff: 5000, R: 0.8, L: null }, "The disc, with no glow around it"],
    [{ name: "Temperature unknown", teff: null, R: null, L: null }, "Grey, and the panel says so. 586 stars, Sirius among them, until a fallback lands"],
  ].map(([st, note]) => `<figure style="margin: 0; display: flex; align-items: center; gap: 18px; width: 380px"><div style="height: 120px; display: flex; align-items: center">${portraitBlock(st, { cols: 19, rows: 11 }, 11)}</div><figcaption><div style="color: ${T.text}; font-size: 15px; font-weight: 500">${st.name}</div><div style="color: ${T.faint}; font-size: 13px; line-height: 20px">${note}</div></figcaption></figure>`).join(""))}
${abs(`right: 80px; top: 72px`, tag("Rounded textbook values · illustrative"))}`);
}

/* How light changes, first release: two measured numbers per star, no projection (decided 2026-12-14). */
function lightDesktop() {
  const box = [200, 168, 1250, 700];
  const [x0, y0, x1, y1] = box;
  const X = (P) => x0 + ((Math.log10(clamp(P, 0.02, 27)) - Math.log10(0.02)) / (Math.log10(27) - Math.log10(0.02))) * (x1 - x0);
  const Y = (A) => y1 - ((Math.log10(clamp(A, 1e-4, 1)) + 4) / 4) * (y1 - y0);
  const rng = mulberry32(12);
  const U = (a, b) => 10 ** lerp(Math.log10(a), Math.log10(b), rng());
  const kinds = [
    [90, [0.02, 0.25], [0.001, 0.08], [7000, 8500]], [25, [0.3, 0.8], [0.3, 0.7], [6200, 7200]], [15, [2, 13], [0.2, 0.6], [5500, 6500]],
    [120, [0.6, 12], [0.05, 0.75], [4000, 15000]], [60, [0.25, 0.7], [0.08, 0.4], [5000, 7000]], [200, [0.4, 13], [0.001, 0.05], [3000, 5800]],
    [260, [0.05, 13], [0.0001, 0.0008], [3500, 9000]],
  ];
  const REG = [["Pulsing fast", "δ Scuti stars (VSX: DSCT)", 0.07, 0.05, 220], ["RR Lyrae", "VSX: RRAB", 0.5, 0.95, 140], ["Cepheids", "VSX: DCEP", 8, 0.13, 140],
    ["Eclipsing pairs", "VSX: EA, EW", 0.9, 0.032, 180], ["Spotted and spinning", "VSX: ROT, BY", 2.4, 0.0024, 220], ["Little or no change", "the period is only a best guess", 0.6, 0.0004, 240]];
  const zones = [[40, 24, 1360, 44, 24], [40, 820, 1360, 50, 24], [430, 92, 580, 46, 12], ...REG.map(([, , P, A, w]) => [X(P) - w / 2 + 10, Y(A), w - 20, 36, 10])];
  const pts = [];
  kinds.forEach(([n, P, A, Tk], k) => { for (let i = 0; i < n; i++) pts.push({ P: U(...P), A: U(...A), teff: lerp(Tk[0], Tk[1], rng()), quiet: k === 6 }); });
  const algol = { P: 2.867, A: 0.68 };
  const near = [[2.4, 0.6], [3.4, 0.62], [2.1, 0.55], [1.6, 0.66], [3.9, 0.5], [2.9, 0.47], [4.6, 0.6], [1.2, 0.7], [2.6, 0.4], [3.1, 0.36]];
  let dots = "";
  for (const q of pts) {
    const x = X(q.P), y = Y(q.A), f = fade(x, y, zones);
    dots += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${q.quiet ? 1 : 1.6}" fill="${starColour(q.teff)}" opacity="${f1((q.quiet ? 0.35 : 0.85) * f * 100) / 100}"></circle>`;
  }
  const [ax, ay] = [X(algol.P), Y(algol.A)];
  let threads = "", marks = "";
  near.forEach(([P, A], i) => { const x = X(P), y = Y(A); threads += `<line x1="${f1(ax)}" y1="${f1(ay)}" x2="${f1(x)}" y2="${f1(y)}"></line>`; marks += `<circle cx="${f1(x)}" cy="${f1(y)}" r="5" fill="none" stroke="${T.accent}" opacity="0.9"></circle>`; });
  let axes = `<rect x="${f1(X(13.5))}" y="${y0}" width="${f1(x1 - X(13.5))}" height="${y1 - y0}" fill="${T.line}" opacity="0.28"></rect><line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}" stroke="${T.line}"></line><line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y1}" stroke="${T.line}"></line>`;
  for (const [P, t] of [[1 / 24, "1 hour"], [0.25, "6 hours"], [1, "1 day"], [3, "3 days"], [10, "10 days"]]) axes += `<line x1="${f1(X(P))}" x2="${f1(X(P))}" y1="${y1}" y2="${y1 + 5}" stroke="${T.faint}"></line><text x="${f1(X(P))}" y="${y1 + 20}" text-anchor="middle">${t}</text>`;
  for (const [A, t] of [[0.001, "0.1%"], [0.01, "1%"], [0.1, "10%"], [1, "100%"]]) axes += `<line x1="${x0 - 5}" x2="${x0}" y1="${f1(Y(A))}" y2="${f1(Y(A))}" stroke="${T.faint}"></line><text x="${x0 - 10}" y="${f1(Y(A) + 4)}" text-anchor="end">${t}</text>`;
  const svg = `<svg width="1440" height="900" viewBox="0 0 1440 900" aria-hidden="true" style="position: absolute; left: 0; top: 0; display: block"><rect width="1440" height="900" fill="${T.sky}"></rect><defs><pattern id="lattice" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="0.9" fill="${T.line}"></circle></pattern></defs><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="url(#lattice)" opacity="0.6"></rect><g fill="${T.faint}" font-family="${SANS}" font-size="12">${axes}</g><g>${dots}</g><g stroke="${T.accent}" stroke-width="1" opacity="0.5">${threads}</g>${marks}<circle cx="${f1(ax)}" cy="${f1(ay)}" r="13" fill="none" stroke="${T.accent}"></circle><circle cx="${f1(ax)}" cy="${f1(ay)}" r="2.4" fill="${starColour(13000)}" class="algol"></circle></svg>`;
  const region = (t, sub, P, A, w = 220) => abs(`left: ${Math.round(X(P) - w / 2)}px; top: ${Math.round(Y(A))}px; width: ${w}px; text-align: center`, `${caps(t, 13, T.muted)}<div style="color: ${T.faint}; font-size: 12px; line-height: 16px">${sub}</div>`);
  return frame(D.W, D.H, `${svg}
${topBar("lc")}
${abs(`left: 0; right: 0; top: 96px; text-align: center`, caps("Arranged by how their light changes"))}
${abs(`left: 0; right: 0; top: 118px; text-align: center; color: ${T.faint}; font-size: 12px; line-height: 16px`, "Only stars with a TESS light curve appear here: [n] of the 11,756. Both numbers are measured from each star’s light curve.")}
${REG.map(([t, sub, P, A, w]) => region(t, sub, P, A, w)).join("")}
${abs(`right: ${Math.round(1440 - ax + 18)}px; top: ${Math.round(ay + 12)}px; color: ${T.text}; font-family: ${SERIF}; font-size: 16px; line-height: 20px; font-weight: 500`, "Algol")}
${abs(`left: ${Math.round(X(13.5) + 10)}px; top: ${Math.round(y0 + 200)}px; width: ${Math.round(x1 - X(13.5) - 16)}px; color: ${T.faint}; font-size: 12px; line-height: 16px`, "Too slow to measure in one 27-day sector")}
${abs(`left: ${x0}px; top: ${y1 + 30}px; width: ${x1 - x0}px; text-align: center; color: ${T.muted}; font-size: 13px; line-height: 20px`, "How often its light repeats (period) →")}
${abs(`left: ${x0}px; top: 140px; color: ${T.faint}; font-size: 13px; line-height: 20px`, `↑ <span style="color: ${T.muted}">How much its light changes</span>, from top to bottom of a cycle`)}
${abs(`left: 40px; top: 770px; width: 760px; color: ${T.faint}; font-size: 13px; line-height: 20px`, `<span style="color: ${T.muted}">Gold lines join Algol to its ten closest matches.</span> Matching compares more than these two numbers, so a match need not be the nearest dot.`)}
${bottomDesk("How light changes")}`);
}

function noCurveDesktop() {
  const star = { name: "HD [number]", d: 34, l: 250, teff: 5000, R: 0.8, L: 0.4, m: 6.2, frac: 0.005 };
  const v = { ...D, cx: 470, cy: 480, s: 3.4, mapW: 940, rim: 380 };
  const edge = edgeNote(v, 40, 180);
  const [gx, gy] = place(v, star);
  const zones = [[40, 24, 880, 44, 24], [40, 820, 880, 50, 24], edge.zone, [gx + 16, gy - 16, 120, 30, 10], [v.cx - 110, v.cy - 14, 120, 28, 10]];
  const rows = [
    ["Distance", "about 34 light years · sure", "Gaia DR3"], ["Temperature", "about 5,000 K, so orange", "Gaia DR3"], ["Width", "about 0.8 × the Sun", "TIC"],
    ["True brightness", "about 0.4 × the Sun", "TIC"], ["Variable type", "none listed", "VSX"], ["Looks like", "magnitude 6.2", "AT-HYG"],
  ];
  const facts = `<table style="width: 100%; border-collapse: collapse; font-size: 14px; line-height: 20px"><tbody>${rows.map(([k, val, src]) => `<tr><th scope="row" style="padding: 2px 12px 2px 0; color: ${T.faint}; font-weight: 400; text-align: left; white-space: nowrap">${k}</th><td style="padding: 2px 12px 2px 0; color: ${T.text}">${val}</td><td style="padding: 2px 0; color: ${T.faint}; font-size: 12px; text-align: right; white-space: nowrap">${src}</td></tr>`).join("")}</tbody></table>`;
  const panel = `<aside aria-label="HD [number]" style="position: absolute; top: 0; right: 0; bottom: 0; width: 500px; box-sizing: border-box; padding: 22px 36px 20px 40px; border-left: 1px solid ${T.line}; background: ${T.ground}">
<div style="display: flex; align-items: center; justify-content: space-between"><span style="color: ${T.faint}; font-size: 15px">Orange dwarf · 34 light years</span><span style="display: flex; align-items: center; gap: 10px">${tag("Illustrative values")}${circleButton("Close", "close")}</span></div>
<div style="display: flex; align-items: center; gap: 22px; margin-top: 4px">${portraitBlock(star, { cols: 21, rows: 11 }, 14)}<div><h2 style="margin: 0; color: ${T.text}; font-family: ${SERIF}; font-size: 30px; line-height: 38px; font-weight: 500">HD [number]</h2><p style="margin: 8px 0 0; font-size: 14px; line-height: 22px">Portrait drawn by rule from its temperature, width and true brightness.</p></div></div>
<div style="margin-top: 16px; padding: 14px 0; border-top: 1px solid ${T.line}; border-bottom: 1px solid ${T.line}"><div style="color: ${T.text}; font-size: 15px; font-weight: 500">No light curve yet</div><p style="margin: 6px 0 0; font-size: 14px; line-height: 22px">TESS has not measured this star every two minutes, or we have not fetched its measurements yet. Without a light curve its light cannot be shown or compared, so Star Search cannot match it.</p><div style="margin-top: 8px">${textLink("Where light curves come from", 14)}</div></div>
<div style="margin-top: 14px">${facts}</div>
<div style="margin-top: 12px; padding-top: 10px; border-top: 1px solid ${T.line}"><div style="display: flex; align-items: center; gap: 8px">${tag("Written by a model")}<span style="color: ${T.faint}; font-size: 12px">[model], [date], from the figures above only</span></div><p style="margin: 6px 0 0; font-family: ${SERIF}; font-size: 15px; line-height: 22px">An orange star a little smaller and cooler than the Sun, about 34 light years away. At magnitude 6.2 it is just too faint to see without binoculars.</p></div>
<div style="display: flex; gap: 22px; margin-top: 16px">${textLink("Open the catalogue entry", 14)}${textLink("Copy as data, with sources", 14)}</div>
</aside>`;
  return frame(D.W, D.H, `${aroundSVG(v, { zones, rings: [25, 50, 100], highlight: [{ star, r: 14 }], threads: null })}
${topBar("nc", { right: false })}
${ringLabels(v, [25, 50, 100])}${centreLabel(v, "You are here", 0, "left")}
${abs(`left: ${Math.round(gx + 20)}px; top: ${Math.round(gy - 12)}px; color: ${T.text}; font-family: ${SERIF}; font-size: 17px; line-height: 24px; font-weight: 500`, "HD [number]")}${edge.html}
${abs(`left: 40px; width: 860px; bottom: 32px; display: flex; align-items: center; justify-content: space-between`, `${phoneSwitcher("Around us")}<div style="display: flex; gap: 10px">${circleButton("Hold still", "pause")}${circleButton("Zoom out", "minus")}${circleButton("Zoom in", "plus")}</div>`)}
${panel}`);
}

/* ---------- motion, files ---------- */

const MOTION = `@media (prefers-reduced-motion: no-preference){
.algol{animation:algol 14s linear infinite}
.playhead{animation:sweep 14s linear infinite}}
@keyframes algol{0%,5.6%,11.6%,46.5%,52.5%,87.5%,93.5%,100%{opacity:1}8.6%,49.5%,90.5%{opacity:.32}}
@keyframes sweep{from{transform:translateX(0)}to{transform:translateX(var(--sweep,0px))}}`;
const fontFaces = (u) => `@font-face{font-family:Satoshi;src:url(${u.sans}) format("woff2");font-weight:300 900;font-display:swap}
@font-face{font-family:Newsreader;src:url(${u.serif}) format("woff2");font-weight:200 800;font-display:swap}`;
const BASE = `body{margin:0;background:${T.sky}}
a{color:${T.text}}a:hover{color:${T.accent}}
button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid ${T.accent};outline-offset:3px}
input::placeholder{color:${T.faint}}`;
function dcFile(title, w, h, body, sweep) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>
${fontFaces(BLOB)}
${BASE}
.playhead{--sweep:${sweep}px}
${MOTION}
</style>
</helmet>
${body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${w},"height":${h}}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
`;
}
const previewFile = (title, body, sweep, u) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>\n${fontFaces(u)}\n${BASE}\n.playhead{--sweep:${sweep}px}\n${MOTION}\n</style></head><body>${body}</body></html>`;

export const BOARDS = [
  ["V2-Arrive-desktop.dc.html", "Arriving at Earth, desktop", arriveDesktop, D, 0, 0],
  ["V2-Arrive-phone.dc.html", "Arriving at Earth, phone", arrivePhone, P, 0, 0],
  ["V2-Zoom-1-desktop.dc.html", "Zoom outward 1: 50 light years", () => stepDesktop(1), D, 0, 1],
  ["V2-Zoom-2-desktop.dc.html", "Zoom outward 2: 1,000 light years", () => stepDesktop(2), D, 0, 1],
  ["V2-Zoom-3-desktop.dc.html", "Zoom outward 3: 10,000 light years", () => stepDesktop(3), D, 0, 1],
  ["V2-Arrange-desktop.dc.html", "Arranged by colour and brightness, desktop", hrDesktop, D, 0, 2],
  ["V2-Arrange-phone.dc.html", "Choosing an arrangement, phone", hrPhone, P, 0, 2],
  ["V2-Star-desktop.dc.html", "One star with its portrait, desktop", starDesktop, D, 378, 3],
  ["V2-Star-phone.dc.html", "One star with its portrait, phone", starPhone, P, 304, 3],
  ["V2-Alike-desktop.dc.html", "Stars like this one, around us, desktop", alikeDesktop, D, 0, 4],
  ["V2-Alike-phone.dc.html", "Stars like this one, around us, phone", alikePhone, P, 0, 4],
  ["V2-Portraits.dc.html", "The portrait rule", portraitsBoard, { W: 1440, H: 1100 }, 0, 5],
  ["V2-Light-desktop.dc.html", "How light changes: period against amplitude, desktop", lightDesktop, D, 0, 2],
  ["V2-NoCurve-desktop.dc.html", "A star with no light curve, desktop", noCurveDesktop, D, 0, 3],
];

if (process.argv[1] && process.argv[1].endsWith("build-concept-v2.mjs")) {
  fs.mkdirSync(PROJECT, { recursive: true });
  let fontUrls = null;
  if (PREVIEW) {
    const b64 = (p) => `data:font/woff2;base64,${fs.readFileSync(p).toString("base64")}`;
    fontUrls = { sans: b64(process.env.SATOSHI), serif: b64(process.env.NEWSREADER) };
    fs.mkdirSync(PREVIEW, { recursive: true });
  }
  for (const [file, title, make, size, sweep] of BOARDS) {
    const body = make();
    fs.writeFileSync(path.join(PROJECT, file), dcFile(`Star Search v2: ${title}`, size.W, size.H, body, sweep));
    if (PREVIEW) fs.writeFileSync(path.join(PREVIEW, path.basename(file).replace(".dc.html", ".html")), previewFile(title, body, sweep, fontUrls));
  }
  const base = BASE_STARS(), by = (k) => base.filter((x) => dclass(x) === k).length;
  console.log(`wrote ${BOARDS.length} v2 artboards; generated base ${base.length} stars (sure ${by("sure")}, rough ${by("rough")}, unknown ${by("unknown")})`);
  console.log(portrait({ teff: 13000, radius: 2.7, luminosity: 180, id: "Algol" }).text);
}
