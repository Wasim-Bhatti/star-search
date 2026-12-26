// Study tier: SUPPORTING
//
// Decides which galaxies, star clusters and black holes are near enough to deserve a model, and
// draws those. Everything smaller stays a picture or a point, as before.
//
// Approach and trade-offs:
//   Size on the screen is the only rule, so nothing depends on what was clicked: fly past a galaxy
//   and it becomes solid as well. A model fades in between 26 and 60 pixels while the picture of the
//   same thing fades out, which hides the change. At most three galaxies and two clusters are built at
//   once. In a crowd more than three can be large, so a model also comes and goes by the clock, in a third of a second:
//   which ones have a model is looked at a few times a second, but how large and how strong each is, in every picture.
//   Places come in relative to the eye from the pilot, which can say them exactly. The difference
//   of two places in the universe is good to about a light hour at the Virgo cluster, and the
//   black hole there is not much larger than that.
import { writeStarColour } from "../../data/derive";
import { basisFor, cross, dot, scaled, unit, type Look } from "../camera";
import { length, type Vec3 } from "../frame";
import type { GalaxyShot } from "../gl/galaxy";
import { FAMOUS, drawnWidth } from "../gl/discs";
import { fence } from "../gl/fence";
import { built, plainTexture, type GL, type Target } from "../gl/kit";
import type { PointLayers, PointView } from "../gl/points";
import { chance } from "../worlds";
import type { Face } from "./faces";
import { family } from "./population";
import { bentShare, dazzle, discHeat, galaxyRecipe, HOLE_REACH, holeRadiusLy, type GalaxyRecipe } from "./recipe";
import type { Solid } from "./solid";

const [FAINT, FULL] = [26, 60];
const fade = (x: number, a: number, b: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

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

/** How many times the light of all its stars a quasar sends, by its own light in Suns. A disc of 50,000 light years' radius has about 25 billion Suns of starlight, which grows as the square of size. */
export const outshines = (suns: number, radiusLy: number): number => suns / (2.5e10 * (radiusLy / 50_000) ** 2);
/** How bright such a middle is drawn, and how much is left of the galaxy round it: the eye closes before the one, so the other grows faint, but never so faint that nobody sees it. The eye works on ratios, as for all points (gl/points.ts). */
export const heartOf = (times: number): { readonly light: number; readonly round: number } => ({ light: times > 0 ? Math.min(9, 1.6 * times ** 0.42) : 0, round: Math.max(0.1, Math.max(1, times) ** -0.75) });

export type GalaxyModel = { readonly index: number; readonly at: Vec3; readonly radiusLy: number; readonly axis: Vec3; readonly recipe: GalaxyRecipe; readonly seed: number; /** Place in the list of famous photographs, or -1. */ readonly own: number; /** How many times the light of all its stars its middle sends: 0 but for quasars. */ readonly heart: number };
export type Cluster = { readonly id: string; readonly at: Vec3; readonly halfLy: number; readonly years: number; readonly count: number; /** Invent no star with more light than this, in Suns: our list of real ones would have it. */ readonly most: number };
export type Hole = { readonly at: Vec3; readonly suns: number; readonly fed: number; /** It stands in a disc that reaches far beyond what gl/hole.ts draws. */ readonly wide?: boolean; readonly axis: Vec3; readonly seed: number };
/** Where the eye is, seen from a place: exact even when both are far from home. */
export type EyeFrom = (at: Vec3) => Vec3;
/** `radiusLy` is how wide it is drawn, which is more than it is from far off (drawnWidth). `grown` is how far it has faded in, by the clock. */
export type Hero = { readonly model: GalaxyModel; readonly share: number; readonly radiusLy: number; readonly grown: number };
/** At most so many galaxies as models, and how many seconds one takes to come or go. */
const [MOST, FADE] = [3, 0.3];
/** One that has a model keeps it until another looks this many times wider, or two of one size would take turns. */
export const STAYS = 1.2;

/** The models of the next picture: those that are wanted come and the others go, each at an even pace, and all are as wide as this picture asks. */
export function nextHeroes(heroes: readonly Hero[], wanted: readonly GalaxyModel[], farOf: (m: GalaxyModel) => number, perRadian: number, away: number, gone: number): readonly Hero[] {
  const step = gone > 0 ? gone / FADE : 1;
  const next = heroes.map(({ model, grown }) => ({ model, grown: Math.max(0, Math.min(1, grown + (wanted.includes(model) ? step : -step))) })).filter((h) => h.grown > 0);
  // One that is wanted waits until another has faded out, since three at once are what a card can bear.
  for (const model of wanted) if (next.length < MOST && !next.some((h) => h.model === model)) next.push({ model, grown: Math.min(1, step) });
  return next.map(({ model, grown }) => {
    const far = farOf(model);
    const radiusLy = model.radiusLy * drawnWidth(far, away);
    return { model, radiusLy, grown, share: fade((radiusLy / far) * perRadian, FAINT, FULL) * fade(grown, 0, 1) };
  });
}

export class Show {
  heroes: readonly Hero[] = [];
  private wanted: readonly GalaxyModel[] = [];
  private clusters: readonly Cluster[] = [];
  private readonly gl: GL;
  /** The renderers of galaxies and holes: a file of their own, fetched when the first is near. */
  private solid: Solid | null = null;
  private asked = false;
  /** Called when they have come, so that the picture is drawn again. */
  onReady: () => void = () => undefined;
  /** Where the brightest stars of a galaxy are real ones (farstars.ts): how far apart those stand, in light years. Null for all other galaxies. */
  apart: (at: Vec3) => number | null = () => null;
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
    import("./solid").then(async ({ makeSolid }) => {
      const solid = makeSolid(this.gl, this.noise);
      await built(this.gl);
      this.solid = solid;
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

  model(index: number, at: Vec3, shape: Int8Array, name: string | null, own: number, face: Face, heartSuns = 0): GalaxyModel {
    let m = this.models.get(index);
    if (m === undefined) {
      const radiusLy = 100 * 10 ** (shape[3] / 20);
      const code = shape[4];
      m = {
        index, at, radiusLy, axis: unit([shape[0], shape[1], shape[2]]), own, heart: outshines(heartSuns, radiusLy), seed: chance(`g${index}`, 20),
        recipe: galaxyRecipe(Math.floor(code / 10), code % 10, radiusLy, name, (n) => chance(`g${index}`, n), face),
      };
      this.models.set(index, m);
    }
    return m;
  }

  /** Says which galaxies and clusters should have a model now, the most wanted first. The change itself is made picture by picture (`measure`). */
  choose(models: readonly GalaxyModel[], clusters: readonly Cluster[]): void {
    if (models.length > 0) this.fetch();
    this.wanted = models.slice(0, MOST);
    this.clusters = clusters.slice(0, 2);
  }
  /** Sizes every model for this picture. `perRadian` is how many pixels of the page one radian covers, `away` how far what we look at is, `gone` the seconds since the last picture; 0 is no time passing, and then nothing fades. */
  measure(from: EyeFrom, perRadian: number, away: number, gone: number): void {
    if (this.solid !== null) this.heroes = nextHeroes(this.heroes, this.wanted, (m) => length(from(m.at)), perRadian, away, gone);
  }
  /** True while a model comes or goes. */
  get fading(): boolean {
    return this.solid !== null && (this.heroes.some((h) => h.grown < 1 || !this.wanted.includes(h.model)) || this.wanted.some((m) => !this.heroes.some((h) => h.model === m)));
  }

  /** Light first, then stars. `reach` is what the exposure is set for. */
  drawGalaxies(v: PointView, into: Target, from: EyeFrom, reach: number, pixelAngle: number, famous: WebGLTexture | null, north: Vec3): void {
    const { gl, small, solid } = this;
    if (solid === null) return;
    const heroes = this.heroes.filter((h) => h.share > 0);
    if (heroes.length === 0) return solid.slow.rest();
    const shots = heroes.map((h) => this.shotOf(h, v, from(h.model.at), reach, pixelAngle, famous !== null, north));
    // How far the eye may move before what it saw has shifted: a share of the way to the galaxy, or inside one of the way to its nearest gas.
    const near = Math.min(...heroes.map((h, i) => h.radiusLy * Math.max(0.02, length(shots[i].from) - 0.9)));
    // Beside the black hole in its heart a galaxy is an even glow all round, and a few pixels say all there is to say.
    const deep = reach < 0.004 * heroes[0].radiusLy;
    solid.slow.draw(into, v, `${heroes.map((h) => h.model.index).join()} ${famous !== null}`, small ? 0.75 : 1, deep ? 0.18 : small ? 0.4 : 0.5, near, 1, (nudge, shake, w, h) => {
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
    for (const s of shots) {
      solid.galaxies.drawStars(s, reach / s.radiusLy);
      solid.galaxies.drawHeart(s);
    }
  }

  private shotOf({ model: m, share, radiusLy }: Hero, v: PointView, eye: Vec3, reach: number, pixelAngle: number, pictured: boolean, north: Vec3): GalaxyShot {
    const [x, y, z] = basisFor(m.axis);
    const own = (a: Vec3): Vec3 => [dot(a, x), dot(a, y), dot(a, z)];
    const { look } = v;
    const dir = unit(m.at);
    // A dwarf is a ghost beside a big galaxy. The eye gets used to its light only when nothing else fills the view.
    const pale = m.recipe.pale + (1 - m.recipe.pale) * fade(-reach / radiusLy, -6, -3.2);
    // The eye closes before a quasar, so the galaxy round it grows faint. Close by, its light comes apart into the disc round the hole (gl/hole.ts).
    const heart = heartOf(m.heart);
    const up = unit([north[0] - dir[0] * dot(north, dir), north[1] - dir[1] * dot(north, dir), north[2] - dir[2] * dot(north, dir)]);
    return {
      recipe: m.recipe, seed: m.seed, radiusLy, from: scaled(own(eye), 1 / radiusLy), right: own(look.right), up: own(look.up), ahead: own(look.ahead),
      focal: v.focal, shift: v.shift, pixelAngle, pixel: v.pixel,
      share: share * pale * heart.round * squint(m.recipe, reach / radiusLy), starShare: share * pale * heart.round,
      apart: this.apart(m.at), heart: share * heart.light * fade(Math.log10(length(eye)), -1.5, 0.3),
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
      fed: hole.fed, out: hole.wide ? 1e9 : 17, dazzle: hole.wide ? dazzle(length(eye) / wide) : 0, hot: discHeat(hole) ?? 0, seed: hole.seed, share: bentShare((wide * HOLE_REACH) / length(eye) / pixelAngle),
      own: [...x, ...y, ...z], sky: sky.share,
    };
    solid.slowHole.draw(into, JSON.stringify([h, time, into.width]), this.small ? 0.4 : 0.6, this.small ? 0.75 : 1, (sample, w, hh) => {
      fence(this.gl, h.from, HOLE_REACH, h, v, w, hh);
      solid.holes.paint(h, sky.picture, time, sample, w, hh);
      this.gl.disable(this.gl.SCISSOR_TEST);
    });
  }
}
