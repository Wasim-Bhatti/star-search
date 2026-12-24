// Study tier: SUPPORTING
//
// The hyperdrive: what you see out of the window on a long trip.
//
// Approach and trade-offs:
//   Two parts. The first is true to the data: each star near the path is drawn as the line it
//   sweeps over the screen in one frame (gl/points.ts, `drawStreaks`), as a camera with its
//   shutter open would catch it. Those are the real stars rushing past. The second, here, is for
//   the feeling only: thin streaks of light flowing out of the point we fly to. It is needed
//   because between planets, and between galaxies, there is nothing near enough to rush past.
//   Nothing on the page calls it real. It is switched off for people who ask for less motion.
import type { Look } from "../camera";
import { dot } from "../camera";
import type { Vec3 } from "../frame";
import { Program, SCREEN_VERTEX, type GL } from "./kit";

const WARP = `
in vec2 vUv; out vec4 o;
uniform vec2 uMiddle; uniform float uWarp, uWide, uFlown, uPixel;
vec3 pick(float n) { return fract(sin(n * vec3(12.9898, 78.233, 37.719)) * vec3(43758.5453, 24634.6345, 56445.2345)); }
void main() {
  vec2 p = (vUv * 2.0 - 1.0 - uMiddle) * vec2(uWide, 1.0);
  float r = length(p), turn = atan(p.y, p.x) / 6.28318531 + 0.5;
  vec3 c = vec3(0.0);
  for (int k = 0; k < 5; k++) {
    float n = 60.0 + 75.0 * float(k), cell = floor(turn * n);
    vec3 h = pick(cell + float(k) * 331.7);
    float off = (fract(turn * n) - 0.5) / n * 6.28318531 * r;  // sideways, in screen halves
    // The star comes nearer at an even pace, so it moves outwards ever faster.
    float near = fract(h.x + uFlown * (0.6 + 0.8 * h.y));
    float head = (0.05 + 0.35 * h.z) / max(1.02 - near, 0.02) * 0.32;
    float tail = head * (0.12 + 0.75 * uWarp);
    float line = smoothstep(head - tail, head, r) * (1.0 - smoothstep(head, head + 0.012, r));
    float wide = uPixel * (0.8 + 1.4 * near);
    float thin = exp(-off * off / (wide * wide));
    vec3 tint = mix(vec3(0.55, 0.75, 1.0), vec3(1.0, 0.94, 0.86), h.y);
    c += tint * line * thin * near * near * (0.35 + 0.9 * h.z);
  }
  // Ahead, light piles up and turns blue; that much is what relativity says.
  c += vec3(0.30, 0.50, 1.0) * 0.10 * exp(-r * r * 7.0) + vec3(0.55, 0.75, 1.0) * 0.16 * exp(-r * r * 60.0);
  // Near the middle the lines would run together into a white blot.
  o = vec4(c * uWarp * 0.62 * (0.25 + 0.75 * smoothstep(0.02, 0.5, r)), 1.0);
}`;

export class Warp {
  private readonly gl: GL;
  private readonly program: Program;
  constructor(gl: GL) {
    this.gl = gl;
    this.program = new Program(gl, SCREEN_VERTEX, WARP);
  }

  /** Where on the screen we are flying to, from -1 to 1, or null when it is not in front of us. */
  static middle(look: Look, focal: readonly [number, number], shift: readonly [number, number], heading: Vec3): readonly [number, number] | null {
    const ahead = dot(heading, look.ahead);
    if (ahead < 0.25) return null;
    return [(dot(heading, look.right) / ahead) * focal[0] + shift[0], (dot(heading, look.up) / ahead) * focal[1] + shift[1]];
  }

  draw(middle: readonly [number, number], warp: number, flown: number, width: number, height: number): void {
    this.program.use({ uMiddle: middle, uWarp: warp, uFlown: flown, uWide: width / height, uPixel: 2 / height });
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }
}
