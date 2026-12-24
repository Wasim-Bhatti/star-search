// Study tier: SUPPORTING
//
// Draws the 29,000 named galaxies whose size and tilt have been measured, each as a small
// disc or ball of light standing at its true angle in space.
//
// Approach and trade-offs:
//   A flat picture that always faces you would be cheaper and wrong: fly round Andromeda and it
//   has to turn edge-on. So each galaxy is one square, just big enough to cover it, and for each
//   pixel we work out where the line of sight crosses the galaxy's own plane. That gives a
//   radius and an angle in the disc, and from those its light: a bright middle, a disc that
//   fades by a factor e every fifth of its measured edge, and for spirals two arms. Position,
//   size, tilt and type are measured; the arms are ours, and the page says so. Round (elliptical)
//   galaxies are balls, so they look the same from every side, which real ones do not quite.
//   A galaxy smaller than a pixel is drawn as one pixel with its light spread thinner, or it
//   would flicker as you move.
import { Program, type GL } from "./kit";
import type { PointView } from "./points";

const VERTEX = `
in uvec3 aRow; in vec3 aAxis; in vec2 aKind;
uniform vec3 uEye, uRight, uUp, uAhead; uniform vec2 uFocal, uLog, uShift; uniform float uGain, uPixelAngle, uReach; uniform int uSkip;
out vec2 vAt; flat out vec3 vCentre, vAxis; flat out vec4 vLook; flat out float vRadius;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (aKind.x < 0.5 || gl_InstanceID == uSkip) return;
  float l = (float(aRow.x) + 0.5) * 9.587379924285257e-5, b = float(aRow.y) * 4.793763e-5 - 1.5707963267948966;
  float d = pow(10.0, uLog.x + float(aRow.z) / 65535.0 * (uLog.y - uLog.x));
  vec3 v = d * vec3(cos(b) * cos(l), cos(b) * sin(l), sin(b)) - uEye;
  vec3 c = vec3(dot(v, uRight), dot(v, uUp), dot(v, uAhead));
  float radius = 100.0 * pow(10.0, aKind.x / 20.0) * 1.25;
  if (c.z < -radius) return;
  float far = max(length(c), 1e-3);
  float smallest = uPixelAngle * far * 1.1;
  float size = max(radius, smallest);
  float thin = (radius / size) * (radius / size);
  float closeness = min(uReach / far, 4.0);
  float light = uGain * thin * closeness * closeness;
  if (light < 0.0015) return;
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  // The square faces the eye, so it covers the galaxy at any tilt.
  vec3 ahead = c / far, side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), top = cross(side, ahead);
  vec3 p = c + (corner.x * side + corner.y * top) * size * 1.15;
  if (p.z < 1e-6 * far) return;
  vAt = p.xy / p.z;
  vCentre = c; vRadius = size;
  vAxis = vec3(dot(aAxis, uRight), dot(aAxis, uUp), dot(aAxis, uAhead));
  vLook = vec4(light, aKind.y, fract(sin(float(gl_InstanceID) * 78.233) * 43758.5453), size > radius ? 1.0 : 0.0);
  gl_Position = vec4(p.xy * uFocal + uShift * p.z, 0.0, p.z);
}`;
const FRAGMENT = `
in vec2 vAt; flat in vec3 vCentre, vAxis; flat in vec4 vLook; flat in float vRadius; out vec4 o;
void main() {
  vec3 ray = normalize(vec3(vAt, 1.0));
  float along = dot(vCentre, ray);
  vec3 near = ray * along - vCentre;           // the line of sight's closest point to the middle
  float r = length(near) / vRadius;
  float kind = floor(vLook.y / 10.0), stage = mod(vLook.y, 10.0);
  vec3 colour; float light;
  if (vLook.w > 0.5) { light = exp(-3.0 * r * r); colour = kind < 2.5 ? vec3(1.0, 0.82, 0.62) : vec3(0.86, 0.9, 1.0); }
  else if (kind < 1.5 && kind > 0.5) {
    light = 1.3 * exp(-5.2 * pow(r + 0.004, 0.45)) * 14.0 * smoothstep(1.0, 0.7, r);
    colour = vec3(1.0, 0.8, 0.58);
  } else {
    // Nine samples through the disc, gathered where the line of sight crosses its middle plane.
    // A thin sheet would be simpler, but it vanishes when you see it from the side.
    float tilt = dot(ray, vAxis);
    float cross0 = -dot(near, vAxis) / (abs(tilt) < 0.02 ? 0.02 * (tilt < 0.0 ? -1.0 : 1.0) : tilt);
    float middleOf = clamp(cross0, -1.1 * vRadius, 1.1 * vRadius);
    float spread = min(1.05, 0.10 / max(abs(tilt), 0.05)) * vRadius;
    vec3 u = normalize(cross(vAxis, abs(vAxis.x) < 0.9 ? vec3(1, 0, 0) : vec3(0, 1, 0))), w = cross(vAxis, u);
    bool barred = kind > 3.5 && kind < 4.5, spiral = kind > 2.5 && kind < 4.5;
    float youth = spiral ? clamp(stage / 6.0, 0.1, 1.0) : 0.0;  // Sa is old and smooth, Sd young and ragged
    float start = barred ? 0.16 : 0.05;                         // where the arms begin: at the ends of the bar
    float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
    float disc = 0.0, blue = 0.0;
    for (int i = 0; i < 9; i++) {
      vec3 p = near + ray * (middleOf + spread * (float(i) - 4.0 + shake) / 4.0);
      float h = dot(p, vAxis) / vRadius, x = dot(p, u) / vRadius, y = dot(p, w) / vRadius;
      float q = length(vec2(x, y));
      float turn = atan(y, x) + vLook.z * 6.283;
      float wind = log(max(q, 0.01) / start) * mix(4.6, 2.9, youth);
      float arm = pow(0.5 + 0.5 * cos(2.0 * (turn - wind)), 2.0) * smoothstep(0.03, 0.12, q);
      float shape = spiral ? mix(1.0, mix(0.4, 1.8, arm), 0.35 + 0.65 * youth) : kind > 4.5 ? 0.7 + 0.5 * sin(turn * 3.0 + q * 9.0 + vLook.z * 20.0) : 1.0;
      float here = exp(-5.0 * q) * shape * smoothstep(1.0, 0.75, q) * exp(-abs(h) / 0.028);
      disc += here; blue += here * (kind > 4.5 ? 0.8 : arm * youth);
      if (barred) { float along = q * cos(turn), over = q * sin(turn); disc += exp(-pow(along / 0.15, 4.0) - pow(over / 0.03, 2.0)) * exp(-abs(h) / 0.03) * 0.35; }
    }
    blue /= max(disc, 1e-6);
    // Turn the sum into light per unit of depth: the samples lie farther apart when seen from the side.
    disc *= spread / vRadius * 4.0;
    disc = disc / (1.0 + 0.35 * disc);
    float fat = mix(1.5, 0.55, youth);                          // old spirals have the bigger middle
    float middle = (exp(-r * r * 420.0) * 1.0 + exp(-r * 17.0 / fat) * 0.5) * (kind > 4.5 ? 0.08 : fat);
    light = disc + middle;
    vec3 discColour = mix(vec3(1.0, 0.86, 0.72), vec3(0.6, 0.76, 1.0), clamp(blue * 1.15, 0.0, 1.0));
    colour = (disc * discColour + middle * vec3(1.0, 0.8, 0.56)) / max(light, 1e-5);
  }
  o = vec4(colour * light * vLook.x, 1.0);
}`;

export class Discs {
  private readonly gl: GL;
  private readonly program: Program;
  private vao: WebGLVertexArrayObject | null = null;
  private count = 0;
  private readonly log: readonly [number, number];

  constructor(gl: GL, log: readonly [number, number]) {
    this.gl = gl;
    this.log = log;
    this.program = new Program(gl, VERTEX, FRAGMENT);
  }

  set(rows: Uint16Array, shapes: Int8Array): void {
    const { gl } = this;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const column = (name: string, data: ArrayBufferView | null, size: number, type: number, whole: boolean, share: boolean, step: number, start: number) => {
      if (data !== null) {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      }
      const at = gl.getAttribLocation(this.program.handle, name);
      gl.enableVertexAttribArray(at);
      if (whole) gl.vertexAttribIPointer(at, size, type, step, start);
      else gl.vertexAttribPointer(at, size, type, share, step, start);
      gl.vertexAttribDivisor(at, 1);
    };
    column("aRow", rows, 3, gl.UNSIGNED_SHORT, true, false, 0, 0);
    column("aAxis", shapes, 3, gl.BYTE, false, true, 5, 0);
    column("aKind", null, 2, gl.BYTE, false, false, 5, 3);
    gl.bindVertexArray(null);
    this.count = rows.length / 3;
  }

  /** `pixelAngle` is the size of one screen pixel in radians. */
  draw(v: PointView, reach: number, gain: number, pixelAngle: number, skip = -1): void {
    if (this.vao === null || gain < 1e-4) return;
    this.program.use({
      uEye: v.look.eye, uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift,
      uLog: this.log, uGain: gain, uPixelAngle: pixelAngle, uReach: reach, uSkip: skip,
    });
    this.gl.bindVertexArray(this.vao);
    this.gl.drawArraysInstanced(this.gl.TRIANGLE_STRIP, 0, 4, this.count);
  }
}
