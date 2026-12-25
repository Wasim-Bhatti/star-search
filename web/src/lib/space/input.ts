// Study tier: SUPPORTING
//
// Mouse, fingers, trackpad and keys, turned into a few plain wishes: turn, slide, zoom, point,
// tap, tap twice.
//
// Approach and trade-offs:
//   Pointer events cover mouse, pen and touch with one set of code. A press that ends within six
//   pixels is a tap; two taps in a third of a second are one double tap, and the first of the two
//   has already selected something, so nothing waits to see whether a second comes.
//   A wheel turns in steps and a trackpad in a stream; both become a factor, so ten small moves
//   equal one big one. A wheel that keeps turning speeds up, because the way from a galaxy to a
//   star is seventeen powers of ten.
//   Two fingers zoom around the point between them. They slide the view only when they clearly
//   move together, or every pinch would also push the view off what it is circling.
export type Hands = {
  hold(): void;
  turn(dx: number, dy: number, at: number): void;
  release(at: number): void;
  pan(dx: number, dy: number, touch: boolean): void;
  zoom(factor: number, x: number, y: number): void;
  /** Where a mouse points, or null when it has left. */
  point(x: number, y: number): void;
  leave(): void;
  tap(x: number, y: number, twice: boolean, touch: boolean): void;
  /** A key goes down or up. True when it meant something. */
  key(name: string, down: boolean, shift: boolean): boolean;
};

export function listen(c: HTMLCanvasElement, hands: Hands): void {
  const fingers = new Map<number, { x: number; y: number }>();
  let press: { x: number; y: number; t: number } | null = null;
  let last = { x: 0, y: 0, t: -1e9 };
  let two: { apart: number; x: number; y: number; slid: number; sliding: boolean } | null = null;
  let sliding = false;
  let rush = 1;
  let wheeled = 0;
  const spot = (e: { clientX: number; clientY: number }) => {
    const box = c.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const pair = () => {
    const [a, b] = [...fingers.values()];
    return { apart: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };

  c.addEventListener("pointerdown", (e) => {
    c.setPointerCapture(e.pointerId);
    const p = spot(e);
    fingers.set(e.pointerId, p);
    press = fingers.size === 1 ? { ...p, t: e.timeStamp } : null;
    sliding = e.button === 2 || e.button === 1 || e.shiftKey;
    two = fingers.size === 2 ? { ...pair(), slid: 0, sliding: false } : null;
    hands.hold();
  });
  c.addEventListener("pointermove", (e) => {
    const p = spot(e);
    const was = fingers.get(e.pointerId);
    if (was === undefined) {
      if (e.pointerType !== "touch") hands.point(p.x, p.y);
      return;
    }
    fingers.set(e.pointerId, p);
    if (fingers.size === 1) {
      // Not until it is more than a tap: otherwise every tap nudges the view.
      if (press !== null && Math.hypot(p.x - press.x, p.y - press.y) < 4 && e.timeStamp - press.t < 250) {
        fingers.set(e.pointerId, was);
        return;
      }
      if (sliding) hands.pan(p.x - was.x, p.y - was.y, false);
      else hands.turn(p.x - was.x, p.y - was.y, e.timeStamp);
    } else if (two !== null && fingers.size === 2) {
      const now = pair();
      if (two.apart > 0 && now.apart > 0) hands.zoom((two.apart / now.apart) ** 1.6, now.x, now.y);
      const moved = Math.hypot(now.x - two.x, now.y - two.y);
      two.slid += moved - 1.3 * Math.abs(now.apart - two.apart);
      const on = two.sliding || two.slid > 26;
      if (on) hands.pan(now.x - two.x, now.y - two.y, true);
      two = { ...now, slid: Math.max(0, two.slid), sliding: on };
    }
  });
  const up = (e: PointerEvent) => {
    const p = spot(e);
    fingers.delete(e.pointerId);
    two = null;
    if (e.type === "pointerup" && press !== null && Math.hypot(p.x - press.x, p.y - press.y) < 6 && e.timeStamp - press.t < 450) {
      const twice = e.timeStamp - last.t < 330 && Math.hypot(p.x - last.x, p.y - last.y) < 26;
      last = { ...p, t: twice ? -1e9 : e.timeStamp };
      hands.tap(p.x, p.y, twice, e.pointerType === "touch");
    }
    press = null;
    if (fingers.size === 0) hands.release(e.timeStamp);
  };
  c.addEventListener("pointerup", up);
  c.addEventListener("pointercancel", up);
  c.addEventListener("pointerleave", () => fingers.size === 0 && hands.leave());
  c.addEventListener("contextmenu", (e) => e.preventDefault()); // the right button slides the view
  c.addEventListener("wheel", (e) => {
    e.preventDefault();
    rush = e.timeStamp - wheeled < 110 ? Math.min(2.4, rush * 1.05) : 1;
    wheeled = e.timeStamp;
    const p = spot(e);
    const step = Math.max(-90, Math.min(90, e.deltaY * (e.deltaMode === 1 ? 20 : 1)));
    // A pinch on a trackpad arrives as a wheel with Ctrl held, in much smaller numbers.
    hands.zoom(Math.exp(step * (e.ctrlKey ? 0.013 : 0.0034) * rush), p.x, p.y);
  }, { passive: false });
  const key = (down: boolean) => (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (hands.key(e.key.length === 1 ? e.key.toLowerCase() : e.key, down, e.shiftKey)) e.preventDefault();
  };
  c.addEventListener("keydown", key(true));
  c.addEventListener("keyup", key(false));
}
