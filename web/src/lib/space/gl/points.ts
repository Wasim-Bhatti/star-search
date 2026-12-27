// Study tier: SUPPORTING
//
// Draws the points of light whose whole list the page holds: 17,837 stars one by one, 189,000 hot stars and the clusters.
// Those that come in cubes, Gaia's stars and the far galaxies, are drawn by crowd.ts with the same law.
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
import type { Vec3 } from "../frame";
import { Program, type GL } from "./kit";

/** The eye works on ratios: this power of the light is how bright a star looks. */
export const USUAL = 0.42;
export const LAW = `
uniform vec3 uEye, uRight, uUp, uAhead;
uniform vec2 uFocal;      // focal length over half the width and half the height
uniform vec2 uShift;      // moves the middle of the picture, as a shift lens does
uniform float uReach;     // light years: the distance the exposure is set for
uniform float uGain;      // light of a typical point at that distance
uniform float uPixel;     // device pixels per CSS pixel
uniform vec2 uNear;       // light years: points nearer than x are hidden, full from y
uniform float uMost;      // the biggest a point is drawn, in CSS pixels
uniform float uPower;     // how much fainter the faint look: more before a crowd (galactic.ts)
out vec4 vColour;
void show(vec3 at, vec3 colour, float power) {
  vec3 v = at - uEye;
  float d = max(length(v), 1e-12);
  vec3 s = vec3(dot(v, uRight), dot(v, uUp), dot(v, uAhead));
  float ratio = uReach / d;
  float light = uGain * power * ratio * ratio * smoothstep(uNear.x, uNear.y, d);
  // The eye works on ratios: 100 times the light looks a few times brighter.
  float seen = pow(min(light, 1e8), light < 1.0 ? uPower : ${USUAL});
  if (s.z <= 0.0 || seen < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  gl_Position = vec4(s.xy * uFocal + uShift * s.z, 0.0, s.z);
  float size = clamp(1.9 + 1.5 * max(0.0, seen - 0.35), 1.9, uMost);
  gl_PointSize = size * 1.6 * uPixel;
  vColour = vec4(colour * colour * min(seen, 1.0 + 0.35 * seen) , 1.0);
}`;
/** How wide the ring round a star with planets is, in pixels of the page. */
const RING_WIDE = 17;
const STAR = `
in vec3 aAt; in vec4 aColour; in float aPower; in float aShow;
${LAW}
uniform int uSkip[2];
void main() { show(aAt, aColour.rgb, gl_VertexID == uSkip[0] || gl_VertexID == uSkip[1] ? 0.0 : aPower * aShow); }`;
/** A star as the line it swept since the last picture: two ends, one now and one then. */
const STREAK = `
in vec3 aAt; in vec4 aColour; in float aPower;
uniform vec3 uEye, uBefore, uRight, uUp, uAhead; uniform vec2 uFocal, uShift, uHalf; uniform float uReach, uGain;
out vec4 vColour;
vec4 put(vec3 v) { vec3 s = vec3(dot(v, uRight), dot(v, uUp), dot(v, uAhead)); return vec4(s.xy * uFocal + uShift * s.z, 0.0, s.z); }
void main() {
  vec3 now = aAt - uEye, then = aAt - uBefore;
  vec4 a = put(now), b = put(then);
  float d = max(min(length(now), length(then)), 1e-9), ratio = uReach / d;
  float seen = min(pow(min(uGain * aPower * ratio * ratio, 1e8), 0.42), 2.5);
  float far = a.w > 0.0 && b.w > 0.0 ? length((a.xy / a.w - b.xy / b.w) * uHalf) : 0.0;
  if (far < 1.5 || seen < 0.03) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  gl_Position = gl_VertexID == 0 ? a : b;
  // The same light spread over a longer line is fainter, though not by as much: this is for the eye.
  vColour = vec4(aColour.rgb * aColour.rgb * seen * (gl_VertexID == 0 ? 1.0 : 0.15) * 2.4 / (1.0 + 0.02 * far), 1.0);
}`;
const LINE = `
in vec4 vColour; out vec4 o;
void main() { o = vColour; }`;
const PACKED = `
layout(location = 0) in uvec3 aRow;
${LAW}
uniform vec2 uLog; uniform vec3 uTint;
void main() {
  float l = (float(aRow.x) + 0.5) * 9.587379924285257e-5;
  float b = float(aRow.y) * 4.793763e-5 - 1.5707963267948966;
  float d = pow(10.0, uLog.x + float(aRow.z) / 65535.0 * (uLog.y - uLog.x));
  // A little variety in colour and strength, the same for each object every time.
  uint h = uint(gl_VertexID) * 2654435769u;
  h = (h ^ (h >> 15)) * 2246822519u;
  float vary = float(h >> 8) / 16777216.0;
  vec3 at = d * vec3(cos(b) * cos(l), cos(b) * sin(l), sin(b)), colour = uTint * (0.85 + 0.3 * vary);
  float power = 0.4 + 1.2 * vary * vary;
  show(at, colour, power);
}`;
/** The power that a row has in `PACKED`, for pointing at what is seen. */
export function powerOf(row: number): number {
  let h = Math.imul(row, 2654435769);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return 0.4 + 1.2 * ((h >>> 8) / 16777216) ** 2;
}
/** The greatest it can be, and how many times brighter a crowd round it can make a galaxy (gl/web.ts). */
export const [MOST_POWER, MOST_DRESSED] = [1.6, 3.4] as const;
export const DOT = `
in vec4 vColour; out vec4 o;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  o = vec4(vColour.rgb * exp(-4.5 * r2) * 1.6, 1.0);
}`;

/** A fine ring round a point, of one size wherever it stands: it says something about a star, and is not light. */
const RING = `
in vec3 aAt;
uniform vec3 uEye, uRight, uUp, uAhead; uniform vec2 uFocal, uShift; uniform float uPixel, uFar, uShare;
out float vShare;
void main() {
  vec3 v = aAt - uEye, s = vec3(dot(v, uRight), dot(v, uUp), dot(v, uAhead));
  float d = length(v);
  vShare = uShare * (1.0 - smoothstep(0.5, 1.0, d / uFar)) * smoothstep(0.02, 0.05, d / uFar);
  gl_Position = s.z > 0.0 && vShare > 0.01 ? vec4(s.xy * uFocal + uShift * s.z, 0.0, s.z) : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = ${RING_WIDE}.0 * uPixel;
}`;
const HOOP = `
in float vShare; out vec4 o; uniform float uPixel;
void main() {
  float off = abs(length(gl_PointCoord - 0.5) * ${RING_WIDE}.0 - ${(RING_WIDE / 2 - 1.5).toFixed(1)});
  o = vec4(vec3(0.62, 0.50, 0.30) * vShare * smoothstep(0.55 + 0.5 / uPixel, 0.55 - 0.5 / uPixel, off), 1.0);
}`;

export type PointView = { look: Look; focal: readonly [number, number]; pixel: number; /** Where the middle of the view sits on the screen, from -1 to 1 across and up. */ shift: readonly [number, number] };
export type Exposure = { reach: number; gain: number; near?: readonly [number, number]; most?: number; /** USUAL where nothing is said. */ power?: number };

/** How a star of `suns` in visible light looks as a point from `ly` away: half its width in pixels of the page, and its strength. The law of `show` above, for what takes its place. */
export function asPoint(suns: number, ly: number, e: Exposure): { readonly half: number; readonly strong: number } {
  const light = Math.min(1e8, e.gain * suns * (e.reach / ly) ** 2);
  const seen = light ** (light < 1 ? (e.power ?? USUAL) : USUAL);
  return { half: 0.8 * Math.max(1.9, Math.min(e.most ?? 9, 1.9 + 1.5 * (seen - 0.35))), strong: Math.min(seen, 1 + 0.35 * seen) };
}

export type Dressed = { readonly program: Program; readonly values: Parameters<Program["use"]>[0] };

export const common = (v: PointView, e: Exposure) => ({
  uEye: v.look.eye, uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift,
  uReach: e.reach, uGain: e.gain, uPixel: v.pixel, uNear: e.near ?? [0, 0], uMost: e.most ?? 9, uPower: e.power ?? USUAL,
});

export class PointLayers {
  private readonly gl: GL;
  private readonly star: Program;
  private readonly packed: Program;
  private readonly streak: Program;
  private streaks: WebGLVertexArrayObject | null = null;
  private stars: { vao: WebGLVertexArrayObject; count: number; show: WebGLBuffer } | null = null;
  private readonly layers = new Map<string, { vao: WebGLVertexArrayObject; count: number }>();
  private readonly log: readonly [number, number];

  constructor(gl: GL, log: readonly [number, number]) {
    this.gl = gl;
    this.log = log;
    this.star = new Program(gl, STAR, DOT);
    this.packed = new Program(gl, PACKED, DOT);
    this.streak = new Program(gl, STREAK, LINE);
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
    this.streaks = gl.createVertexArray();
    gl.bindVertexArray(this.streaks);
    this.column(this.streak, "aAt", at, 3, gl.FLOAT, "float");
    this.column(this.streak, "aColour", colour, 4, gl.UNSIGNED_BYTE, "share");
    this.column(this.streak, "aPower", power, 1, gl.FLOAT, "float");
    for (const name of ["aAt", "aColour", "aPower"]) gl.vertexAttribDivisor(gl.getAttribLocation(this.streak.handle, name), 1);
    gl.bindVertexArray(null);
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

  drawStars(v: PointView, e: Exposure, skip: readonly [number, number]): void {
    if (this.stars === null || e.gain <= 0) return;
    this.star.use({ ...common(v, e), uSkip: skip });
    this.gl.bindVertexArray(this.stars.vao);
    this.gl.drawArrays(this.gl.POINTS, 0, this.stars.count);
  }

  private rings: { readonly program: Program; readonly vao: WebGLVertexArrayObject; readonly count: number } | null = null;
  /** The stars that have planets. */
  setRings(at: Float32Array): void {
    const program = new Program(this.gl, RING, HOOP);
    const vao = this.gl.createVertexArray();
    this.gl.bindVertexArray(vao);
    this.column(program, "aAt", at, 3, this.gl.FLOAT, "float");
    this.gl.bindVertexArray(null);
    this.rings = { program, vao, count: at.length / 3 };
  }
  /** Those up to `far` light years off get a ring, and fade out before that. */
  drawRings(v: PointView, far: number, share: number): void {
    if (this.rings === null || share <= 0.01) return;
    this.rings.program.use({ uEye: v.look.eye, uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift, uPixel: v.pixel, uFar: far, uShare: share });
    this.gl.bindVertexArray(this.rings.vao);
    this.gl.drawArrays(this.gl.POINTS, 0, this.rings.count);
  }

  /** Star clusters built one star at a time; the oldest is let go when there are more than a few. */
  private readonly families = new Map<string, { vao: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number }>();
  hasFamily(id: string): boolean {
    return this.families.has(id);
  }
  /** Places are from the cluster's own middle, so 32 bits are plenty. */
  setFamily(id: string, at: Float32Array, colour: Uint8Array, power: Float32Array): void {
    const { gl } = this;
    const oldest = [...this.families.keys()].find((k) => k !== "clouds" && k !== "hosts" && k !== "farthest"); // those that are always in the picture stay
    if (this.families.size >= 6 && oldest !== undefined) {
      const gone = this.families.get(oldest)!;
      gl.deleteVertexArray(gone.vao);
      gone.buffers.forEach((b) => gl.deleteBuffer(b));
      this.families.delete(oldest);
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffers = [
      this.column(this.star, "aAt", at, 3, gl.FLOAT, "float"), this.column(this.star, "aColour", colour, 4, gl.UNSIGNED_BYTE, "share"),
      this.column(this.star, "aPower", power, 1, gl.FLOAT, "float"), this.column(this.star, "aShow", new Uint8Array(power.length).fill(255), 1, gl.UNSIGNED_BYTE, "share"),
    ];
    gl.bindVertexArray(null);
    this.families.set(id, { vao, buffers, count: power.length });
  }
  /** New places for the same stars. */
  moveFamily(id: string, at: Float32Array): void {
    const f = this.families.get(id);
    if (f === undefined) return;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, f.buffers[0]);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, at);
  }
  /** `v.look.eye` is the eye as seen from the cluster's middle; `skip` one that is drawn as a ball instead. */
  drawFamily(id: string, v: PointView, e: Exposure, skip = -1): void {
    const f = this.families.get(id);
    if (f === undefined) return;
    this.star.use({ ...common(v, e), uSkip: [skip, -1] });
    this.gl.bindVertexArray(f.vao);
    this.gl.drawArrays(this.gl.POINTS, 0, f.count);
  }

  private own: { vao: WebGLVertexArrayObject; count: number } | null = null;
  /** The visitor's own points: all one colour, so that they are never mistaken for ours. */
  setOwn(at: Float32Array): void {
    const { gl } = this;
    const count = at.length / 3;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const colour = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) colour.set([255, 176, 82, 255], i * 4);
    this.column(this.star, "aAt", at, 3, gl.FLOAT, "float");
    this.column(this.star, "aColour", colour, 4, gl.UNSIGNED_BYTE, "share");
    this.column(this.star, "aPower", new Float32Array(count).fill(1), 1, gl.FLOAT, "float");
    this.column(this.star, "aShow", new Uint8Array(count).fill(255), 1, gl.UNSIGNED_BYTE, "share");
    gl.bindVertexArray(null);
    this.own = { vao, count };
  }
  drawOwn(v: PointView, reach: number): void {
    if (this.own === null || this.own.count === 0) return;
    // A crowd of points is dimmed, or their sum would be a white blot.
    this.star.use({ ...common(v, { reach, gain: 2.2 / (1 + this.own.count / 4000) ** 0.8, most: 8 }), uSkip: [-1, -1] });
    this.gl.bindVertexArray(this.own.vao);
    this.gl.drawArrays(this.gl.POINTS, 0, this.own.count);
  }

  /** The real stars rushing past: each drawn from where it was to where it is. */
  drawStreaks(v: PointView, before: Vec3, e: Exposure, width: number, height: number): void {
    if (this.stars === null || this.streaks === null) return;
    this.streak.use({ ...common(v, e), uBefore: before, uHalf: [width / 2, height / 2] });
    this.gl.bindVertexArray(this.streaks);
    this.gl.drawArraysInstanced(this.gl.LINES, 0, 2, this.stars.count);
  }

  drawLayer(id: string, v: PointView, e: Exposure, tint: readonly [number, number, number]): void {
    const layer = this.layers.get(id);
    if (layer === undefined || e.gain <= 1e-6) return;
    this.packed.use({ ...common(v, e), uLog: this.log, uTint: tint });
    this.gl.bindVertexArray(layer.vao);
    this.gl.drawArrays(this.gl.POINTS, 0, layer.count);
  }
}
