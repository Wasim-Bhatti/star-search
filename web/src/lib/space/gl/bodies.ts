// Study tier: PLUMBING
//
// Sends a star or a world to the graphics card: which part of the screen it can touch, its
// geometry in its own axes, its pictures and its layers. How they look is in star.ts and world.ts.
import type { Look } from "../camera";
import type { Vec3 } from "../frame";
import { MAX_LAYERS } from "./ball";
import { bind, built, noiseBlock, plainTexture, Program, SCREEN_VERTEX, type GL } from "./kit";
import type { PointView } from "./points";
import { STAR } from "./star";
import { Tiles, type TileSet } from "./tiles";
import { LOOKS, WORLD, worldWith, type WorldLook } from "./world";

export type StarLook = { colour: Vec3; cells: number; boil: number; spots: number; dark: number; seed: number; corona: number; ragged: number; light: number;
  /** Hot stars alone: how much their skin stirs, how much gas they blow off, and how wide the disc of gas round one is, in its own radii. */ readonly hot?: number; readonly wind?: number; readonly disc?: number;
  readonly life?: StarLife; readonly spun?: SpunLook };
/** A star that bulges: its height over its width, and the colour and brightness of its poles and its waist. */
export type SpunLook = { readonly flat: number; readonly pole: Vec3; readonly waist: Vec3; readonly bright: readonly [pole: number, waist: number] };
/** What changes on a star: up to 14 patches (direction, radius), how dark they are, and a wave that has run round `beat` times. */
export type StarLife = { readonly spots: Float32Array | null; readonly stain: number; readonly wave: number; readonly beat: number };
export type Air = {
  /** How likely red, green and blue light is to be scattered on a straight way down (optical depth). */
  readonly depth: Vec3;
  /** The height over which it thins to a third, in radii. */
  readonly height: number;
  readonly colour: Vec3;
  /** 0 for clear gas; towards 1 for dust and haze, which send light mostly onwards. */
  readonly lobe: number;
};
export type WorldStyle = {
  readonly look: WorldLook; readonly colourA: Vec3; readonly colourB: Vec3; readonly air: Air | null; readonly bands: number; readonly seed: number; readonly rings: boolean;
  /** Height over width. */
  readonly flat: number;
  /** How light comes back from its edge; see world.ts. */
  readonly limb: number;
  /** The slope at the end of its relief map's scale; 0 without one. */
  readonly steep: number;
  /** How bright it is drawn, 1 for a photograph's own brightness. */
  readonly gain: number;
  /** For a world so hot that it shines: how hot it and its star are, in kelvin; [0, 0] for all others. */
  readonly heat: readonly [hottest: number, coldest: number, star: number, usual: number];
  /** For worlds nobody has seen (otherworlds.ts): how far the hottest place lies east of the one under the star, in radians; null for a world that turns. */
  readonly shift: number | null;
  readonly colourC: Vec3; readonly stir: number; readonly veil: number;
  /** Up to five: the way to its middle, and its size. */
  readonly storms: Float32Array | null;
  /** Dust that streams off it along its orbit: how long, below zero behind it, and how far its star is, both in its own radii. */
  readonly tail: readonly [number, number] | null;
};
export const PLAIN_STYLE: WorldStyle = { look: "ground", colourA: [0.2, 0.2, 0.2], colourB: [0.3, 0.3, 0.3], air: null, bands: 4, seed: 5, rings: false, flat: 1, limb: 0.6, steep: 0, gain: 1, heat: [0, 0, 0, 0], shift: null, colourC: [0.4, 0.4, 0.4], stir: 1, veil: 0, storms: null, tail: null };
export type Ball = { /** From the eye to the middle, in light years. */ from: Vec3; /** The widest radius. */ radiusLy: number; /** The ball's own x, y and z (pole) in space. */ axes: readonly [Vec3, Vec3, Vec3] };
export type Layer = { /** Outer radius, 1 at the surface. */ readonly to: number; readonly colour: Vec3; readonly glow: number; readonly flow: number };
/** A ball cut open: 0 shut, 1 wide. */
export type Cut = { readonly open: number; readonly lon: number; readonly layers: readonly Layer[]; readonly soft: number };
export type Pictures = Partial<Record<"map" | "relief" | "clouds" | "night" | "rings" | "field", WebGLTexture | null>> & { readonly tiles?: TileSet | null };
/** What stays the same for every ball in one picture. */
export type Shot = { readonly view: PointView; readonly pixelAngle: number; readonly width: number; readonly height: number; readonly time: number };

const inside = (cut: Cut | null): Record<string, number | Float32Array> => {
  if (cut === null || cut.open <= 0) return { uOpen: 0, uLayers: 0 };
  const shell = new Float32Array(MAX_LAYERS * 4);
  const matter = new Float32Array(MAX_LAYERS * 2);
  cut.layers.forEach((l, i) => {
    shell.set([...l.colour, l.to], i * 4);
    matter.set([l.glow, l.flow], i * 2);
  });
  return { uOpen: cut.open, uCutLon: cut.lon, uSoft: cut.soft, uLayers: cut.layers.length, uShell: shell, uMatter: matter };
};

const NO_SPOTS = new Float32Array(56);
/** How many storms a world can have. */
export const STORMS = 5;
const NO_STORMS = new Float32Array(STORMS * 4);
/** The hottest place of a world that keeps one side to its star: winds blow it on, the way the world turns. Zero for one that turns under its star. */
const hottest = (shift: number | null, sun: Vec3): Vec3 => (shift === null ? [0, 0, 0] : [sun[0] * Math.cos(shift) - sun[1] * Math.sin(shift), sun[0] * Math.sin(shift) + sun[1] * Math.cos(shift), sun[2]]);

export class Bodies {
  readonly gl: GL;
  private readonly star: Program;
  private readonly world: Program;
  /** The planets' shader with the faces of worlds nobody has seen, once one of them was asked for. */ private faces: Program | null = null;
  /** The dust that streams off some of them. It comes with the faces. */ private tail: Program | null = null;
  private asked = false;
  /** Called when something came that changes the picture. */ private readonly news: () => void;
  readonly noise: WebGLTexture;
  private readonly grey: WebGLTexture;
  private readonly black: WebGLTexture;
  private readonly even: WebGLTexture;
  readonly tiles: Tiles;

  constructor(gl: GL, noise: WebGLTexture, pages: number, news: () => void) {
    this.gl = gl;
    this.news = news;
    this.noise = noise ?? noiseBlock(gl);
    this.star = new Program(gl, SCREEN_VERTEX, STAR);
    this.world = new Program(gl, SCREEN_VERTEX, WORLD);
    this.grey = plainTexture(gl, [90, 90, 90, 255]);
    this.black = plainTexture(gl, [0, 0, 0, 255]);
    this.even = plainTexture(gl, [128, 128, 128, 255]);
    this.tiles = new Tiles(gl, pages);
  }

  /** Only the part of the screen a ball can touch is worked on. False when it is out of sight. */
  frame(s: Shot, b: Ball, reach: number): boolean {
    const { gl } = this;
    const { width, height } = s;
    const v = s.view;
    const L: Look = v.look;
    const [sx, sy, sz] = [L.right, L.up, L.ahead].map((a) => a[0] * b.from[0] + a[1] * b.from[1] + a[2] * b.from[2]);
    const r = b.radiusLy * reach;
    if (sz < -r) return false;
    let box: [number, number, number, number] = [0, 0, width, height];
    if (sz > r * 1.5) {
      const spread = r / Math.sqrt(Math.max(sz * sz - r * r, 1e-300));
      const [cx, cy] = [(((sx / sz) * v.focal[0] + v.shift[0]) * 0.5 + 0.5) * width, (((sy / sz) * v.focal[1] + v.shift[1]) * 0.5 + 0.5) * height];
      // 1.6: a ball off to the side is stretched by the flat screen.
      const [hx, hy] = [spread * v.focal[0] * 0.5 * width * 1.6 + 3, spread * v.focal[1] * 0.5 * height * 1.6 + 3];
      box = [Math.max(0, cx - hx), Math.max(0, cy - hy), Math.min(width, cx + hx), Math.min(height, cy + hy)];
      if (box[2] <= box[0] || box[3] <= box[1]) return false;
    }
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.floor(box[0]), Math.floor(box[1]), Math.ceil(box[2] - box[0]) + 1, Math.ceil(box[3] - box[1]) + 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }

  done(): void {
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
    this.gl.disable(this.gl.SCISSOR_TEST);
    this.gl.blendFunc(this.gl.ONE, this.gl.ONE);
  }

  common(s: Shot, b: Ball, flat: number) {
    // Into the ball's own axes here, in 64-bit numbers, so the card never sees a big one.
    const own = (a: Vec3): Vec3 => b.axes.map((x) => x[0] * a[0] + x[1] * a[1] + x[2] * a[2]) as unknown as Vec3;
    const k = 1 / b.radiusLy;
    return {
      own,
      values: {
        uRight: own(s.view.look.right), uUp: own(s.view.look.up), uAhead: own(s.view.look.ahead), uFocal: s.view.focal, uShift: s.view.shift, uPixelAngle: s.pixelAngle,
        uCentre: own([b.from[0] * k, b.from[1] * k, b.from[2] * k]), uFlat: flat, uClock: s.time, uNoise: bind(this.gl, 0, this.noise, this.gl.TEXTURE_3D),
      },
    };
  }

  drawStar(s: Shot, b: Ball, l: StarLook, field: WebGLTexture | null, ultra: boolean, cut: Cut | null): void {
    if (!this.frame(s, b, 15)) return;
    this.star.use({
      ...this.common(s, b, l.spun?.flat ?? 1).values, ...inside(cut), uPole: l.spun?.pole ?? l.colour, uWaist: l.spun?.waist ?? l.colour, uBright: l.spun?.bright ?? [1, 1], uField: bind(this.gl, 1, field ?? this.black), uHasField: field === null ? 0 : 1, uUltra: ultra && field !== null ? 1 : 0,
      uColour: l.colour, uCells: l.cells, uBoil: l.boil, uSpots: l.spots, uDark: l.dark, uTime: s.time, uSeed: l.seed, uCorona: l.corona, uRagged: l.ragged, uLight: l.light,
      uSpotAt: l.life?.spots ?? NO_SPOTS, uStain: l.life?.spots ? l.life.stain : 0, uWave: l.life?.wave ?? 0, uBeat: l.life?.beat ?? 0, uHot: l.hot ?? 0, uWind: l.wind ?? 0, uDisc: l.disc ?? 0,
    });
    this.done();
  }

  private bringFaces(): void {
    if (this.asked) return;
    this.asked = true;
    import("./otherworlds").then(async ({ OTHER_WORLDS, TAIL }) => {
      const faces = new Program(this.gl, SCREEN_VERTEX, worldWith(OTHER_WORLDS));
      this.tail = new Program(this.gl, SCREEN_VERTEX, TAIL);
      await built(this.gl);
      this.faces = faces;
      this.news();
    }).catch((e: unknown) => console.warn("the worlds of other stars stay plain balls", e));
  }

  /** `sun` is the direction to the world's star. */
  drawWorld(s: Shot, b: Ball, w: WorldStyle, p: Pictures, sun: Vec3, sunColour: Vec3, cloudy: number, cut: Cut | null): void {
    const { gl } = this;
    const { own, values } = this.common(s, b, w.flat);
    const dust = (): void => {
      if (w.tail === null || this.tail === null || !this.frame(s, b, Math.abs(w.tail[0]) * 4)) return;
      this.tail.use({ ...values, uTail: w.tail, uSun: own(sun), uSunColour: sunColour, uTime: s.time });
      this.done();
    };
    if (!this.frame(s, b, w.rings ? 2.4 : 1.02 + 14 * (w.air?.height ?? 0))) return dust();
    const look = LOOKS.indexOf(w.look), invented = look > LOOKS.indexOf("haze");
    if (invented) this.bringFaces();
    ((invented ? this.faces : null) ?? this.world).use({
      ...values, ...inside(cut), ...this.tiles.uniforms(p.tiles ?? null, 1),
      uMap: bind(gl, 4, p.map ?? this.grey), uRelief: bind(gl, 5, p.relief ?? this.even), uClouds: bind(gl, 6, p.clouds ?? this.black),
      uNight: bind(gl, 7, p.night ?? this.black), uRingMap: bind(gl, 8, p.rings ?? this.black),
      uLook: look, uSun: own(sun), uSunColour: sunColour, uColourA: w.colourA, uColourB: w.colourB,
      uAirDepth: w.air?.depth ?? [0, 0, 0], uAirColour: w.air?.colour ?? [0, 0, 0], uAirHeight: w.air?.height ?? 1, uAirLobe: w.air?.lobe ?? 0,
      uBands: w.bands, uSeed: w.seed, uTime: s.time, uAmbient: 0.0015 + 0.10 * (cut?.open ?? 0), uLight: w.gain, uRings: w.rings && p.rings ? 1 : 0,
      uLimb: w.limb, uHeat: w.heat, uHot: hottest(w.shift, own(sun)), uColourC: w.colourC, uStir: w.stir, uVeil: w.veil, uStorms: w.storms ?? NO_STORMS, uSteep: p.relief ? w.steep : 0, uCloudy: cloudy,
    });
    this.done();
    dust();
  }
}
