// Study tier: PLUMBING
//
// The few WebGL2 chores every drawing part shares: compiling a program, sending uniforms by
// name, making textures and drawing into them. Uniforms are looked up once, from the list the
// graphics card itself gives, so a shader and its numbers cannot get out of step silently.
import { stamped } from "../../data/stamp";

export type GL = WebGL2RenderingContext;
type Value = number | readonly number[] | Float32Array | { readonly unit: number };

/** From a dull red at 0 to blue-white at 3: the colours of heat, in steps the eye can tell apart. */
export const HEAT = `vec3 heat(float t) { return t < 1.0 ? mix(vec3(0.42, 0.045, 0.008), vec3(1.0, 0.40, 0.10), t) : t < 2.0 ? mix(vec3(1.0, 0.40, 0.10), vec3(1.0, 0.84, 0.64), t - 1.0) : mix(vec3(1.0, 0.84, 0.64), vec3(0.70, 0.83, 1.0), min(t - 2.0, 1.0)); }`;

/**
 * A shader pair. Making one only asks the graphics driver for it, and most drivers then build it beside
 * everything else. Any question about it (did it work? where is this uniform?) makes the page stand still
 * until it is built, so those wait for its first use. `built` says when that no longer makes anybody wait.
 */
export class Program {
  private readonly gl: GL;
  private readonly made: WebGLProgram;
  private parts: readonly WebGLShader[] | null;
  private readonly where = new Map<string, { loc: WebGLUniformLocation; type: number }>();

  constructor(gl: GL, vertex: string, fragment: string) {
    this.gl = gl;
    const handle = gl.createProgram();
    const parts = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const).map(([type, source]) => {
      const s = gl.createShader(type);
      if (s === null) throw new Error("no shader: the graphics context is gone");
      gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\n${source}`);
      gl.compileShader(s);
      gl.attachShader(handle, s);
      return s;
    });
    gl.linkProgram(handle);
    building.set(handle, gl);
    this.made = handle;
    this.parts = parts;
  }

  /** The built program; the first call waits for the driver. */
  get handle(): WebGLProgram {
    if (this.parts !== null) this.finish(this.parts);
    return this.made;
  }
  private finish(parts: readonly WebGLShader[]): void {
    const { gl, made: handle } = this;
    this.parts = null;
    building.delete(handle);
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS))
      throw new Error(`a shader failed: ${parts.map((s) => gl.getShaderInfoLog(s)).join(" ")} ${gl.getProgramInfoLog(handle)}`);
    for (const s of parts) gl.deleteShader(s);
    const n = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const u = gl.getActiveUniform(handle, i);
      const loc = u && gl.getUniformLocation(handle, u.name);
      if (u && loc) this.where.set(u.name.replace("[0]", ""), { loc, type: u.type });
    }
  }

  use(values: Record<string, Value>): void {
    const gl = this.gl;
    gl.useProgram(this.handle);
    for (const name in values) this.set(name, values[name]);
  }
  /** Changes one value of the program in use. */
  set(name: string, v: Value): void {
    const { gl } = this;
    const u = this.where.get(name);
    if (u === undefined) return; // the compiler drops what a shader does not use
    if (typeof v === "object" && "unit" in v) gl.uniform1i(u.loc, v.unit);
    else if (typeof v === "number") (u.type === gl.INT || u.type === gl.BOOL ? gl.uniform1i : gl.uniform1f).call(gl, u.loc, v);
    else if (u.type === gl.INT) gl.uniform1iv(u.loc, v);
    else if (u.type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(u.loc, false, v);
    else if (u.type === gl.FLOAT) gl.uniform1fv(u.loc, v);
    else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.loc, v);
    else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.loc, v);
    else gl.uniform2fv(u.loc, v);
  }
}

const building = new Map<WebGLProgram, GL>();
/**
 * Waits until the driver has built every program asked for so far, without making the page stand still. What comes into a
 * running picture waits for this before it is first drawn. A driver that cannot be asked builds it at first use, as ever.
 */
export async function built(gl: GL): Promise<void> {
  const asking = gl.getExtension("KHR_parallel_shader_compile");
  if (asking === null) return;
  const mine = [...building].flatMap(([handle, of]) => (of === gl ? [handle] : []));
  // A lost context answers null for ever, so only a plain "not yet" is waited for.
  while (mine.some((handle) => building.has(handle) && gl.getProgramParameter(handle, asking.COMPLETION_STATUS_KHR) === false)) await new Promise((r) => setTimeout(r, 30));
}

/** One triangle that covers the screen, with no buffer at all. */
export const SCREEN_VERTEX = `
out vec2 vUv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

export type Target = { readonly texture: WebGLTexture; readonly frame: WebGLFramebuffer; readonly width: number; readonly height: number };

export function makeTarget(gl: GL, width: number, height: number, bright: boolean): Target {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, bright ? gl.RGBA16F : gl.RGBA8, width, height);
  smoothEdges(gl);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  return { texture, frame, width, height };
}

export function freeTarget(gl: GL, t: Target | null): void {
  if (t === null) return;
  gl.deleteTexture(t.texture);
  gl.deleteFramebuffer(t.frame);
}

function smoothEdges(gl: GL, wrap: number = gl.CLAMP_TO_EDGE): void {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/** Fetches a picture from this site and puts it on the card, with smaller copies for far away. */
export async function loadPicture(gl: GL, path: string): Promise<WebGLTexture> {
  if (!/^\/data\/(?:pictures\/[a-z0-9_]+|space\/photos\/(?:\d{1,6}|photos)|space\/nebulae\/[a-z0-9_]+)\.webp$/.test(path)) throw new Error("not one of our pictures");
  const res = await fetch(stamped(path), { credentials: "same-origin", redirect: "error" });
  if (!res.ok) throw new Error(`${path}: the server answered ${res.status}`);
  const image = await createImageBitmap(await res.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
  image.close();
  gl.generateMipmap(gl.TEXTURE_2D);
  smoothEdges(gl, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  // Towards the edge of a ball a pixel covers a long, thin strip of the map. This keeps it sharp.
  const more = gl.getExtension("EXT_texture_filter_anisotropic");
  if (more !== null) gl.texParameterf(gl.TEXTURE_2D, more.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return texture;
}

/** A 1 x 1 stand-in while a picture is on its way. */
export function plainTexture(gl: GL, rgba: readonly [number, number, number, number]): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
  smoothEdges(gl);
  return texture;
}

/** A picture made by us, that joins up left to right. */
export function bytesTexture(gl: GL, width: number, height: number, rgba: Uint8Array): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
  smoothEdges(gl, gl.REPEAT);
  return texture;
}

export function bind(gl: GL, unit: number, texture: WebGLTexture, kind: number = gl.TEXTURE_2D): { unit: number } {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(kind, texture);
  return { unit };
}

/** A block of smooth random numbers that repeats without a seam, for clouds, gas and granules. */
export function noiseBlock(gl: GL, size = 32): WebGLTexture {
  let state = 20261224;
  const data = new Uint8Array(size ** 3 * 4);
  for (let i = 0; i < data.length; i++) {
    // A small, repeatable random series (xorshift), so every visitor sees the same clouds.
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    data[i] = state & 255;
  }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, texture);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, size, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return texture;
}

/** GLSL: smooth noise from the block (with rounded steps, or the grid would show), and sums of it. */
export const NOISE = `
uniform highp sampler3D uNoise;
vec4 noise4(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return textureLod(uNoise, (i + f + 0.5) / 32.0, 0.0);
}
float fbm(vec3 p, int octaves) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < octaves; i++) { sum += size * (noise4(p).x * 2.0 - 1.0); p = p * 2.03 + 17.1; size *= 0.5; }
  return sum;
}
/** The same sum with each finer part left out before it gets smaller than a pixel (\`wide\`, in units of p). */
float fbmFine(vec3 p, int octaves, float wide) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < octaves; i++) {
    float keep = 1.0 - smoothstep(0.25, 0.7, wide);
    if (keep <= 0.0) break;
    sum += keep * size * (noise4(p).x * 2.0 - 1.0); p = p * 2.03 + 17.1; size *= 0.5; wide *= 2.03;
  }
  return sum;
}
float ridges(vec3 p, int octaves) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < octaves; i++) { sum += size * (1.0 - abs(noise4(p).y * 2.0 - 1.0)); p = p * 2.03 + 11.7; size *= 0.5; }
  return sum;
}`;

/** A block of single bytes, smooth in between; all zero when none are given. */
export function block(gl: GL, wide: number, high: number, bytes: Uint8Array | null): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, wide, wide, high, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_3D, name, value);
  return texture;
}
