// Study tier: SUPPORTING
//
// Decides which galaxies, star clusters and black holes are near enough to deserve a model, and
// draws those. Everything smaller stays a picture or a point, as before.
//
// Approach and trade-offs:
//   Size on the screen is the only rule, so nothing depends on what was clicked: fly past a galaxy
//   and it becomes solid as well. A model fades in between 26 and 60 pixels while the picture of the
//   same thing fades out, which hides the change. At most three galaxies and two clusters are built at
//   once; more would never be that large together, but for a crowd that hardly differs from pictures.
//   Places come in relative to the eye from the pilot, which can say them exactly. The difference
//   of two places in the universe is good to about a light hour at the Virgo cluster, and the
//   black hole there is not much larger than that.
import { writeStarColour } from "../../data/derive";
import { basisFor, cross, dot, scaled, unit, type Look } from "../camera";
import { length, type Vec3 } from "../frame";
import { Galaxies, type GalaxyShot } from "../gl/galaxy";
import { FAMOUS } from "../gl/discs";
import { HOLE_REACH, Holes } from "../gl/hole";
import { plainTexture, type GL, type Target } from "../gl/kit";
import { Patient } from "../gl/patient";
import type { PointLayers, PointView } from "../gl/points";
import { chance } from "../worlds";
import { family } from "./population";
import { galaxyRecipe, guessType, holeRadiusLy, type GalaxyRecipe } from "./recipe";

const SHAPE_BYTES = 5;
/** For a galaxy whose size nobody has listed: a common one. */
export const USUAL_RADIUS = 30_000;
const [FAINT, FULL] = [26, 60];
const fade = (x: number, a: number, b: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The shapes with every gap filled by a fair guess, so that no galaxy is left undrawn. `slim` says how squashed one looks. */
export function fillGaps(shapes: Int8Array, slim: (index: number, axis: Vec3) => number): Int8Array {
  const out = shapes.slice();
  for (let i = 0; i < out.length / SHAPE_BYTES; i++) {
    const at = i * SHAPE_BYTES;
    const dice = (n: number) => chance(`g${i}`, n);
    if (out[at + 3] <= 0) {
      out[at + 3] = Math.round(20 * Math.log10(USUAL_RADIUS / 100));
      const z = 2 * dice(11) - 1;
      const [s, a] = [Math.sqrt(1 - z * z), 2 * Math.PI * dice(12)];
      out.set([s * Math.cos(a), s * Math.sin(a), z].map((x) => Math.round(x * 127)), at);
    }
    if (out[at + 4] <= 0) {
      const [kind, stage] = guessType(dice, slim(i, unit([out[at], out[at + 1], out[at + 2]])));
      out[at + 4] = 10 * kind + stage;
    }
  }
  return out;
}

/**
 * How far the eye closes in the glare of a galaxy's middle: 1 from outside, less the deeper in. Set
 * from the light along a line that misses the middle by a third of the distance, which is about what
 * fills the view. The numbers are those of the ball and the disc in gl/galaxy.ts.
 */
export function squint(r: GalaxyRecipe, reach: number): number {
  const miss = reach * 0.35;
  let light = r.form === "round" ? 0 : 0.3 * (1 - 0.6 * r.bulge) * Math.exp(-miss / 0.3) * 1.6;
  const strength = r.form === "round" ? 0.42 : 0.62 * r.bulge;
  for (let i = 0, a = r.bulgeWide, share = 0.62; i < 8; i++, a *= 0.32, share *= r.core) light += strength * share * a * a * (4 / 3) / (miss * miss + a * a) ** 2;
  // Deep inside, the glow gives way to the single stars that it is made of.
  return Math.min(1, (0.08 + 0.32 * fade(reach, 0, 0.6)) / light);
}

export type GalaxyModel = { readonly index: number; readonly at: Vec3; readonly radiusLy: number; readonly axis: Vec3; readonly recipe: GalaxyRecipe; readonly seed: number; /** Place in the list of famous photographs, or -1. */ readonly own: number };
export type Cluster = { readonly id: string; readonly at: Vec3; readonly halfLy: number; readonly years: number; readonly count: number; /** Invent no star with more light than this, in Suns: our list of real ones would have it. */ readonly most: number };
export type Hole = { readonly at: Vec3; readonly suns: number; readonly fed: number; readonly axis: Vec3; readonly seed: number };
/** Where the eye is, seen from a place: exact even when both are far from home. */
export type EyeFrom = (at: Vec3) => Vec3;
export type Hero = { readonly model: GalaxyModel; readonly share: number };

export class Show {
  heroes: readonly Hero[] = [];
  private clusters: readonly Cluster[] = [];
  private readonly gl: GL;
  private readonly galaxies: Galaxies;
  private readonly holes: Holes;
  private readonly slow: Patient;
  private readonly slowHole: Patient;
  private readonly points: PointLayers;
  private readonly small: boolean;
  private readonly blank: WebGLTexture;
  private readonly models = new Map<number, GalaxyModel>();

  constructor(gl: GL, noise: WebGLTexture, points: PointLayers, small: boolean) {
    this.gl = gl;
    this.points = points;
    this.small = small;
    this.blank = plainTexture(gl, [0, 0, 0, 255]);
    this.galaxies = new Galaxies(gl, noise);
    this.holes = new Holes(gl, noise);
    this.slow = new Patient(gl);
    this.slowHole = new Patient(gl);
  }

  /** True while holding still makes the picture better. */
  get busy(): boolean {
    return this.slow.busy || this.slowHole.busy;
  }

  model(index: number, at: Vec3, shapes: Int8Array, name: string | null, own: number): GalaxyModel {
    let m = this.models.get(index);
    if (m === undefined) {
      const s = index * SHAPE_BYTES;
      const radiusLy = 100 * 10 ** (shapes[s + 3] / 20);
      const code = shapes[s + 4];
      m = {
        index, at, radiusLy, axis: unit([shapes[s], shapes[s + 1], shapes[s + 2]]), own, seed: chance(`g${index}`, 20),
        recipe: galaxyRecipe(Math.floor(code / 10), code % 10, radiusLy, name, (n) => chance(`g${index}`, n)),
      };
      this.models.set(index, m);
    }
    return m;
  }

  /** `perRadian` is how many pixels of the page one radian covers. */
  choose(models: readonly GalaxyModel[], clusters: readonly Cluster[], from: EyeFrom, perRadian: number): void {
    this.heroes = models.map((model) => ({ model, share: fade((model.radiusLy / length(from(model.at))) * perRadian, FAINT, FULL) })).filter((h) => h.share > 0).slice(0, 3);
    this.clusters = clusters.slice(0, 2);
  }

  /** Light first, then stars. `reach` is what the exposure is set for. */
  drawGalaxies(v: PointView, into: Target, from: EyeFrom, reach: number, pixelAngle: number, famous: WebGLTexture | null, north: Vec3): void {
    if (this.heroes.length === 0) return this.slow.rest();
    const { gl, small } = this;
    const shots = this.heroes.map((h) => this.shotOf(h, v, from(h.model.at), reach, pixelAngle, famous !== null, north));
    const key = JSON.stringify([shots, into.width, into.height]);
    this.slow.draw(into, key, small ? 0.3 : 0.5, small ? 0.75 : 1, (sample, w, h) => {
      for (const s of shots) {
        this.scissor(s.from, 1.5, s, v, w, h);
        this.galaxies.paint(s, famous ?? this.blank, sample, w, h);
      }
      gl.disable(gl.SCISSOR_TEST);
    });
    for (const s of shots) this.galaxies.drawStars(s, reach / s.radiusLy);
  }

  private shotOf({ model: m, share }: Hero, v: PointView, eye: Vec3, reach: number, pixelAngle: number, pictured: boolean, north: Vec3): GalaxyShot {
    const [x, y, z] = basisFor(m.axis);
    const own = (a: Vec3): Vec3 => [dot(a, x), dot(a, y), dot(a, z)];
    const { look } = v;
    const dir = unit(m.at);
    const up = unit([north[0] - dir[0] * dot(north, dir), north[1] - dir[1] * dot(north, dir), north[2] - dir[2] * dot(north, dir)]);
    return {
      recipe: m.recipe, seed: m.seed, radiusLy: m.radiusLy, from: scaled(own(eye), 1 / m.radiusLy), right: own(look.right), up: own(look.up), ahead: own(look.ahead),
      focal: v.focal, shift: v.shift, pixelAngle, pixel: v.pixel,
      share: share * squint(m.recipe, reach / m.radiusLy), starShare: share,
      own: m.own < 0 || !pictured ? null : { index: m.own, wide: (length(m.at) * Math.tan((FAMOUS[m.own][1] * Math.PI) / 180)) / m.radiusLy, east: own(unit(cross(north, dir))), north: own(up), tilt: Math.max(0.12, Math.abs(dot(m.axis, dir))) },
    };
  }

  /** Works only on the part of the picture that a ball round this can touch. */
  private scissor(from: Vec3, radius: number, s: { right: Vec3; up: Vec3; ahead: Vec3 }, v: PointView, w: number, h: number): void {
    const { gl } = this;
    const c = scaled(from, -1);
    const [x, y, z] = [dot(c, s.right), dot(c, s.up), dot(c, s.ahead)];
    if (z < radius * 1.6) return gl.disable(gl.SCISSOR_TEST);
    const r = (radius / Math.sqrt(z * z - radius * radius)) * 1.6;
    const across = (at: number, focal: number, shift: number, size: number): [number, number] => {
      const mid = ((at / z) * focal + shift) * 0.5 + 0.5;
      const lo = Math.max(0, Math.floor((mid - r * focal * 0.5) * size));
      return [lo, Math.max(0, Math.min(size, Math.ceil((mid + r * focal * 0.5) * size)) - lo)];
    };
    const [[x0, wide], [y0, tall]] = [across(x, v.focal[0], v.shift[0], w), across(y, v.focal[1], v.shift[1], h)];
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, y0, wide, tall);
  }

  /** The star clusters near enough to come apart into stars. */
  drawClusters(v: PointView, from: EyeFrom, reach: number): void {
    for (const c of this.clusters) {
      if (!this.points.hasFamily(c.id)) {
        const stars = family({ halfLy: c.halfLy, years: c.years, count: this.small ? Math.ceil(c.count / 2) : c.count, seed: Math.floor(chance(c.id, 1) * 2 ** 31), lightest: c.years > 5e9 ? 0.55 : 0.3 }).filter((s) => s.light < c.most);
        const colour = new Uint8Array(stars.length * 4);
        stars.forEach((s, i) => writeStarColour(colour, i * 4, s.kelvin));
        // Light is counted in that of the 60th brightest star, so old faint clusters and young bright ones both show.
        const bright = stars.map((s) => s.light).sort((a, b) => b - a)[Math.min(59, Math.floor(stars.length / 8))] ?? 1;
        this.points.setFamily(c.id, new Float32Array(stars.flatMap((s) => s.at)), colour, new Float32Array(stars.map((s) => s.light / bright)));
      }
      const eye = from(c.at);
      this.points.drawFamily(c.id, { ...v, look: { ...v.look, eye } }, { reach, gain: 0.9 * Math.min(1, (c.halfLy * 14) / reach) ** 2, most: 6 });
    }
  }

  /** The star beside a sleeping black hole, as the bright point it is until you come near its surface. `eye` is seen from the star. */
  drawBeside(id: string, kelvin: number, v: PointView, eye: Vec3, reach: number): void {
    if (!this.points.hasFamily(id)) {
      const colour = new Uint8Array(4);
      writeStarColour(colour, 0, kelvin);
      this.points.setFamily(id, new Float32Array(3), colour, new Float32Array([1]));
    }
    this.points.drawFamily(id, { ...v, look: { ...v.look, eye } }, { reach, gain: 6, most: 12 });
  }

  /** The black hole, if we are near enough for it to be more than a point. */
  drawHole(hole: Hole | null, v: PointView, into: Target, from: EyeFrom, pixelAngle: number, time: number): void {
    const wide = hole === null ? 0 : holeRadiusLy(hole.suns);
    const eye = hole === null ? null : from(hole.at);
    if (hole === null || eye === null || (wide * HOLE_REACH) / length(eye) / pixelAngle < 3) return this.slowHole.rest();
    const [x, y, z] = basisFor(hole.axis);
    const own = (a: Vec3): Vec3 => [dot(a, x), dot(a, y), dot(a, z)];
    const look: Look = v.look;
    const h = {
      from: scaled(own(eye), 1 / wide), right: own(look.right), up: own(look.up), ahead: own(look.ahead), focal: v.focal, shift: v.shift, pixelAngle,
      fed: hole.fed, seed: hole.seed, share: fade((wide * HOLE_REACH) / length(eye) / pixelAngle, 3, 30),
    };
    this.slowHole.draw(into, JSON.stringify([h, time, into.width]), this.small ? 0.4 : 0.6, this.small ? 0.75 : 1, (sample, w, hh) => {
      this.scissor(h.from, HOLE_REACH, h, v, w, hh);
      this.holes.paint(h, time, sample, w, hh);
      this.gl.disable(this.gl.SCISSOR_TEST);
    });
  }
}
