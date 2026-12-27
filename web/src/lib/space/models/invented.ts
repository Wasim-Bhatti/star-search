// Study tier: SUPPORTING
//
// The stars inside another galaxy that nobody has listed: which ones the card draws round the eye (gl/galaxy.ts), worked out
// here once more, so that each can be pointed at, visited and told about.
//
// Approach and trade-offs:
//   Space in a galaxy is cut into cubes, in many sizes at once, each twice the last. A cube holds one star or none, by a roll of
//   dice that depends on nothing but the galaxy, the size and which cube it is. So no star is stored, and yet each stands where it
//   stood on the last visit. The card rolls the dice for 13,824 cubes of each size; for a pointer we roll them for the few that
//   its line of sight meets. Both must give the same star: `dice`, `armsAt` and `starIn` say in TypeScript what STARS says for the card.
//   Rare stars are bright and common ones faint, so the size of a cube tells how much light its star has. For cubes up to 64 light
//   years that is our own count in Gaia's list round the Sun, out to 330 light years. For wider ones, whose stars are too rare to
//   count there, one magnitude for each doubling goes on in the same way. That is a rule of thumb, and the card says that all of it is invented.
//   How close stars stand sets the smallest cube: 4 light years in a disc, which gives the 6 light years between stars that the
//   Sun has round it, and down to hundredths in a heart as crowded as ours (its density falls as distance to the power 1.75: Schödel and others 2007, A&A 469, 125).
//   All of it hangs on where the eye is and never on what is picked, or the sky would change when somebody clicks.
import type { Vec3 } from "../frame";
import type { GalaxyRecipe } from "./recipe";

/** The smallest cube, as a power of two in light years, and that of a disc's quiet parts. */
const [CLOSEST, QUIET] = [-5, 2];
/** `closest` for the card, for a place `far` light years from the middle. */
export const CLOSEST_AT = `clamp(-5.7 + ${(1.75 / 3).toFixed(7)} * log2(max(1.0, far)), ${CLOSEST}.0, ${QUIET}.0)`;
/** The widest cube, in radii of the galaxy. */
const WIDEST = 0.16;
/** The card draws so many cubes along each edge, and fades the last few. */
export const ALONG = 24;
/** Stars fainter than this are not drawn: the least look in STARS. */
const LEAST_LOOK = 0.02;
/** How bright the star of a cube is at the distance of one cube, before the dice. The same number stands behind `uGain`. */
export const CUBE_GAIN = 0.004;

/** The sort of star that stands alone in cubes of each size, from 4 light years on: how bright it truly is, as an absolute magnitude. */
const TRUE_MAG = [12, 9.5, 5.3, 2.6, 0.8, -0.2] as const;
/** The same for a cube that is `step` sizes wider than the smallest at its place. */
export function magOf(step: number): number {
  const last = TRUE_MAG.length - 1;
  if (step >= last) return Math.max(-8.5, TRUE_MAG[last] - (step - last));
  const i = Math.max(0, Math.floor(step));
  return TRUE_MAG[i] + (TRUE_MAG[i + 1] - TRUE_MAG[i]) * Math.max(0, step - i);
}

/** Four even random whole numbers from four others, as the card makes them (pcg4d, Jarzynski & Olano 2020). */
export function dice(a: number, b: number, c: number, d: number): readonly [number, number, number, number] {
  let [x, y, z, w] = [a, b, c, d].map((v) => (Math.imul(v, 1664525) + 1013904223) | 0);
  const stir = (): void => {
    x = (x + Math.imul(y, w)) | 0;
    y = (y + Math.imul(z, x)) | 0;
    z = (z + Math.imul(x, y)) | 0;
    w = (w + Math.imul(y, z)) | 0;
  };
  stir();
  [x, y, z, w] = [x ^ (x >>> 16), y ^ (y >>> 16), z ^ (z >>> 16), w ^ (w >>> 16)];
  stir();
  return [x >>> 0, y >>> 0, z >>> 0, w >>> 0];
}
const share = (v: readonly number[]): number[] => v.map((x) => (x >>> 8) / 16777216);

/** What the dice need to know of a galaxy. */
export type Home = { readonly recipe: GalaxyRecipe; readonly seed: number; readonly radiusLy: number; /** The widest cube with an invented star, in light years, where the brighter ones are real; else null. */ readonly apart: number | null };
/** One size of cube: its edge is 2 to the power `k` light years, and `ends` fades in the first and the last. */
export type Size = { readonly k: number; readonly ends: number };

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How deep in the galaxy a place is (in radii, from the middle, the disc lying in the plane of x and y): 1 among its stars, 0 outside. */
export function depthIn(r: GalaxyRecipe, [x, y, z]: Vec3): number {
  if (r.form === "round") return 1 - smooth(0.3, 1.1, Math.hypot(x, y, z / r.flat));
  return 1 - smooth(0, 1, Math.max((Math.hypot(x, y) - 0.9) / 0.5, (Math.abs(z) - 0.05) / 0.35));
}

/** The smallest cube so far from the middle, as a power of two: a smaller one would put stars closer together than they are. As `closest` in STARS. */
const closest = (far: number, radiusLy: number): number => Math.max(CLOSEST, Math.min(QUIET, -5.7 + (1.75 / 3) * Math.log2(Math.max(1, far * radiusLy))));

/** All sizes of cube that are drawn from this place. */
export function sizesAt(g: Home, from: Vec3): readonly Size[] {
  const bottom = closest(Math.hypot(...from), g.radiusLy);
  const top = Math.max(bottom + 1, Math.log2(Math.min(WIDEST * g.radiusLy, g.apart ?? Infinity)));
  const out: Size[] = [];
  for (let k = Math.ceil(bottom); k <= Math.floor(top); k++) {
    if (((2 ** k / g.radiusLy) * ALONG) / 2 < Math.hypot(...from) - 1.4) continue; // its cubes do not reach the galaxy
    out.push({ k, ends: Math.min(1, top - k) * Math.min(1, k - bottom + (bottom === CLOSEST || bottom === QUIET ? 1 : 0)) });
  }
  return out;
}
/** The number that makes the dice of one galaxy and size its own. */
export const saltOf = (g: Home, k: number): number => Math.floor(g.seed * 1e6) + k;

/** How strong the arms are at a place in the plane, as `armsAt` in gl/galaxy.ts with nothing to make them wander. */
function armAt(g: Home, x: number, y: number): number {
  const { recipe: r, seed } = g;
  if (r.arms < 0.5) return 0.55;
  const far = Math.hypot(x, y);
  const u = Math.atan2(y, x) - Math.log(Math.max(far, 0.01)) * (r.pitch > 0 ? 1 / Math.tan((r.pitch * Math.PI) / 180) : 0) + seed * 6.28;
  const start = r.bar > 0 ? r.bar * 0.9 : r.bulgeWide * 1.2;
  return (0.5 + 0.5 * Math.cos(r.arms * u)) ** (3.2 + (1.3 - 3.2) * r.broken) * smooth(start * 0.7, start * 1.35, far);
}

/** The same in a galaxy that a neighbour has pulled out of shape: `pulled` there. */
function armBent(g: Home, x: number, y: number): number {
  const pull = g.recipe.bent * 0.2 * (x * x + y * y);
  return armAt(g, x - pull * Math.cos(g.seed * 17), y - pull * Math.sin(g.seed * 17));
}

export type Invented = {
  /** Where it stands, in radii of the galaxy and its own axes. */ readonly at: Vec3;
  /** Its light beside a usual star of its size of cube. */ readonly light: number;
  readonly hue: "blue" | "white" | "orange";
  /** By how many sizes its cube is wider than the smallest there. */ readonly step: number;
  /** 0 between the arms, 1 on one. */ readonly arm: number;
};
export type Cube = readonly [number, number, number];
/** The star of a cube, or null for an empty one. */
export function starIn(g: Home, k: number, [i, j, l]: Cube): Invented | null {
  const { recipe: r } = g;
  const [cell, salt] = [2 ** k / g.radiusLy, saltOf(g, k)];
  const a = share(dice(i, j, l, salt));
  const at: Vec3 = [(i + a[0]) * cell, (j + a[1]) * cell, (l + a[2]) * cell];
  const [x, y, z] = at;
  const step = k - closest(Math.hypot(x, y, z), g.radiusLy);
  if (step < 0) return null;
  const [flat, ball] = [Math.hypot(x, y), Math.hypot(x, y, z / r.flat)];
  const round = r.form === "round";
  const arm = round ? 0 : armBent(g, x, y);
  const full = (round ? 0 : Math.exp(-flat / 0.4) * Math.exp(-Math.abs(z) / (r.form === "ragged" ? 0.05 : 0.016)) * (0.45 + 0.9 * arm)) + r.bulge * 1.6 * (1 + (ball * ball) / (r.bulgeWide * r.bulgeWide)) ** -1.6;
  if (a[3] > full) return null;
  const b = share(dice(i, j, l, salt + 77));
  const young = b[2] * (0.35 + 0.65 * arm * (flat >= r.bulgeWide * 1.5 ? 1 : 0)) * r.gas > 0.32;
  return { at, light: 0.12 / (b[1] + 0.03), hue: young && step > 2.5 ? "blue" : b[3] > 0.5 || step < 1.5 ? "orange" : "white", step, arm };
}

/** From above a galaxy so many of its bright stars are drawn one by one, a fair sample of the whole. As the "size" of a cube, `SAMPLED` means these, and the first number of the cube says which. */
export const [SAMPLE, SAMPLED] = [36_000, 20];
/** How many of the sample are drawn: a pale dwarf has few bright stars, and the fewer the smaller it is. Its area says how many, since dwarfs are about equally pale. */
export const sampleOf = (g: Pick<Home, "recipe" | "radiusLy">): number => (g.recipe.pale < 1 ? Math.round(SAMPLE * Math.max(0.01, Math.min(1, (g.radiusLy / 9000) ** 2))) : SAMPLE);
/** How much of the sample is drawn from so far off the middle: close by the cubes take over. As `drawStars` in gl/galaxy.ts has it. */
export const sampleShare = (g: Home, far: number): number => (g.apart === null ? (g.recipe.pale < 1 ? 0.06 : 0.012) * smooth(0.15, 0.6, far) : 0); // the eye is wide open before a pale one
/** One star of the sample, as STARS places it; null for one that the dice leave out. */
export function sampled(g: Home, id: number): Invented | null {
  const { recipe: r } = g;
  const salt = saltOf(g, 0);
  const [a, b] = [share(dice(id, salt, 7, 1)), share(dice(id, salt, 9, 2))];
  const [far, turn] = [-0.3 * Math.log(Math.max(a[0] * a[1], 1e-6)), 6.2831853 * a[2]];
  if (far > 1.35) return null;
  const [x, y] = [far * Math.cos(turn), far * Math.sin(turn)];
  const up = 2 * b[0] - 1;
  let [at, arm]: [Vec3, number] = [[0, 0, 0], 0];
  if (r.form === "round") at = [1.2 * far * Math.sqrt(1 - up * up) * Math.cos(turn), 1.2 * far * Math.sqrt(1 - up * up) * Math.sin(turn), 1.2 * far * up * r.flat];
  else {
    arm = armBent(g, x, y);
    if (a[3] > 0.12 + 0.88 * arm) return null;
    at = [x, y, (r.form === "ragged" ? 0.05 : 0.016) * 0.5 * Math.sign(up) * -Math.log(Math.max(1 - Math.abs(up), 1e-3))];
  }
  // Stars that stand out from so far off are giants, as bright as those of the wider cubes.
  return { at, light: 0.12 / (b[1] + 0.03), hue: b[2] * (0.4 + 0.6 * arm) * r.gas > 0.32 ? "blue" : b[3] > 0.5 ? "orange" : "white", step: 8, arm };
}

/** Heat of such a star in kelvins, from its colour and how bright it truly is. */
const heatOf = (hue: Invented["hue"], mag: number): number =>
  hue === "blue" ? Math.min(30_000, 9500 * 10 ** (0.09 * Math.max(0, 1 - mag))) : hue === "white" ? (mag < 3 ? 6800 : 5900) : mag < 3 ? 4200 : Math.max(2900, 5000 - 230 * Math.max(0, mag - 6));
/** Its true brightness and heat. The middle roll of the dice is a usual star of that size of cube. */
export const starSort = (s: Invented): { readonly mag: number; readonly kelvin: number } => {
  const mag = magOf(s.step) - 2.5 * Math.log10(s.light / 0.226);
  return { mag, kelvin: heatOf(s.hue, mag) };
};

/**
 * The stars that a line of sight passes close by, in the galaxy's own axes: `way` is its direction, `wide` how far off the line
 * a star may stand for each unit of distance. Calls `each` with the cube, the star, and how much light the card gives it.
 */
export function starsAlong(g: Home, from: Vec3, way: Vec3, wide: number, each: (size: Size, cube: Cube, star: Invented, light: number) => void): number {
  let looked = 0;
  for (const size of sizesAt(g, from)) {
    const cell = 2 ** size.k / g.radiusLy;
    const eye = from.map((x) => x / cell);
    const base = eye.map(Math.floor);
    const been = new Set<number>();
    // In steps of less than a cube along the line, every cube within reach of it is met.
    for (let t = 0; t < ALONG / 2; t += 0.7) {
      const room = 0.5 + wide * t;
      const [low, high] = [way.map((w, n) => Math.floor(eye[n] + w * t - room)), way.map((w, n) => Math.floor(eye[n] + w * t + room))];
      for (let i = low[0]; i <= high[0]; i++) for (let j = low[1]; j <= high[1]; j++) for (let l = low[2]; l <= high[2]; l++) {
        const [di, dj, dl] = [i - base[0] + ALONG / 2, j - base[1] + ALONG / 2, l - base[2] + ALONG / 2];
        if (Math.min(di, dj, dl) < 0 || Math.max(di, dj, dl) >= ALONG) continue; // the card does not draw it
        const id = (di * ALONG + dj) * ALONG + dl;
        if (been.has(id)) continue;
        been.add(id);
        looked++;
        const star = starIn(g, size.k, [i, j, l]);
        if (star === null) continue;
        const v = star.at.map((x, n) => (x - from[n]) / cell);
        const [along, far] = [v[0] * way[0] + v[1] * way[1] + v[2] * way[2], Math.hypot(...v)];
        if (along <= 0 || far * far - along * along > (wide * along) ** 2) continue;
        const light = ((CUBE_GAIN * size.ends * star.light * 60) / (far * far)) * (1 - smooth(7, 12, far));
        if (light ** 0.42 >= LEAST_LOOK) each(size, [i, j, l], star, light);
      }
    }
  }
  return looked;
}
