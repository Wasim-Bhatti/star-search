// Study tier: SUPPORTING
//
// The parts of the Milky Way that never change, worked out once and kept as pictures: its clumps, arms and
// dust lanes seen from above, and a small block of fine threads.
//
// Approach and trade-offs:
//   A pixel of the Milky Way is a walk of up to 72 steps (milky.ts). Each step once asked for 27 random numbers
//   to shape the clouds there: two and a half seconds for one picture without a graphics card. But the clouds
//   stand still. So their shape is worked out once, when the first picture is drawn, for every place in the
//   disc, and a step reads one number of it. The price is 9 MB of the card's memory and a finest detail
//   of 75 light years. What is finer comes from the block of threads, which repeats every 4,000 light years.
//   The disc is thin, so its picture is flat: a clump is as high as it is, and has no shape in height. Seen from
//   inside that would look like curtains, so milky.ts reads the picture a little aslant there.
//   Both have smaller copies of themselves (mipmaps), so a far step reads an average and nothing flickers.
import { ARM_MAP } from "../arms";
import { bind, NOISE, Program, SCREEN_VERTEX, type GL } from "./kit";

/** Half the disc's picture, in thousands of light years. */
export const DISC_HALF = 58;
/** Numbers along each side of the block, and how many of its lengths fit into a thousand light years. */
export const GRAIN = { size: 128, perKly: 0.25 } as const;

/** Seen from above: r the young stars, g how dusty beside the smooth law, b glowing gas. Roots, so that a byte holds thin and thick. */
const DISC = `
in vec2 vUv; out vec4 o;
${NOISE}
uniform sampler2D uArms;
void main() {
  vec2 g = (vUv * 2.0 - 1.0) * ${DISC_HALF}.0;
  float r = length(g), turned = atan(-g.y, -g.x);
  vec4 n = noise4(vec3(g * 0.42, 3.0));
  // The arms wander a little, or they would look drawn with a compass.
  vec2 mapped = textureLod(uArms, vec2(turned / 6.283185307 + 0.006 * (n.x - 0.5), (r + 1.5 * (n.y - 0.5)) / ${ARM_MAP.edgeKly}.0), 0.0).rg;
  // Clumps in coordinates that wind with the arms (12 degrees), so that they are drawn out along them.
  float u = turned + log(max(r, 0.5)) * 4.7;
  float feather = fbm(vec3(cos(u) * 5.5, sin(u) * 5.5, log(max(r, 0.5)) * 4.2), 4);
  vec3 bent = vec3(g + 1.6 * (n.zw - 0.5), 0.0); // pushed about, or the clumps would sit in a row like beads
  float fine = fbm(bent * 0.6 + 7.0, 6);
  float patchy = smoothstep(0.22, 0.72, noise4(vec3(g * 0.13, 21.0)).x); // some stretches of an arm make stars and others rest
  float arm = clamp(mapped.r * (0.35 + 0.95 * patchy) * (1.0 + 1.1 * feather), 0.0, 1.6);
  float young = arm * max(0.0, 0.55 + 1.5 * fine + 0.6 * feather);
  float knot = smoothstep(0.66, 0.90, noise4(vec3(g * 2.1, 9.0)).z) * smoothstep(0.35, 0.9, arm) * max(0.0, 0.5 + 1.8 * fine);
  float dust = (0.3 + 3.2 * mapped.g + 0.4 * mapped.r) * max(0.0, 0.5 + 2.2 * (ridges(vec3(bent.xy * 0.7, 0.0), 4) - 0.55) + 1.4 * fine + 0.6 * feather);
  o = vec4(sqrt(young / 4.0), sqrt(dust / 8.0), sqrt(knot / 2.0), 1.0);
}`;

/** Two kinds of grain, two sizes of each: r clumps, g the walls between hollows. Whole multiples only, so that it joins up on all sides. */
const THREADS = `
in vec2 vUv; out vec4 o;
${NOISE}
uniform float uHeight;
void main() {
  vec3 p = vec3(vUv, uHeight) * 32.0;
  vec4 a = noise4(p), b = noise4(p * 2.0 + 13.0);
  float clumps = 0.5 * (a.x * 2.0 - 1.0) + 0.25 * (b.x * 2.0 - 1.0);
  float walls = 0.5 * (1.0 - abs(a.y * 2.0 - 1.0)) + 0.25 * (1.0 - abs(b.y * 2.0 - 1.0));
  o = vec4(clumps * 0.5 + 0.5, walls, 0.0, 1.0);
}`;

export type Baked = { readonly disc: WebGLTexture; /** Thousands of light years between two numbers of the disc's picture. */ readonly step: number; readonly grain: WebGLTexture };

/** Works both out. Leaves no trace on the card but the two pictures; the caller sets its own frame and size again. */
export function bake(gl: GL, noise: WebGLTexture, arms: WebGLTexture, across: number): Baked {
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  const disc = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, disc);
  gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(across)) + 1, gl.RGBA8, across, across);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, disc, 0);
  gl.viewport(0, 0, across, across);
  const flat = new Program(gl, SCREEN_VERTEX, DISC);
  flat.use({ uNoise: bind(gl, 0, noise, gl.TEXTURE_3D), uArms: bind(gl, 1, arms) });
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  bind(gl, 2, disc);
  gl.generateMipmap(gl.TEXTURE_2D);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);

  const { size } = GRAIN;
  const grain = gl.createTexture();
  bind(gl, 2, grain, gl.TEXTURE_3D);
  gl.texStorage3D(gl.TEXTURE_3D, Math.log2(size) + 1, gl.RG8, size, size, size);
  gl.viewport(0, 0, size, size);
  const threads = new Program(gl, SCREEN_VERTEX, THREADS);
  for (let z = 0; z < size; z++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, grain, 0, z);
    threads.use({ uNoise: bind(gl, 0, noise, gl.TEXTURE_3D), uHeight: (z + 0.5) / size });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  bind(gl, 2, grain, gl.TEXTURE_3D);
  gl.generateMipmap(gl.TEXTURE_3D);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.deleteFramebuffer(frame);
  return { disc, step: (2 * DISC_HALF) / across, grain };
}
