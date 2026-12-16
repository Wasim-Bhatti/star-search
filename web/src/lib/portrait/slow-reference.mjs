// Study tier: SUPPORTING
//
// A slow, plain second version of the portrait rule, written from the rule's table in
// `portrait.ts` and not from its code, so that the fast version has something to be checked
// against. The grain hash is done with BigInt, where a 32-bit product is a plain multiplication
// followed by "keep the low 32 bits": no `Math.imul`, no shifts on 32-bit numbers, so it cannot
// share a mistake with `portrait.ts`. The colour is the design's own (the reference script's),
// since the colour rule did not change. Used by the tests and by `make-golden.mjs`.
//
// Approach and trade-offs:
//   Slow on purpose (BigInt per cell, strings built by repeated concatenation) and clearer
//   than fast. It repeats the rule rather than importing it, which is the point; the cost is
//   that a deliberate change of the rule has to be made in two places, and the tests fail until
//   it is. It does not check the grid (the fast version throws RangeError first).
import * as design from "../../../../docs/design/concept/source/build-concept-v2.mjs";

const MASK = 0xffffffffn;
const mul = (a, b) => (BigInt(a) * BigInt(b)) & MASK;

/** FNV-1a over the text of the id, in BigInt. */
export function slowIdHash(id) {
  let h = 2166136261n;
  for (const ch of String(id)) h = mul(h ^ BigInt(ch.charCodeAt(0)), 16777619n);
  return h;
}

/** The grain number for a cell as an exact fraction: [numerator of 2^32]. Returns the 32-bit integer. */
export function slowGrainInt(idHash, c, r) {
  let h = (BigInt(idHash) ^ mul(c, 0x9e3779b1n) ^ mul(r + 1, 0x85ebca77n)) & MASK;
  h ^= h >> 16n;
  h = mul(h, 0x85ebca6bn);
  h ^= h >> 13n;
  h = mul(h, 0xc2b2ae35n);
  h ^= h >> 16n;
  return h;
}

const GLYPHS = " .·:+*";
const known = (x) => typeof x === "number" && Number.isFinite(x) && x > 0;

/** The disc radius in rows: 1.6 at 0.1 Suns, (rows - 1) / 2 - 0.6 at 1,000 Suns, a straight line in log10 between, held at the ends. */
export function slowDisc(radius, rows) {
  const lo = 1.6;
  const hi = Math.max(lo, (rows - 1) / 2 - 0.6);
  const t = (Math.log10(radius) - Math.log10(0.1)) / (Math.log10(1000) - Math.log10(0.1)); // 0 at 0.1, 1 at 1000
  return Math.min(hi, Math.max(lo, lo + (hi - lo) * t));
}

export function slowPortrait(figures, { cols, rows }) {
  const colour = design.portrait({ ...figures, id: figures.id }, { cols, rows }).colour;
  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;
  const lines = [];
  if (!known(figures.radius)) {
    const R = Math.min(3.8, cy - 0.6);
    for (let r = 0; r < rows; r++) {
      let line = "";
      for (let c = 0; c < cols; c++) line += Math.abs(Math.sqrt(((c - cx) * 0.6) ** 2 + (r - cy) ** 2) - R) < 0.42 ? "·" : " ";
      lines.push(line.replace(/\s+$/, ""));
    }
    return { text: lines.join("\n"), colour, form: "width unknown" };
  }
  const R = slowDisc(figures.radius, rows);
  const G = known(figures.luminosity) ? 0.35 + 0.45 * Math.log10(figures.luminosity + 1) : 0;
  const idHash = slowIdHash(figures.id);
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      const d = Math.sqrt(((c - cx) * 0.6) ** 2 + (r - cy) ** 2);
      const I = d <= R ? 0.55 + 0.45 * Math.sqrt(1 - (d / R) ** 2) : G ? 0.5 * Math.exp(-(d - R) / G) : 0;
      const u = Number(slowGrainInt(idHash, c, r)) / 4294967296;
      const k = Math.floor(I * (0.86 + 0.14 * u) * GLYPHS.length);
      line += GLYPHS[Math.max(0, Math.min(GLYPHS.length - 1, k))];
    }
    lines.push(line.replace(/\s+$/, ""));
  }
  return { text: lines.join("\n"), colour, form: G ? "full" : "glow unknown" };
}
