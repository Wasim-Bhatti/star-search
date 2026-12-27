// Study tier: SUPPORTING
//
// Steering: turns fingers, mouse and keys into where the eye is. No drawing and no page in here,
// so how it feels can be tested with plain numbers.
//
// Approach and trade-offs:
//   Three rules make it feel like handling a thing and not operating a machine.
//   One: what you hold stays under your finger. Near a planet the turn per pixel shrinks with
//   your height above the ground, so the ground follows the finger; with a fixed rate a small
//   drag threw the planet round, which looked like a glitch.
//   Two: nothing you do is ever refused. A flight can be stopped by touching anything, and a new
//   one starts from wherever the eye is.
//   Three: what is locked stays locked. Zooming goes straight at it and back out along the same
//   line, whatever the pointer is over. Until 2026-12-24 a zoom took hold of anything under the
//   pointer and zooming out did not undo it, so the view wandered off by itself.
//   With nothing locked, a zoom holds the place under the pointer still: eye and focus both move
//   by the same share of the way to it. In and out are then exact opposites.
//   Locking on moves the eye not at all. The view turns to the new thing over a third of a second
//   (`turning`), and every control already works on the new thing meanwhile.
//   Zooming works on the height above the surface and not on the distance from the middle: from
//   1.1 to 1.05 radii is half the height, and should feel like a zoom of two.
//   A long trip is a jump (`planJump`): the eye goes straight there, facing the way it flies. A
//   change of scale is a zoom (`planFlight`): the view backs off and comes in, like a map.
import { anglesFor, clampPitch, cross, directionOf, dot, flyTo, lookOf, plus, scaled, unit, type Look, type Pose } from "./camera";
import { length, minus, type Vec3 } from "./frame";
import { planJump, type Jump } from "./jump";

export const FOV = 50;
export const MIN_FOV = 0.03;
export const MAX_FOV = 100;
/** The farthest the eye may back off, in light years. */
export const FARTHEST = 2.4e11;
/** Turn per pixel when nothing is near, in units of the angle one pixel covers. */
const FREE_TURN = 2.2;

export type Goal = {
  readonly pose: Pose;
  /** Radius of the ball at the focus, or 0. */
  readonly radius: number;
  /** The least height above it (or the least distance, with no ball). */
  readonly floor: number;
  readonly fov?: number;
  readonly standing?: boolean;
};

type Trip =
  | { readonly kind: "scope"; readonly from: number; readonly to: number; readonly seconds: number; began: number; readonly goal: Goal }
  | { readonly kind: "zoom"; readonly path: ReturnType<typeof flyTo>; readonly seconds: number; began: number; readonly goal: Goal }
  | { readonly kind: "jump"; readonly path: Jump; readonly from: Look; readonly to: Look; readonly near: readonly [number, number]; readonly upFrom: Vec3; readonly upTo: Vec3; readonly seconds: number; began: number; readonly goal: Goal };

const smooth = (t: number, a = 0, b = 1): number => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
/** Quick to start and gentle to stop: a slow start is what made flights feel stuck. */
const glide = (t: number): number => (t < 0.4 ? 0.4 * (t / 0.4) ** 2 : 1 - 0.6 * ((1 - t) / 0.6) ** 2.4);

/** The direction a share of the way round from `a` to `b`, along the shortest arc. */
export function between(a: Vec3, b: Vec3, share: number): Vec3 {
  const c = Math.max(-1, Math.min(1, dot(a, b)));
  if (c > 0.999999) return unit(plus(scaled(a, 1 - share), scaled(b, share)));
  if (c < -0.99999) {
    // Straight behind: go round by any direction at right angles.
    const side = unit(cross(a, Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
    const w = Math.PI * share;
    return unit(plus(scaled(a, Math.cos(w)), scaled(side, Math.sin(w))));
  }
  const w = Math.acos(c);
  return unit(plus(scaled(a, Math.sin((1 - share) * w)), scaled(b, Math.sin(share * w))));
}

/** From `now` towards `aim`, by `most` at most. */
const towards = (now: number, aim: number, most: number): number => now + Math.max(-most, Math.min(most, aim - now));

export class Pilot {
  pose: Pose;
  fov = FOV;
  standing = false;
  /** True when the view has been moved off the thing it was circling. */
  loose = false;
  radius = 0;
  floor = 1e-12;
  /** 0 to 1: how much of the hyperdrive to show. */
  warp = 0;
  /** Which way the eye is moving, for the streaks. */
  heading: Vec3 = [1, 0, 0];
  /** Times the speed of light, while travelling. */
  speed = 0;
  /** True while a finger or button is down. */
  held = false;
  /** No motion: every trip arrives at once. */
  calm = false;
  /** Whether somebody has turned, zoomed or moved since the last trip was asked for: then where the eye is, is their choice. */
  steered = false;
  private want: { yaw: number; pitch: number; height: number; fov: number };
  private swing = { yaw: 0, pitch: 0, at: 0 };
  private pull: Vec3 | null = null;
  /** While the view turns to a newly locked thing: which way it faced, how near things were, and the share still to turn. */
  private turning: { readonly ahead: Vec3; readonly reach: number; readonly share: number } | null = null;
  private trip: Trip | null = null;
  private jumpLook: Look | null = null;
  private jumpReach = 0;
  /** Still to go, for a push through space that eases out. */
  private rest: Vec3 = [0, 0, 0];

  constructor(start: Goal) {
    this.pose = start.pose;
    this.want = { yaw: 0, pitch: 0, height: 0, fov: FOV };
    this.arrive(start);
  }

  get travelling(): boolean {
    return this.trip !== null;
  }
  /** How much of the trip is behind us, 0 to 1. */
  progress(now: number): number {
    return this.trip === null ? 1 : Math.min(1, (now - this.trip.began) / 1000 / this.trip.seconds);
  }
  look(): Look {
    if (this.jumpLook !== null) return this.jumpLook;
    const look = lookOf(this.pose);
    if (this.turning === null) return look;
    const ahead = between(look.ahead, this.turning.ahead, smooth(this.turning.share));
    const right = unit(cross(ahead, this.pose.basis[2]));
    return { eye: look.eye, ahead, right, up: cross(right, ahead) };
  }
  /** The eye as seen from a place. why not a plain difference: 300 million light years out, a 64-bit number moves in steps
   *  of half an hour of light, and there are things smaller than that to look at. Close to what we circle this stays exact. */
  from(at: Vec3): Vec3 {
    if (this.jumpLook !== null) return minus(this.jumpLook.eye, at);
    return plus(minus(this.pose.focus, at), scaled(directionOf(this.pose), this.pose.dist));
  }
  /** How far off the things we look at are: what the exposure is set for. */
  reach(): number {
    if (this.jumpLook !== null) return this.jumpReach;
    // The exposure follows from this, so it must not leap either.
    return this.turning === null ? this.pose.dist : this.pose.dist * (this.turning.reach / this.pose.dist) ** smooth(this.turning.share);
  }
  /** Height above the surface, or plain distance with no ball. */
  height(): number {
    return this.pose.dist - this.radius;
  }

  private settle(): void {
    this.want = { yaw: this.pose.yaw, pitch: this.pose.pitch, height: this.pose.dist - this.radius, fov: this.fov };
    this.swing = { yaw: 0, pitch: 0, at: 0 };
    this.pull = null;
    this.rest = [0, 0, 0];
  }

  arrive(goal: Goal): void {
    this.steered = false;
    this.trip = null;
    this.jumpLook = null;
    this.turning = null;
    this.warp = 0;
    this.speed = 0;
    this.pose = goal.pose;
    this.radius = goal.radius;
    this.floor = goal.floor;
    this.standing = goal.standing === true;
    this.fov = goal.fov ?? FOV;
    this.loose = false;
    this.settle();
  }

  /** Sets off. Works from anywhere, in the middle of another trip too. `near` is how close to things both ends are, when their distance does not say. */
  fly(goal: Goal, now: number, close?: number): void {
    this.steered = false;
    if (this.calm) return this.arrive(goal);
    const here = this.look();
    if (this.jumpLook !== null) this.pose = this.poseFromLook(here, this.jumpReach);
    else if (this.turning !== null) this.pose = this.poseFromLook(here, this.reach());
    this.turning = null;
    this.settle();
    const there = lookOf(goal.pose);
    const span = length(minus(there.eye, here.eye));
    const near: [number, number] = [close ?? Math.max(this.pose.dist, 1e-13), close ?? Math.max(goal.pose.dist, 1e-13)];
    this.standing = false;
    // Worth a jump when both ends are close-ups compared with the way between them.
    if (span > (close === undefined ? 40 : 0) * Math.max(near[0], near[1])) {
      const path = planJump(span, near[0], near[1]);
      this.trip = { kind: "jump", path, from: here, to: there, near, upFrom: this.pose.basis[2], upTo: goal.pose.basis[2], seconds: Math.min(4.6, 1.9 + 0.075 * path.length), began: now, goal };
    } else {
      const path = flyTo(this.pose, goal.pose);
      this.trip = { kind: "zoom", path, seconds: Math.min(3.4, 0.9 + 0.13 * path.length), began: now, goal };
    }
  }

  /** Gives the controls back, wherever the eye is. */
  interrupt(): void {
    if (this.trip === null) return;
    if (this.trip.kind === "scope") {
      this.trip = null;
      return this.settle();
    }
    const goal = this.trip.goal;
    const look = this.look();
    if (this.trip.kind === "jump") this.pose = this.poseFromLook(look, this.jumpReach, goal.pose);
    this.trip = null;
    this.jumpLook = null;
    this.speed = 0;
    // Close enough to where we were going counts as there.
    const off = length(minus(this.pose.focus, goal.pose.focus));
    if (off < 1e-3 * this.pose.dist) {
      this.radius = goal.radius;
      this.floor = goal.floor;
    } else this.loosen();
    this.settle();
  }

  private loosen(): void {
    this.loose = true;
    this.radius = 0;
    this.floor = 1e-12;
  }

  private poseFromLook(look: Look, dist: number, like: Pose = this.pose): Pose {
    return { focus: plus(look.eye, scaled(look.ahead, dist)), dist, basis: like.basis, ...anglesFor(scaled(look.ahead, -1), like.basis) };
  }

  /** Radians of turn for one pixel of drag. */
  turnPerPixel(screenHeight: number): number {
    const pixel = ((this.fov * Math.PI) / 180) / screenHeight;
    if (this.standing) return pixel;
    if (this.radius <= 0) return pixel * FREE_TURN;
    return pixel * Math.max(0.01, Math.min(FREE_TURN, this.height() / this.radius));
  }

  /** `at` is the time of the movement in milliseconds, so that letting go carries on at the finger's speed. */
  turn(dx: number, dy: number, screenHeight: number, at: number): void {
    if (this.trip !== null) this.interrupt();
    this.steered = true;
    const k = this.turnPerPixel(screenHeight) * (this.standing ? -1 : 1);
    const [yaw, pitch] = [-dx * k, dy * k];
    this.want.yaw += yaw;
    this.want.pitch = clampPitch(this.want.pitch + pitch);
    const gone = Math.max(4, at - this.swing.at) / 1000;
    const keep = this.swing.at === 0 || gone > 0.1 ? 0 : 0.6;
    this.swing = { yaw: this.swing.yaw * keep + (yaw / gone) * (1 - keep), pitch: this.swing.pitch * keep + (pitch / gone) * (1 - keep), at };
  }

  /** The finger lifts at time `at`: a finger that had stopped first leaves the view still. */
  release(at: number): void {
    this.held = false;
    if (at - this.swing.at > 70) this.swing = { yaw: 0, pitch: 0, at: 0 };
  }

  /** `hold`: a place to keep still on the screen, in and out. Without it the zoom is along the line to what is locked. */
  zoom(factor: number, hold: Vec3 | null = null): void {
    if (this.trip !== null) this.interrupt();
    this.steered = true;
    if (this.standing) {
      this.want.fov = Math.max(MIN_FOV, Math.min(MAX_FOV, this.want.fov * factor));
      return;
    }
    if (hold !== null && !this.loose) {
      this.want.height += this.radius; // the height is now a distance from the focus
      this.loosen();
    }
    this.pull = hold;
    this.want.height = Math.max(this.floor, Math.min(FARTHEST, this.want.height * factor));
  }
  /** Narrows or widens the view to `fov` degrees over so many seconds, by even steps of scale. */
  scope(fov: number, now: number, seconds: number): void {
    if (this.calm) this.want.fov = this.fov = fov;
    else this.trip = { kind: "scope", from: this.fov, to: fov, began: now, seconds, goal: { pose: this.pose, radius: 0, floor: 0, fov, standing: true } };
  }
  /** True when a zoom in has nowhere left to go. */
  atFloor(): boolean {
    return !this.standing && this.trip === null && this.want.height <= this.floor * 1.0001 && this.height() < this.floor * 1.02;
  }

  /** Slides the view sideways and up, in pixels. */
  pan(dx: number, dy: number, screenHeight: number): void {
    if (this.trip !== null) this.interrupt();
    if (this.standing) return this.turn(dx, dy, screenHeight, 0);
    const l = lookOf(this.pose);
    const k = (2 * Math.tan((this.fov * Math.PI) / 360) * this.pose.dist) / screenHeight;
    this.shift(plus(scaled(l.right, -dx * k), scaled(l.up, dy * k)));
  }

  /** Free flight: ahead, right and up, each from -1 to 1. Faster the more empty the view. */
  thrust(ahead: number, right: number, up: number, seconds: number): void {
    if (this.trip !== null) this.interrupt();
    if (this.standing) return;
    const l = lookOf(this.pose);
    const k = this.pose.dist * 1.1 * seconds;
    this.shift(plus(plus(scaled(l.ahead, ahead * k), scaled(l.right, right * k)), scaled(l.up, up * k)));
  }

  /** Moves the eye and what it looks at by so much, easing out. */
  push(by: Vec3): void {
    this.rest = this.calm ? [0, 0, 0] : plus(this.rest, by);
    if (this.calm) this.pose = { ...this.pose, focus: plus(this.pose.focus, by) };
  }

  private shift(by: Vec3): void {
    this.steered = true;
    if (!this.loose) {
      this.want.height += this.radius;
      this.loosen();
    }
    this.pull = null;
    this.pose = { ...this.pose, focus: plus(this.pose.focus, by) };
  }

  /** Locks on: from now on the view circles this. The eye stays where it is and the view turns to it. */
  lock(focus: Vec3, radius: number, floor: number): void {
    if (this.trip !== null) this.interrupt();
    if (this.standing) return;
    const from = this.look().ahead;
    const reach = this.reach();
    this.adopt(focus, radius, floor);
    this.want.height = this.height(); // a zoom still under way was meant for the last thing
    this.turning = this.calm || this.loose ? null : { ahead: from, reach, share: 1 };
  }
  /** What is locked has moved, as planets do: the eye goes along. */
  follow(focus: Vec3): void {
    if (this.trip === null && !this.loose) this.pose = { ...this.pose, focus };
  }

  /** The view now circles this, without moving. */
  adopt(focus: Vec3, radius: number, floor: number): void {
    const eye = lookOf(this.pose).eye;
    const d = minus(eye, focus);
    const dist = length(d);
    if (!(dist > radius)) return;
    this.pose = { ...this.pose, focus, dist, ...anglesFor(d, this.pose.basis) };
    this.radius = radius;
    this.floor = floor;
    this.loose = false;
    this.pull = null;
    const height = Math.max(floor, Math.min(dist - radius, Math.max(floor, this.want.height - radius)));
    this.want = { ...this.want, yaw: this.pose.yaw, pitch: this.pose.pitch, height };
  }

  /** Moves on by `seconds`. True while anything is still moving. */
  advance(now: number, seconds: number): boolean {
    const before = this.look().eye;
    const alive = this.trip === null ? this.drift(seconds) : this.travel(now, seconds);
    const step = minus(this.look().eye, before);
    const far = length(step);
    if (far > 0 && this.trip !== null) this.heading = scaled(step, 1 / far);
    this.speed = this.trip !== null && seconds > 0 ? (far / seconds) * 31_557_600 : 0;
    return alive;
  }

  /** Moves the angle of view and the rush of speed towards what they should be, never so fast that a picture leaps: a stop or a new start can come at full speed. */
  private widen(fov: number, warp: number, seconds: number): void {
    this.fov = this.calm ? fov : towards(this.fov, fov, 110 * seconds);
    this.warp = this.calm ? warp : towards(this.warp, warp, 4.5 * seconds);
  }
  private travel(now: number, seconds: number): boolean {
    const trip = this.trip!;
    const t = this.progress(now);
    if (t >= 1) {
      this.arrive(trip.goal);
      return true;
    }
    const s = glide(Math.max(0, t));
    if (trip.kind === "scope") {
      this.fov = trip.from * (trip.to / trip.from) ** smooth(t);
      return true;
    }
    if (trip.kind === "zoom") {
      this.pose = trip.path.at(s);
      this.widen(FOV, 0.55 * smooth(trip.path.length, 7, 16) * smooth(t, 0.05, 0.3) * (1 - smooth(t, 0.6, 0.92)), seconds);
      return true;
    }
    const way = unit(minus(trip.to.eye, trip.from.eye));
    const at = trip.path.at(s);
    // From whichever end is nearer, so that no digits are lost there.
    const eye = at.fromStart ? plus(trip.from.eye, scaled(way, at.gone)) : plus(trip.to.eye, scaled(way, -at.left));
    const facing = t < 0.62 ? between(trip.from.ahead, way, smooth(t, 0, 0.24)) : between(way, trip.to.ahead, smooth(t, 0.62, 0.97));
    const up = between(trip.upFrom, trip.upTo, smooth(t, 0.1, 0.9));
    const right = unit(cross(facing, Math.abs(dot(facing, up)) > 0.9995 ? trip.from.right : up));
    this.jumpLook = { eye, ahead: facing, right, up: cross(right, facing) };
    this.jumpReach = Math.min(at.gone + trip.near[0], at.left + trip.near[1]);
    const warp = smooth(t, 0.1, 0.3) * (1 - smooth(t, 0.7, 0.9));
    this.widen((trip.goal.fov ?? FOV) + 26 * warp, warp, seconds);
    return true;
  }

  private drift(seconds: number): boolean {
    let alive = false;
    const w = this.want;
    if (this.turning !== null) {
      const share = this.turning.share - seconds / 0.45;
      this.turning = share > 0 ? { ...this.turning, share } : null;
      alive = true;
    }
    if (!this.held && Math.hypot(this.swing.yaw, this.swing.pitch) > 2e-4 && !this.calm) {
      w.yaw += this.swing.yaw * seconds;
      w.pitch = clampPitch(w.pitch + this.swing.pitch * seconds);
      const k = Math.exp(-seconds / 0.38);
      this.swing = { ...this.swing, yaw: this.swing.yaw * k, pitch: this.swing.pitch * k };
      alive = true;
    }
    const near = this.calm ? 1 : 1 - Math.exp(-seconds / 0.04);
    if (Math.abs(w.yaw - this.pose.yaw) + Math.abs(w.pitch - this.pose.pitch) > 1e-7) {
      this.pose = { ...this.pose, yaw: this.pose.yaw + (w.yaw - this.pose.yaw) * near, pitch: this.pose.pitch + (w.pitch - this.pose.pitch) * near };
      alive = true;
    }
    const left = length(this.rest);
    if (left > 0) {
      const share = left < 1e-4 * Math.max(this.pose.dist, length(this.pose.focus)) ? 1 : 1 - Math.exp(-seconds / 0.22);
      this.pose = { ...this.pose, focus: plus(this.pose.focus, scaled(this.rest, share)) };
      this.rest = scaled(this.rest, 1 - share);
      alive = true;
    }
    if (this.standing) {
      if (Math.abs(Math.log(w.fov / this.fov)) > 1e-4) {
        this.fov *= (w.fov / this.fov) ** (this.calm ? 1 : 1 - Math.exp(-seconds / 0.09));
        alive = true;
      }
      return alive;
    }
    if (this.fov !== FOV || this.warp !== 0) {
      this.widen(FOV, 0, seconds);
      alive = true;
    }
    const height = this.height();
    if (height > 0 && Math.abs(Math.log(w.height / height)) > 1e-4) {
      const next = height * (w.height / height) ** (this.calm ? 1 : 1 - Math.exp(-seconds / 0.09));
      const focus = this.pull === null ? this.pose.focus : plus(this.pose.focus, scaled(minus(this.pull, this.pose.focus), 1 - next / height));
      this.pose = { ...this.pose, dist: this.radius + next, focus };
      alive = true;
    }
    return alive;
  }
}
