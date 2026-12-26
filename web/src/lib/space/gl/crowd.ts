// Study tier: SUPPORTING
//
// Draws the stars that come in tiles (startiles.ts): from each tile only the front part that can be seen.
//
// Approach and trade-offs:
//   One long buffer on the card is cut into equal places, one for each tile. A tile that comes is copied into a
//   free place and one that goes leaves its place to the next. So all tiles share one state.
//   Of the stars in them few can be seen from any one place: near the Sun one in five. So the processor picks them out
//   now and then (`sift`), cube by cube, with some to spare for the way the eye goes on. The front stars of a cube are often
//   all to be seen; the card draws those as they lie, and only the ones after them from a list of numbers. Letting the card
//   look at all of them in every picture is simpler, and took longer than all else.
//   Dust. A star's brightness in the list is what we see from the Sun, so it carries the dust on our side.
//   From elsewhere there is other dust before it. How much lies between the Sun and each star is added up
//   once, beside the page, when its tile comes; how much lies between it and the eye is added up on the card for every star
//   in every picture, in a few steps through the same block of measured dust. The difference dims or
//   brightens it, blue more than red. At the Sun the two sums are the same steps, so nothing changes there.
import { writeStarColour } from "../../data/derive";
import type { Vec3 } from "../frame";
import { DIM, TAPS } from "../dust";
import { gapTo, heatOf, TILES, type Tile } from "../startiles";
import { bind, bytesTexture, Program, type GL } from "./kit";
import { block, DUSTY } from "./milky";
import { DOT, LAW, common, type Exposure, type PointView } from "./points";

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

/** From where an eye looks that sees down to `limit`; what is picked for it stays right until it has moved by `slack`. */
type Asked = { readonly eye: Vec3; readonly limit: number; readonly slack: number };
/** A cube's place in the buffers, and which of its stars were to be seen when it was last sifted: so many from the front, and so many in its part of the list. */
type Slot = { readonly slot: number; readonly tile: Tile; sure: number; more: number; when: Asked | null };
/** How many magnitudes fainter than asked we pick, so that a small change of the exposure changes nothing. */
const SPARE = 0.25;

export class Crowd {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly heat: WebGLTexture;
  private readonly rows: WebGLBuffer;
  private readonly dims: WebGLBuffer;
  private readonly none: WebGLTexture;
  private vao: WebGLVertexArrayObject | null = null;
  private readonly slots = new Map<string, Slot>();
  private readonly free: number[];
  private dust: WebGLTexture | null = null;
  /** Numbers of stars, on the card in equal parts, one for each cube. */
  private readonly numbers: WebGLBuffer;
  private readonly found = new Uint32Array(TILES.most);
  private asked: Asked | null = null;
  /** The cube the next picture starts to sift with. */
  private turn = 0;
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
    this.numbers = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.numbers);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, room * TILES.most * 4, gl.DYNAMIC_DRAW);
    this.free = Array.from({ length: room }, (_, i) => room - 1 - i);
  }

  /** The measured dust on the card. It dims nothing in a cube before `dim` has said how much of it lies before the Sun. */
  setDust(texture: WebGLTexture): void {
    this.dust = texture;
  }
  dim(key: string, dims: Uint8Array): void {
    const s = this.slots.get(key);
    if (s === undefined) return;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.dims);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, s.slot * TILES.most, dims);
  }

  add(tile: Tile): void {
    const { gl } = this;
    const slot = this.free.pop();
    if (slot === undefined) return; // cannot happen while the shelf has as many places as we do
    gl.bindBuffer(gl.ARRAY_BUFFER, this.rows);
    gl.bufferSubData(gl.ARRAY_BUFFER, slot * TILES.most * TILES.bytes, tile.bytes);
    const s: Slot = { slot, tile, sure: 0, more: 0, when: null };
    this.slots.set(tile.node.key, s);
    if (tile.dims !== null) this.dim(tile.node.key, tile.dims);
    if (this.asked === null) return;
    this.bindAll();
    this.pick(s, this.asked);
    gl.bindVertexArray(null);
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
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.numbers); // the array object remembers it
  }

  /**
   * Picks out anew the stars of those cubes whose pick is getting old, for `ms` milliseconds at most, and goes on with the rest
   * in the next picture. All 300 at once take 10 ms, which is a jolt in every third picture of a flight. A cube is taken in
   * hand when half its slack is used up, so that it is seldom late; those round the eye come first and are never late, since
   * near stars are the ones whose absence would show. True when some are late.
   */
  sift(eye: Vec3, limit: number, slack: number, ms: number): boolean {
    const now = (this.asked = { eye: [...eye], limit, slack });
    const age = ({ when }: Slot): number =>
      when === null ? Infinity : Math.max(Math.hypot(eye[0] - when.eye[0], eye[1] - when.eye[1], eye[2] - when.eye[2]) / Math.min(when.slack, slack), Math.abs(limit - when.limit) / SPARE);
    this.bindAll();
    const until = performance.now() + ms;
    const all = [...this.slots.values()];
    for (const s of all) if (gapTo(s.tile.node, eye) === 0 && age(s) > 0.5) this.pick(s, now);
    let late = false;
    let next = -1;
    for (let k = 0; k < all.length; k++) {
      const i = (this.turn + k) % all.length;
      const old = age(all[i]);
      if (old <= 0.5) continue;
      if (performance.now() < until) this.pick(all[i], now);
      else {
        if (next < 0) next = i;
        late ||= old > 1;
      }
    }
    if (next >= 0) this.turn = next;
    this.gl.bindVertexArray(null);
    return late;
  }
  private pick(s: Slot, asked: Asked): void {
    const { gl, found } = this;
    Object.assign(s, s.tile.sift(asked.eye, asked.limit + SPARE, asked.slack, found, s.slot * TILES.most), { when: asked });
    if (s.more > 0) gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 4 * s.slot * TILES.most, found.subarray(0, s.more));
  }

  /** Draws those that `sift` picked. `skip` is a star that is drawn as a ball instead. */
  draw(v: PointView, e: Exposure, skip: { readonly key: string; readonly row: number } | null): void {
    const { gl } = this;
    this.drawn = 0;
    if (this.slots.size === 0 || e.gain <= 0) return;
    // At the Sun the two sums of dust are the same, so near it nothing is added up: ten looks into the dust for each star saved.
    const from = Math.hypot(...v.look.eye);
    const away = Math.max(0, Math.min(1, (from - 2) / 8));
    const hidden = skip === null ? undefined : this.slots.get(skip.key);
    this.program.use({
      ...common(v, e), uHeat: bind(gl, 0, this.heat), uKnown: 1, uDusty: this.dust === null ? 0 : away, uSkip: hidden === undefined ? -1 : hidden.slot * TILES.most + skip!.row,
      uDust: bind(gl, 1, this.dust ?? this.none, gl.TEXTURE_3D),
    });
    this.bindAll();
    for (const { slot, tile, sure, more } of this.slots.values()) {
      if (sure + more === 0 || !inSight(tile.node.middle, tile.node.half, v)) continue;
      if (sure > 0) gl.drawArrays(gl.POINTS, slot * TILES.most, sure);
      if (more > 0) gl.drawElements(gl.POINTS, more, gl.UNSIGNED_INT, 4 * slot * TILES.most);
      this.drawn += sure + more;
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
