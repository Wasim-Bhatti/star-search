// Study tier: PLUMBING
//
// Where a line from the chosen star to a match is drawn: to the match when it is on the screen,
// and otherwise to the edge of the screen on the way there, so no match is silently missing.
export type Point = { readonly x: number; readonly y: number };
export type Box = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };
export type Thread = { readonly end: Point; readonly inside: boolean };

const within = (p: Point, b: Box): boolean => p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom;

/** Null when the line starts outside the box: then there is nothing to hang it from. */
export function threadTo(from: Point, to: Point, box: Box): Thread | null {
  if (!within(from, box)) return null;
  if (within(to, box)) return { end: to, inside: true };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // How far along the line each wall is met, as a share of its length; the nearest wall wins.
  const share = (d: number, low: number, high: number): number => (d > 0 ? high / d : d < 0 ? low / d : Infinity);
  const s = Math.min(share(dx, box.left - from.x, box.right - from.x), share(dy, box.top - from.y, box.bottom - from.y));
  return { end: { x: from.x + dx * s, y: from.y + dy * s }, inside: false };
}
