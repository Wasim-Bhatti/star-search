// Study tier: SUPPORTING
//
// Draws the stars that come in tiles (startiles.ts): from each tile only the front part that can be seen.
//
// Approach and trade-offs:
//   One long buffer on the card is cut into equal places, one for each tile. A tile that comes is copied into a
//   free place and one that goes leaves its place to the next. So all tiles share one state, and drawing
//   three hundred of them is three hundred short calls with nothing changed in between.
//   Dust. A star's brightness in the list is what we see from the Sun, so it carries the dust on our side.
//   From elsewhere there is other dust before it. How much lies between the Sun and each star is added up
//   once, when its tile comes; how much lies between it and the eye is added up on the card for every star
//   in every picture, in a few steps through the same block of measured dust. The difference dims or
//   brightens it, blue more than red. At the Sun the two sums are the same steps, so nothing changes there.
import { writeStarColour } from "../../data/derive";
import type { Vec3 } from "../frame";
import { dimming } from "../dust";
import { heatOf, TILES, type Tile } from "../startiles";
import { bind, bytesTexture, Program, type GL } from "./kit";
import { block, DUSTY } from "./milky";
import { DOT, LAW, common, type Exposure, type PointView } from "./points";

/** Steps through the dust between two places; the same number on both sides. */
const TAPS = 10;
/** One step of a byte of dimming, in magnitudes. */
const DIM = 0.03;
const STARS = `
in uvec3 aRow; in uvec2 aLook; in float aDim;
${LAW}
${DUSTY}
uniform sampler2D uHeat; uniform float uDusty; uniform int uSkip;
void main() {
  if (gl_VertexID == uSkip) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  float l = (float(aRow.x) + 0.5) * 9.587379924285257e-5;
  float b = float(aRow.y) * 4.793763e-5 - 1.5707963267948966;
  float d = pow(10.0, ${TILES.logMin.toFixed(1)} + float(aRow.z) / 65535.0 * ${(TILES.logMax - TILES.logMin).toFixed(1)});
  vec3 at = d * vec3(cos(b) * cos(l), cos(b) * sin(l), sin(b));
  float power = pow(10.0, -0.4 * (${TILES.brightest.toFixed(1)} + float(aLook.x) / 255.0 * ${TILES.span.toFixed(1)} - 4.83));
  vec3 colour = texelFetch(uHeat, ivec2(int(aLook.y), 0), 0).rgb;
  if (uDusty > 0.0) {
    vec3 way = at - uEye; float sum = 0.0;
    for (int i = 0; i < ${TAPS}; i++) sum += measured((uEye + way * (float(i) + 0.5) / ${TAPS}.0) * 0.001).x;
    float more = (sum / ${TAPS}.0 * length(way) * 0.001 / 0.921 - aDim * ${(255 * DIM).toFixed(3)}) * uDusty; // magnitudes
    vec3 change = pow(vec3(10.0), -0.4 * more * vec3(0.80, 1.0, 1.31));
    power *= change.g;
    colour *= sqrt(change / max(max(change.r, change.b), change.g)); // the law below squares it
  }
  show(at, colour, power);
}`;

export class Crowd {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly heat: WebGLTexture;
  private readonly rows: WebGLBuffer;
  private readonly dims: WebGLBuffer;
  private readonly none: WebGLTexture;
  private vao: WebGLVertexArrayObject | null = null;
  private readonly slots = new Map<string, { readonly slot: number; readonly tile: Tile }>();
  private readonly free: number[];
  /** The measured dust, and its copy on the card, once they are here. */
  private dust: { readonly map: Uint8Array; readonly texture: WebGLTexture } | null = null;
  /** How many stars the last picture had, for measuring. */
  drawn = 0;

  constructor(gl: GL, room: number) {
    this.gl = gl;
    this.program = new Program(gl, STARS, DOT);
    const ramp = new Uint8Array(256 * 4);
    for (let i = 0; i < 256; i++) writeStarColour(ramp, 4 * i, heatOf(i) ?? 6500);
    this.heat = bytesTexture(gl, 256, 1, ramp);
    this.none = block(gl, 1, 1, new Uint8Array(1));
    const make = (bytes: number): WebGLBuffer => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW);
      return b;
    };
    this.rows = make(room * TILES.most * TILES.bytes);
    this.dims = make(room * TILES.most);
    this.free = Array.from({ length: room }, (_, i) => room - 1 - i);
  }

  setDust(map: Uint8Array, texture: WebGLTexture): void {
    this.dust = { map, texture };
    for (const { slot, tile } of this.slots.values()) this.dim(slot, tile);
  }
  private dim(slot: number, tile: Tile): void {
    if (this.dust === null) return;
    const out = new Uint8Array(tile.node.count);
    for (let i = 0; i < out.length; i++) out[i] = Math.min(255, Math.round(dimming(this.dust.map, [0, 0, 0], tile.place(i), TAPS) / DIM));
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.dims);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, slot * TILES.most, out);
  }

  add(tile: Tile): void {
    const slot = this.free.pop();
    if (slot === undefined) return; // cannot happen while the shelf has as many places as we do
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.rows);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, slot * TILES.most * TILES.bytes, tile.bytes);
    this.slots.set(tile.node.key, { slot, tile });
    this.dim(slot, tile);
  }
  drop(key: string): void {
    const s = this.slots.get(key);
    if (s === undefined) return;
    this.slots.delete(key);
    this.free.push(s.slot);
  }

  private bindAll(): void {
    const { gl } = this;
    if (this.vao !== null) return gl.bindVertexArray(this.vao);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const column = (name: string, buffer: WebGLBuffer, size: number, type: number, whole: boolean, stride: number, from: number) => {
      const at = gl.getAttribLocation(this.program.handle, name);
      if (at < 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(at);
      if (whole) gl.vertexAttribIPointer(at, size, type, stride, from);
      else gl.vertexAttribPointer(at, size, type, true, stride, from);
    };
    column("aRow", this.rows, 3, gl.UNSIGNED_SHORT, true, TILES.bytes, 0);
    column("aLook", this.rows, 2, gl.UNSIGNED_BYTE, true, TILES.bytes, 6);
    column("aDim", this.dims, 1, gl.UNSIGNED_BYTE, false, 1, 0);
  }

  /** `front` says how many stars of a tile to draw. `skip` is a star that is drawn as a ball instead. */
  draw(v: PointView, e: Exposure, front: (t: Tile) => number, skip: { readonly key: string; readonly row: number } | null): void {
    const { gl } = this;
    if (this.slots.size === 0 || e.gain <= 0) return;
    const hidden = skip === null ? undefined : this.slots.get(skip.key);
    this.program.use({
      ...common(v, e), uHeat: bind(gl, 0, this.heat), uKnown: 1, uDusty: this.dust === null ? 0 : 1, uSkip: hidden === undefined ? -1 : hidden.slot * TILES.most + skip!.row,
      uDust: bind(gl, 1, this.dust?.texture ?? this.none, gl.TEXTURE_3D),
    });
    this.bindAll();
    this.drawn = 0;
    for (const { slot, tile } of this.slots.values()) {
      const n = front(tile);
      if (n === 0) continue;
      gl.drawArrays(gl.POINTS, slot * TILES.most, n);
      this.drawn += n;
    }
    gl.bindVertexArray(null);
  }
}

/** Is a cube of this half-width, seen from the eye, at least partly in the picture? `slack` widens the view, for the glow of stars just outside. */
export function inSight(middle: Vec3, half: number, v: PointView, slack = 1.05): boolean {
  const { eye, right, up, ahead } = v.look;
  const d = [middle[0] - eye[0], middle[1] - eye[1], middle[2] - eye[2]];
  const round = half * 1.7320508;
  const along = (a: Vec3): number => a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
  const z = along(ahead);
  if (z < -round) return false;
  // The ball round the cube against each side of the view, moved by the shift of its middle.
  for (const [way, focal, shift] of [[right, v.focal[0], v.shift[0]], [up, v.focal[1], v.shift[1]]] as const) {
    const x = along(way) * focal + shift * z;
    const spread = round * Math.hypot(focal, 1 + Math.abs(shift));
    if (x - z * slack > spread || -x - z * slack > spread) return false;
  }
  return true;
}
