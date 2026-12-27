// Study tier: SUPPORTING
//
// Sharp ground close up: the pieces of a big map that are in view, fetched as you come near.
//
// Approach and trade-offs:
//   The whole Earth at 2.4 km a pixel would be half a gigabyte on the graphics card. Near the
//   ground only a few pieces are in view, so the card holds a fixed number of them (12 on a big
//   screen, 6 on a phone) as the pages of one texture, and a little index says which page holds
//   which piece. When a new piece is needed, the one unseen for longest gives up its page.
//   A piece fades in over a third of a second on top of the whole-world map, so nothing pops.
//   Each piece has a rim of its neighbours; that is enough for three halvings, and farther away
//   than that the whole-world map is sharp enough anyway.
//   The smaller copies are made by the browser away from the drawing thread. Asking the card to
//   make them would redo all twelve pages for each new one, which is a visible hitch.
import { stamped } from "../../data/stamp";
import { bind, type GL } from "./kit";

export const TILE_PIXELS = 1024;
export const RIM_PIXELS = 8;
export const INNER = TILE_PIXELS - 2 * RIM_PIXELS;
const HALVINGS = 3;

export type TileSet = {
  readonly map: string;
  readonly across: number;
  /** A second map in one grey channel: clouds (one plane), or slopes east and north (two). */
  readonly extra?: { readonly map: string; readonly planes: 1 | 2 };
};
type Page = { key: string; seen: number; fade: number; ready: boolean };

export class Tiles {
  private readonly gl: GL;
  private readonly pages: Page[];
  private colour: WebGLTexture | null = null;
  private grey: WebGLTexture | null = null;
  readonly index: WebGLTexture;
  private set: TileSet | null = null;
  private busy = 0;
  private clock = 0;
  onReady: () => void = () => undefined;

  constructor(gl: GL, pages: number) {
    this.gl = gl;
    this.pages = Array.from({ length: pages }, () => ({ key: "", seen: 0, fade: 0, ready: false }));
    this.index = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.index);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 16, 8);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }

  private array(format: number, layers: number): WebGLTexture {
    const { gl } = this;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, HALVINGS + 1, format, TILE_PIXELS, TILE_PIXELS, layers);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const more = gl.getExtension("EXT_texture_filter_anisotropic");
    if (more !== null) gl.texParameterf(gl.TEXTURE_2D_ARRAY, more.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  }

  /** Says which world's pieces are wanted now, most wanted first (column and row in its grid). */
  want(set: TileSet, wanted: readonly (readonly [number, number])[]): void {
    if (set !== this.set) {
      this.set = set;
      for (const p of this.pages) Object.assign(p, { key: "", seen: 0, fade: 0, ready: false });
      this.colour ??= this.array(this.gl.RGBA8, this.pages.length);
      this.grey ??= this.array(this.gl.R8, this.pages.length * 2);
    }
    this.clock++;
    for (const [i, j] of wanted.slice(0, this.pages.length)) {
      const key = `${i}_${j}`;
      const have = this.pages.find((p) => p.key === key);
      if (have !== undefined) {
        have.seen = this.clock;
        continue;
      }
      if (this.busy >= 3) continue; // a phone's line is thin: finish some before asking for more
      const oldest = this.pages.reduce((a, b) => (b.seen < a.seen ? b : a));
      if (oldest.seen === this.clock || (oldest.key !== "" && !oldest.ready)) continue;
      Object.assign(oldest, { key, seen: this.clock, fade: 0, ready: false });
      void this.bring(set, oldest, key);
    }
  }

  private async bring(set: TileSet, page: Page, key: string): Promise<void> {
    this.busy++;
    const mine = (): boolean => this.set === set && page.key === key;
    try {
      const layer = this.pages.indexOf(page);
      const planes = set.extra?.planes ?? 1;
      const [colour, ...grey] = await Promise.all([
        piece(`${set.map}/${key}`, 0),
        ...(set.extra === undefined ? [] : Array.from({ length: planes }, (_, k) => piece(`${set.extra!.map}/${key}`, k))),
      ]);
      const all = [colour, ...grey];
      if (mine()) {
        this.put(this.colour!, layer, colour, this.gl.RGBA);
        grey.forEach((g, k) => this.put(this.grey!, layer * planes + k, g, this.gl.RED));
        page.ready = true;
        this.onReady();
      }
      all.flat().forEach((b) => b.close());
    } catch {
      if (mine()) page.key = ""; // a lost piece leaves the whole-world map showing, and may be asked for again
    } finally {
      this.busy--;
    }
  }

  private put(texture: WebGLTexture, layer: number, copies: readonly ImageBitmap[], format: number): void {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    copies.forEach((b, level) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, layer, b.width, b.height, 1, format, gl.UNSIGNED_BYTE, b));
  }

  /** Moves the fades on and writes the index. True while something is still fading. */
  advance(seconds: number): boolean {
    let alive = false;
    const cells = new Uint8Array(16 * 8 * 4);
    this.pages.forEach((p, layer) => {
      if (!p.ready) return;
      if (p.fade < 1) {
        p.fade = Math.min(1, p.fade + seconds / 0.35);
        alive = true;
      }
      const [i, j] = p.key.split("_").map(Number);
      cells.set([layer, 0, 0, Math.round(p.fade * 255)], (j * 16 + i) * 4);
    });
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.index);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 16, 8, gl.RGBA, gl.UNSIGNED_BYTE, cells);
    return alive;
  }

  uniforms(set: TileSet | null, unit: number) {
    const on = set !== null && set === this.set && this.pages.some((p) => p.ready);
    const { gl } = this;
    return {
      uIndex: bind(gl, unit, this.index),
      // why always bound: a card may refuse to draw with an empty array texture, used or not
      uTiles: bind(gl, unit + 1, (this.colour ??= this.array(gl.RGBA8, this.pages.length)), gl.TEXTURE_2D_ARRAY),
      uExtra: bind(gl, unit + 2, (this.grey ??= this.array(gl.R8, this.pages.length * 2)), gl.TEXTURE_2D_ARRAY),
      uGrid: on ? [set.across, set.across / 2] : [0, 0],
      uPlanes: set?.extra?.planes ?? 1,
    };
  }
}

/** One square of a tile file, with its smaller copies. */
async function piece(path: string, square: number): Promise<ImageBitmap[]> {
  if (!/^[a-z_]+\/\d{1,2}_\d$/.test(path)) throw new Error("not one of our tiles");
  const res = await fetch(stamped(`/data/pictures/tiles/${path}.webp`), { credentials: "same-origin", redirect: "error" });
  if (!res.ok) throw new Error(`${path}: the server answered ${res.status}`);
  const blob = await res.blob();
  return Promise.all(Array.from({ length: HALVINGS + 1 }, (_, level) =>
    createImageBitmap(blob, 0, square * TILE_PIXELS, TILE_PIXELS, TILE_PIXELS, {
      colorSpaceConversion: "none", premultiplyAlpha: "none", resizeWidth: TILE_PIXELS >> level, resizeHeight: TILE_PIXELS >> level, resizeQuality: "medium",
    })));
}
