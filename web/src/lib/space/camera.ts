// Study tier: SUPPORTING
//
// The camera of the 3D view: what we look at, from how far, and which way is up.
//
// Approach and trade-offs:
//   The camera always circles something: a focus point, a distance and two angles. That is
//   easier to steer than free flight, because the thing you care about never leaves the middle,
//   and zooming is one number that runs from a planet to the oldest light (17 powers of ten), so
//   it is kept as a logarithm. With the distance at zero the same camera stands on the spot and
//   looks around, which is all "the sky from here" needs. "Up" is part of the state: north of
//   the Milky Way in general, north of the planets' orbits in the Solar System, and it turns
//   smoothly on the way from one to the other. Everything is in light years and 64-bit; the
//   graphics card only gets numbers relative to the eye.
import { planFlight } from "./flight";
import { length, minus, type Vec3 } from "./frame";

export type Basis = readonly [Vec3, Vec3, Vec3]; // two flat axes and "up", at right angles
export const GALAXY_UP: Basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export type Pose = { focus: Vec3; dist: number; yaw: number; pitch: number; basis: Basis };
/** The three directions of the screen and where the eye is. */
export type Look = { eye: Vec3; right: Vec3; up: Vec3; ahead: Vec3 };

export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const scaled = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const unit = (a: Vec3): Vec3 => scaled(a, 1 / (length(a) || 1));

/** A basis with the given "up"; the flat axes are chosen the same way every time. */
export function basisFor(up: Vec3): Basis {
  const u = unit(up);
  const helper: Vec3 = Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const flat = unit(minus(helper, scaled(u, dot(helper, u))));
  return [flat, cross(u, flat), u];
}

/** The way a jet or a pole points, from how it lies on the sky. `home` is the way from us to it, `north` that to the sky's north pole; `turn` goes from north through east, and `lean` is 0 when it points at us, both in degrees. */
export function wayOf(home: Vec3, north: Vec3, turn: number, lean: number): Vec3 {
  const up = unit(minus(north, scaled(home, dot(north, home))));
  const east = cross(up, home);
  const [a, t] = [(turn * Math.PI) / 180, (lean * Math.PI) / 180];
  return plus(scaled(home, -Math.cos(t)), scaled(plus(scaled(up, Math.cos(a)), scaled(east, Math.sin(a))), Math.sin(t)));
}

export function directionOf(p: Pose): Vec3 {
  const [c, s] = [Math.cos(p.pitch), Math.sin(p.pitch)];
  const [e1, e2, up] = p.basis;
  return plus(plus(scaled(e1, c * Math.cos(p.yaw)), scaled(e2, c * Math.sin(p.yaw))), scaled(up, s));
}

/** The angles that put the eye in direction `d` from the focus. */
export function anglesFor(d: Vec3, basis: Basis): { yaw: number; pitch: number } {
  const v = unit(d);
  return { yaw: Math.atan2(dot(v, basis[1]), dot(v, basis[0])), pitch: Math.asin(Math.max(-1, Math.min(1, dot(v, basis[2])))) };
}

export function lookOf(p: Pose): Look {
  const out = directionOf(p);
  const ahead = scaled(out, -1);
  const right = unit(cross(ahead, p.basis[2]));
  return { eye: plus(p.focus, scaled(out, p.dist)), right, up: cross(right, ahead), ahead };
}

/** Where a point lands: x and y in units of half the screen height, from the middle, and depth. */
export function project(look: Look, focal: number, p: Vec3): { x: number; y: number; depth: number } {
  const v = minus(p, look.eye);
  const depth = dot(v, look.ahead);
  return { x: (dot(v, look.right) / depth) * focal, y: (dot(v, look.up) / depth) * focal, depth };
}

/** The highest the camera may go: straight up, "right" would have no direction. */
export const MAX_PITCH = (89 * Math.PI) / 180;
export const clampPitch = (p: number): number => Math.max(-MAX_PITCH, Math.min(MAX_PITCH, p));

/** The way from one pose to another: call with 0 to 1. The last pose is exactly `to`. */
export function flyTo(from: Pose, to: Pose): { length: number; at(t: number): Pose } {
  const line = minus(from.focus, to.focus);
  const span = length(line);
  // why at least a hair: a pose of distance zero ("stand here") has no width to fly with.
  const [a, b] = [Math.max(from.dist, 1e-13), Math.max(to.dist, 1e-13)];
  const flight = planFlight(span, a, b);
  // The shortest way round for the angle.
  const turn = ((((to.yaw - from.yaw) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
  return {
    length: flight.length,
    at(t) {
      if (t >= 1) return to;
      const s = Math.max(0, t);
      const v = flight.at(s);
      const up = unit(plus(scaled(from.basis[2], 1 - s), scaled(to.basis[2], s)));
      const flat = plus(scaled(from.basis[0], 1 - s), scaled(to.basis[0], s));
      const e1 = unit(minus(flat, scaled(up, dot(flat, up))));
      return {
        focus: plus(to.focus, scaled(line, v.left)),
        dist: v.width,
        yaw: from.yaw + turn * s,
        pitch: from.pitch + (to.pitch - from.pitch) * s,
        basis: [e1, cross(up, e1), up],
      };
    },
  };
}

/** The ways on the sky at a place, as seen from home: towards us, west and north, turned by `turn` degrees from north to west. */
export function skyFrame(at: Vec3, north: Vec3, turn: number): readonly [near: Vec3, west: Vec3, north: Vec3] {
  const home = unit(at), up = unit(minus(north, scaled(home, dot(north, home)))), east = cross(up, home);
  const [c, s] = [Math.cos(turn * (Math.PI / 180)), Math.sin(turn * (Math.PI / 180))];
  return [scaled(home, -1), plus(scaled(east, -c), scaled(up, -s)), plus(scaled(up, c), scaled(east, -s))];
}
