// Study tier: PLUMBING
//
// Thin lines in space: the planets' orbits and the constellation figures. The points are
// worked out relative to a nearby anchor in 64-bit numbers and sent as small 32-bit ones, so
// a line round a star 1,000 light years away does not shake.
import type { Vec3 } from "../frame";
import { Program, type GL } from "./kit";
import type { PointView } from "./points";

const VERTEX = `
in vec3 aAt; uniform vec3 uFrom, uRight, uUp, uAhead; uniform vec2 uFocal, uShift; out float vNear;
void main() {
  vec3 v = aAt + uFrom;
  vec3 s = vec3(dot(v, uRight), dot(v, uUp), dot(v, uAhead));
  vNear = s.z;
  gl_Position = vec4(s.xy * uFocal + uShift * s.z, s.z * 0.0, s.z);
}`;
const FRAGMENT = `in float vNear; out vec4 o; uniform vec3 uTint; void main() { o = vec4(uTint, 1.0); }`;

export class Lines {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly sets = new Map<string, { vao: WebGLVertexArrayObject; count: number; loop: boolean; anchor: Vec3; unit: number }>();

  constructor(gl: GL) {
    this.gl = gl;
    this.program = new Program(gl, VERTEX, FRAGMENT);
  }

  /** `unit` is the size the numbers are measured in, so that small orbits keep their digits. */
  set(id: string, points: readonly Vec3[], anchor: Vec3, unit: number, loop: boolean): void {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points.flatMap((p) => p.map((x, i) => (x - anchor[i]) / unit))), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(this.program.handle, "aAt");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.sets.set(id, { vao, count: points.length, loop, anchor, unit });
  }

  has(id: string): boolean {
    return this.sets.has(id);
  }

  draw(id: string, v: PointView, tint: readonly [number, number, number]): void {
    const s = this.sets.get(id);
    if (s === undefined || Math.max(...tint) < 0.002) return;
    const { gl } = this;
    this.program.use({
      uFrom: s.anchor.map((x, i) => (x - v.look.eye[i]) / s.unit), uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead,
      uFocal: v.focal, uShift: v.shift, uTint: tint,
    });
    gl.bindVertexArray(s.vao);
    gl.drawArrays(s.loop ? gl.LINE_LOOP : gl.LINES, 0, s.count);
  }
}
