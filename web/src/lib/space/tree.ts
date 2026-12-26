// Study tier: CORE
// Learning map: docs/learning/LEARNING_MAP.md (row: tree.ts)
//
// Which of a million things in space are near a line of sight, near the eye, or in the picture? A tree of balls answers
// without looking at each.
//
// What to understand:
//   - Things that stand together get one ball round all of them. If a ball is out of the question, so is all that is in it.
//   - Each ball also knows the most of anything inside: its brightest star, or its widest galaxy. So a whole crowd that is
//     too faint to be seen from here is passed over in one step, wherever it stands.
//   - The balls lie in one list, in the order in which one would walk the tree, and each says where to go on when it is
//     passed over. So a walk is one loop, with no stack and nothing to clean up after it.
//
// Why it is written this way:
//   - Halved by number and not by place: half of the things go to each side, whatever their crowding. Galaxies stand a
//     thousand times closer in Virgo than elsewhere, and equal boxes would be empty or overfull.
//   - Finding the middle needs no full sorting: `halve` throws away the side in which the middle cannot be (Hoare's quickselect).
//
// Alternatives considered:
//   - Looking at every one: 117 to 344 ms for each move of the mouse, measured among the stars.
//   - A grid of equal cells, as on the flat map (pick/grid.ts): fine where things are spread evenly, and space is not.
//   - Drawing each thing in its own number as a colour and reading the pixel under the mouse: waits for the card each time,
//     and draws everything twice.
//
// Cost, for n things in leaves of 32: `grow` takes n log n steps, once. A walk along a thin line of sight takes about log n
// steps for each leaf it meets, and at worst, when all is wanted, one for each ball: between n / 16 and n / 8.
//
// Check yourself:
//   1. Why may a ball be passed over although it is only the ball, and not its things, that we looked at?
//   2. What does `past` hold for a leaf, and how does `walk` know a leaf by it?
//   3. Two balls can overlap. Why is nothing found twice?
//   4. What would go wrong if a ball kept the mean brightness of its stars in place of the greatest?
import type { Vec3 } from "./frame";

export const LEAF = 32;

export type Tree = {
  /** The things' numbers, neighbours in space next to each other. */ readonly order: Uint32Array;
  /** Four numbers for each ball: its middle and its radius. */ readonly balls: Float64Array;
  /** The most of anything in it. */ readonly most: Float64Array;
  /** Which stretch of `order` it holds. */ readonly from: Uint32Array; readonly to: Uint32Array;
  /** The ball to go on with when this one is passed over. */ readonly past: Uint32Array;
};

/** Two opposite corners of a box: the lower three numbers, then the upper. */
type Box = [number, number, number, number, number, number];

/** Puts the item that belongs at place `mid` of `order` there, with none greater before it and none smaller after it. */
function halve(at: ArrayLike<number>, axis: number, order: Uint32Array, from: number, to: number, mid: number): void {
  let [low, high] = [from, to - 1];
  while (low < high) {
    const pivot = at[3 * order[(low + high) >> 1] + axis];
    let [i, j] = [low, high];
    while (i <= j) {
      while (at[3 * order[i] + axis] < pivot) i++;
      while (at[3 * order[j] + axis] > pivot) j--;
      if (i > j) break;
      const kept = order[i];
      order[i++] = order[j];
      order[j--] = kept;
    }
    if (mid <= j) high = j;
    else if (mid >= i) low = i;
    else return;
  }
}

/** `at` holds three numbers for each thing, and `size` says how bright or wide it is. One without a place is left out. */
export function grow(at: ArrayLike<number>, size: (i: number) => number): Tree {
  let n = 0;
  const order = new Uint32Array(at.length / 3);
  let around: Box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < order.length; i++) {
    const [x, y, z] = [at[3 * i], at[3 * i + 1], at[3 * i + 2]];
    if (x !== x) continue;
    order[n++] = i;
    around = [Math.min(around[0], x), Math.min(around[1], y), Math.min(around[2], z), Math.max(around[3], x), Math.max(around[4], y), Math.max(around[5], z)];
  }
  const room = Math.max(1, 4 * Math.ceil(n / LEAF));
  const tree = { order: order.subarray(0, n), balls: new Float64Array(4 * room), most: new Float64Array(room), from: new Uint32Array(room), to: new Uint32Array(room), past: new Uint32Array(room) };
  let count = 0;
  /** Makes the ball round one stretch, and those in it. `box` is one that holds the stretch; what comes back is the smallest one. */
  const branch = (from: number, to: number, box: Box): Box => {
    const me = count++;
    let tight: Box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    let most = -Infinity;
    if (to - from > LEAF) {
      const wide = [box[3] - box[0], box[4] - box[1], box[5] - box[2]];
      const axis = wide.indexOf(Math.max(...wide));
      const mid = (from + to) >> 1;
      halve(at, axis, order, from, to, mid);
      const wall = at[3 * order[mid] + axis];
      const near = branch(from, mid, box.with(axis + 3, wall) as Box);
      const next = tree.past[me + 1];
      const far = branch(mid, to, box.with(axis, wall) as Box);
      tight = tight.map((_, a) => (a < 3 ? Math.min(near[a], far[a]) : Math.max(near[a], far[a]))) as Box;
      most = Math.max(tree.most[me + 1], tree.most[next]);
    } else for (let k = from; k < to; k++) {
      const i = order[k];
      for (let a = 0; a < 3; a++) {
        tight[a] = Math.min(tight[a], at[3 * i + a]);
        tight[a + 3] = Math.max(tight[a + 3], at[3 * i + a]);
      }
      most = Math.max(most, size(i));
    }
    const [x, y, z, X, Y, Z] = tight;
    tree.balls.set([(x + X) / 2, (y + Y) / 2, (z + Z) / 2, Math.hypot(X - x, Y - y, Z - z) / 2], 4 * me);
    [tree.most[me], tree.from[me], tree.to[me], tree.past[me]] = [most, from, to, count];
    return tight;
  };
  if (n > 0) branch(0, n, around);
  return { ...tree, past: tree.past.subarray(0, count) };
}

/**
 * Goes through the tree. `may` is asked of each ball whether something in it could be wanted: its middle as seen from the eye,
 * its radius, and the most of anything in it. `take` gets each stretch of `order` that is left.
 */
export function walk(tree: Tree, eye: Vec3, may: (x: number, y: number, z: number, round: number, most: number) => boolean, take: (from: number, to: number) => void): void {
  const { balls, most, past } = tree;
  for (let i = 0; i < past.length; ) {
    if (!may(balls[4 * i] - eye[0], balls[4 * i + 1] - eye[1], balls[4 * i + 2] - eye[2], balls[4 * i + 3], most[i])) i = past[i];
    else {
      if (past[i] === i + 1) take(tree.from[i], tree.to[i]);
      i++;
    }
  }
}

/** How far the nearest thing is: Infinity when there is none nearer than `best`. Each one found makes the search smaller. */
export function nearestIn(tree: Tree, at: ArrayLike<number>, eye: Vec3, best = Infinity): number {
  walk(tree, eye, (x, y, z, round) => Math.hypot(x, y, z) - round < best, (from, to) => {
    for (let k = from; k < to; k++) {
      const i = 3 * tree.order[k];
      best = Math.min(best, Math.hypot(at[i] - eye[0], at[i + 1] - eye[1], at[i + 2] - eye[2]));
    }
  });
  return best;
}
