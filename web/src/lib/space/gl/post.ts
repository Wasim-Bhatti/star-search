// Study tier: PLUMBING
//
// From light to picture. Everything is first drawn as light, with no upper limit, into a
// buffer of 16-bit numbers. Then bright places are allowed to glow (the picture is shrunk step
// by step and the small versions are laid back over it, which is what a lens or an eye does),
// and last the whole range is squeezed into what a screen can show, the way film does it.
import { bind, freeTarget, makeTarget, Program, SCREEN_VERTEX, type GL, type Target } from "./kit";

/** The curve of a film: bright light fades to white instead of being cut off (Narkowicz 2016, after ACES). */
const FILM = "vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }";
const EXPOSED = "0.8";
/**
 * The light that comes out of that curve as `c`. A photograph has been through one already, and a second would wash out its
 * colours. Its brightest places stop short of white, or they would need so much light that they glow over all the rest.
 */
export const UNFILMED = `
vec3 unfilmed(vec3 c) {
  c *= min(1.0, 0.88 / max(max(c.r, c.g), max(c.b, 1e-4)));
  vec3 a = 2.51 - 2.43 * c, b = 0.59 * c - 0.03;
  return (b + sqrt(b * b + 0.56 * a * c)) / (2.0 * a) / ${EXPOSED};
}`;
const SHRINK = `
in vec2 vUv; out vec4 o;
uniform sampler2D uFrom; uniform vec2 uStep; uniform float uFirst;
vec3 at(vec2 d) { vec3 c = texture(uFrom, vUv + d * uStep).rgb; return uFirst > 0.5 ? c / (1.0 + 0.12 * max(c.r, max(c.g, c.b))) : c; }
void main() {
  vec3 c = at(vec2(0)) * 0.25;
  c += (at(vec2(-1, -1)) + at(vec2(1, -1)) + at(vec2(-1, 1)) + at(vec2(1, 1))) * 0.125;
  c += (at(vec2(-2, 0)) + at(vec2(2, 0)) + at(vec2(0, -2)) + at(vec2(0, 2))) * 0.0625;
  o = vec4(c, 1.0);
}`;
const GROW = `
in vec2 vUv; out vec4 o;
uniform sampler2D uFrom; uniform vec2 uStep; uniform float uShare;
vec3 at(float x, float y) { return texture(uFrom, vUv + vec2(x, y) * uStep).rgb; }
void main() {
  vec3 c = at(0., 0.) * 4. + (at(-1., 0.) + at(1., 0.) + at(0., -1.) + at(0., 1.)) * 2. + at(-1., -1.) + at(1., -1.) + at(-1., 1.) + at(1., 1.);
  o = vec4(c / 16.0 * uShare, 1.0);
}`;
const FINISH = `
in vec2 vUv; out vec4 o;
uniform sampler2D uLight; uniform sampler2D uGlow; uniform float uGlowShare; uniform float uFade; uniform vec2 uMiddle; uniform float uWarp;
${FILM}
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec3 c = texture(uLight, vUv).rgb + texture(uGlow, vUv).rgb * uGlowShare;
  // On a long trip the picture itself streams outwards from the point we fly to.
  if (uWarp > 0.0) for (int i = 1; i <= 8; i++) c += texture(uGlow, mix(vUv, uMiddle * 0.5 + 0.5, float(i) * 0.045 * uWarp)).rgb * 0.035 * uWarp;
  vec2 q = vUv - 0.5;
  c *= 1.0 - 0.35 * dot(q, q);
  c = film(c * ${EXPOSED} * uFade);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  // why the grain: 256 steps are too few for a faint, wide glow; without it the glow has rings.
  o = vec4(c + (grain(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;
const LEVELS = 6;

export class Finisher {
  private readonly gl: GL;
  private readonly bright: boolean;
  private readonly shrink: Program;
  private readonly grow: Program;
  private readonly finish: Program;
  light: Target | null = null;
  private glow: Target[] = [];

  constructor(gl: GL) {
    this.gl = gl;
    // Nearly every device can draw into 16-bit numbers. One that cannot still gets a picture, with less glow.
    this.bright = gl.getExtension("EXT_color_buffer_float") !== null || gl.getExtension("EXT_color_buffer_half_float") !== null;
    this.shrink = new Program(gl, SCREEN_VERTEX, SHRINK);
    this.grow = new Program(gl, SCREEN_VERTEX, GROW);
    this.finish = new Program(gl, SCREEN_VERTEX, FINISH);
  }

  resize(width: number, height: number): void {
    if (this.light?.width === width && this.light.height === height) return;
    const gl = this.gl;
    [this.light, ...this.glow].forEach((t) => freeTarget(gl, t));
    this.light = makeTarget(gl, width, height, this.bright);
    this.glow = [];
    for (let i = 1; i <= LEVELS; i++) this.glow.push(makeTarget(gl, Math.max(2, width >> i), Math.max(2, height >> i), this.bright));
  }

  private into(t: Target | null, width: number, height: number): void {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, t?.frame ?? null);
    this.gl.viewport(0, 0, width, height);
  }

  /** Starts a frame: everything drawn after this is light. */
  begin(): void {
    const { gl, light } = this;
    if (light === null) return;
    this.into(light, light.width, light.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /** Glow, squeeze, and out to the canvas. */
  end(width: number, height: number, glowShare: number, fade: number, warp = 0, middle: readonly [number, number] = [0, 0]): void {
    const { gl, light, glow } = this;
    if (light === null) return;
    gl.disable(gl.BLEND);
    let from = light;
    glow.forEach((to, i) => {
      this.into(to, to.width, to.height);
      this.shrink.use({ uFrom: bind(gl, 0, from.texture), uStep: [1 / from.width, 1 / from.height], uFirst: i === 0 ? 1 : 0 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      from = to;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = glow.length - 1; i > 0; i--) {
      const to = glow[i - 1];
      this.into(to, to.width, to.height);
      this.grow.use({ uFrom: bind(gl, 0, glow[i].texture), uStep: [1 / glow[i].width, 1 / glow[i].height], uShare: 0.72 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
    this.into(null, width, height);
    this.finish.use({ uLight: bind(gl, 0, light.texture), uGlow: bind(gl, 1, glow[0].texture), uGlowShare: glowShare, uFade: fade, uWarp: warp, uMiddle: middle });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
