// Builds the Star Search map concept: eight artboards (four screens, desktop and phone).
//
// Study tier: PLUMBING (a drawing script for a design concept; no product code depends on it)
//
//   node docs/design/concept/source/build-concept.mjs            writes project/ (the design canvas files)
//   PREVIEW_DIR=/tmp/x SATOSHI=... NEWSREADER=... node ...        also writes standalone previews with the fonts inlined
//
// Everything on screen is illustrative. The sky is generated from a fixed seed: 1,000 stars, the size of the
// first dataset in docs/PROJECT_OVERVIEW.md. Named stars are well known; their values are textbook approximations.
// Previews are for local rendering only and are never written into the repository (the fonts' licences).

import fs from "node:fs";
import path from "node:path";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, "..");
const PROJECT = path.join(ROOT, "project");
const PREVIEW = process.env.PREVIEW_DIR || null;

const BLOB = {
  sans: "/_blob/e2c1c262afdcc5392cfecafe1efb403a", // Satoshi-Variable.woff2, uploaded to the canvas
  serif: "/_blob/923d4c2d00df8eb59407a67068868446", // Newsreader-Variable.woff2
};

// Tokens. The first seven are wasimb.com's, unchanged. The rest are new for the map.
const T = {
  ground: "#11110f",
  text: "#edebe6",
  muted: "#a9a59d",
  faint: "#807c75",
  line: "#3a3935",
  accent: "#e3c58a",
  raised: "#1c1c1a",
  sky: "#0c0c0b", // the map itself: a step below the ground, still warm
  veil: "rgba(17,17,15,.88)", // controls that sit on the sky
  selected: "#2a2925", // the chosen segment of a toggle, a chosen row
};
const SANS = "Satoshi, system-ui, sans-serif";
const SERIF = "Newsreader, Georgia, serif";

/* ---------- numbers ---------- */

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gaussFrom = (rng) => () => {
  const u = Math.max(rng(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const f1 = (v) => Math.round(v * 10) / 10;

/* ---------- colour: a glowing body's colour at a temperature (approximate sRGB, D65 white) ---------- */

const BLACKBODY = [
  [3000, [255, 180, 107]],
  [3500, [255, 195, 138]],
  [4000, [255, 206, 166]],
  [4500, [255, 218, 187]],
  [5000, [255, 228, 206]],
  [5500, [255, 237, 222]],
  [6000, [255, 243, 239]],
  [6500, [255, 249, 253]],
  [7000, [245, 243, 255]],
  [8000, [227, 232, 255]],
  [10000, [204, 219, 255]],
  [13000, [188, 208, 255]],
  [20000, [168, 197, 255]],
];
function starColour(k) {
  if (k <= BLACKBODY[0][0]) return rgb(BLACKBODY[0][1]);
  for (let i = 1; i < BLACKBODY.length; i++) {
    const [k1, c1] = BLACKBODY[i];
    const [k0, c0] = BLACKBODY[i - 1];
    if (k <= k1) {
      const t = (k - k0) / (k1 - k0);
      return rgb(c0.map((v, j) => v + (c1[j] - v) * t));
    }
  }
  return rgb(BLACKBODY.at(-1)[1]);
}
function rgb(c) {
  return "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}

/* ---------- the stars ---------- */

// Where each kind gathers on the light map: centre x, centre y, spread x, spread y (world units, 1.6 by 1).
const REGIONS = {
  pulsing: [0.32, 0.36, 0.09, 0.065],
  eclipsing: [1.08, 0.34, 0.075, 0.05],
  flaring: [1.24, 0.74, 0.07, 0.055],
  spotted: [0.46, 0.73, 0.11, 0.065],
  steady: [0.84, 0.55, 0.13, 0.085],
};
const SHORT_NAMES = { pulsing: "Pulsing", eclipsing: "Eclipsing", flaring: "Flaring", spotted: "Spotted", steady: "Steady" };
const REGION_NAMES = {
  pulsing: ["Pulsing", "Pulsating variables"],
  eclipsing: ["Eclipsing pairs", "Eclipsing binaries"],
  flaring: ["Flaring", "Flare stars"],
  spotted: ["Spotted and spinning", "Rotational variables"],
  steady: ["Steady", "Little or no change"],
};

function makeStars() {
  const rng = mulberry32(20261213);
  const gauss = gaussFrom(rng);
  const kinds = [
    ["steady", 0.43],
    ["spotted", 0.22],
    ["pulsing", 0.15],
    ["eclipsing", 0.12],
    ["flaring", 0.08],
  ];
  const pick = () => {
    let r = rng();
    for (const [k, p] of kinds) if ((r -= p) < 0) return k;
    return "steady";
  };
  const temp = () => {
    const r = rng();
    if (r < 0.15) return 3000 + rng() * 1000;
    if (r < 0.62) return 4000 + rng() * 1800;
    if (r < 0.9) return 5800 + rng() * 1700;
    return 7500 + rng() * 9000;
  };
  const stars = [];
  for (let i = 0; i < 1000; i++) {
    const kind = pick();
    let sx, sy;
    if (rng() < 0.6) {
      sx = rng() * 1.6;
      sy = 0.22 + 0.5 * (sx / 1.6) + gauss() * 0.11; // a soft band across the field
    } else {
      sx = rng() * 1.6;
      sy = rng();
    }
    const [cx, cy, dx, dy] = REGIONS[kind];
    const clump = rng() < 0.35 ? [gauss() * dx * 0.8, gauss() * dy * 0.8] : [0, 0];
    stars.push({
      id: i,
      kind,
      sx: clamp(sx, 0.01, 1.59),
      sy: clamp(sy, 0.01, 0.99),
      b: rng() ** 3.2,
      temp: temp(),
      lx: cx + clump[0] * 0.6 + gauss() * dx * 0.7,
      ly: cy + clump[1] * 0.6 + gauss() * dy * 0.7,
    });
  }
  // Four well-known stars take the place of four generated ones of the same kind.
  const named = [
    { name: "Algol", kind: "eclipsing", sx: 1.0, sy: 0.45, b: 0.95, temp: 13000, lx: 1.04, ly: 0.355 },
    { name: "RR Lyrae", kind: "pulsing", sx: 0.3, sy: 0.24, b: 0.62, temp: 6600, lx: 0.42, ly: 0.31 },
    { name: "Delta Cephei", kind: "pulsing", sx: 0.56, sy: 0.63, b: 0.8, temp: 6000, lx: 0.25, ly: 0.4 },
    { name: "Proxima Centauri", kind: "flaring", sx: 1.34, sy: 0.8, b: 0.3, temp: 3050, lx: 1.2, ly: 0.75 },
  ];
  for (const n of named) {
    const s = stars.find((x) => x.kind === n.kind && !x.name && x.id > 50);
    Object.assign(s, n);
  }
  return stars;
}

const STARS = makeStars();
const ALGOL = STARS.find((s) => s.name === "Algol");

// Algol's ten closest by fingerprint, placed by hand for the drawing. Eight sit near Algol on the light map;
// two (ranks 4 and 7) sit farther away, on purpose: the map's distances are approximate, the list is exact.
// In the sky the ten are scattered.
function makeMatches() {
  const pool = STARS.filter((s) => s.kind === "eclipsing" && s !== ALGOL && !s.name);
  const near = [[0.03, -40], [0.04, 200], [0.05, 120], null, [0.058, 20], [0.066, 250], null, [0.074, 160], [0.082, 300], [0.09, 65]];
  const far = [[0.88, 0.49], [1.21, 0.52]];
  const sky = [[0.15, 0.32], [0.42, 0.74], [0.7, 0.24], [1.5, 0.36], [0.3, 0.58], [1.2, 0.27], [0.95, 0.72], [1.42, 0.64], [0.6, 0.44], [1.3, 0.76]];
  return near.map((n, i) => {
    const s = pool[i * 7];
    if (n) {
      const a = (n[1] * Math.PI) / 180;
      s.lx = ALGOL.lx + n[0] * Math.cos(a);
      s.ly = ALGOL.ly + n[0] * Math.sin(a);
    } else {
      [s.lx, s.ly] = far.shift();
    }
    [s.sx, s.sy] = sky[i];
    s.b = Math.max(s.b, 0.25);
    return s;
  });
}
const MATCHES = makeMatches();

/* ---------- light curves (illustrative shapes, not data) ---------- */

const CURVES = {
  algol: { kind: "eclipsing", period: 2.867, depth: 0.68, width: 0.07, second: 0.04, t0: 0.6 },
  rr: { kind: "pulsing", period: 0.567, amp: 0.5, rise: 0.12 },
  cep: { kind: "pulsing", period: 5.366, amp: 0.38, rise: 0.16 },
};
const MATCH_SHAPES = [
  { depth: 0.62, width: 0.065, second: 0.03, note: "Deep, short dip" },
  { depth: 0.7, width: 0.08, second: 0.06, note: "Faint second dip" },
  { depth: 0.55, width: 0.06, second: 0.02, note: "A little shallower" },
  { depth: 0.66, width: 0.095, second: 0.14, note: "Clear second dip" },
  { depth: 0.48, width: 0.07, second: 0.03, note: "Shallower" },
];

function eclipse(phase, p) {
  const d = Math.min(phase, 1 - phase);
  const d2 = Math.abs(phase - 0.5);
  const dip = (x, w) => Math.max(0, 1 - (x / w) ** 2) ** 1.5;
  return 1 - p.depth * dip(d, p.width) - p.second * dip(d2, p.width * 1.05) - 0.008 * Math.cos(4 * Math.PI * phase);
}
function pulse(phase, p) {
  const s = phase < p.rise ? 0.5 - 0.5 * Math.cos((Math.PI * phase) / p.rise) : Math.exp(-3.2 * ((phase - p.rise) / (1 - p.rise)));
  return 1 - p.amp + p.amp * s;
}
function flux(p, t) {
  const phase = (((t - (p.t0 || 0)) / p.period) % 1 + 1) % 1;
  return p.kind === "eclipsing" ? eclipse(phase, p) : pulse(phase, p);
}

/* ---------- small pieces of markup ---------- */

const ICON = {
  search: '<circle cx="8.5" cy="8.5" r="5.5"></circle><path d="M12.6 12.6 17 17"></path>',
  plus: '<path d="M10 4v12M4 10h12"></path>',
  minus: '<path d="M4 10h12"></path>',
  pause: '<path d="M7.5 5v10M12.5 5v10"></path>',
  sound: '<path d="M3.5 8h3l4-3.2v10.4l-4-3.2h-3z"></path><path d="M13.5 7.2a4 4 0 0 1 0 5.6"></path>',
  close: '<path d="M5 5l10 10M15 5 5 15"></path>',
  sky: '<circle cx="5" cy="6" r="1.3"></circle><circle cx="13.5" cy="4.5" r="1"></circle><circle cx="9.5" cy="11" r="1.6"></circle><circle cx="15" cy="14.5" r="1"></circle><circle cx="4.5" cy="15" r="0.9"></circle>',
  light: '<path d="M2 10h4.5l1.8-4.5 2.4 9 1.8-4.5H18"></path>',
  handle: "",
};
function icon(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
}
const tag = (text) =>
  `<span style="display: inline-block; padding: 4px 8px; border: 1px solid ${T.line}; border-radius: 16px; color: ${T.faint}; font-size: 12px; line-height: 1; white-space: nowrap">${text}</span>`;

function circleButton(label, name) {
  return `<button type="button" aria-label="${label}" title="${label}" style="display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 1px solid ${T.line}; border-radius: 50%; background: ${T.veil}; color: ${T.muted}; cursor: pointer">${icon(name)}</button>`;
}
function pill(label, { strong = false, iconName = null, href = null } = {}) {
  const style = `display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 18px; box-sizing: border-box; border: 1px solid ${strong ? T.muted : T.line}; border-radius: 22px; background: ${T.veil}; color: ${T.text}; font: 500 15px/1 ${SANS}; text-decoration: none; white-space: nowrap; cursor: pointer`;
  const inner = `${iconName ? icon(iconName, 16) : ""}${label}`;
  return href ? `<a href="${href}" style="${style}">${inner}</a>` : `<button type="button" style="${style}">${inner}</button>`;
}
function toggle(active, { label = true } = {}) {
  const seg = (name, ic) => {
    const on = name === active;
    return `<button type="button" aria-pressed="${on}" style="display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px; border: 0; border-radius: 18px; background: ${on ? T.selected : "transparent"}; color: ${on ? T.text : T.muted}; font: 500 15px/1 ${SANS}; cursor: pointer">${icon(ic, 16)}${name}</button>`;
  };
  return `<div role="group" aria-label="Arrange the stars by" style="display: flex; align-items: center; gap: 12px">${
    label ? `<span style="color: ${T.faint}; font-size: 15px; white-space: nowrap">Arrange by</span>` : ""
  }<div style="display: flex; gap: 2px; padding: 3px; border: 1px solid ${T.line}; border-radius: 22px; background: ${T.veil}">${seg("Sky", "sky")}${seg("Light", "light")}</div></div>`;
}
function searchField(width, id) {
  return `<div style="position: relative; width: ${width}px"><label for="${id}" style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%)">Find a star</label><span style="position: absolute; left: 16px; top: 13px; color: ${T.faint}; display: flex">${icon("search")}</span><input id="${id}" type="search" placeholder="Find a star by name or number" style="width: 100%; height: 44px; box-sizing: border-box; padding: 0 16px 0 44px; border: 1px solid ${T.line}; border-radius: 22px; background: ${T.veil}; color: ${T.text}; font: 15px ${SANS}; outline: none"></div>`;
}
const wordmark = (size = 22) =>
  `<a href="#" style="color: ${T.text}; font-family: ${SERIF}; font-size: ${size}px; line-height: 1; font-weight: 500; text-decoration: none; white-space: nowrap">Star Search</a>`;
const textLink = (label) =>
  `<a href="#" style="color: ${T.text}; font-size: 15px; text-decoration: underline 1px ${T.line}; text-underline-offset: 0.3em; white-space: nowrap">${label}</a>`;

/* ---------- the map: sky or light ---------- */

function project(view, s) {
  const wx = view.mode === "sky" ? s.sx : s.lx;
  const wy = view.mode === "sky" ? s.sy : s.ly;
  return [view.ax + (wx - view.cx) * view.k, view.ay + (wy - view.cy) * view.k];
}
function fade(x, y, zones) {
  let f = 1;
  for (const [zx, zy, zw, zh, pad = 44] of zones) {
    const dx = Math.max(zx - x, 0, x - (zx + zw));
    const dy = Math.max(zy - y, 0, y - (zy + zh));
    const d = Math.hypot(dx, dy);
    if (d < pad) f = Math.min(f, 0.06 + 0.94 * (d / pad) ** 1.6);
  }
  return f;
}

function mapSVG(view, { zones = [], animate = {}, rings = [], threads = null, grid = true } = {}) {
  const { W, H } = view;
  const rs = view.rScale || 1;
  const halos = [];
  const cores = [];
  const rngA = mulberry32(7);
  let animated = 0;
  for (const s of STARS) {
    const [x, y] = project(view, s);
    if (x < -12 || y < -12 || x > W + 12 || y > H + 12) continue;
    const f = fade(x, y, zones);
    const r = (0.55 + 2.1 * s.b) * rs;
    const o = (0.5 + 0.5 * Math.min(1, s.b * 3)) * f;
    if (o < 0.04) continue;
    const c = starColour(s.temp);
    let cls = animate[s.name] || "";
    // a few others breathe slowly, each on its own clock, never in step
    if (!cls && s.kind === "pulsing" && f > 0.9 && animated < 14 && rngA() < 0.25) {
      cls = `p${animated % 7}`;
      animated++;
    }
    const clsAttr = cls ? ` class="${cls}"` : "";
    if (s.b > 0.3) halos.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 3.4)}" fill="${c}" opacity="${f1(0.22 * s.b * f * 10) / 10}"></circle>`);
    cores.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${c}" opacity="${Math.round(o * 100) / 100}"${clsAttr}></circle>`);
  }
  let back = "";
  if (grid && view.mode === "sky") {
    const arcs = [];
    for (const y0 of [0.22, 0.5, 0.78]) arcs.push(`M -40 ${f1(H * y0 + 40)} Q ${W / 2} ${f1(H * y0 - 50)} ${W + 40} ${f1(H * y0 + 40)}`);
    for (const x0 of [0.15, 0.4, 0.65, 0.9]) arcs.push(`M ${f1(W * x0)} -40 Q ${f1(W * x0 + (x0 - 0.5) * 120)} ${H / 2} ${f1(W * x0)} ${H + 40}`);
    back = `<g fill="none" stroke="${T.line}" stroke-width="1" opacity="0.38">${arcs.map((d) => `<path d="${d}"></path>`).join("")}</g>`;
  }
  if (grid && view.mode === "light") {
    back = `<defs><pattern id="lattice" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="0.9" fill="${T.line}"></circle></pattern></defs><rect width="${W}" height="${H}" fill="url(#lattice)" opacity="0.75"></rect>`;
  }
  let front = "";
  if (threads) {
    const [ax, ay] = project(view, ALGOL);
    const lines = [];
    const marks = [];
    threads.forEach((s, i) => {
      const [x, y] = project(view, s);
      lines.push(`<line x1="${f1(ax)}" y1="${f1(ay)}" x2="${f1(x)}" y2="${f1(y)}"></line>`);
      marks.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${6 * rs}" fill="none" stroke="${T.accent}" stroke-width="1" opacity="0.85"></circle>`);
      if (view.numbers !== false)
        marks.push(`<text x="${f1(x + 9 * rs)}" y="${f1(y - 7 * rs)}" fill="${T.muted}" font-family="${SANS}" font-size="${11 * rs}" font-weight="500">${i + 1}</text>`);
    });
    front += `<g stroke="${T.accent}" stroke-width="1" opacity="0.5">${lines.join("")}</g>${marks.join("")}`;
  }
  for (const r of rings) {
    const [x, y] = project(view, r.star);
    front += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r.r || 13}" fill="none" stroke="${r.color || T.accent}" stroke-width="1"${r.dash ? ' stroke-dasharray="2 3"' : ""}></circle>`;
  }
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position: absolute; left: 0; top: 0; display: block"><rect width="${W}" height="${H}" fill="${T.sky}"></rect>${back}<defs><filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${f1(2.2 * rs)}"></feGaussianBlur></filter></defs><g filter="url(#soft)">${halos.join("")}</g><g>${cores.join("")}</g>${front}</svg>`;
}
const at = (view, star) => project(view, star).map((v) => Math.round(v));

/* ---------- charts ---------- */

function chart({ w, h, days = 7, curve, folded = false, overlay = null, playhead = false, range = [0.25, 1.08], ticks = [[1, "100%"], [0.5, "50%"]] }) {
  const L = 40, R = 6, Tp = 8, B = 24;
  const pw = w - L - R, ph = h - Tp - B;
  const X = (v) => L + v * pw;
  const Y = (v) => Tp + (1 - (v - range[0]) / (range[1] - range[0])) * ph;
  const rng = mulberry32(99);
  const g = gaussFrom(rng);
  const dots = [];
  const n = folded ? 520 : 760;
  for (let i = 0; i < n; i++) {
    let u, v;
    if (folded) {
      u = rng();
      const t = curve.t0 + (u - 0.5) * curve.period + Math.floor(rng() * 3) * curve.period;
      v = flux(curve, t) + g() * 0.008;
    } else {
      u = i / (n - 1);
      v = flux(curve, u * days) + g() * 0.008;
    }
    dots.push(`<circle cx="${f1(X(u))}" cy="${f1(Y(v))}" r="1"></circle>`);
  }
  const grid = ticks
    .map(([v, label]) => `<line x1="${L}" x2="${w - R}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="${T.line}" stroke-width="1"></line><text x="${L - 8}" y="${f1(Y(v) + 4)}" text-anchor="end">${label}</text>`)
    .join("");
  let xt = "";
  if (folded) {
    xt = [[0, "start"], [0.5, "middle of the dip"], [1, "end"]]
      .map(([u, l], i) => `<text x="${f1(X(u))}" y="${h - 6}" text-anchor="${["start", "middle", "end"][i]}">${l}</text>`)
      .join("");
  } else {
    for (let d = 0; d < days; d++) xt += `<text x="${f1(X(d / days))}" y="${h - 6}" text-anchor="${d === 0 ? "start" : "middle"}">${d}</text>`;
    xt += `<text x="${w - R}" y="${h - 6}" text-anchor="end">${days} days</text>`;
  }
  let over = "";
  if (overlay) {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const u = i / 160;
      const phase = (u + 0.5) % 1;
      pts.push(`${f1(X(u))},${f1(Y(eclipse(phase, overlay)))}`);
    }
    over = `<polyline points="${pts.join(" ")}" fill="none" stroke="${T.accent}" stroke-width="1.5" stroke-linejoin="round"></polyline>`;
  }
  const head = playhead
    ? `<g class="playhead"><line x1="${L}" x2="${L}" y1="${Tp}" y2="${Tp + ph}" stroke="${T.accent}" stroke-width="1" opacity="0.8"></line></g>`
    : "";
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${folded ? "Algol's light, folded so every repeat lies on top of the last" : `Algol's brightness over ${days} days: steady, with a deep dip about every three days`}. Illustrative." style="display: block; overflow: visible"><g fill="${T.faint}" font-family="${SANS}" font-size="11">${grid}${xt}</g><g fill="${T.text}" opacity="${overlay ? 0.45 : 0.78}">${dots.join("")}</g>${over}${head}</svg>`;
}
function mini(p, w = 88, h = 22, color = T.muted) {
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    const v = p.kind === "pulsing" ? pulse((u * 2) % 1, p) : eclipse((u + 0.5) % 1, p);
    const lo = p.kind === "pulsing" ? 1 - p.amp - 0.05 : 0.25;
    pts.push(`${f1(u * w)},${f1(2 + (1 - (v - lo) / (1.04 - lo)) * (h - 4))}`);
  }
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" style="display: block; flex: none"><polyline points="${pts.join(" ")}" fill="none" stroke="${color}" stroke-width="1.25" stroke-linejoin="round"></polyline></svg>`;
}
function skyInset(w, h) {
  const view = { mode: "sky", cx: 0.8, cy: 0.5, ax: w / 2, ay: h / 2, k: w / 1.6 };
  const dots = STARS.filter((s) => s.b > 0.05).map((s) => {
    const [x, y] = project(view, s);
    return `<circle cx="${f1(x)}" cy="${f1(y)}" r="0.6"></circle>`;
  });
  const m = MATCHES.map((s) => {
    const [x, y] = project(view, s);
    return `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.2" fill="${T.accent}"></circle>`;
  });
  const [ax, ay] = project(view, ALGOL);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="A small map of the sky: the ten matching stars are spread across it, far from Algol and from each other. Illustrative." style="display: block; border: 1px solid ${T.line}; border-radius: 6px; background: ${T.sky}"><g fill="${T.faint}" opacity="0.6">${dots.join("")}</g>${m.join("")}<circle cx="${f1(ax)}" cy="${f1(ay)}" r="5" fill="none" stroke="${T.text}" stroke-width="1"></circle><circle cx="${f1(ax)}" cy="${f1(ay)}" r="1.8" fill="${T.text}"></circle></svg>`;
}

/* ---------- shared CSS: fonts, links, and the only motion ---------- */

// Every animation lives inside prefers-reduced-motion: no-preference. No more than one change of light per
// star every two seconds; nothing in step; the largest moving thing is a 1px line.
const MOTION = `@media (prefers-reduced-motion: no-preference){
.algol{animation:algol 14s linear infinite}
.playhead{animation:sweep 14s linear infinite}
.rr{animation:breathe 2.3s ease-in-out infinite}
.p0{animation:breathe 4.1s ease-in-out infinite -1s}.p1{animation:breathe 5.3s ease-in-out infinite -2s}.p2{animation:breathe 3.7s ease-in-out infinite -3s}.p3{animation:breathe 6.1s ease-in-out infinite}.p4{animation:breathe 4.7s ease-in-out infinite -4s}.p5{animation:breathe 5.9s ease-in-out infinite -1.5s}.p6{animation:breathe 3.3s ease-in-out infinite -2.5s}}
@keyframes algol{0%,5.6%,11.6%,46.5%,52.5%,87.5%,93.5%,100%{opacity:1}8.6%,49.5%,90.5%{opacity:.32}}
@keyframes breathe{0%,100%{opacity:1}12%{opacity:1}60%{opacity:.62}}
@keyframes sweep{from{transform:translateX(0)}to{transform:translateX(var(--sweep,330px))}}`;

function fontFaces(urls) {
  return `@font-face{font-family:Satoshi;src:url(${urls.sans}) format("woff2");font-weight:300 900;font-display:swap}
@font-face{font-family:Newsreader;src:url(${urls.serif}) format("woff2");font-weight:200 800;font-display:swap}`;
}
const BASE = `body{margin:0;background:${T.sky}}
a{color:${T.text}}a:hover{color:${T.accent}}
button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid ${T.accent};outline-offset:3px}
input::placeholder{color:${T.faint}}
.playhead{--sweep:0px}`;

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
.playhead{--sweep:${sweep || 0}px}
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
function previewFile(title, body, sweep, fontUrls) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>
${fontFaces(fontUrls)}
${BASE}
.playhead{--sweep:${sweep || 0}px}
${MOTION}
</style></head><body>${body}</body></html>`;
}
function frame(w, h, inner) {
  return `<div style="position: relative; width: ${w}px; height: ${h}px; overflow: hidden; background: ${T.sky}; color: ${T.muted}; font-family: ${SANS}; font-size: 17px; line-height: 28px; -webkit-font-smoothing: antialiased; font-synthesis: none">
${inner}
</div>`;
}
const abs = (style, inner) => `<div style="position: absolute; ${style}">${inner}</div>`;

/* ---------- views ---------- */

const D = { W: 1440, H: 900 };
const P = { W: 390, H: 844 };
const skyDesktop = { ...D, mode: "sky", cx: 0.8, cy: 0.5, ax: 720, ay: 450, k: 900 };
const lightDesktop = { ...D, mode: "light", cx: 0.82, cy: 0.52, ax: 720, ay: 470, k: 860 };
const skyFocus = { ...D, mode: "sky", cx: 0.8, cy: 0.5, ax: 560, ay: 450, k: 900 };
const lightAlike = { ...D, mode: "light", cx: 1.03, cy: 0.42, ax: 500, ay: 430, k: 1250 };
const skyPhone = { ...P, mode: "sky", cx: 0.98, cy: 0.42, ax: 195, ay: 330, k: 1050, rScale: 1 };
const lightPhone = { ...P, mode: "light", cx: 0.74, cy: 0.54, ax: 195, ay: 340, k: 430, rScale: 0.9 };
const skyPhoneFocus = { ...P, mode: "sky", cx: 1.0, cy: 0.45, ax: 195, ay: 190, k: 1100, rScale: 1 };
const lightPhoneAlike = { ...P, mode: "light", cx: 1.04, cy: 0.4, ax: 195, ay: 205, k: 900, rScale: 0.95 };

function regionLabels(view, kinds, { small = false, zonesOut = [] } = {}) {
  let out = "";
  for (const k of kinds) {
    const [cx, cy, , dy] = REGIONS[k];
    const x = view.ax + (cx - view.cx) * view.k;
    const y = view.ay + (cy - dy * 2.1 - view.cy) * view.k;
    const w = small ? 150 : 200;
    if (x < 0 || x > view.W) continue;
    const left = clamp(x - w / 2, small ? -14 : 8, view.W - w + (small ? 14 : -8));
    out += abs(
      `left: ${Math.round(left)}px; top: ${Math.round(y - 22)}px; width: ${w}px; text-align: center`,
      `<div style="color: ${T.muted}; font-family: ${SERIF}; font-size: ${small ? 12 : 13}px; line-height: 16px; letter-spacing: 0.14em; text-transform: uppercase; white-space: nowrap">${small ? SHORT_NAMES[k] : REGION_NAMES[k][0]}</div><div style="margin-top: 2px; color: ${T.faint}; font-size: 12px; line-height: 16px; white-space: nowrap">${REGION_NAMES[k][1]}</div>`,
    );
    zonesOut.push([left + 20, y - 22, w - 40, 36, 26]);
  }
  return out;
}

/* ---------- the eight artboards ---------- */

function arrivingDesktop() {
  const [gx, gy] = at(skyDesktop, ALGOL);
  const zones = [
    [72, 286, 600, 330],
    [40, 24, 1360, 44, 24],
    [40, 820, 1360, 50, 24],
    [gx + 20, gy - 16, 220, 46, 20],
  ];
  const map = mapSVG(skyDesktop, { zones, animate: { Algol: "algol" }, rings: [{ star: ALGOL, r: 14, color: T.muted, dash: true }] });
  return frame(
    D.W,
    D.H,
    `${map}
${abs(`left: 40px; right: 40px; top: 28px; display: flex; align-items: center; justify-content: space-between`, `${wordmark()}<nav aria-label="About" style="display: flex; align-items: center; gap: 28px">${textLink("How it works")}${textLink("About the data")}${tag("Concept: everything here is illustrative")}</nav>`)}
${abs(
  `left: 72px; top: 296px; width: 640px`,
  `<h1 style="margin: 0; color: ${T.text}; font-family: ${SERIF}; font-size: 44px; line-height: 52px; font-weight: 450; letter-spacing: -0.005em; text-wrap: balance">Every star’s light changes.<br>Find the ones that change alike.</h1>
<p style="margin: 24px 0 0; width: 470px; font-size: 18px; line-height: 30px">Some stars pulse. Some dim when a companion passes in front of them. Some flare. Touch a star to see how its light has changed, then find the stars that behave the same way.</p>
<div style="display: flex; align-items: center; gap: 20px; margin-top: 32px">${pill("Look at Algol", { strong: true })}<span style="color: ${T.faint}; font-size: 15px">or drag the sky to explore</span></div>`,
)}
${abs(`left: ${gx + 24}px; top: ${gy - 14}px`, `<div style="color: ${T.text}; font-family: ${SERIF}; font-size: 17px; line-height: 20px; font-weight: 500">Algol</div><div style="color: ${T.faint}; font-size: 13px; line-height: 20px">Its light dips every few days</div>`)}
${abs(
  `left: 40px; right: 40px; bottom: 32px; display: flex; align-items: center; justify-content: space-between`,
  `${toggle("Sky")}<p style="margin: 0; color: ${T.faint}; font-size: 13px; line-height: 20px; text-align: center">1,000 stars from one patch of sky, watched for 27 days by NASA’s TESS telescope</p><div style="display: flex; align-items: center; gap: 10px"><span style="color: ${T.faint}; font-size: 13px; margin-right: 4px">1 second here is 12 hours there</span>${circleButton("Hold still", "pause")}${circleButton("Zoom out", "minus")}${circleButton("Zoom in", "plus")}</div>`,
)}`,
  );
}

function arrivingPhone() {
  const [gx, gy] = at(skyPhone, ALGOL);
  const zones = [
    [20, 470, 350, 290],
    [20, 18, 350, 44, 20],
    [16, 770, 358, 60, 16],
    [gx + 18, gy - 14, 170, 42, 16],
  ];
  const map = mapSVG(skyPhone, { zones, animate: { Algol: "algol" }, rings: [{ star: ALGOL, r: 14, color: T.muted, dash: true }] });
  return frame(
    P.W,
    P.H,
    `${map}
${abs(`left: 20px; right: 20px; top: 22px; display: flex; align-items: center; justify-content: space-between`, `${wordmark(20)}${tag("Illustrative")}`)}
${abs(`left: ${gx + 22}px; top: ${gy - 12}px`, `<div style="color: ${T.text}; font-family: ${SERIF}; font-size: 16px; line-height: 20px; font-weight: 500">Algol</div><div style="color: ${T.faint}; font-size: 12px; line-height: 18px">Dips every few days</div>`)}
${abs(
  `left: 24px; right: 24px; top: 478px`,
  `<h1 style="margin: 0; color: ${T.text}; font-family: ${SERIF}; font-size: 30px; line-height: 36px; font-weight: 450; text-wrap: balance">Every star’s light changes. Find the ones that change alike.</h1>
<p style="margin: 16px 0 0; font-size: 16px; line-height: 26px">Touch a star to see how its light has changed, then find the stars that behave the same way.</p>
<div style="display: flex; align-items: center; gap: 16px; margin-top: 20px">${pill("Look at Algol", { strong: true })}<span style="color: ${T.faint}; font-size: 14px">or drag to explore</span></div>`,
)}
${abs(`left: 16px; right: 16px; bottom: 24px; display: flex; align-items: center; justify-content: space-between`, `${toggle("Sky", { label: false })}<div style="display: flex; gap: 8px">${circleButton("Find a star", "search")}${circleButton("Hold still", "pause")}</div>`)}`,
  );
}

function sandboxDesktop() {
  const rr = STARS.find((s) => s.name === "RR Lyrae");
  const [rx, ry] = at(lightDesktop, rr);
  const zones = [
    [40, 24, 1360, 44, 24],
    [40, 820, 1360, 50, 24],
    [40, 640, 330, 150, 30],
    [rx + 22, ry - 30, 264, 178, 18],
    [560, 94, 320, 20, 20],
  ];
  const labels = regionLabels(lightDesktop, ["pulsing", "eclipsing", "flaring", "spotted", "steady"], { zonesOut: zones });
  const map = mapSVG(lightDesktop, { zones, animate: { "RR Lyrae": "rr" }, rings: [{ star: rr, r: 12, color: T.muted }] });
  return frame(
    D.W,
    D.H,
    `${map}
${abs(`left: 40px; right: 40px; top: 28px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center`, `<div style="display: flex; align-items: baseline; gap: 14px">${wordmark()}</div>${searchField(360, "find-d2")}<nav aria-label="About" style="display: flex; justify-content: flex-end; align-items: center; gap: 28px">${textLink("How it works")}${textLink("About the data")}${tag("Illustrative")}</nav>`)}
${abs(`left: 0; right: 0; top: 96px; text-align: center; color: ${T.faint}; font-family: ${SERIF}; font-size: 13px; line-height: 20px; letter-spacing: 0.14em; text-transform: uppercase`, "Arranged by how their light changes, not by where they are")}
${labels}
${abs(
  `left: ${rx + 26}px; top: ${ry - 26}px; width: 256px; box-sizing: border-box; padding: 14px 16px 12px; border: 1px solid ${T.line}; border-radius: 8px; background: ${T.ground}`,
  `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px"><span style="color: ${T.text}; font-family: ${SERIF}; font-size: 18px; line-height: 24px; font-weight: 500">RR Lyrae</span>${tag("Illustrative")}</div>
<div style="color: ${T.faint}; font-size: 13px; line-height: 20px">Pulsing star</div>
<div style="margin: 10px 0 8px">${mini(CURVES.rr, 222, 40, T.text)}</div>
<div style="font-size: 14px; line-height: 22px">Swells and fades almost twice a day.</div>
<div style="margin-top: 6px; color: ${T.faint}; font-size: 12px; line-height: 18px">Press Enter or click to look closer</div>`,
)}
${abs(
  `left: 40px; top: 646px; width: 330px; display: grid; grid-template-columns: 64px 1fr; column-gap: 16px; row-gap: 6px; font-size: 13px; line-height: 20px`,
  `<span style="color: ${T.faint}">Place</span><span>How the light changes. Stars that behave alike sit close together.</span>
<span style="color: ${T.faint}">Colour</span><span style="display: flex; align-items: center; gap: 8px">cooler<span style="display: inline-block; width: 120px; height: 6px; border-radius: 3px; background: linear-gradient(90deg, ${starColour(3000)}, ${starColour(5000)}, ${starColour(6500)}, ${starColour(10000)}, ${starColour(20000)})"></span>hotter</span>
<span style="color: ${T.faint}">Size</span><span>How bright it looks from here</span>`,
)}
${abs(
  `left: 40px; right: 40px; bottom: 32px; display: flex; align-items: center; justify-content: space-between`,
  `${toggle("Light")}<div style="display: flex; align-items: center; gap: 10px">${pill("Surprise me")}${pill("The oddest stars")}<span style="width: 10px"></span>${circleButton("Hold still", "pause")}${circleButton("Zoom out", "minus")}${circleButton("Zoom in", "plus")}</div>`,
)}`,
  );
}

function sandboxPhone() {
  const rr = STARS.find((s) => s.name === "RR Lyrae");
  const [rx, ry] = at(lightPhone, rr);
  const zones = [
    [20, 18, 350, 44, 20],
    [16, 560, 358, 200, 16],
    [16, 770, 358, 60, 16],
    [40, 76, 310, 20, 14],
  ];
  const labels = regionLabels(lightPhone, ["pulsing", "eclipsing", "spotted", "steady", "flaring"], { small: true, zonesOut: zones });
  const map = mapSVG(lightPhone, { zones, animate: { "RR Lyrae": "rr" }, rings: [{ star: rr, r: 12, color: T.accent }] });
  return frame(
    P.W,
    P.H,
    `${map}
${abs(`left: 20px; right: 20px; top: 22px; display: flex; align-items: center; justify-content: space-between`, `${wordmark(20)}${tag("Illustrative")}`)}
${abs(`left: 0; right: 0; top: 76px; text-align: center; color: ${T.faint}; font-family: ${SERIF}; font-size: 11px; line-height: 18px; letter-spacing: 0.14em; text-transform: uppercase`, "Arranged by how their light changes")}
${labels}
${abs(
  `left: 16px; right: 16px; top: 572px; box-sizing: border-box; padding: 16px 16px 14px; border: 1px solid ${T.line}; border-radius: 12px; background: ${T.ground}`,
  `<div style="display: flex; align-items: baseline; justify-content: space-between"><span style="color: ${T.text}; font-family: ${SERIF}; font-size: 20px; line-height: 26px; font-weight: 500">RR Lyrae</span>${tag("Illustrative")}</div>
<div style="color: ${T.faint}; font-size: 13px; line-height: 20px">Pulsing star · swells and fades almost twice a day</div>
<div style="display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 12px">${mini(CURVES.rr, 180, 36, T.text)}${pill("Look closer", { strong: true })}</div>`,
)}
${abs(`left: 16px; right: 16px; bottom: 24px; display: flex; align-items: center; justify-content: space-between`, `${toggle("Light", { label: false })}<div style="display: flex; gap: 8px">${circleButton("Surprise me", "sky")}${circleButton("Hold still", "pause")}</div>`)}`,
  );
}

function factRows(rows, labelWidth = 112, size = 15) {
  return `<dl style="margin: 0; display: grid; grid-template-columns: ${labelWidth}px 1fr; column-gap: 16px; row-gap: 4px; font-size: ${size}px; line-height: ${size + 9}px">${rows
    .map(([k, v]) => `<dt style="color: ${T.faint}">${k}</dt><dd style="margin: 0; color: ${T.text}">${v}</dd>`)
    .join("")}</dl>`;
}

function starDesktop() {
  const [gx, gy] = at(skyFocus, ALGOL);
  const zones = [
    [40, 24, 560, 44, 24],
    [40, 820, 920, 50, 24],
    [gx + 20, gy - 14, 140, 40, 18],
  ];
  const map = mapSVG({ ...skyFocus }, { zones, animate: { Algol: "algol" }, rings: [{ star: ALGOL, r: 14 }] });
  const panel = `<aside aria-label="Algol" style="position: absolute; top: 0; right: 0; bottom: 0; width: 440px; box-sizing: border-box; padding: 32px 36px 32px 40px; border-left: 1px solid ${T.line}; background: ${T.ground}">
<div style="display: flex; align-items: center; justify-content: space-between"><span style="color: ${T.faint}; font-size: 15px">Eclipsing pair</span><span style="display: flex; align-items: center; gap: 10px">${tag("Illustrative values")}${circleButton("Close", "close")}</span></div>
<div style="display: flex; align-items: baseline; gap: 12px; margin-top: 8px"><h2 style="margin: 0; color: ${T.text}; font-family: ${SERIF}; font-size: 36px; line-height: 44px; font-weight: 500">Algol</h2><span style="color: ${T.faint}; font-size: 15px">(al-gol)</span></div>
<p style="margin: 12px 0 0; font-size: 16px; line-height: 26px">Algol is really two stars circling each other. Every few days the dimmer one passes in front of the brighter one, and for a few hours the light we see drops to about a third.</p>
<div style="display: flex; align-items: center; justify-content: space-between; margin-top: 26px"><span style="color: ${T.text}; font-size: 15px; font-weight: 500">Its light over a week</span><div role="group" aria-label="Show the light" style="display: flex; gap: 2px; padding: 2px; border: 1px solid ${T.line}; border-radius: 16px"><button type="button" aria-pressed="true" style="height: 28px; padding: 0 12px; border: 0; border-radius: 14px; background: ${T.selected}; color: ${T.text}; font: 500 13px ${SANS}">Over time</button><button type="button" aria-pressed="false" style="height: 28px; padding: 0 12px; border: 0; border-radius: 14px; background: transparent; color: ${T.muted}; font: 500 13px ${SANS}">One repeat</button></div></div>
<div style="margin-top: 14px">${chart({ w: 364, h: 156, days: 7, curve: CURVES.algol, playhead: true })}</div>
<p style="margin: 8px 0 0; color: ${T.faint}; font-size: 13px; line-height: 20px">Each dot is one measurement, taken every two minutes. The gold line moves in time with the star on the map.</p>
<div style="margin-top: 20px">${factRows([
    ["Repeats every", "about 2.9 days"],
    ["Dims to", "about a third of its light"],
    ["Colour", "blue-white, about 13,000 K"],
    ["Measured by", "TESS, sector [n]"],
    ["Catalogue", "TIC [number]"],
  ])}</div>
<div style="display: flex; align-items: center; gap: 10px; margin-top: 26px">${pill("Find stars like this", { strong: true })}${pill("Listen", { iconName: "sound" })}</div>
<div style="display: flex; gap: 24px; margin-top: 18px; font-size: 14px">${textLink("Open the raw data")}${textLink("How we measure this")}</div>
</aside>`;
  return frame(
    D.W,
    D.H,
    `${map}
${abs(`left: 40px; top: 28px; display: flex; align-items: center; gap: 32px`, `${wordmark()}${searchField(320, "find-d3")}`)}
${abs(`left: ${gx + 22}px; top: ${gy - 12}px; color: ${T.text}; font-family: ${SERIF}; font-size: 17px; line-height: 24px; font-weight: 500`, "Algol")}
${abs(`left: 40px; width: 920px; bottom: 32px; display: flex; align-items: center; justify-content: space-between`, `${toggle("Sky")}<div style="display: flex; align-items: center; gap: 10px"><span style="color: ${T.faint}; font-size: 13px; margin-right: 4px">1 second here is 12 hours there</span>${circleButton("Hold still", "pause")}${circleButton("Zoom out", "minus")}${circleButton("Zoom in", "plus")}</div>`)}
${panel}`,
  );
}

function starPhone() {
  const [gx, gy] = at(skyPhoneFocus, ALGOL);
  const zones = [
    [20, 18, 350, 44, 20],
    [gx + 18, gy - 12, 70, 30, 14],
  ];
  const map = mapSVG(skyPhoneFocus, { zones, animate: { Algol: "algol" }, rings: [{ star: ALGOL, r: 14 }] });
  const sheet = `<section aria-label="Algol" style="position: absolute; left: 0; right: 0; top: 352px; bottom: 0; box-sizing: border-box; padding: 10px 20px 24px; border-top: 1px solid ${T.line}; border-radius: 16px 16px 0 0; background: ${T.ground}">
<div style="width: 36px; height: 4px; margin: 0 auto 12px; border-radius: 2px; background: ${T.line}"></div>
<div style="display: flex; align-items: center; justify-content: space-between"><span style="color: ${T.faint}; font-size: 14px">Eclipsing pair</span>${tag("Illustrative values")}</div>
<div style="display: flex; align-items: baseline; gap: 10px; margin-top: 2px"><h2 style="margin: 0; color: ${T.text}; font-family: ${SERIF}; font-size: 30px; line-height: 38px; font-weight: 500">Algol</h2><span style="color: ${T.faint}; font-size: 14px">(al-gol)</span></div>
<p style="margin: 6px 0 0; font-size: 15px; line-height: 24px">Two stars circling each other. Every few days one passes in front of the other, and the light drops to about a third.</p>
<div style="margin-top: 16px">${chart({ w: 350, h: 128, days: 7, curve: CURVES.algol, playhead: true })}</div>
<div style="margin-top: 14px">${factRows([
    ["Repeats every", "about 2.9 days"],
    ["Colour", "blue-white, about 13,000 K"],
  ], 104, 14)}</div>
<div style="display: flex; align-items: center; gap: 10px; margin-top: 16px">${pill("Find stars like this", { strong: true })}${circleButton("Listen", "sound")}</div>
</section>`;
  return frame(
    P.W,
    P.H,
    `${map}
${abs(`left: 20px; right: 20px; top: 22px; display: flex; align-items: center; justify-content: space-between`, `${wordmark(20)}${circleButton("Close", "close")}`)}
${abs(`left: ${gx + 22}px; top: ${gy - 12}px; color: ${T.text}; font-family: ${SERIF}; font-size: 16px; line-height: 24px; font-weight: 500`, "Algol")}
${sheet}`,
  );
}

function alikeDesktop() {
  const [gx, gy] = at(lightAlike, ALGOL);
  const zones = [
    [40, 24, 560, 44, 24],
    [40, 820, 920, 50, 24],
    [40, 700, 330, 80, 24],
    [gx - 70, gy + 18, 140, 26, 14],
  ];
  const labels = regionLabels(lightAlike, ["eclipsing", "steady", "flaring"], { zonesOut: zones });
  const map = mapSVG(lightAlike, { zones, animate: { Algol: "algol" }, rings: [{ star: ALGOL, r: 14 }], threads: MATCHES });
  const rows = MATCH_SHAPES.map(
    (m, i) => `<li><button type="button" aria-pressed="${i === 0}" style="display: grid; grid-template-columns: 20px 1fr 88px; align-items: center; column-gap: 12px; width: 100%; height: 44px; padding: 0 10px; box-sizing: border-box; border: 0; border-radius: 8px; background: ${i === 0 ? T.selected : "transparent"}; color: ${T.muted}; font: 14px/20px ${SANS}; text-align: left; cursor: pointer"><span style="color: ${i === 0 ? T.muted : T.faint}; font-variant-numeric: tabular-nums">${i + 1}</span><span><span style="color: ${T.text}; font-weight: 500">TIC [number]</span><span style="color: ${i === 0 ? T.muted : T.faint}"> · ${m.note}</span></span>${mini({ kind: "eclipsing", ...m }, 88, 22, i === 0 ? T.accent : T.muted)}</button></li>`,
  ).join("");
  const panel = `<aside aria-label="Stars like Algol" style="position: absolute; top: 0; right: 0; bottom: 0; width: 440px; box-sizing: border-box; padding: 32px 36px 28px 40px; border-left: 1px solid ${T.line}; background: ${T.ground}">
<div style="display: flex; align-items: center; justify-content: space-between"><span style="color: ${T.faint}; font-size: 15px">Stars like Algol</span><span style="display: flex; align-items: center; gap: 10px">${tag("Illustrative")}${circleButton("Close", "close")}</span></div>
<h2 style="margin: 6px 0 0; color: ${T.text}; font-family: ${SERIF}; font-size: 28px; line-height: 34px; font-weight: 500; text-wrap: balance">Ten stars whose light changes the way Algol’s does</h2>
<p style="margin: 10px 0 0; font-size: 15px; line-height: 24px">Each one dips sharply, then recovers, over and over. Here they sit together. In the sky they are scattered.</p>
<div style="display: flex; align-items: baseline; justify-content: space-between; margin-top: 18px; font-size: 13px; line-height: 20px"><span style="color: ${T.text}; font-weight: 500">One repeat, laid over Algol’s</span><span style="display: flex; gap: 14px; color: ${T.faint}"><span><span style="color: ${T.text}">●</span> Algol</span><span><span style="color: ${T.accent}">—</span> match 1</span></span></div>
<div style="margin-top: 8px">${chart({ w: 364, h: 104, folded: true, curve: CURVES.algol, overlay: MATCH_SHAPES[0] })}</div>
<div style="display: flex; align-items: baseline; justify-content: space-between; margin-top: 16px; font-size: 13px; line-height: 20px"><span style="color: ${T.text}; font-weight: 500">Where they are in the sky</span>${textLink("Switch to Sky")}</div>
<div style="margin-top: 8px">${skyInset(364, 132)}</div>
<ol role="list" style="margin: 12px -10px 0; padding: 0; list-style: none">${rows}</ol>
<div style="display: flex; justify-content: space-between; margin-top: 8px; font-size: 14px">${textLink("Show all ten")}${textLink("How matching works")}</div>
</aside>`;
  return frame(
    D.W,
    D.H,
    `${map}
${abs(`left: 40px; top: 28px; display: flex; align-items: center; gap: 32px`, `${wordmark()}${searchField(320, "find-d4")}`)}
${abs(`left: 0; width: 1000px; top: 96px; text-align: center; color: ${T.faint}; font-family: ${SERIF}; font-size: 13px; line-height: 20px; letter-spacing: 0.14em; text-transform: uppercase`, "Arranged by how their light changes")}
${labels}
${abs(`left: ${gx - 70}px; top: ${gy + 20}px; width: 140px; text-align: center; color: ${T.text}; font-family: ${SERIF}; font-size: 17px; line-height: 24px; font-weight: 500`, "Algol")}
${abs(`left: 40px; top: 704px; width: 330px; color: ${T.faint}; font-size: 13px; line-height: 20px`, `<span style="color: ${T.muted}">Gold lines join Algol to its ten closest matches.</span> This map flattens many measurements into two, so a match can sit farther away than a star that is not one. The lines are the true list.`)}
${abs(`left: 40px; width: 920px; bottom: 32px; display: flex; align-items: center; justify-content: space-between`, `${toggle("Light")}<div style="display: flex; align-items: center; gap: 10px">${circleButton("Hold still", "pause")}${circleButton("Zoom out", "minus")}${circleButton("Zoom in", "plus")}</div>`)}
${panel}`,
  );
}

function alikePhone() {
  const [gx, gy] = at(lightPhoneAlike, ALGOL);
  const zones = [
    [20, 18, 350, 44, 20],
    [gx - 40, gy + 16, 80, 24, 12],
  ];
  const map = mapSVG(lightPhoneAlike, { zones, animate: { Algol: "algol" }, rings: [{ star: ALGOL, r: 13 }], threads: MATCHES });
  const rows = MATCH_SHAPES.slice(0, 4)
    .map(
      (m, i) => `<li><button type="button" style="display: grid; grid-template-columns: 18px 1fr 72px; align-items: center; column-gap: 10px; width: 100%; height: 44px; padding: 0 8px; box-sizing: border-box; border: 0; border-radius: 8px; background: ${i === 0 ? T.selected : "transparent"}; color: ${T.muted}; font: 14px/20px ${SANS}; text-align: left"><span style="color: ${i === 0 ? T.muted : T.faint}">${i + 1}</span><span style="color: ${T.text}; font-weight: 500">TIC [number]</span>${mini({ kind: "eclipsing", ...m }, 72, 20, i === 0 ? T.accent : T.muted)}</button></li>`,
    )
    .join("");
  const sheet = `<section aria-label="Stars like Algol" style="position: absolute; left: 0; right: 0; top: 404px; bottom: 0; box-sizing: border-box; padding: 10px 20px 20px; border-top: 1px solid ${T.line}; border-radius: 16px 16px 0 0; background: ${T.ground}">
<div style="width: 36px; height: 4px; margin: 0 auto 12px; border-radius: 2px; background: ${T.line}"></div>
<div style="display: flex; align-items: center; justify-content: space-between"><span style="color: ${T.faint}; font-size: 14px">Stars like Algol</span>${tag("Illustrative")}</div>
<h2 style="margin: 4px 0 0; color: ${T.text}; font-family: ${SERIF}; font-size: 24px; line-height: 30px; font-weight: 500; text-wrap: balance">Ten stars whose light changes the way Algol’s does</h2>
<p style="margin: 6px 0 0; font-size: 15px; line-height: 24px">Close together here. Scattered across the sky.</p>
<ol role="list" style="margin: 10px -8px 0; padding: 0; list-style: none">${rows}</ol>
<div style="display: flex; justify-content: space-between; margin-top: 6px; font-size: 14px">${textLink("Show all ten")}${textLink("See them in the sky")}</div>
</section>`;
  return frame(
    P.W,
    P.H,
    `${map}
${abs(`left: 20px; right: 20px; top: 22px; display: flex; align-items: center; justify-content: space-between`, `${wordmark(20)}${toggle("Light", { label: false })}`)}
${abs(`left: ${gx - 40}px; top: ${gy + 17}px; width: 80px; text-align: center; color: ${T.text}; font-family: ${SERIF}; font-size: 15px; line-height: 20px; font-weight: 500`, "Algol")}
${sheet}`,
  );
}

/* ---------- write ---------- */

const BOARDS = [
  ["Main.dc.html", "Arriving, desktop", arrivingDesktop, D, 0],
  ["Arriving-phone.dc.html", "Arriving, phone", arrivingPhone, P, 0],
  ["Sandbox-desktop.dc.html", "The sandbox, desktop", sandboxDesktop, D, 0],
  ["Sandbox-phone.dc.html", "The sandbox, phone", sandboxPhone, P, 0],
  ["Star-desktop.dc.html", "One star, desktop", starDesktop, D, 324],
  ["Star-phone.dc.html", "One star, phone", starPhone, P, 304],
  ["Alike-desktop.dc.html", "Stars like this one, desktop", alikeDesktop, D, 0],
  ["Alike-phone.dc.html", "Stars like this one, phone", alikePhone, P, 0],
];
const ROWS = ["1  Arriving", "2  The sandbox, arranged by light", "3  One star in focus", "4  Stars like this one"];

function canvasIndex() {
  const boards = {};
  const notes = {};
  BOARDS.forEach(([file, title, , size], i) => {
    const row = Math.floor(i / 2);
    const y = row * 1340;
    boards[file] = { x: i % 2 ? 1520 : 0, y, w: size.W, h: size.H, title };
  });
  ROWS.forEach((text, row) => {
    notes[`row${row + 1}`] = { x: 0, y: row * 1340 - 260, text, kind: "title1", maxW: 1910 };
  });
  notes.truth = {
    x: 2000,
    y: 0,
    w: 360,
    text: "Every star, number and curve on these boards is illustrative. The sky is generated from a seed: 1,000 stars, the size of the first dataset. Algol, RR Lyrae, Delta Cephei and Proxima Centauri are real stars placed for the drawing; their values are rounded textbook figures. Reasoning: docs/design/map-concept.md in the star-search repository.",
    fill: "gray",
  };
  return {
    v: 3,
    createdOnFiles: { v: 1, at: "2026-12-13T22:00:00Z" },
    title: "Star Search: map concept",
    launch: { view: "canvas" },
    pages: [],
    boards,
    order: BOARDS.map((b) => b[0]),
    notes,
    designSystems: [],
  };
}

fs.mkdirSync(PROJECT, { recursive: true });
fs.writeFileSync(path.join(PROJECT, "canvas.json"), JSON.stringify(canvasIndex(), null, 2) + "\n");
let fontUrls = null;
if (PREVIEW) {
  const b64 = (p) => `data:font/woff2;base64,${fs.readFileSync(p).toString("base64")}`;
  fontUrls = { sans: b64(process.env.SATOSHI), serif: b64(process.env.NEWSREADER) };
  fs.mkdirSync(PREVIEW, { recursive: true });
}
for (const [file, title, make, size, sweep] of BOARDS) {
  const body = make();
  fs.writeFileSync(path.join(PROJECT, file), dcFile(`Star Search: ${title}`, size.W, size.H, body, sweep));
  if (PREVIEW) fs.writeFileSync(path.join(PREVIEW, file.replace(".dc.html", ".html")), previewFile(title, body, sweep, fontUrls));
}
console.log(`wrote ${BOARDS.length} artboards; matches on the light map:`, MATCHES.map((s) => s.id).join(" "));
