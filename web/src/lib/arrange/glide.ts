// Study tier: PLUMBING
//
// The glide between arrangements: how long it takes, how it speeds up and slows down, and the
// one loop used when a chart glides into another chart.
//
// Between Around us and a chart, the graphics card does the moving: it is given the chart's
// positions once and then one number, from 0 to 1, each frame. Between two charts it has no
// "from" to start at (it always starts at Around us), so each frame this file's `lerpPositions`
// writes the stars half way between the two charts and the caller gives them to the card.

/** How long a glide takes, in milliseconds (build-notes.md, F6: "about 800 ms"). */
export const GLIDE_MS = 800;

/** How far through a glide of `durationMs` we are after `elapsedMs`, from 0 to 1. A duration of 0 is finished. */
export function progress(elapsedMs: number, durationMs: number): number {
  if (!(durationMs > 0)) return 1;
  const t = elapsedMs / durationMs;
  return t <= 0 ? 0 : t >= 1 ? 1 : t;
}

/** Speeds up then slows down (smoothstep: 3t² - 2t³), so the stars set off and arrive gently. */
export function ease(t: number): number {
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
}

/** Writes into `out` the positions `t` of the way from `a` to `b`. All three arrays have the same length. */
export function lerpPositions(a: Float32Array, b: Float32Array, t: number, out: Float32Array): void {
  for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * t;
}
