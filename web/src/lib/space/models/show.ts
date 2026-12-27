// Study tier: SUPPORTING
//
// Decides which galaxies, star clusters and black holes are near enough to deserve a model, and
// draws those. Everything smaller stays a picture or a point, as before.
//
// Approach and trade-offs:
//   Size on the screen is the only rule, so nothing depends on what was clicked: fly past a galaxy
//   and it becomes solid as well. A model fades in between 26 and 60 pixels while the picture of the
//   same thing fades out, which hides the change. At most three galaxies and five clusters are built at
//   once. In a crowd more than three can be large, so a model also comes and goes by the clock, in a third of a second:
//   which ones have a model is looked at a few times a second, but how large and how strong each is, in every picture.
//   Places come in relative to the eye from the pilot, which can say them exactly. The difference
//   of two places in the universe is good to about a light hour at the Virgo cluster, and the
//   black hole there is not much larger than that.
import { writeStarColour } from "../../data/derive";
import { basisFor, cross, dot, plus, scaled, unit, type Look } from "../camera";
import { length, type Vec3 } from "../frame";
import type { GalaxyShot, Own } from "../gl/galaxy";
import { facing } from "./portraits";
import { drawnWidth } from "../gl/discs";
import { fence } from "../gl/fence";
import { built, plainTexture, type GL, type Target } from "../gl/kit";
import type { PointLayers, PointView } from "../gl/points";
import type { Tree } from "../tree";
import { chance } from "../worlds";
import type { Face } from "./faces";
import { worth, type Finder } from "../pointing";
import { visibleSuns } from "../starlook";
import { depthIn, SAMPLED, sampled, sampleOf, sampleShare, starIn, starsAlong, type Cube, type Invented } from "./invented";
import { family, type Packing } from "./population";
import { bentShare, dazzle, discHeat, galaxyRecipe, HOLE_REACH, holeRadiusLy, type GalaxyRecipe } from "./recipe";
import type { Solid } from "./solid";

const [FAINT, FULL] = [26, 60];
/** The same for the light of a quasar, which one sees long before the galaxy round it. */
const [SPARK, LAMP] = [2, 30];
const fade = (x: number, a: number, b: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * How far the eye closes in the glare of a galaxy's middle: 1 from outside, less the deeper in. `far` is how far off the middle
 * is, in radii. Set from the light along a line that misses the middle by a third of that, which is about what
 * fills the view. The numbers are those of the ball and the disc in gl/galaxy.ts.
 */
export function squint(r: GalaxyRecipe, far: number): number {
  const miss = far * 0.35;
  let light = r.form === "round" ? 0 : 0.3 * (1 - 0.6 * r.bulge) * Math.exp(-miss / 0.3) * 1.6;
  const strength = r.form === "round" ? 0.42 : 0.62 * r.bulge;
  for (let i = 0, a = r.bulgeWide, share = 0.62; i < 8; i++, a *= 0.32, share *= r.core) light += strength * share * a * a * (4 / 3) / (miss * miss + a * a) ** 2;
  // Deep inside, the glow gives way to the single stars that it is made of.
  return Math.min(1, (0.08 + 0.32 * fade(far, 0, 0.6)) / light);
}

/** Among the stars of a disc its light comes from all round and would drown them: then it is a band across the sky, as our own galaxy is from here. In the heart `squint` does this. */
const banded = (depth: number, far: number): number => 1 - 0.7 * depth * fade(far, 0.02, 0.25);

/** How much brighter its single stars are to an eye among or close above them, which has nothing brighter to get used to. */
const AMONG = 6;

/** How much a galaxy is the whole scene: 1 for an eye among its stars or close above them, 0 where it is a thing seen from outside. */
const filling = (r: GalaxyRecipe, from: Vec3): number => Math.max(depthIn(r, from), 1 - fade(length(from), 0.6, 1.4));

/** How many times the light of all its stars a quasar sends, by its own light in Suns. A disc of 50,000 light years' radius has about 25 billion Suns of starlight, which grows as the square of size. */
export const outshines = (suns: number, radiusLy: number): number => suns / (2.5e10 * (radiusLy / 50_000) ** 2);
/** How bright such a middle is drawn, and how much is left of the galaxy round it: the eye closes before the one, so the other grows faint, but never so faint that nobody sees it. The eye works on ratios, as for all points (gl/points.ts). */
export const heartOf = (times: number): { readonly light: number; readonly round: number } => ({ light: times > 0 ? Math.min(30, 1.6 * times ** 0.42) : 0, round: Math.max(0.1, Math.max(1, times) ** -0.75) });

/** The bright middle of a quasar for one eye: how many times the light of all the stars round it, and the colour of its glare. */
export type Lamp = { readonly times: number; readonly tint: Vec3 };
const PLAIN_LAMP: Vec3 = [0.36, 0.58, 1];
export type GalaxyModel = { readonly index: number; readonly at: Vec3; readonly radiusLy: number; readonly axis: Vec3; readonly recipe: GalaxyRecipe; readonly seed: number; /** How many times the light of all its stars its middle sends: 0 but for quasars. */ readonly heart: number };
export type Cluster = { readonly id: string; readonly at: Vec3; readonly halfLy: number; readonly years: number; readonly count: number; /** Invent no star with more light than this, in Suns: our list of real ones would have it. */ readonly most: number; /** How strongly it is drawn, 1 if left out. */ readonly share?: number } & Packing;
export type Hole = { readonly at: Vec3; readonly suns: number; readonly fed: number; /** It stands in a disc that reaches far beyond what gl/hole.ts draws. */ readonly wide?: boolean; readonly axis: Vec3; readonly seed: number };
/** Where the eye is, seen from a place: exact even when both are far from home. */
export type EyeFrom = (at: Vec3) => Vec3;
/** `radiusLy` is how wide it is drawn, which is more than it is from far off (drawnWidth). `grown` is how far it has faded in, by the clock. */
export type Hero = { readonly model: GalaxyModel; readonly share: number; readonly radiusLy: number; readonly grown: number; /** How strong its bright middle is, 0 to 1. */ readonly lit: number };
/** At most so many galaxies as models, and how many seconds one takes to come or go. */
const [MOST, FADE] = [3, 0.3];
/** One that has a model keeps it until another looks this many times wider, or two of one size would take turns. */
export const STAYS = 1.2;

/**
 * What the memory of earlier pictures (gl/steady.ts) should follow, of all galaxies that are worked out slowly, and how near the nearest thing is that shifts
 * against it, in light years. From outside, the widest in view is a sheet that one can go round, and only its thickness shifts. The others shift, and so does all
 * when one is inside the widest: then nothing is followed (-1). `far` is in radii. It used to be the one we look at: then Andromeda, passed on the way to its companion, left its light all over the picture.
 */
export function followed(all: readonly { readonly radiusLy: number; readonly far: number; readonly share: number }[]): { readonly of: number; readonly near: number } {
  const seen = all.flatMap(({ share, far }, i) => (share > 0 ? [{ i, far }] : [])).sort((a, b) => a.far - b.far);
  const of = seen.length > 0 && seen[0].far > 1.3 ? seen[0].i : -1;
  return { of, near: Math.min(...seen.map(({ i, far }) => all[i].radiusLy * (i === of ? far * far : Math.max(0.02, far - 0.9)))) };
}

/**
 * Whether a galaxy reaches into the picture: `along` is the cosine of the angle between its middle and where we look, `edge` the angle of the picture's
 * corner, and `big` its radius over its distance. Its light goes out to 1.45 radii, and to an eye in there it is on all sides,
 * also when its middle lies behind. A photograph can hold tails that go out farther: `own` is half its width over the distance.
 */
export const reachesIn = (along: number, edge: number, big: number, own = 0): boolean => big > 0.69 || own > 1 || along > Math.cos(Math.min(Math.PI, edge + Math.max(1.5 * big, own)));

/** The models of the next picture: those that are wanted come and the others go, each at an even pace, and all are as wide as this picture asks. */
export function nextHeroes(heroes: readonly Hero[], wanted: readonly GalaxyModel[], farOf: (m: GalaxyModel) => number, perRadian: number, away: number, gone: number): readonly Hero[] {
  const step = gone > 0 ? gone / FADE : 1;
  const next = heroes.map(({ model, grown }) => ({ model, grown: Math.max(0, Math.min(1, grown + (wanted.includes(model) ? step : -step))) })).filter((h) => h.grown > 0);
  // One that is wanted waits until another has faded out, since three at once are what a card can bear.
  for (const model of wanted) if (next.length < MOST && !next.some((h) => h.model === model)) next.push({ model, grown: Math.min(1, step) });
  return next.map(({ model, grown }) => {
    const far = farOf(model);
    const radiusLy = model.radiusLy * drawnWidth(far, away);
    const [size, here] = [(radiusLy / far) * perRadian, fade(grown, 0, 1)];
    return { model, radiusLy, grown, share: fade(size, FAINT, FULL) * here, lit: fade(size, SPARK, LAMP) * here };
  });
}

/** A way in space along the axes of a galaxy, and back: its disc lies in the plane of the first two. */
const inAxes = (m: GalaxyModel, a: Vec3): Vec3 => {
  const [x, y, z] = basisFor(m.axis);
  return [dot(a, x), dot(a, y), dot(a, z)];
};
const outOf = (m: GalaxyModel, [a, b, c]: Vec3): Vec3 => {
  const [x, y, z] = basisFor(m.axis);
  return plus(plus(scaled(x, a), scaled(y, b)), scaled(z, c));
};

export class Show {
  heroes: readonly Hero[] = [];
  private wanted: readonly GalaxyModel[] = [];
  clusters: readonly Cluster[] = [];
  /** How far the eye is narrowed for a bright cloud that we look at, 0 to 1. Points of light are drawn that much weaker. */
  hush = 1;
  private readonly gl: GL;
  /** The renderers of galaxies and holes: a file of their own, fetched when the first is near. */
  private solid: Solid | null = null;
  private asked = false;
  /** Called when they have come, so that the picture is drawn again. */
  onReady: () => void = () => undefined;
  /** Where the brightest stars of a galaxy are real ones (farstars.ts): how far apart those stand, in light years. Null for all other galaxies. */
  apart: (at: Vec3) => number | null = () => null;
  /** An invented star that we are so near to that it is drawn as a ball. */
  ball: { readonly galaxy: number; readonly size: number; readonly cube: Cube } | null = null;
  /** The photograph of a galaxy that has one of its own, once it is on the card (portraits.ts). */
  ownOf: (index: number) => { readonly own: Own; readonly half: number; readonly flat: boolean; readonly crash?: true } | null = () => null;
  /** How bright the middle of a galaxy is for an eye there, beside what we see from home (quasars.ts). */
  lamp: (m: GalaxyModel, eye: Vec3) => Lamp = (m) => ({ times: m.heart, tint: PLAIN_LAMP });
  /** How much one galaxy is the whole scene (`filling`): then no eye sees the faint far ones behind it. */
  filled = 0;
  /** Sorts places into a tree beside the page (pick.worker.ts). */
  plant: (at: Float32Array, light: Float32Array) => Promise<Tree> = () => Promise.reject(new Error("nobody said who sorts"));
  /** The sample of stars of each galaxy that a pointer has been over, along the map's axes, in light years from its middle. */
  private readonly samples = new Map<GalaxyModel, { readonly at: Float32Array; readonly light: Float32Array; readonly ids: Int32Array; tree: Tree | null }>();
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

  model(index: number, at: Vec3, shape: Int8Array, name: string | null, face: Face, heartSuns = 0): GalaxyModel {
    let m = this.models.get(index);
    if (m === undefined) {
      const radiusLy = 100 * 10 ** (shape[3] / 20);
      const code = shape[4];
      m = {
        index, at, radiusLy, axis: unit([shape[0], shape[1], shape[2]]), heart: outshines(heartSuns, radiusLy), seed: chance(`g${index}`, 20),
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
    this.clusters = clusters.slice(0, 5);
  }
  /** Sizes every model for this picture. `perRadian` is how many pixels of the page one radian covers, `away` how far what we look at is, `gone` the seconds since the last picture; 0 is no time passing, and then nothing fades. */
  measure(from: EyeFrom, perRadian: number, away: number, gone: number): void {
    if (this.solid !== null) this.heroes = nextHeroes(this.heroes, this.wanted, (m) => length(from(m.at)), perRadian, away, gone);
    this.filled = Math.max(0, ...this.heroes.map((h) => h.share * filling(h.model.recipe, scaled(inAxes(h.model, from(h.model.at)), 1 / h.radiusLy))));
  }
  /** True while a model comes or goes. */
  get fading(): boolean {
    return this.solid !== null && (this.heroes.some((h) => h.grown < 1 || !this.wanted.includes(h.model)) || this.wanted.some((m) => !this.heroes.some((h) => h.model === m)));
  }

  /** Light first, then stars. `reach` is what the exposure is set for. */
  drawGalaxies(v: PointView, into: Target, from: EyeFrom, reach: number, pixelAngle: number, north: Vec3): void {
    const { gl, small, solid } = this;
    if (solid === null) return;
    const all = this.heroes.map((h) => ({ h, shot: this.shotOf(h, v, from(h.model.at), reach, pixelAngle, north) }));
    const wide = all.filter(({ h }) => h.share > 0), heroes = wide.map(({ h }) => h), shots = wide.map(({ shot }) => shot);
    if (heroes.length === 0) {
      solid.slow.rest();
      return all.forEach(({ shot }) => solid.galaxies.drawHeart(shot));
    }
    // How far the eye may move before what it saw has shifted: a share of the way to the galaxy, or inside one of the way to its nearest gas.
    // How bright it all is follows the eye from picture to picture. What is remembered must not have that in it, or a turn would lay old light beside new.
    const strength = Math.max(...shots.map((s) => s.share));
    const laid = (s: GalaxyShot): number => s.own?.laid ?? 0;
    const { of, near } = followed(heroes.map((h, i) => ({ radiusLy: h.radiusLy, far: length(shots[i].from), share: h.share * (1 - laid(shots[i])) })));
    const sheet = of < 0 ? null : { at: scaled(from(heroes[of].model.at), -1), up: heroes[of].model.recipe.form === "round" ? unit(from(heroes[of].model.at)) : heroes[of].model.axis };
    // Beside the black hole in its heart a galaxy is an even glow all round, and a few pixels say all there is to say.
    const deep = Math.min(...shots.map((s) => length(s.from))) < 0.004;
    // Nothing to work out where every galaxy is a photograph laid down as it is.
    if (shots.every((s) => laid(s) === 1)) solid.slow.rest();
    else solid.slow.draw(into, v, shots.map((s, i) => `${heroes[i].model.index} ${s.own?.pixels ?? 0}`).join(), small ? 0.75 : 1, deep ? 0.18 : small ? 0.4 : 0.5, near, strength, (nudge, shake, w, h) => {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (const s of shots) {
        fence(gl, s.from, 1.5, s, v, w, h);
        // One whose photograph only faces our home has an invented disc for all other sides.
        if (laid(s) < 1) solid.galaxies.paint({ ...s, own: s.own?.faces ? null : s.own, share: (s.share / strength) * (1 - laid(s)) }, this.blank, nudge, shake);
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
    }, sheet);
    // A photograph as it is costs next to nothing, so it is laid down at once and with every pixel: the slow way would blur its arms and its dust.
    for (const s of shots) if (laid(s) > 0) {
      fence(gl, s.from, Math.max(1.5, s.own!.wide), s, v, into.width, into.height);
      solid.galaxies.paint({ ...s, share: s.share * laid(s) }, this.blank, [0, 0], 0, true);
      gl.disable(gl.SCISSOR_TEST);
    }
    // Its own photograph has its true stars in it. The invented ones would lie over the dust that crosses a galaxy seen from its edge.
    for (const s of shots) solid.galaxies.drawStars({ ...s, starShare: s.starShare * (1 - laid(s)) });
    for (const { shot } of all) solid.galaxies.drawHeart(shot);
  }

  /**
   * How much of its photograph is laid down as it is. Close by one is among the stars, and a picture would stand between them. And
   * from its edge a sheet is a line, but a disc is thick. `far` is in radii. Of a crash our model knows nothing but its name, so the
   * photograph stays until the eye is all but in it.
   */
  private laid(m: GalaxyModel, eye: Vec3, far: number): number {
    const shown = this.ownOf(m.index);
    if (shown === null) return 0;
    return (shown.flat ? facing(dot(unit(eye), unit(m.at))) : fade(Math.abs(dot(unit(eye), m.axis)), 0.12, 0.28)) * (shown.crash ? fade(far, 0.4, 0.9) : fade(far, 1.3, 2.6));
  }

  private shotOf({ model: m, share, radiusLy, lit }: Hero, v: PointView, eye: Vec3, reach: number, pixelAngle: number, north: Vec3): GalaxyShot {
    const own = (a: Vec3): Vec3 => inAxes(m, a);
    const { look } = v;
    const inside = scaled(own(eye), 1 / radiusLy);
    const [far, depth] = [length(inside), depthIn(m.recipe, inside)];
    const dir = unit(m.at);
    // A dwarf is a ghost beside a big galaxy. The eye gets used to it only when nothing else fills the view, and then it sees a
    // swarm of single stars. The glow between them stays faint: the Draco Dwarf was found on plates, by counting stars.
    const used = Math.max(depth, fade(-reach / radiusLy, -10, -3.2));
    const { pale } = m.recipe, starry = pale + (1 - pale) * used, haze = pale < 1 ? pale * (1 - 0.6 * used) : 1;
    // The eye closes before a quasar, so the galaxy round it grows faint. Close by, its light comes apart into the disc round the hole (gl/hole.ts).
    const lamp = this.lamp(m, eye);
    const heart = heartOf(lamp.times);
    const shown = this.ownOf(m.index);
    const up = unit([north[0] - dir[0] * dot(north, dir), north[1] - dir[1] * dot(north, dir), north[2] - dir[2] * dot(north, dir)]);
    return {
      recipe: m.recipe, seed: m.seed, radiusLy, from: inside, right: own(look.right), up: own(look.up), ahead: own(look.ahead),
      focal: v.focal, shift: v.shift, pixelAngle, pixel: v.pixel,
      share: share * haze * heart.round * squint(m.recipe, far) * banded(depth, far), starShare: this.hush * share * starry * heart.round * (1 + (AMONG - 1) * filling(m.recipe, inside)),
      apart: this.apart(m.at), skip: this.ball?.galaxy === m.index ? this.ball : null, heart: lit * heart.light * fade(Math.log10(length(eye)), -1.5, 0.3), tint: lamp.tint,
      own: shown === null ? null : {
        ...shown.own, wide: (length(m.at) * Math.tan(shown.half)) / m.radiusLy, east: own(unit(cross(north, dir))), north: own(up), tilt: Math.max(0.12, Math.abs(dot(m.axis, dir))),
        faces: shown.flat, laid: this.laid(m, eye, far),
      },
    };
  }

  /** Offers the invented stars that a pointer could mean: every one that is drawn round the eye can be picked. */
  offer<T>(finder: Finder<T>, from: EyeFrom, make: (galaxy: number, size: number, cube: Cube) => T): void {
    if (this.solid === null) return;
    for (const { model: m, share, radiusLy } of this.heroes) {
      if (share <= 0 || m.index < 0) continue; // the farthest galaxy (farthest.ts) is a thing to look at, without places in it
      const eye = scaled(inAxes(m, from(m.at)), 1 / radiusLy);
      const strength = share * (1 - this.laid(m, from(m.at), length(eye))) * heartOf(this.lamp(m, from(m.at)).times).round * (1 + (AMONG - 1) * filling(m.recipe, eye));
      if (strength <= 0) continue; // its own photograph has its true stars in it, and these are not drawn
      finder.looked += starsAlong({ ...m, radiusLy, apart: this.apart(m.at) }, eye, inAxes(m, finder.way), finder.wide, ({ k }, cube, star, light) => {
        const off = outOf(m, [star.at[0] - eye[0], star.at[1] - eye[1], star.at[2] - eye[2]]);
        finder.offer(plus(finder.look.eye, scaled(off, radiusLy)), 0, worth(strength * light), () => make(m.index, k, cube));
      });
      const some = strength * sampleShare({ ...m, radiusLy, apart: this.apart(m.at) }, length(eye)) * (this.ownOf(m.index) === null ? 1 : 0.6);
      if (some <= 0) continue;
      const { at, light, ids, tree } = this.sampleOf(m);
      if (tree !== null) finder.points({ tree, at, light: (i) => light[i], eye: scaled(from(m.at), m.radiusLy / radiusLy), exposure: { reach: m.radiusLy, gain: some } }, (i) => make(m.index, SAMPLED, [ids[i], 0, 0]));
    }
  }
  private sampleOf(m: GalaxyModel) {
    const known = this.samples.get(m);
    if (known !== undefined) return known;
    const all = Array.from({ length: sampleOf(m) }, (_, id) => ({ id, star: sampled({ ...m, apart: null }, id) })).flatMap(({ id, star }) => (star === null ? [] : [{ id, star }]));
    const sample = {
      at: Float32Array.from(all.flatMap(({ star }) => scaled(outOf(m, star.at), m.radiusLy))), light: Float32Array.from(all, ({ star }) => star.light), ids: Int32Array.from(all, ({ id }) => id), tree: null as Tree | null,
    };
    this.samples.set(m, sample);
    this.plant(sample.at.slice(), sample.light.slice()).then((tree) => (sample.tree = tree), (e: unknown) => console.warn("the stars of this galaxy can be seen and not pointed at", e));
    return sample;
  }
  /** One of those: what the dice say of it, and where it stands on our map. */
  star(m: GalaxyModel, size: number, cube: Cube): (Invented & { readonly place: Vec3 }) | null {
    const star = size === SAMPLED ? sampled({ ...m, apart: null }, cube[0]) : starIn({ ...m, apart: null }, size, cube);
    return star === null ? null : { ...star, place: plus(m.at, scaled(outOf(m, star.at), m.radiusLy)) };
  }

  /** The star clusters near enough to come apart into stars. */
  drawClusters(v: PointView, from: EyeFrom, reach: number): void {
    for (const c of this.clusters) {
      if (!this.points.hasFamily(c.id)) {
        const stars = family({ ...c, count: this.small ? Math.ceil(c.count / 2) : c.count, seed: Math.floor(chance(c.id, 1) * 2 ** 31), lightest: c.years > 5e9 ? 0.55 : 0.3 })
          .map((s) => ({ ...s, light: visibleSuns({ lightSuns: s.light, kelvin: s.kelvin }) })).filter((s) => s.light < c.most); // hot and cool stars send much of theirs where no eye sees it
        const colour = new Uint8Array(stars.length * 4);
        stars.forEach((s, i) => writeStarColour(colour, i * 4, s.kelvin));
        // Light is counted in that of the 60th brightest star, so old faint clusters and young bright ones both show.
        const bright = stars.map((s) => s.light).sort((a, b) => b - a)[Math.min(59, Math.floor(stars.length / 8))] ?? 1;
        this.points.setFamily(c.id, new Float32Array(stars.flatMap((s) => s.at)), colour, new Float32Array(stars.map((s) => s.light / bright)));
      }
      const eye = from(c.at);
      this.points.drawFamily(c.id, { ...v, look: { ...v.look, eye } }, { reach, gain: 0.9 * (c.share ?? 1) * Math.sqrt(this.hush) * Math.min(1, (c.halfLy * 14) / reach) ** 2, most: 6 });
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
