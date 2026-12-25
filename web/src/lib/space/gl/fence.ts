// Study tier: PLUMBING
//
// Limits drawing to the part of the picture that a ball can touch, so that a small thing far off costs little.
import { dot, scaled } from "../camera";
import type { Vec3 } from "../frame";
import type { GL } from "./kit";
import type { PointView } from "./points";

/** `from` is the eye seen from the ball's middle, in the same units as `radius`. False when the ball lies behind us. Turn SCISSOR_TEST off after drawing. */
export function fence(gl: GL, from: Vec3, radius: number, s: { readonly right: Vec3; readonly up: Vec3; readonly ahead: Vec3 }, v: PointView, w: number, h: number): boolean {
  const c = scaled(from, -1);
  const [x, y, z] = [dot(c, s.right), dot(c, s.up), dot(c, s.ahead)];
  if (z < radius * 1.6) {
    gl.disable(gl.SCISSOR_TEST);
    return z > -radius;
  }
  const r = (radius / Math.sqrt(z * z - radius * radius)) * 1.6;
  const across = (at: number, focal: number, shift: number, size: number): [number, number] => {
    const mid = ((at / z) * focal + shift) * 0.5 + 0.5;
    const lo = Math.min(size, Math.max(0, Math.floor((mid - r * focal * 0.5) * size)));
    return [lo, Math.max(0, Math.min(size, Math.ceil((mid + r * focal * 0.5) * size)) - lo)];
  };
  const [[x0, wide], [y0, tall]] = [across(x, v.focal[0], v.shift[0], w), across(y, v.focal[1], v.shift[1], h)];
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(x0, y0, wide, tall);
  return wide > 0 && tall > 0;
}
