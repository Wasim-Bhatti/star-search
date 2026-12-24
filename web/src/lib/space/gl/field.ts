// Study tier: SUPPORTING
//
// Draws the deep field: eight thousand cut-outs of one photograph, each hung at its own distance.
//
// Approach and trade-offs:
//   Seen from the Earth, looking along the field, the cut-outs lie in planes at right angles to
//   the view, and together they are the photograph, pixel for pixel. Seen from the side they
//   would be thin as paper, so as your view turns away from that line each one turns to face
//   you. We only ever see one side of a galaxy, so that is as true as anything else we could do.
//   Light adds up, so the order of drawing does not matter.
import type { Vec3 } from "../frame";
import { FIELD_COLUMNS, type Field } from "../field";
import { bind, Program, type GL } from "./kit";
import type { PointView } from "./points";

const HANG = `
in uvec2 aMiddle, aCorner, aSize; in uint aFar;
uniform vec3 uEye, uRight, uUp, uAhead, uFieldAhead, uFieldRight, uFieldUp;
uniform vec2 uFocal, uShift, uAtlas; uniform float uHalf, uPixels;
out vec2 vAt; out float vShow;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  // In billions of light years, so that the numbers stay small.
  float far = pow(10.0, float(aFar) / 65535.0 * 11.0 - 9.0), k = far * uHalf;
  vec2 mid = vec2(aMiddle) / 65535.0 * 2.0 - 1.0;
  vec3 at = far * uFieldAhead + k * (mid.x * uFieldRight - mid.y * uFieldUp) - uEye;
  float d = max(length(at), 1e-9);
  vec3 way = at / d;
  float turned = smoothstep(0.75, 0.35, dot(way, uFieldAhead));
  vec3 up = normalize(uFieldUp - way * dot(uFieldUp, way) * turned);
  vec3 right = normalize(mix(uFieldRight, cross(way, up), turned));
  vec2 half2 = vec2(aSize) / uPixels * k;
  vec3 p = at + right * corner.x * half2.x + up * corner.y * half2.y;
  vec3 s = vec3(dot(p, uRight), dot(p, uUp), dot(p, uAhead));
  // One that you are about to fly through fades before it fills the view.
  vShow = smoothstep(0.7, 2.0, d / max(half2.x, half2.y));
  if (s.z <= 0.0 || vShow <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  gl_Position = vec4(s.xy * uFocal + uShift * s.z, 0.0, s.z);
  vAt = (vec2(aCorner) + vec2(corner.x + 1.0, 1.0 - corner.y) * 0.5 * vec2(aSize)) / uAtlas;
}`;
const SHOW = `
in vec2 vAt; in float vShow; out vec4 o;
uniform sampler2D uSheet; uniform float uGain;
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
/** The film curve of the finished picture, backwards: a photograph should come out as it went in. */
vec3 unfilm(vec3 y) {
  y = min(y, vec3(0.985));
  vec3 a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y;
  return (-b + sqrt(max(b * b + 0.56 * a * y, 0.0))) / (2.0 * a) / 0.8;
}
void main() { o = vec4(unfilm(linear(texture(uSheet, vAt, -0.6).rgb)) * vShow * uGain, 1.0); }`;

export class DeepField {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly vao: WebGLVertexArrayObject;
  private readonly field: Field;

  constructor(gl: GL, field: Field) {
    this.gl = gl;
    this.field = field;
    this.program = new Program(gl, HANG, SHOW);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, field.rows, gl.STATIC_DRAW);
    for (const [name, size, from] of [["aMiddle", 2, 0], ["aCorner", 2, 2], ["aSize", 2, 4], ["aFar", 1, 6]] as const) {
      const at = gl.getAttribLocation(this.program.handle, name);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribIPointer(at, size, gl.UNSIGNED_SHORT, FIELD_COLUMNS * 2, from * 2);
      gl.vertexAttribDivisor(at, 1);
    }
    gl.bindVertexArray(null);
  }

  /** `stretch` is how much wider than life the field is drawn. */
  draw(v: PointView, sheet: WebGLTexture, stretch: number, gain: number): void {
    const { info } = this.field;
    const eye: Vec3 = [v.look.eye[0] / 1e9, v.look.eye[1] / 1e9, v.look.eye[2] / 1e9];
    this.program.use({
      uEye: eye, uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift,
      uFieldAhead: info.ahead, uFieldRight: info.right, uFieldUp: info.up, uAtlas: info.atlas, uPixels: info.size, uHalf: info.half * stretch,
      uSheet: bind(this.gl, 0, sheet), uGain: gain,
    });
    this.gl.bindVertexArray(this.vao);
    this.gl.drawArraysInstanced(this.gl.TRIANGLE_STRIP, 0, 4, info.count);
    this.gl.bindVertexArray(null);
  }
}
