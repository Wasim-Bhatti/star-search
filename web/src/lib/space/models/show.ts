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
import type { GalaxyShot } from "../gl/galaxy";
import { FAMOUS, swell } from "../gl/discs";
import { fence } from "../gl/fence";
import { plainTexture, type GL, type Target } from "../gl/kit";
import type { PointLayers, PointView } from "../gl/points";
import { chance } from "../worlds";
import type { Face } from "./faces";
import { family } from "./population";
import { bentShare, dazzle, galaxyRecipe, guessType, HOLE_REACH, holeRadiusLy, type GalaxyRecipe } from "./recipe";
import type { Solid } from "./solid";

const SHAPE_BYTES = 5;
/** For a galaxy whose size nobody has listed: a common one. */
export const USUAL_RADIUS = 30_000;
/** But no wider than this from here, as a share of its distance: 2 minutes of arc from edge to edge. The lists of
 *  galaxies hold nearly all that look wider, so one near us without a listed size is a dwarf and not a giant nobody noticed. */
const UNNOTICED = Math.PI / 180 / 60;
const DWARF = 5_000;
const [FAINT, FULL] = [26, 60];
const fade = (x: number, a: number, b: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The shapes with every gap filled by a fair guess, so that no galaxy is left undrawn. `slim` says how squashed one looks, `off` how far it is. */
export function fillGaps(shapes: Int8Array, slim: (index: number, axis: Vec3) => number, off: (index: number) => number, first = 0): Int8Array {
  const out = shapes.slice();
  for (let i = 0; i < out.length / SHAPE_BYTES; i++) {
    const at = i * SHAPE_BYTES;
    const dice = (n: number) => chance(`g${first + i}`, n);
    if (out[at + 3] <= 0) {
      const wide = Math.max(150, Math.min(USUAL_RADIUS, off(i) * UNNOTICED));
      out[at + 3] = Math.round(20 * Math.log10(wide / 100));
      if (wide < DWARF && out[at + 4] <= 0) out[at + 4] = dice(13) < 0.5 ? 11 : 50; // old and round, or young and ragged, as dwarfs are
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
export type Hole = { readonly at: Vec3; readonly suns: number; readonly fed: number; /** It stands in a disc that reaches far beyond what gl/hole.ts draws. */ readonly wide?: boolean; readonly axis: Vec3; readonly seed: number };
/** Where the eye is, seen from a place: exact even when both are far from home. */
export type EyeFrom = (at: Vec3) => Vec3;
/** `radiusLy` is how wide it is drawn, which is more than it is from far off (swell). */
export type Hero = { readonly model: GalaxyModel; readonly share: number; readonly radiusLy: number };

export class Show {
  heroes: readonly Hero[] = [];
  private clusters: readonly Cluster[] = [];
  private readonly gl: GL;
  /** The renderers of galaxies and holes: a file of their own, fetched when the first is near. */
  private solid: Solid | null = null;
  private asked = false;
  /** Called when they have come, so that the picture is drawn again. */
  onReady: () => void = () => undefined;
  private readonly noise: WebGLTexture;
  private readonly points: PointLayers;
  private readonly small: boolean;
  private readonly blank: WebGLTexture;
  private readonly models = new Map<number, GalaxyModel>();

  constructor(gl: GL, noise: WebGLTexture, points: PointLayers, small: boolean) {
    this.gl = gl;
    this.points = points;
    this.small = small;
    this.blank = plainTexture(gl, [0, 0, 0, 255]);
    this.noise = noise;
  }

  /** Fetches the renderers. Until they are here a galaxy stays the picture it was. */
  fetch(): void {
    if (this.asked) return;
    this.asked = true;
    import("./solid").then(({ makeSolid }) => {
      this.solid = makeSolid(this.gl, this.noise);
      this.onReady();
    }, (e: unknown) => {
      this.asked = false; // a lost connection can be tried again
      console.warn("the models are not here", e);
    });
  }

  /** True while holding still makes the picture better. */
  get busy(): boolean {
    return this.solid !== null && (this.solid.slow.busy || this.solid.slowHole.busy);
  }

  model(index: number, at: Vec3, shapes: Int8Array, name: string | null, own: number, face: Face): GalaxyModel {
    let m = this.models.get(index);
    if (m === undefined) {
      const s = index * SHAPE_BYTES;
      const radiusLy = 100 * 10 ** (shapes[s + 3] / 20);
      const code = shapes[s + 4];
      m = {
        index, at, radiusLy, axis: unit([shapes[s], shapes[s + 1], shapes[s + 2]]), own, seed: chance(`g${index}`, 20),
        recipe: galaxyRecipe(Math.floor(code / 10), code % 10, radiusLy, name, (n) => chance(`g${index}`, n), face),
      };
      this.models.set(index, m);
    }
    return m;
  }

  /** `perRadian` is how many pixels of the page one radian covers, `away` how far what we look at is. */
  choose(models: readonly GalaxyModel[], clusters: readonly Cluster[], from: EyeFrom, perRadian: number, away: number): void {
    if (models.length > 0) this.fetch();
    this.heroes = this.solid === null ? [] : models.map((model) => {
      const far = length(from(model.at));
      const radiusLy = model.radiusLy * swell(Math.min(far, away));
      return { model, radiusLy, share: fade((radiusLy / far) * perRadian, FAINT, FULL) };
    }).filter((h) => h.share > 0).slice(0, 3);
    this.clusters = clusters.slice(0, 2);
  }

  /** Light first, then stars. `reach` is what the exposure is set for. */
  drawGalaxies(v: PointView, into: Target, from: EyeFrom, reach: number, pixelAngle: number, famous: WebGLTexture | null, north: Vec3): void {
    const { gl, small, solid } = this;
    if (solid === null) return;
    if (this.heroes.length === 0) return solid.slow.rest();
    const shots = this.heroes.map((h) => this.shotOf(h, v, from(h.model.at), reach, pixelAngle, famous !== null, north));
    // How far the eye may move before what it saw has shifted: a share of the way to the galaxy, or inside one of the way to its nearest gas.
    const near = Math.min(...this.heroes.map((h, i) => h.radiusLy * Math.max(0.02, length(shots[i].from) - 0.9)));
    // Beside the black hole in its heart a galaxy is an even glow all round, and a few pixels say all there is to say.
    const deep = reach < 0.004 * this.heroes[0].radiusLy;
    solid.slow.draw(into, v, this.heroes.map((h) => h.model.index).join(), small ? 0.75 : 1, deep ? 0.18 : small ? 0.4 : 0.5, near, 1, (nudge, shake, w, h) => {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (const s of shots) {
        fence(gl, s.from, 1.5, s, v, w, h);
        solid.galaxies.paint(s, famous ?? this.blank, nudge, shake);
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
    });
    for (const s of shots) solid.galaxies.drawStars(s, reach / s.radiusLy);
  }

  private shotOf({ model: m, share, radiusLy }: Hero, v: PointView, eye: Vec3, reach: number, pixelAngle: number, pictured: boolean, north: Vec3): GalaxyShot {
    const [x, y, z] = basisFor(m.axis);
    const own = (a: Vec3): Vec3 => [dot(a, x), dot(a, y), dot(a, z)];
    const { look } = v;
    const dir = unit(m.at);
    // A dwarf is a ghost beside a big galaxy. The eye gets used to its light only when nothing else fills the view.
    const pale = m.recipe.pale + (1 - m.recipe.pale) * fade(-reach / radiusLy, -6, -3.2);
    const up = unit([north[0] - dir[0] * dot(north, dir), north[1] - dir[1] * dot(north, dir), north[2] - dir[2] * dot(north, dir)]);
    return {
      recipe: m.recipe, seed: m.seed, radiusLy, from: scaled(own(eye), 1 / radiusLy), right: own(look.right), up: own(look.up), ahead: own(look.ahead),
      focal: v.focal, shift: v.shift, pixelAngle, pixel: v.pixel,
      share: share * pale * squint(m.recipe, reach / radiusLy), starShare: share * pale,
      own: m.own < 0 || !pictured ? null : { index: m.own, wide: (length(m.at) * Math.tan((FAMOUS[m.own][1] * Math.PI) / 180)) / m.radiusLy, east: own(unit(cross(north, dir))), north: own(up), tilt: Math.max(0.12, Math.abs(dot(m.axis, dir))) },
    };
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
  drawHole(hole: Hole | null, v: PointView, into: Target, from: EyeFrom, pixelAngle: number, time: number, sky: { readonly picture: WebGLTexture; readonly share: number }): void {
    const wide = hole === null ? 0 : holeRadiusLy(hole.suns);
    const eye = hole === null ? null : from(hole.at);
    if (hole === null || eye === null || (wide * HOLE_REACH) / length(eye) / pixelAngle < 3) return this.solid?.slowHole.rest();
    const { solid } = this;
    if (solid === null) return this.fetch();
    const [x, y, z] = basisFor(hole.axis);
    const own = (a: Vec3): Vec3 => [dot(a, x), dot(a, y), dot(a, z)];
    const look: Look = v.look;
    const h = {
      from: scaled(own(eye), 1 / wide), right: own(look.right), up: own(look.up), ahead: own(look.ahead), focal: v.focal, shift: v.shift, pixelAngle,
      fed: hole.fed, out: hole.wide ? 1e9 : 17, dazzle: hole.wide ? dazzle(length(eye) / wide) : 0, seed: hole.seed, share: bentShare((wide * HOLE_REACH) / length(eye) / pixelAngle),
      own: [...x, ...y, ...z], sky: sky.share,
    };
    solid.slowHole.draw(into, JSON.stringify([h, time, into.width]), this.small ? 0.4 : 0.6, this.small ? 0.75 : 1, (sample, w, hh) => {
      fence(this.gl, h.from, HOLE_REACH, h, v, w, hh);
      solid.holes.paint(h, sky.picture, time, sample, w, hh);
      this.gl.disable(this.gl.SCISSOR_TEST);
    });
  }
}
