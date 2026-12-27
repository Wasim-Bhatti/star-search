// Study tier: SUPPORTING
//
// How a ball of old stars is packed: from the width of its core and the width that holds half its light.
//
// Approach and trade-offs: Ivan King found in 1962 that the light of nearly every globular cluster falls
// off by one law with two lengths, the core and the edge where the Milky Way pulls stars away. Our list
// has the core and the half-light width, so the edge is the one that makes both true. `edgeOf` finds it by
// halving, since the light within a circle has a formula and the edge does not. `kingRadius` then needs
// the stars within a ball, which has no formula that can be turned round, so it is added up in 400 steps,
// evenly spaced in the logarithm, once for each cluster. Clusters without a measured core keep Plummer's
// law from population.ts. A cluster whose middle has fallen in (Messier 15) follows no King law exactly:
// a very small core comes closest.

/** The share of all light that lies within `x` cores of the middle as we see it, for a cluster that ends at `edge` cores. */
export function lightWithin(x: number, edge: number): number {
  const t = 1 + edge * edge;
  const sum = (q: number): number => Math.log(1 + q) - (4 * (Math.sqrt(1 + q) - 1)) / Math.sqrt(t) + q / t;
  return sum(Math.min(x, edge) ** 2) / sum(edge * edge);
}

/** Where the cluster ends, in cores, so that half its light lies within `half` cores. */
export function edgeOf(half: number): number {
  let [low, high] = [Math.log(1.2), Math.log(1e5)]; // the widest edge puts half the light 300 cores out, past every cluster we know
  for (let i = 0; i < 50; i++) {
    const middle = (low + high) / 2;
    if (lightWithin(half, Math.exp(middle)) > 0.5) low = middle;
    else high = middle;
  }
  return Math.exp((low + high) / 2);
}

/** King's stars in space, not on the sky: how close they stand `r` cores from the middle, on no particular scale. */
function crowding(r: number, edge: number): number {
  const z = Math.min(1, Math.sqrt((1 + r * r) / (1 + edge * edge)));
  return (Math.acos(z) / z - Math.sqrt(1 - z * z)) / (z * z);
}

/** Turns an even random number into a star's distance from the middle, in the unit of `core` and `half`. */
export function kingRadius(core: number, half: number): (u: number) => number {
  const edge = edgeOf(half / core);
  const STEPS = 400, first = 0.02;
  const radius = Float64Array.from({ length: STEPS + 1 }, (_, i) => (i === 0 ? 0 : first * (edge / first) ** (i / STEPS)));
  const within = new Float64Array(STEPS + 1);
  for (let i = 1; i <= STEPS; i++) {
    const [a, b] = [radius[i - 1], radius[i]];
    within[i] = within[i - 1] + ((crowding(a, edge) + crowding(b, edge)) / 2) * (b ** 3 - a ** 3);
  }
  return (u) => {
    const want = u * within[STEPS];
    let [low, high] = [0, STEPS];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (within[middle] < want) low = middle;
      else high = middle;
    }
    const part = (want - within[low]) / (within[high] - within[low]);
    return core * Math.cbrt(radius[low] ** 3 + part * (radius[high] ** 3 - radius[low] ** 3));
  };
}
