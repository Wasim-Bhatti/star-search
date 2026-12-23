// Study tier: PLUMBING
//
// Draws the outer layers in the same picture as the stars: one small shader, one buffer per
// layer, one draw call per visible layer. The packed pairs go to the card as they are. The
// distance is a logarithm, so the camera's zoom is an addition: log(pixels) = log(light years)
// + log(pixels per light year), and only the last step turns it back into pixels. That keeps
// full precision from one light year to a hundred billion, where plain 32-bit numbers would
// also do, but multiplying a huge one by a tiny one is easy to get wrong.
import { LAYER_STYLES, strengthAt, type DeepIndex, type DrawnId } from "../deep";
import type { FrameState } from "./gl";

const VERTEX = `#version 300 es
precision highp float;
in vec2 aPolar;            // angle and log distance, each 0 to 1
uniform vec2 uViewport;
uniform vec2 uCentre;
uniform vec2 uLog;         // log2 of the nearest distance the file can hold, and the span
uniform float uLogPxPerLy; // log2 of pixels per light year
uniform float uSize;       // dot diameter in device pixels
void main() {
  float angle = aPolar.x * 6.28300944;  // 2 pi x 65535 / 65536
  float r = exp2(uLog.x + aPolar.y * uLog.y + uLogPxPerLy);
  vec2 px = uCentre - r * vec2(sin(angle), cos(angle));
  gl_Position = r > 8192.0 ? vec4(2.0, 2.0, 0.0, 1.0)
                           : vec4(px.x / uViewport.x * 2.0 - 1.0, 1.0 - px.y / uViewport.y * 2.0, 0.0, 1.0);
  gl_PointSize = uSize + 1.0;
}`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 uColour;
uniform float uSize;
out vec4 outColour;
void main() {
  float d = length(gl_PointCoord - 0.5) * (uSize + 1.0);
  float a = uColour.a * (1.0 - smoothstep(uSize * 0.5 - 0.5, uSize * 0.5 + 0.5, d));
  if (a <= 0.003) discard;
  outColour = vec4(uColour.rgb, a);
}`;

export class DeepRenderer {
  private program: WebGLProgram | null = null;
  private readonly data = new Map<DrawnId, Uint16Array>();
  private readonly arrays = new Map<DrawnId, WebGLVertexArrayObject>();
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>();

  constructor(private readonly gl: WebGL2RenderingContext, private readonly index: DeepIndex) {
    this.build();
  }

  /** Makes the program and every buffer. Run again after the card has forgotten them. */
  build(): void {
    const gl = this.gl;
    const program = gl.createProgram();
    if (program === null) throw new Error("no program");
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type);
      if (shader === null) throw new Error("no shader");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`deep shaders did not link: ${gl.getProgramInfoLog(program) ?? ""}`);
    this.program = program;
    this.uniforms.clear();
    for (const name of ["uViewport", "uCentre", "uLog", "uLogPxPerLy", "uSize", "uColour"]) this.uniforms.set(name, gl.getUniformLocation(program, name));
    this.arrays.clear();
    for (const [id, pairs] of this.data) this.upload(id, pairs);
  }

  add(id: DrawnId, pairs: Uint16Array): void {
    this.data.set(id, pairs);
    if (!this.gl.isContextLost()) this.upload(id, pairs);
  }

  private upload(id: DrawnId, pairs: Uint16Array): void {
    const gl = this.gl;
    if (this.program === null) return;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, pairs, gl.STATIC_DRAW);
    const at = gl.getAttribLocation(this.program, "aPolar");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.UNSIGNED_SHORT, true, 0, 0);
    gl.bindVertexArray(null);
    this.arrays.set(id, vao);
  }

  /** Draws every layer that shows at this reach, on top of what is already in the picture. */
  draw(s: FrameState, reachLy: number, strength: number, dpr: number): void {
    const gl = this.gl;
    if (gl.isContextLost() || strength <= 0) return;
    const u = this.uniforms;
    let started = false;
    for (const [id, vao] of this.arrays) {
      const style = LAYER_STYLES[id];
      const alpha = strengthAt(style, reachLy, s.pxPerLy * reachLy) * strength;
      if (alpha <= 0.004) continue;
      if (!started) {
        started = true;
        gl.useProgram(this.program);
        gl.uniform2f(u.get("uViewport") ?? null, s.width, s.height);
        gl.uniform2f(u.get("uCentre") ?? null, s.cx, s.cy);
        gl.uniform2f(u.get("uLog") ?? null, this.index.logMin * Math.log2(10), (this.index.logMax - this.index.logMin) * Math.log2(10));
        gl.uniform1f(u.get("uLogPxPerLy") ?? null, Math.log2(s.pxPerLy));
      }
      gl.uniform1f(u.get("uSize") ?? null, style.sizePx * dpr);
      gl.uniform4f(u.get("uColour") ?? null, style.rgb[0] / 255, style.rgb[1] / 255, style.rgb[2] / 255, alpha);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.POINTS, 0, (this.data.get(id)?.length ?? 0) / 2);
    }
  }
}
