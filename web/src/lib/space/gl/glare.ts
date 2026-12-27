// Study tier: PLUMBING
//
// The glare round a light too small to show its shape: the heart of a quasar, or a star among its planets.
// How strong each is comes from outside (models/show.ts, starlook.ts); this only draws it.
import type { Vec3 } from "../frame";
import { Program, type GL } from "./kit";
import type { PointView } from "./points";

/** How wide it is drawn, in pixels of the page, where the light is 9. A brighter one blinds farther out, as the root of its light. */
const GLARE = 420;
const PLACE = `
uniform vec3 uFrom, uRight, uUp, uAhead; uniform vec2 uFocal, uShift, uSize; uniform float uPixel, uLight, uScale; out vec2 vAt; out float vWide;
void main() {
  vec3 s = vec3(dot(uFrom, uRight), dot(uFrom, uUp), dot(uFrom, uAhead));
  // Two triangles and not a point: some cards draw no point over 511 pixels, and none whose middle has left the picture.
  vec2 corner = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2.0 - 1.0;
  vWide = ${GLARE / 2}.0 * sqrt(max(uLight / 9.0, 1.0));
  vAt = corner;
  gl_Position = s.z > 0.0 ? vec4(s.xy * uFocal + uShift * s.z + corner * vWide * uScale * uPixel * 2.0 / uSize * s.z, 0.0, s.z) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const GLOW = `
in vec2 vAt; in float vWide; uniform float uLight; uniform vec2 uCore; uniform vec3 uTint; out vec4 o;
void main() {
  float r = length(vAt);
  if (r > 1.0) discard;
  float at = r * vWide; // pixels from the middle
  // A point, and round it the glare that every eye and lens adds, which falls with the square of the distance.
  float point = exp(-at * at / 5.0) * 2.5, glare = 0.9 / (1.0 + at * at / 60.0);
  o = vec4((point + glare) * uLight * (1.0 - smoothstep(0.2, 1.0, r)) * mix(uTint, mix(uTint, vec3(1.0), 0.78), exp(-at / 6.0)), 1.0);
  // The star as the point it was from farther off (DOT in gl/points.ts).
  float in2 = at * at / (uCore.x * uCore.x);
  if (in2 < 1.0) o.rgb += uTint * uCore.y * exp(-4.5 * in2) * 1.6;
}`;

export class Glare {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly none: WebGLVertexArrayObject | null;
  constructor(gl: GL) {
    this.gl = gl;
    this.program = new Program(gl, PLACE, GLOW);
    this.none = gl.createVertexArray();
  }

  /** `from` runs from the eye to the light, in any unit; `scale` makes all of it wider, as a bigger or narrower view does. `core` is a point in the middle of it: half its width in pixels of the page, and its strength. */
  draw(v: PointView, from: Vec3, light: number, tint: Vec3, scale = 1, core: readonly [number, number] = [1, 0]): void {
    if (light <= 0 && core[1] <= 0) return;
    const { gl } = this;
    gl.bindVertexArray(this.none);
    this.program.use({
      uFrom: from, uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift, uPixel: v.pixel, uLight: light, uTint: tint, uScale: scale, uCore: [core[0] / scale, core[1]],
      uSize: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }
}
