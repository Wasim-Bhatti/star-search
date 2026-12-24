// Study tier: SUPPORTING
//
// Draws everything that is a point of light: 17,837 stars one by one, 189,000 hot stars,
// clusters, half a million galaxies and the quasars.
//
// Approach and trade-offs:
//   One law decides how bright a point is: its light spread over the square of its distance.
//   What changes with the view is only the exposure, as on a camera: it is set for things about
//   as far away as the place you are looking at. So nothing is ever switched on or off by hand
//   when you travel; stars sink into the dark as galaxies rise out of it, because that is what
//   the law does. Two things bend it, and both are for the eye and not for the numbers: bright
//   points are drawn bigger and not only brighter (a screen has a brightest white), and when a
//   whole layer shrinks to a few pixels each point is dimmed, or their sum would be a white blot.
//   The packed layers go to the card as they are in the file, six bytes each, and are unpacked
//   there. All positions are sent once; only the eye moves.
import type { Look } from "../camera";
import { Program, type GL } from "./kit";

const LAW = `
uniform vec3 uEye, uRight, uUp, uAhead;
uniform vec2 uFocal;      // focal length over half the width and half the height
uniform vec2 uShift;      // moves the middle of the picture, as a shift lens does
uniform float uReach;     // light years: the distance the exposure is set for
uniform float uGain;      // light of a typical point at that distance
uniform float uPixel;     // device pixels per CSS pixel
uniform vec2 uNear;       // light years: points nearer than x are hidden, full from y
uniform float uMost;      // the biggest a point is drawn, in CSS pixels
out vec4 vColour;
void show(vec3 at, vec3 colour, float power) {
  vec3 v = at - uEye;
  float d = max(length(v), 1e-12);
  vec3 s = vec3(dot(v, uRight), dot(v, uUp), dot(v, uAhead));
  float ratio = uReach / d;
  float light = uGain * power * ratio * ratio * smoothstep(uNear.x, uNear.y, d);
  // The eye works on ratios: 100 times the light looks a few times brighter.
  float seen = pow(min(light, 1e8), 0.42);
  if (s.z <= 0.0 || seen < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  gl_Position = vec4(s.xy * uFocal + uShift * s.z, 0.0, s.z);
  float size = clamp(1.7 + 1.5 * max(0.0, seen - 0.35), 1.7, uMost);
  gl_PointSize = size * 1.6 * uPixel;
  vColour = vec4(colour * colour * min(seen, 1.0 + 0.35 * seen) , 1.0);
}`;
const STAR = `
in vec3 aAt; in vec4 aColour; in float aPower; in float aShow;
${LAW}
uniform int uSkip;
void main() { show(aAt, aColour.rgb, gl_VertexID == uSkip ? 0.0 : aPower * aShow); }`;
const PACKED = `
in uvec3 aRow;
${LAW}
uniform vec2 uLog; uniform vec3 uTint;
void main() {
  float l = (float(aRow.x) + 0.5) * 9.587379924285257e-5;
  float b = float(aRow.y) * 4.793763e-5 - 1.5707963267948966;
  float d = pow(10.0, uLog.x + float(aRow.z) / 65535.0 * (uLog.y - uLog.x));
  // A little variety in colour and strength, the same for each object every time.
  float vary = fract(sin(float(gl_VertexID) * 12.9898) * 43758.5453);
  show(d * vec3(cos(b) * cos(l), cos(b) * sin(l), sin(b)), uTint * (0.85 + 0.3 * vary), 0.4 + 1.2 * vary * vary);
}`;
const DOT = `
in vec4 vColour; out vec4 o;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  o = vec4(vColour.rgb * exp(-4.5 * r2) * 1.6, 1.0);
}`;

export type PointView = { look: Look; focal: readonly [number, number]; pixel: number; /** Where the middle of the view sits on the screen, from -1 to 1 across and up. */ shift: readonly [number, number] };
export type Exposure = { reach: number; gain: number; near?: readonly [number, number]; most?: number };

const common = (v: PointView, e: Exposure) => ({
  uEye: v.look.eye, uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift,
  uReach: e.reach, uGain: e.gain, uPixel: v.pixel, uNear: e.near ?? [0, 0], uMost: e.most ?? 9,
});

export class PointLayers {
  private readonly gl: GL;
  private readonly star: Program;
  private readonly packed: Program;
  private stars: { vao: WebGLVertexArrayObject; count: number; show: WebGLBuffer } | null = null;
  private readonly layers = new Map<string, { vao: WebGLVertexArrayObject; count: number }>();
  private readonly log: readonly [number, number];

  constructor(gl: GL, log: readonly [number, number]) {
    this.gl = gl;
    this.log = log;
    this.star = new Program(gl, STAR, DOT);
    this.packed = new Program(gl, PACKED, DOT);
  }

  private column(p: Program, name: string, data: ArrayBufferView, size: number, type: number, mode: "float" | "share" | "whole"): WebGLBuffer {
    const { gl } = this;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const at = gl.getAttribLocation(p.handle, name);
    gl.enableVertexAttribArray(at);
    if (mode === "whole") gl.vertexAttribIPointer(at, size, type, 0, 0);
    else gl.vertexAttribPointer(at, size, type, mode === "share", 0, 0);
    return buffer;
  }

  setStars(at: Float32Array, colour: Uint8Array, power: Float32Array): void {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    this.column(this.star, "aAt", at, 3, gl.FLOAT, "float");
    this.column(this.star, "aColour", colour, 4, gl.UNSIGNED_BYTE, "share");
    this.column(this.star, "aPower", power, 1, gl.FLOAT, "float");
    const show = this.column(this.star, "aShow", new Uint8Array(power.length).fill(255), 1, gl.UNSIGNED_BYTE, "share");
    gl.bindVertexArray(null);
    this.stars = { vao, count: power.length, show };
  }

  setLayer(id: string, rows: Uint16Array): void {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    this.column(this.packed, "aRow", rows, 3, gl.UNSIGNED_SHORT, "whole");
    gl.bindVertexArray(null);
    this.layers.set(id, { vao, count: rows.length / 3 });
  }

  has(id: string): boolean {
    return this.layers.has(id);
  }

  drawStars(v: PointView, e: Exposure, skip: number): void {
    if (this.stars === null || e.gain <= 0) return;
    this.star.use({ ...common(v, e), uSkip: skip });
    this.gl.bindVertexArray(this.stars.vao);
    this.gl.drawArrays(this.gl.POINTS, 0, this.stars.count);
  }

  drawLayer(id: string, v: PointView, e: Exposure, tint: readonly [number, number, number]): void {
    const layer = this.layers.get(id);
    if (layer === undefined || e.gain <= 1e-6) return;
    this.packed.use({ ...common(v, e), uLog: this.log, uTint: tint });
    this.gl.bindVertexArray(layer.vao);
    this.gl.drawArrays(this.gl.POINTS, 0, layer.count);
  }
}
