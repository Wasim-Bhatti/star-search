// Study tier: SUPPORTING
//
// The depth of a cloud that is round about a line or a point, worked out from its photograph alone.
//
// Approach and trade-offs: a photograph adds up all light along each line of sight. If the cloud is round about an axis
// that lies across our view, that sum can be undone, which Abel did in 1826. We peel it like an onion: the line of sight
// that just grazes the outermost skin meets that skin only, so its light is that skin's. The next line crosses the outer
// skin, which is known now, and one more. A bright rim then gives a hollow wall, and a bright middle a full body, without
// anybody saying which. Real clouds are only nearly round, so both halves of the picture are averaged, and where peeling
// gives less than nothing we put nothing. Because of that the sum is taken again from the result, and the drawing divides
// by it (gl/worn.ts): from the Earth the photograph stays exact. An axis that leans towards us is taken as if it did not,
// which makes such a cloud too short.

/** How a cloud is round: about a line at `angle` through `middle`, or about the point `middle`. In half widths of the picture, right and up. */
export type Turn = { readonly angle: number; readonly middle: readonly [number, number]; readonly point: boolean };
/** The map: this many skins from the axis outwards, and this many slices along it. */
export const [ACROSS, UP] = [64, 128] as const;
/** How far it reaches from the middle, in half widths of the picture: past every corner. */
export const REACH = 1.6;

/** The light of each skin, given what is seen at each distance from the axis, and that sum again. All distances are in skins. */
export function peel(seen: readonly number[]): { readonly skins: number[]; readonly sums: number[] } {
  const n = seen.length, skins = new Array<number>(n).fill(0);
  /** How long the line of sight at `i` runs inside skin `j`, before the middle and behind it. */
  const run = (i: number, j: number): number => 2 * (Math.sqrt((j + 1) ** 2 - (i + 0.5) ** 2) - Math.sqrt(Math.max(0, j ** 2 - (i + 0.5) ** 2)));
  const sum = (i: number, from: number): number => { let s = 0; for (let j = from; j < n; j++) s += skins[j] * run(i, j); return s; };
  for (let i = n - 1; i >= 0; i--) skins[i] = Math.max(0, (seen[i] - sum(i, i + 1)) / run(i, i));
  // One bad line of sight spoils all skins further in, a little up and a little down in turn. The mean of neighbours takes that out again.
  const calm = skins.map((v, i) => (skins[Math.max(0, i - 1)] + 2 * v + skins[Math.min(n - 1, i + 1)]) / 4);
  calm.forEach((v, i) => (skins[i] = v));
  return { skins, sums: skins.map((_, i) => sum(i, i)) };
}

/**
 * Two numbers for each skin of each slice: how much light it has, and how much one sees when looking through the slice at that
 * distance from the axis, both per half width and with the brightest sum as 1. `light` has n lines from the top, 0 to 255.
 */
export function turned(light: ArrayLike<number>, n: number, { angle, middle, point }: Turn): Float32Array {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  /** The picture at a place, between its fields; as light and not as the bytes of a screen. */
  const at = (x: number, y: number): number => {
    const [u, v] = [(x + 1) * 0.5 * n - 0.5, (1 - y) * 0.5 * n - 0.5], [i, j] = [Math.floor(u), Math.floor(v)];
    const one = (a: number, b: number): number => (a < 0 || b < 0 || a >= n || b >= n ? 0 : (light[b * n + a] / 255) ** 2.2);
    return (one(i, j) * (i + 1 - u) + one(i + 1, j) * (u - i)) * (j + 1 - v) + (one(i, j + 1) * (i + 1 - u) + one(i + 1, j + 1) * (u - i)) * (v - j);
  };
  const along = (k: number): number => (((k + 0.5) / UP) * 2 - 1) * REACH, off = (i: number): number => ((i + 0.5) / ACROSS) * REACH;
  const rings = Array.from({ length: ACROSS }, (_, i) => { let sum = 0; for (let k = 0; k < 180; k++) sum += at(middle[0] + off(i) * Math.cos((k * Math.PI) / 90), middle[1] + off(i) * Math.sin((k * Math.PI) / 90)); return sum / 180; });
  const ball = point ? peel(rings) : null;
  const slices = Array.from({ length: UP }, (_, k) => {
    const h = along(k);
    if (ball !== null) {
      const from = (list: readonly number[]): number[] => list.map((_, i) => { const x = (Math.hypot(h, off(i)) / REACH) * ACROSS - 0.5, a = Math.floor(x); return a + 1 >= ACROSS ? 0 : list[Math.max(0, a)] * (a + 1 - x) + list[a + 1] * (x - a); });
      return { skins: from(ball.skins), sums: from(ball.sums) };
    }
    return peel(Array.from({ length: ACROSS }, (_, i) => (at(middle[0] + h * c - off(i) * s, middle[1] + h * s + off(i) * c) + at(middle[0] + h * c + off(i) * s, middle[1] + h * s - off(i) * c)) / 2));
  });
  const most = Math.max(1e-9, ...slices.flatMap((x) => x.sums));
  const out = new Float32Array(2 * ACROSS * UP), skin = REACH / ACROSS;
  slices.forEach((x, k) => x.skins.forEach((v, i) => out.set([v / skin / most, x.sums[i] / most], 2 * (k * ACROSS + i))));
  return out;
}
