// Study tier: SUPPORTING
//
// Tests for steering and for jumps.
//
// Approach and trade-offs:
//   "Feels natural" is turned into things that can be measured: the ground stays under the
//   finger, the place under the pointer stays under the pointer, letting go of a still finger
//   leaves the view still, a flight can be stopped at any moment with no leap in the picture, and
//   the picture never moves by more in one frame than the frames beside it.
import { describe, expect, it } from "vitest";
import { basisFor, dot, GALAXY_UP, lookOf, plus, project, scaled, unit, type Look } from "./camera";
import { length, minus, type Vec3 } from "./frame";
import { planJump } from "./jump";
import { between, Pilot, type Goal } from "./pilot";

const H = 1000;
const earth: Goal = { pose: { focus: [1.5e-5, 0, 0], dist: 3e-9, yaw: 0.4, pitch: 0.1, basis: GALAXY_UP }, radius: 6.7e-10, floor: 5e-11 };
const star: Goal = { pose: { focus: [300, 200, -50], dist: 4e-7, yaw: 2, pitch: 0.3, basis: basisFor([0.2, 0.1, 1]) }, radius: 7e-8, floor: 9e-9 };
const run = (p: Pilot, from: number, seconds: number, each?: (now: number) => void): number => {
  let now = from;
  for (let i = 0; i < seconds * 60; i++) {
    now += 1000 / 60;
    p.advance(now, 1 / 60);
    each?.(now);
  }
  return now;
};

describe("a jump", () => {
  it("starts at nothing gone, ends with nothing left, and always adds up", () => {
    for (const [span, a, b] of [[4.2, 1e-9, 1e-7], [2.5e6, 1e-9, 3e5], [100, 0.5, 0.5]] as const) {
      const j = planJump(span, a, b);
      expect(j.at(0).gone).toBe(0);
      expect(j.at(1).left).toBe(0);
      for (let s = 0; s <= 1; s += 0.05) expect((j.at(s).gone + j.at(s).left) / span).toBeCloseTo(1, 12);
    }
  });
  it("changes scale at an even pace, checked by walking it in small steps", () => {
    const [span, a, b] = [1000, 1e-6, 1e-3];
    const j = planJump(span, a, b);
    const n = 5000;
    for (let i = 1; i <= n; i++) {
      const [p, q] = [j.at((i - 1) / n), j.at(i / n)];
      // The step, over how far off the nearer end is: that is how fast the picture changes.
      const scale = q.fromStart ? (p.gone + q.gone) / 2 + a : (p.left + q.left) / 2 + b;
      const pace = ((q.gone - p.gone) / scale) * (n / j.length);
      if (p.fromStart === q.fromStart && span - q.gone > 1e-9) expect(pace).toBeCloseTo(1, 1);
    }
  });
  it("has the answer to its own question right", () => {
    // Metres: 1 to 1,000 km on each side. The time within 1 km of either end is half of it.
    const j = planJump(2e6, 1, 1);
    let within = 0;
    for (let i = 0; i < 10_000; i++) if (Math.min(j.at(i / 1e4).gone, j.at(i / 1e4).left) < 1000) within++;
    expect(within / 1e4).toBeCloseTo(0.5, 2);
  });
  it("refuses nonsense", () => {
    expect(() => planJump(0, 1, 1)).toThrow(RangeError);
    expect(() => planJump(1, 0, 1)).toThrow(RangeError);
  });
});

describe("turning", () => {
  it("keeps the ground under the finger, close to a world", () => {
    const p = new Pilot({ ...earth, pose: { ...earth.pose, dist: earth.radius * 1.1, pitch: 0 } });
    const focal = 1 / Math.tan((p.fov * Math.PI) / 360);
    // The spot of ground straight below, then the same spot after a drag of 60 pixels.
    const spot = plus(p.pose.focus, scaled(unit(minus(lookOf(p.pose).eye, p.pose.focus)), earth.radius));
    p.held = true;
    p.turn(60, 0, H, 1000);
    run(p, 1000, 0.5);
    const after = project(lookOf(p.pose), focal, spot);
    expect(after.x * (H / 2)).toBeGreaterThan(54);
    expect(after.x * (H / 2)).toBeLessThan(70);
  });
  it("carries on at the finger's speed, and slows", () => {
    const p = new Pilot(star);
    p.held = true;
    for (let i = 0; i < 12; i++) {
      p.turn(8, 0, H, 1000 + i * 16);
      p.advance(1000 + i * 16, 0.016);
    }
    p.release(1000 + 12 * 16);
    const at = p.pose.yaw;
    run(p, 1200, 0.3);
    const first = Math.abs(p.pose.yaw - at);
    const then = p.pose.yaw;
    run(p, 1500, 0.3);
    expect(first).toBeGreaterThan(0.01);
    expect(Math.abs(p.pose.yaw - then)).toBeLessThan(first);
  });
  it("stays put when the finger had stopped before it lifted", () => {
    const p = new Pilot(star);
    p.held = true;
    p.turn(40, 10, H, 1000);
    run(p, 1000, 0.4);
    p.release(1400);
    const at = p.pose.yaw;
    run(p, 1400, 1);
    expect(p.pose.yaw).toBeCloseTo(at, 5);
  });
});

describe("zooming", () => {
  it("keeps the place under the pointer where it is on the screen", () => {
    const p = new Pilot({ pose: { focus: [0, 0, 0], dist: 100, yaw: 1, pitch: 0.4, basis: GALAXY_UP }, radius: 0, floor: 1e-9 });
    const look = lookOf(p.pose);
    const place = plus(p.pose.focus, plus(scaled(look.right, 30), scaled(look.up, -12)));
    const before = project(look, 2, place);
    for (let i = 0; i < 6; i++) p.zoom(0.7, place);
    run(p, 0, 1.5);
    const after = project(lookOf(p.pose), 2, place);
    expect(p.pose.dist).toBeCloseTo(100 * 0.7 ** 6, 1);
    expect(after.x).toBeCloseTo(before.x, 6);
    expect(after.y).toBeCloseTo(before.y, 6);
    // And back out: the same view as at the start, eye and all.
    for (let i = 0; i < 6; i++) p.zoom(1 / 0.7, place);
    run(p, 1500, 2);
    expect(length(minus(lookOf(p.pose).eye, look.eye))).toBeLessThan(0.02);
  });
  it("in and out on what is locked never moves off it, however often", () => {
    const p = new Pilot(earth);
    const ahead = p.look().ahead;
    for (let i = 0; i < 400; i++) {
      p.zoom(i % 40 < 20 ? 0.8 : 1 / 0.8);
      p.advance(i * 16, 0.016);
      expect(p.pose.focus).toEqual(earth.pose.focus);
      expect(dot(p.look().ahead, ahead)).toBeGreaterThan(1 - 1e-12);
    }
    expect(p.loose).toBe(false);
  });
  it("halves the height above the ground, not the distance to the middle", () => {
    const p = new Pilot(earth);
    const h = p.height();
    p.zoom(0.5);
    run(p, 0, 1);
    expect(p.height() / h).toBeCloseTo(0.5, 3);
  });
  it("stops at the floor and says so", () => {
    const p = new Pilot(earth);
    for (let i = 0; i < 40; i++) p.zoom(0.5);
    run(p, 0, 3);
    expect(p.height() / earth.floor).toBeCloseTo(1, 2);
    expect(p.atFloor()).toBe(true);
  });
  it("locks on with the eye still and no leap, and ends with the thing in the middle", () => {
    const p = new Pilot({ pose: { focus: [0, 0, 0], dist: 100, yaw: 1, pitch: 0.4, basis: GALAXY_UP }, radius: 0, floor: 1e-9 });
    const thing: Vec3 = plus(p.pose.focus, plus(scaled(lookOf(p.pose).right, 35), scaled(lookOf(p.pose).ahead, 900)));
    const a = p.look();
    const reach = p.reach();
    p.lock(thing, 1e-4, 1e-5);
    expect(length(minus(a.eye, p.look().eye))).toBeLessThan(1e-9);
    expect(dot(a.ahead, p.look().ahead)).toBeGreaterThan(1 - 1e-12);
    expect(p.reach() / reach).toBeCloseTo(1, 6);
    let last = p.look().ahead;
    run(p, 0, 1, () => {
      expect(dot(last, p.look().ahead)).toBeGreaterThan(0.995);
      last = p.look().ahead;
    });
    expect(length(minus(a.eye, p.look().eye))).toBeLessThan(1e-9);
    const s = project(p.look(), 2, thing);
    expect(Math.hypot(s.x, s.y)).toBeLessThan(1e-9);
    expect(p.loose).toBe(false);
  });
  it("can zoom and turn while it is still locking on", () => {
    const p = new Pilot(star);
    const thing: Vec3 = plus(star.pose.focus, [3, 4, 1]);
    p.lock(thing, 1e-7, 1e-8);
    const far = p.pose.dist;
    p.zoom(0.5);
    p.turn(10, 0, H, 10);
    run(p, 0, 1.5);
    expect(p.pose.dist / far).toBeCloseTo(0.5, 2);
    expect(p.pose.focus).toEqual(thing);
  });
});

/** How different two pictures are: the turn of the view, and the step against how near things are. */
const change = (a: Look, b: Look, reach: number): number => Math.acos(Math.min(1, dot(a.ahead, b.ahead))) + length(minus(a.eye, b.eye)) / reach;

describe("travelling", () => {
  it("arrives exactly, by jump and by zoom", () => {
    for (const goal of [star, { ...earth, pose: { ...earth.pose, dist: 1e-6 } }]) {
      const p = new Pilot(earth);
      p.fly(goal, 0);
      run(p, 0, 6);
      expect(p.travelling).toBe(false);
      expect(p.pose).toEqual(goal.pose);
      expect(p.fov).toBe(50);
      expect(p.warp).toBe(0);
    }
  });
  it("has no leap anywhere, not at the start, the middle or the arrival", () => {
    const p = new Pilot(earth);
    p.fly(star, 0);
    let last = p.look();
    let most = 0;
    let beside = 0;
    run(p, 0, 6, () => {
      const c = change(last, p.look(), p.reach());
      last = p.look();
      most = Math.max(most, c);
      expect(c, "one frame against the one before").toBeLessThan(Math.max(0.05, beside * 2.2));
      beside = Math.max(c, 0.03);
    });
    expect(most).toBeLessThan(0.9);
  });
  it("faces where it is going, half-way", () => {
    const p = new Pilot(earth);
    p.fly(star, 0);
    run(p, 0, p["trip"]!.seconds * 0.45);
    expect(dot(p.look().ahead, unit(minus(star.pose.focus, earth.pose.focus)))).toBeGreaterThan(0.999);
    expect(p.warp).toBeGreaterThan(0.9);
  });
  it("can be stopped at any moment, and the picture stays as it is", () => {
    for (const t of [0.05, 0.3, 0.5, 0.7, 0.95]) {
      const p = new Pilot(earth);
      p.fly(star, 0);
      run(p, 0, p["trip"]!.seconds * t);
      const before = p.look();
      const reach = p.reach();
      p.interrupt();
      expect(p.travelling).toBe(false);
      expect(change(before, p.look(), reach), `at ${t}`).toBeLessThan(0.02);
      run(p, 9e4, 0.5);
      expect(change(before, p.look(), reach)).toBeLessThan(0.02);
    }
  });
  it("can change its mind in mid-flight", () => {
    const p = new Pilot(earth);
    p.fly(star, 0);
    const now = run(p, 0, 1.4);
    const before = p.look();
    const reach = p.reach();
    p.fly(earth, now);
    p.advance(now + 16, 0.016);
    expect(change(before, p.look(), reach)).toBeLessThan(0.1);
    run(p, now + 16, 6);
    expect(p.pose).toEqual(earth.pose);
  });
  it("never widens or narrows the view by a leap, however it is stopped, and looks through 50 degrees again within a second", () => {
    for (let stop = 10; stop < 130; stop += 7) {
      const p = new Pilot(earth);
      const seen = [p.fov];
      const each = (): void => void seen.push(p.fov);
      p.fly(star, 0);
      const now = run(p, 0, stop / 60, each);
      if (stop % 2 === 0) p.zoom(1.02);
      else p.fly(earth, now);
      run(p, now, 1, each);
      if (stop % 2 === 0) expect(p.fov).toBe(50);
      seen.forEach((fov, i) => expect(Math.abs(fov - (seen[i - 1] ?? fov)), `stopped at ${stop}, picture ${i}`).toBeLessThanOrEqual(2));
      expect(Math.max(...seen)).toBeGreaterThan(stop > 80 ? 60 : 0);
    }
  });
  it("arrives at once when motion is not wanted", () => {
    const p = new Pilot(earth);
    p.calm = true;
    p.fly(star, 0);
    expect(p.pose).toEqual(star.pose);
  });
});

describe("the way between two directions", () => {
  it("is the short way round, whatever they are", () => {
    const a: Vec3 = [1, 0, 0];
    for (const b of [[0, 1, 0], [-1, 0, 0], [1, 1e-9, 0], unit([0.3, -0.2, 0.9])] as Vec3[]) {
      expect(length(between(a, b, 0.5))).toBeCloseTo(1, 9);
      expect(dot(between(a, b, 0), a)).toBeCloseTo(1, 9);
      expect(dot(between(a, b, 1), unit(b))).toBeCloseTo(1, 9);
      expect(dot(between(a, b, 0.5), a)).toBeCloseTo(dot(between(a, b, 0.5), unit(b)), 6);
    }
  });
});

describe("whether somebody has steered since the last trip", () => {
  it("is so after a turn, a zoom or a slide, and no longer once a new trip is asked for", () => {
    const p = new Pilot(earth);
    for (const act of [() => p.turn(5, 0, H, 0), () => p.zoom(0.8), () => p.pan(5, 0, H), () => p.thrust(1, 0, 0, 0.1)]) {
      p.arrive(earth);
      expect(p.steered).toBe(false);
      act();
      expect(p.steered).toBe(true);
    }
    p.fly(star, 0);
    expect(p.steered).toBe(false);
    run(p, 0, 1); // the trip itself is no steering
    expect(p.steered).toBe(false);
  });
});
