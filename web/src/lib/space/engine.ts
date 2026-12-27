// Study tier: SUPPORTING
//
// The 3D view as one object: it decides what to draw and how bright, asks the pilot where the eye
// is, and tells the page what is being looked at, pointed at and picked.
//
// Approach and trade-offs:
//   The page (React) never runs during a frame. It asks for things ("go there", "stand here")
//   and is told when something it shows has changed. Everything that moves lives here in plain
//   fields, so sixty frames a second make no garbage. Where the eye is and how it moves is the
//   pilot's business (pilot.ts); what fingers mean is input.ts's.
//   What to draw follows from one number, the reach: how far off the thing is that we look at.
//   Each layer gets an exposure from it (see gl/points.ts). The balls (stars and worlds close
//   up) are drawn last, farthest first, over the points.
//   One thing is always locked: the view circles it, and zooming goes to it and back out along the
//   same line. The pointer lights up what is under it. A tap locks that instead: the view turns to
//   it and the eye stays put; "fly there" or a second tap takes you to it. Nothing else changes
//   the lock, the wheel least of all. Close to a world or star a tap only picks, so that a slip of
//   the finger never costs you what you were looking at.
//   Nothing is drawn while nothing changes: a still view of the galaxies costs no battery. A
//   star close up boils, so that keeps going, at 30 frames a second when you are not moving.
import { formatLy } from "../render";
import type { Catalogue, Planet, Planets, Source } from "../data";
import { writeStarColour } from "../data/derive";
import { cross, anglesFor, basisFor, dot, GALAXY_UP, lookOf, plus, project, scaled, unit, wayOf, type Basis, type Look, type Pose } from "./camera";
import { length, minus, place, seenFrom, type Vec3 } from "./frame";
import { Backdrop } from "./gl/backdrop";
import { HALF_CUT } from "./gl/ball";
import { Bodies, PLAIN_STYLE, type Ball, type Cut, type Shot, type StarLook } from "./gl/bodies";
import { Discs, DOTTED, drawnWidth } from "./gl/discs";
import { DeepField } from "./gl/field";
import { built, loadPicture, noiseBlock, plainTexture, type GL } from "./gl/kit";
import { Lines } from "./gl/lines";
import { asPoint, MOST_DRESSED, MOST_POWER, PointLayers, powerOf, USUAL, type Exposure, type PointView } from "./gl/points";
import { Finisher } from "./gl/post";
import { Glare } from "./gl/glare";
import { Warp } from "./gl/warp";
import { fieldPlace, lyOf, STAR_FLAG, FIELD_COLUMNS, STRETCH, type Field } from "./field";
import { listen } from "./input";
import type { Interior } from "./interiors";
import { drawCaptions, drawEdge, drawLabels, drawRing, onPaper, type Fades, type Label, type Paper } from "./labels";
import { FOV, Pilot, type Goal } from "./pilot";
import { AMONG_STARS, beyondTheStars, Finder, type Near } from "./pointing";
import { daysSince2000, LY_PER_AU, orbitPath, PLANET_NAMES } from "./planets";
import { evenTime } from "./moons";
import type { drawMeal } from "./feeding";
import type { FarFacts, FarStar, FarStars } from "./farstars";
import type { Named } from "./farnames";
import type { FamousQuasar, HoleWeight } from "./quasarstories";
import type { Adapted, Galactic } from "./galactic";
import type { Galaxies, GalaxyFacts } from "./galaxies";
import type { Listed } from "./galaxytiles";
import type { About, Tile } from "./startiles";
import type { Void } from "./voids";
import type { Web } from "./gl/web";
import type { Life } from "./living";
import type { Cloud, Clouds, Guest } from "./models/clouds";
import { impression } from "./models/otherworlds";
import type { WorldLooks, Worlds3, WorldShot } from "./three/worlds";
import { amidOld, allLight, dazzle, kindOf, massGuess, starLook, sunsOf, visibleSuns, type StarNumbers } from "./starlook";
import { loadHosts, openingOrbit, orbitOf, systemOfHost, warmthOf, type Host, type System } from "./systems";
import { NO_PLANET_NAMES, type PlanetNames } from "./planetnames";
import { bluenessOf } from "./models/helium";
import { starSort, type Cube, type Invented } from "./models/invented";
import { holeRadiusLy, WEIGHED } from "./models/recipe";
import type { Heart, HEART_CARD } from "./models/heart";
import { everyPortrait, FAMOUS, loadPortraits, Portraits, type Portrait } from "./models/portraits";
import type { QuasarArt } from "./models/quasars";
import type { Rings, shellOf } from "./models/wrecks";
import type { Site } from "./models/sites";
import type { Photo } from "./models/worn";
import type { Beside } from "./models/doubles";
import { pathAt, starBeside, starsIn, type Sleeper } from "./models/measured";
import { faceOf, NO_FACE, type Face } from "./models/faces";
import type { RefId } from "../guide/cite";
import { FARTHEST, FARTHEST_ID, FARTHEST_WORDS, farthestShape, young } from "./models/farthest";
import { reachesIn, Show, STAYS, type Cluster, type GalaxyModel, type Hole } from "./models/show";
import { Sharpness, rises } from "./sharpness";
import { nearestIn, type Tree } from "./tree";
import { Helper } from "./helper";
import { SHAPE_BYTES } from "./models/gaps";
import { discPole, DISCS, type GasDisc } from "./models/gasdisc";
import { poleOf, SPUN, spunLook, type Spun } from "./models/spun";
import type { Space, SpaceLayer } from "./universe";
import { EARTH_RADIUS_LY, axesNow, axesOf, BODIES, bodyNamed, bodyPlace, chance, ECLIPTIC_POLE, fromSky, KM_PER_LY, SUN_RADIUS_LY, widestKm, type Body } from "./worlds";

export type NamedLayer3 = "clusters" | "globulars" | "galaxies";
export type Target =
  | { readonly kind: "sun" }
  | { readonly kind: "body"; readonly name: string }
  | { readonly kind: "star"; readonly row: number }
  | { readonly kind: "planet"; readonly row: number; readonly index: number }
  /** A star of the tiles (startiles.ts): which cube, and which one in it. */
  | { readonly kind: "far"; /** Which other galaxy it is in; without this, ours. */ readonly in?: FarGalaxy; readonly key: string; readonly row: number }
  /** A star of the list of far stars with planets (systems.ts), and a planet of one. */
  | { readonly kind: "host"; readonly index: number }
  | { readonly kind: "world"; readonly host: number; readonly index: number }
  | { readonly kind: "deep"; readonly layer: NamedLayer3; readonly index: number }
  /** A galaxy or quasar without a name, by its cube and its row in it (galaxies.ts). The rows move when the files are made anew, so a link has its number in a survey (`Universe.listed`). */
  | { readonly kind: "galaxy"; readonly key: string; readonly row: number }
  /** One of those, or a star of another galaxy, as a link or a search names it. It becomes a `galaxy`, a named one or a `far` star, as soon as it is found. */
  | ({ readonly kind: "listed" } & Listed)
  | { readonly kind: "mark"; readonly index: number }
  /** A cloud of glowing gas between the stars, by its place in nebulae.json. */
  | { readonly kind: "nebula"; readonly index: number }
  /** A star inside another galaxy that nobody has listed: drawn by dice (models/invented.ts), the same on every visit. Which galaxy, by its number; the size of its cube, and which cube. */
  | { readonly kind: "invented"; readonly galaxy: number; readonly size: number; readonly cube: Cube }
  /** A real cloud, wreck or star cluster inside another galaxy (models/sites.ts): which galaxy, by its number, and its place in that galaxy's list in galaxy-places.json. */
  | { readonly kind: "site"; readonly galaxy: number; readonly index: number }
  /** One of the empty rooms between the galaxies, by its place in voids.json. */
  | { readonly kind: "void"; readonly index: number }
  /** A galaxy of the deep field. */
  | { readonly kind: "field"; readonly index: number }
  /** A row of the visitor's own table. */
  | { readonly kind: "own"; readonly index: number }
  | { readonly kind: "scene"; readonly id: SceneId };
export const SCENES3 = {
  solar: { name: "The Solar System", dist: 62 * LY_PER_AU, pitch: 0.42 },
  neighbours: { name: "The nearest stars", dist: 24, pitch: 0.42 },
  sky: { name: "The stars you can see", dist: 900, pitch: 0.5 },
  galaxy: { name: "The Milky Way", dist: 118_000, pitch: 0.85 },
  group: { name: "Our nearest galaxies", dist: 3.4e6, pitch: 0.55 },
  web: { name: "The cosmic web", dist: 1.5e9, pitch: 0.25 },
  deep: { name: "The deep field", dist: 0, pitch: 0 },
  all: { name: "Everything we can see", dist: 1.35e11, pitch: 0.35 },
} as const;
export type SceneId = keyof typeof SCENES3;
/** Whether a scene shows galaxies and not our own stars. */
const amongGalaxies = (t: Target): boolean => t.kind === "scene" && (t.id === "group" || t.id === "web" || t.id === "all");
/** The other galaxies in which we have real stars (farstars.ts). */
export const FAR_GALAXIES = ["m31", "m33", "lmc", "smc"] as const;
export type FarGalaxy = (typeof FAR_GALAXIES)[number];

/** What the page needs to know; sent only when it changes. */
export type Report = {
  readonly target: Target;
  readonly standing: boolean;
  /** Light years between the eye and what it looks at. */
  readonly reachLy: number;
  readonly fromSunLy: number;
  readonly flying: boolean;
  /** Times the speed of light, while flying. */
  readonly speed: number;
  /** Tapped but not visited. */
  readonly picked: Target | null;
  /** When a tap could have meant several things: which ones, likeliest first. */
  readonly choices: readonly Target[];
  /** How many taps have found nothing. */
  readonly missed: number;
  /** What the view circles, and whether it still does: sliding or flying by hand lets go. */
  readonly lock: { readonly target: Target; readonly on: boolean };
  /** Is the world or star we look at cut open? */
  readonly inside: boolean;
  /** The deep field: off, closing in on it, or flying through it. */
  readonly stage: "off" | "aim" | "in";
  /** The black hole in the middle of what we look at: none we know of, there to dive to, or in front of us. */
  readonly heart: "none" | "there" | "among" | "near";
  /** How many lists of far things have come: a card made before its list was here has to be made again. */
  readonly loaded: number;
  readonly around: Around;
  /** The day shown, in days since 2000; how many days pass a second; and whether it is simply now. */
  /** Whether anything that the clock moves is in view. */ readonly timed: boolean;
  readonly clock: { readonly days: number; readonly rate: number; readonly live: boolean };
};
/** How many CSS pixels are covered at each side of the picture. */
export type Sides = { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number };
/** What the space round the eye is like. */
export type Around = {
  readonly scale: "system" | "stars" | "far stars" | "galaxies";
  /** The part of space we are in, if it has a name; among far stars, the short name of their galaxy (FAR_GALAXIES). */
  readonly name: string | null;
  /** Stars or galaxies here beside the usual number: near the Sun, or in the universe as a whole. Null when unknown. */
  readonly ratio: number | null;
  /** To the nearest star or galaxy we have. */
  readonly nearestLy: number | null;
  /** False where no survey has looked, so that empty means nothing. */
  readonly known: boolean;
};
/** The days our orbits hold for: 1 January 1900 to 1 January 2050. */
export const FIRST_DAY = -36524.5;
export const LAST_DAY = 18262.5;

export type StarText = { readonly proper: readonly string[]; readonly name: readonly string[] };
const SUN_LOOK: StarNumbers = { kelvin: 5772, radiusSuns: 1, lightSuns: 1 };
/** The Sun's pole and turn, in Carrington's count of its longitudes (Archinal et al. 2018). */
const SUN_SPIN = [286.13, 63.87, 84.176, 14.1844] as const;
/** The Sun's spots are magnetic map number 2317: see pictures.py. */
const WHITE: Vec3 = [1, 1, 1];
/** The sky's north pole, which photographs are turned to. */
const NORTH: Vec3 = fromSky(0, 90);
const step = (x: number, a: number, b: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Like `step`, on powers of ten: distances here span seventeen of them. */
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** The most of the picture that stars may light. */
const FULL_SKY = 0.06;
/** Two stars from above their orbit, the far end of the round to the right: the card is on the left. */
const facing = (round: Beside): Pick<Pose, "yaw" | "pitch" | "basis"> => {
  const basis = basisFor(round.up);
  return { ...anglesFor(cross(unit(round.at(0.5)), round.up), basis), pitch: 0.75, basis };
};
/**
 * Whether a star at `at` is near enough to be drawn as a sun, with its disc and glare, in place of a point among the others: ours is from
 * 230 times as far as the Earth is. why the second part: the card knows the place of a point to seven digits, counted from home,
 * or in another galaxy from the middle of its cube, so near by it would stand beside the star's own disc and planets.
 */
const sunLike = (radiusLy: number, far: number, at: Vec3): boolean => radiusLy / far > 2e-5 || far < 1e-4 * Math.min(length(at), 6e4);
/** How far the eye closes before what it looks at: magnitudes off the stars, the share of the sky's glow that stays, and how far bright things glow over their edge. */
type Squint = { readonly dim: number; readonly sky: number; readonly glow: number };
const OPEN_EYE: Adapted & Squint = { power: USUAL, dim: 0, sky: 1, glow: 0.13 };
/** The Sun's absolute magnitude in the red light in which the cubes of galaxies are measured (SDSS r; Willmer 2018). */
const SUN_RED = 4.65;
/** The weight of a quasar's black hole where nobody has weighed it, in Suns: a usual one. */
const USUAL_HOLE = 5e8;
const logStep = (x: number, a: number, b: number): number => step(Math.log(x), Math.log(a), Math.log(b));

/** Worlds with a map. Saturn waits for its rings, and moons go with their planet: one picture lies over the other, so both must be in the same. */
const in3 = (b: Body): boolean => b.wears.map !== undefined && b.name !== "Saturn" && (b.orbit === undefined || in3(bodyNamed(b.orbit.of)!));
/** How bright each is shown, where the usual would burn out its lightest ground. Set by eye beside a photograph of each. */
const GAIN3: Readonly<Record<string, number>> = { Jupiter: 0.62, Earth: 1.18, Io: 0.58, Europa: 0.7, Ganymede: 0.95 };
const looksOf = new Map<string, WorldLooks>();
/** What the WebGPU picture needs to know of a world, once and for all. */
function looks3(b: Body): WorldLooks {
  let l = looksOf.get(b.name);
  if (l !== undefined) return l;
  const { wears } = b;
  const style = { ...PLAIN_STYLE, ...b.style };
  l = {
    name: b.name, map: wears.map!, relief: wears.relief ?? null, clouds: wears.clouds ?? null, night: wears.night ?? null,
    tiles: wears.tiles === undefined ? null : { map: wears.tiles.map, across: wears.tiles.across, extra: wears.tiles.extra?.map ?? null, planes: wears.tiles.extra?.planes ?? 1 },
    flat: b.wide?.flat ?? 1, limb: style.limb, steep: style.steep, gain: GAIN3[b.name] ?? 1.05 * style.gain,
    // The Earth's numbers: gas from Bodhaine and others (1999), and the usual thin low haze.
    air: style.air === null ? null : { ...style.air, dust: b.name === "Earth" ? 0.012 : 0 },
  };
  looksOf.set(b.name, l);
  return l;
}

/** One repeat of a living star takes this long on the screen, whatever it takes in the sky. */
export const REPEAT_MS = 14_000;

/** `left` says how much of its light a galaxy at a place keeps: the web dims those in voids (gl/web.ts). */
/** With less gain than this nothing of a layer is seen. */
const DARK = 1e-6;
type Lit = { strangers?: Exposure; stars?: Exposure; tiles?: Exposure; clusters?: Exposure; globulars?: Exposure; quasars?: Exposure; cosmos: readonly { readonly exposure: Exposure; readonly left: (at: Vec3) => number }[] };
/** An invented star as the page tells of it: `home` is the galaxy it stands in. */
export type ImaginedStar = StarNumbers & Invented & { readonly place: Vec3; readonly mag: number; readonly home: GalaxyModel; readonly homeName: string };
type FarTarget = Omit<Extract<Target, { kind: "far" }>, "kind">;
/** A star that may turn out to be two, or to change. */
export type Living = Extract<Target, { kind: "star" | "far" }>;
const elsewhere = (t: FarTarget): t is FarStar => t.in !== undefined;
const farCode = (t: FarTarget): string => `${t.in ?? ""}/${t.key}/${t.row}`;
/** How many clouds of other galaxies are drawn as gas at once. */
const GASES = 4;
export const sameTarget = (a: Target | null, b: Target | null): boolean => JSON.stringify(a) === JSON.stringify(b);

export class Universe {
  readonly canvas: HTMLCanvasElement;
  private readonly ink: CanvasRenderingContext2D;
  readonly gl: GL;
  private readonly finisher: Finisher;
  private readonly points: PointLayers;
  private readonly discs: Discs;
  private readonly show: Show;
  private readonly backdrop: Backdrop;
  private readonly bodies: Bodies;
  private readonly lines: Lines;
  private readonly warp: Warp;
  private readonly glare: Glare;
  /** A phone. */
  readonly small: boolean;
  /** Kept when somebody stays (stay.ts); what a passer-by does not need waits for it. The page sets it for phones. */
  stays: Promise<void> = Promise.resolve();
  private pictured: () => void = () => undefined;
  /** Kept when all that the first picture needs is here, so that nothing else has to share the line with it. */
  readonly picture = new Promise<void>((here) => (this.pictured = here));
  private readonly pictures = new Map<string, WebGLTexture | null>();
  private readonly dark: WebGLTexture;
  private readonly stars: Catalogue;
  private readonly space: Space;
  private readonly planets: Planets | null;
  private text: StarText | null = null;
  /** Star places in light years, three numbers each; NaN where the distance is not known. */
  readonly at: Float32Array;
  private readonly power: Float32Array;
  private readonly layers = new Map<SpaceLayer, Uint16Array>();
  private shapes: Int8Array | null = null;
  /** The shapes with a fair guess wherever the list is silent: what is drawn, and never what a card says. */
  private filled: Int8Array | null = null;
  /** Where every galaxy is, three numbers each: working them out from the file each time would cost milliseconds. */
  private seats: Float64Array | Float32Array = new Float64Array(0);
  private built = 0;

  readonly pilot: Pilot;
  private target: Target = { kind: "scene", id: "neighbours" };
  private picked: Target | null = null;
  private choices: readonly Target[] = [];
  private hover: { readonly target: Target; readonly at: Vec3 } | null = null;
  /** What the view circles. It becomes the target when the eye has come close enough. */
  private locked: Target = this.target;
  /** With nothing locked: the place on the screen that a zoom holds still, and the thing there. */
  private missed = 0;
  private anchor: { x: number; y: number; at: Vec3; target: Target | null } | null = null;
  /** The deep field: "aim" while the telescope closes in from home, "in" once it can be flown through. */
  private stage: "off" | "aim" | "in" = "off";
  private field: { data: Field; draw: DeepField } | null = null;
  private after: (() => void) | null = null;
  /** The visitor's own table: places in light years, and how to call each. */
  private own: { at: Float32Array; reach: number; name: (i: number) => string } | null = null;
  /** Brings the field's files; the page gives it, because fetching is not this file's business. */
  bringField: () => Promise<Field> = () => Promise.reject(new Error("no deep field here"));
  /** Brings the clouds between the stars; the page gives the source, as for the field. */
  source: Source | null = null;
  /** Draws a black hole's star and disc, once the file with it is here (feeding.ts). */
  private meal: typeof drawMeal | null = null;
  private askedMeal = false;
  private bringMeal(): void {
    if (this.askedMeal) return;
    this.askedMeal = true;
    import("./feeding").then((m) => ((this.meal = m.drawMeal), this.wake()), (e: unknown) => console.warn(e)); // without it the star is a ball beside its hole
  }
  /** What is left of two stars of other galaxies that blew up (models/wrecks.ts), fetched by those who look at one of them. */
  private wrecks: { readonly rings: Rings; readonly shellOf: typeof shellOf } | null = null;
  private askedWrecks = false;
  private bringWrecks(): void {
    if (this.askedWrecks) return;
    this.askedWrecks = true;
    import("./models/wrecks").then((m) => {
      this.wrecks = { rings: new m.Rings(this.gl), shellOf: m.shellOf };
      this.wake();
    }, (e: unknown) => console.warn(e)); // without it the place is empty, and the card tells the story
  }
  /** The clouds and clusters inside other galaxies that we know by name, fetched by those who come near one of those galaxies. */
  private sizeShare: ((big: number) => number) | null = null;
  private siteMaker: ((model: GalaxyModel) => readonly (Site | null)[]) | null = null;
  private askedSites: Promise<void> | null = null;
  private bringSites(): Promise<void> {
    return this.askedSites ??= (async () => {
      if (this.source === null) return;
      const [m, places, gas, file] = await Promise.all([import("./models/sites"), import("./models/placed"), import("./models/clouds"), this.source.json("galaxy-places.json", 200_000), this.bringClouds()]);
      const told = places.parsePlaces(file);
      this.sizeShare = gas.sizeShare;
      this.siteMaker = (model) => (told.get(this.deepNames?.galaxies?.[model.index] ?? "") ?? []).map((real) => m.siteOf(model, real, NORTH));
      this.labelled = this.built = 0;
      this.wake();
    })();
  }
  private readonly sites = new Map<number, readonly (Site | null)[]>();
  /** Those of one galaxy, by their place in its list; null for a place that is no cloud and no cluster. Empty until the list is here. */
  sitesOf(galaxy: number): readonly (Site | null)[] {
    const known = this.sites.get(galaxy);
    if (known !== undefined) return known;
    const model = this.siteMaker === null || this.deepNames === null || 3 * galaxy >= this.seats.length ? null : this.modelOf(galaxy);
    if (model === null) return [];
    const made = this.siteMaker!(model);
    this.sites.set(galaxy, made);
    return made;
  }
  siteAt(t: Target): Site | null {
    return t.kind === "site" ? (this.sitesOf(t.galaxy)[t.index] ?? null) : null;
  }
  /** Those of the galaxies that are drawn as models now, with where each is seen from and how many pixels it reaches. */
  private sitesSeen(from: (at: Vec3) => Vec3, perRadian: number): { readonly site: Site; readonly big: number; readonly target: Target }[] {
    return this.show.heroes.flatMap(({ model }) => this.sitesOf(model.index).flatMap((site, index) => {
      if (site === null) return [];
      return [{ site, big: (site.radiusLy / Math.max(length(from(site.at)), 0.2 * site.radiusLy)) * perRadian, target: { kind: "site", galaxy: model.index, index } as const }];
    }));
  }

  /** The gas among them that is wide enough to be drawn, at most `GASES`. One that is about to lose its place to a wider one has faded out by then. */
  private gasIn(from: (at: Vec3) => Vec3, perRadian: number): { cloud: Guest; share: number }[] {
    if (this.pilot.standing || this.sizeShare === null) return [];
    const sizeShare = this.sizeShare;
    const all = this.sitesSeen(from, perRadian).filter((s) => s.site.gas !== null).sort((a, b) => b.big - a.big);
    const next = all[GASES]?.big ?? 0;
    return all.slice(0, GASES).map(({ site, big }) => ({ cloud: site.gas!, share: sizeShare(big) * Math.min(1, 4 * (big / Math.max(next, 1e-9) - 1)) })).filter((g) => g.share > 0.01);
  }

  /** Jets, beams and the pictures of quasars seen more than once (models/quasars.ts), fetched by those who look at one of them. */
  private art: QuasarArt | null = null;
  private askedArt: Promise<void> | null = null;
  /** True once that file is here, or cannot be had. */
  private artAnswered = false;
  private bringArt(): Promise<void> {
    return this.askedArt ??= import("./models/quasars").then(({ QuasarArt }) => {
      const art = new QuasarArt(this.gl);
      this.art = art;
      this.show.lamp = (m, eye) => {
        const t: Target = this.galaxies === null || 3 * m.index < this.seats.length ? { kind: "deep", layer: "galaxies", index: m.index } : { kind: "galaxy", ...this.galaxies.at(m.index) };
        return art.lamp(this.artName(t), m, this.quasarOf(t)?.hole?.suns ?? USUAL_HOLE, eye, NORTH);
      };
      this.answers++; // the card has more to say
      if (this.quasarOf(this.target) !== null && !this.pilot.travelling && !this.pilot.steered && art.reach(this.artName(this.target)) > 0) this.go(this.target);
      this.wake();
    }, (e: unknown) => console.warn("quasars are drawn without what is special about them", e)).finally(() => (this.artAnswered = true));
  }
  /** The name under which quasars.ts knows a target. */
  private artName(t: Target): string {
    return this.quasarOf(t)?.name ?? this.heartName(t.kind === "deep" && t.layer === "galaxies" ? t.index : t.kind === "mark" ? this.galaxyAt(t.index) : -1);
  }
  /** The stars that go round our own galaxy's black hole (models/heart.ts), fetched by those who look at its middle. */
  private circling: Heart | null = null;
  /** The card of the place among them. */
  heartCard: typeof HEART_CARD | null = null;
  /** The one fetch of them. It ends without an error when they cannot be had. */
  private askedHeart: Promise<void> | null = null;
  /** Whether that fetch has ended, with the stars or without. */
  private heartHere = false;
  private bringHeart(): void {
    if (this.askedHeart !== null || this.source === null) return;
    const { source } = this;
    this.askedHeart = import("./models/heart").then(async (m) => {
      this.circling = await m.loadHeart(source, this.points, this.lines);
      this.heartCard = m.HEART_CARD;
      this.wake();
    }).catch((e: unknown) => console.warn("the stars round the black hole are not here", e)) // without them one flies to the hole at once
      .then(() => { this.heartHere = true; });
  }
  /** Our galaxy as a body, and its stars by the million (galactic.ts). */
  galactic: Galactic | null = null;
  private async bringGalaxy(): Promise<void> {
    if (this.source === null) return;
    const { Galactic } = await import("./galactic");
    this.galactic = new Galactic(this.gl, this.bodies.noise, this.small, this.source, this.helper, this.stays, () => {
      if (this.target.kind === "far" && !this.placed) this.go(this.target); // a link asked for a star before the list of cubes was here
      this.wakeSoon();
    }, () => this.wakeSoon(5));
    this.wake();
  }
  /** The real stars of other galaxies (farstars.ts), fetched by those who leave ours. */
  strangers: FarStars | null = null;
  private askedStrangers: Promise<void> | null = null;
  private bringStrangers(): Promise<void> {
    const { source } = this;
    if (source === null) return Promise.resolve();
    return (this.askedStrangers ??= import("./farstars").then(async ({ FarStars }) => {
      this.strangers = await FarStars.open(this.gl, source, this.helper, this.small, () => this.wakeSoon(5));
      this.wake();
    }));
  }
  /** Far stars with planets (systems.ts). A link may be waiting for one. */
  private async bringHosts(): Promise<void> {
    if (this.source === null) return;
    this.hosts = await loadHosts(this.source);
    this.systems.clear();
    // Those that are in the tiles are drawn with them. The others are fainter than the tiles go, and get points of their own.
    this.alone = this.hosts.flatMap((h, i) => (h.tile === null ? [i] : []));
    this.hosts.forEach((h, i) => h.tile !== null && this.hostAt.set(`${h.tile.key}/${h.tile.row}`, i));
    const colour = new Uint8Array(4 * this.alone.length);
    this.alone.forEach((h, k) => writeStarColour(colour, 4 * k, this.hosts[h].heat ?? 5500));
    const [at, light] = [new Float32Array(this.alone.flatMap((h) => this.hosts[h].at)), new Float32Array(this.alone.map((h) => sunsOf(this.hosts[h].mag)))];
    this.points.setFamily("hosts", at, colour, light);
    void this.plant("hosts", at, light);
    const ids = this.stars.column("star_id");
    const near = Array.from(ids, (_, row) => row).filter((row) => this.power[row] > 0 && this.planetsOf(row).length > 0);
    this.points.setRings(new Float32Array([...near.flatMap((row) => this.starPlace(row)), ...this.hosts.flatMap((h) => h.at)]));
    const { target } = this;
    if (target.kind === "host" || target.kind === "world" || target.kind === "far") this.go(target);
    this.wakeSoon();
  }
  /** How crowded with galaxies space is, and its picture (crowding.ts, gl/web.ts). */
  private web: Web | null = null;
  private readonly around = { share: 0, want: 0 };
  private async bringWeb(): Promise<void> {
    if (this.source === null) return;
    const [{ loadCrowding, crowdingAt }, { Web }] = await Promise.all([import("./crowding"), import("./gl/web")]);
    const crowding = await loadCrowding(this.source);
    const web = new Web(this.gl, this.bodies.noise, crowding);
    await built(this.gl);
    this.web = web;
    this.crowdedAt = (p) => crowdingAt(crowding, p);
    this.wakeSoon();
    const { loadVoids, voidAt } = await import("./voids");
    this.voids = await loadVoids(this.source);
    this.voidAt = (p, ratio) => voidAt(this.voids, p, ratio);
    if (this.target.kind === "void") this.go(this.target); // a link asked for one before the list was here
  }
  /** The named voids. Empty until their list is here. */
  voids: readonly Void[] = [];
  private voidAt: (p: Vec3, ratio: number | null) => Void | null = () => null;
  /** Galaxies at a place beside the usual number; null where nobody has looked, or before the file is here. */
  private crowdedAt: (p: Vec3) => number | null = () => null;
  private felt: { readonly at: Vec3; readonly when: number; readonly was: Around } | null = null;
  /** What it is like where the eye is. Asked at most three times a second. */
  private feel(eye: Vec3): Around {
    const now = performance.now();
    const { felt } = this;
    if (felt !== null && (now - felt.when < 330 || (length(minus(felt.at, eye)) === 0 && now - felt.when < 3000))) return felt.was;
    const was = this.measure(eye);
    this.felt = { at: eye, when: now, was };
    return was;
  }
  private measure(eye: Vec3): Around {
    const far = length(eye);
    const round = (x: number): number | null => (Number.isFinite(x) ? Number(x.toPrecision(2)) : null);
    const there = far < 1e5 ? null : (this.strangers?.around(eye) ?? null);
    if (there !== null) return there.nearestLy < 0.25 ? { scale: "system", name: null, ratio: null, nearestLy: round(there.nearestLy), known: true } : { scale: "far stars", name: there.galaxy, ratio: null, nearestLy: round(there.nearestLy), known: true };
    if (far < 2e5) {
      const near = this.trees.get("stars");
      const star = Math.min(far, near === undefined ? Infinity : nearestIn(near.tree, near.at, eye, far), this.galactic?.nearest(eye) ?? Infinity, far < 3e4 ? Infinity : (this.strangers?.nearest(eye) ?? Infinity)); // the Large Cloud's stars are nearer than ours before we are in it
      if (star < 0.25) return { scale: "system", name: null, ratio: null, nearestLy: round(star), known: true };
      return { scale: "stars", name: this.galactic?.where(eye) ?? null, ratio: this.galactic === null ? null : round(this.galactic.crowded(eye)), nearestLy: round(star), known: true };
    }
    const ratio = this.crowdedAt(eye);
    return { scale: "galaxies", name: this.voidAt(eye, ratio)?.name ?? null, ratio: ratio === null ? null : round(ratio), nearestLy: round(Math.min(far, this.discs.nearest(eye), this.galaxies?.nearest(eye) ?? Infinity)), known: ratio !== null || this.web === null };
  }
  /** Fills the empty regions with colour, and makes the rest plainer. */
  showAround(on: boolean): void {
    this.around.want = on ? 1 : 0;
    if (this.calm) this.around.share = this.around.want;
    this.wake();
  }
  private clouds: Clouds | null = null;
  private asked = false;
  private async bringClouds(): Promise<void> {
    if (this.source === null || this.asked) return;
    this.asked = true;
    const { Clouds } = await import("./models/clouds");
    const clouds = await Clouds.bring(this.gl, this.bodies.noise, this.small, this.source, NORTH, () => this.wakeSoon(5));
    await built(this.gl);
    this.clouds = clouds;
    this.points.setFamily("clouds", ...this.clouds.points());
    if (this.target.kind === "nebula") this.go(this.target); // a link asked for one before the list was here
    this.labelled = this.built = 0;
    this.wakeSoon();
  }
  /** One cloud of the list, once it is here. */
  cloud(index: number): Cloud | null {
    return this.clouds?.list[index] ?? null;
  }
  /** The photograph that a cloud wears; null for one that is drawn from its numbers alone. */
  cloudPhoto(index: number): Photo | null {
    return this.clouds?.photoOf(index) ?? null;
  }
  /** How far the ball we look at is cut open, and how far it should be. */
  private open = { share: 0, want: 0, push: 0, last: 0 };
  private width = 1;
  private height = 1;
  private pixel = 1;
  private readonly sharpness = new Sharpness();
  private settledAt = 0;
  private frame = 0;
  private lastTime = 0;
  private lastDrawn = 0;
  private moving = true;
  private lost = false;
  private labels: Label[] = [];
  private readonly fades: Fades = new Map();
  private labelled = 0;
  private flown = 0;
  private flash = 0;
  private told = "";
  private readonly keys = new Set<string>();
  private readonly calm: boolean;
  /** Days since 2000 for the planets. Normally now. */
  days = daysSince2000(new Date());
  /** The same moment in the even time that orbits and spins are counted in. */
  private get even(): number {
    return evenTime(this.days);
  }
  private rate = 0;
  private live = true;
  /** What the page was last told of the day: a few times a second is enough to read. */
  private toldDays = this.days;
  private toldAt = 0;
  /** The day the drawn orbits are for: they turn a little in a decade. */
  private orbitsOf = this.days;
  figures = false;
  /** Draw the Earth's clouds. */
  cloudy = true;
  /** Show the Sun as cameras for ultraviolet light do. */
  ultra = false;
  onReport: (r: Report) => void = () => undefined;
  /** Told as each part of a picture begins, and null at its end. Only the measuring page listens (measure.ts). */
  onStage: ((stage: string | null) => void) | null = null;
  get flying(): boolean {
    return this.pilot.travelling;
  }
  /** The share of the screen's pixels, along each side, that we draw. */
  get sharp(): number {
    return this.sharpness.share;
  }
  /** The WebGPU worlds, once they are loaded; until then, and without WebGPU, `bodies` draws every world. */
  private worlds3: Worlds3 | null = null;
  private shots3: WorldShot[] = [];
  useWorlds(w: Worlds3 | null): void {
    this.worlds3 = w;
    this.wake();
  }

  /** A star that changes, once its life is loaded (living.ts), and the moment of its repeat we hold it at. */
  private alive: { readonly of: Living; readonly life: Life; hold: number | null; from: number } | null = null;
  /** Lets a star live. If we are looking at it, the eye goes to where a pair is best seen. True when it is held still, for eyes that want calm. */
  animate(of: Living, life: Life | null): boolean {
    const today = life?.beside?.waits === false ? life.beside.today : null; // two stars start where they are now
    this.alive = life === null ? null : { of, life, hold: this.calm ? (today ?? 0.22) : null, from: performance.now() - (today ?? 0.2) * REPEAT_MS };
    const t = this.target;
    if ((life?.radiusLy || life?.beside) && sameTarget(t, of) && !this.pilot.standing && !this.pilot.loose) {
      if (this.open.want === 1) this.lookInside(false, false);
      this.pilot.fly(this.goalFor(t), performance.now());
    }
    this.labelled = this.built = 0;
    this.wake();
    return this.calm && life !== null;
  }
  /** Turns since the dimmest moment, 0 to 1. */
  get beat(): number {
    const a = this.alive;
    return a === null ? 0 : (a.hold ?? (((performance.now() - a.from) / REPEAT_MS) % 1));
  }
  /** Holds the star at one moment of its repeat, or lets it run on from there. */
  holdBeat(at: number | null): void {
    if (this.alive === null) return;
    this.alive.from = performance.now() - this.beat * REPEAT_MS;
    this.alive.hold = at;
    this.wake();
  }
  /** The other star of a pair with a measured orbit, when we are near enough to see two: where it is now, from the star we are at. */
  private besideOf(t: Target): (Beside & { readonly from: Vec3 }) | null {
    const beside = this.lifeOf(t)?.beside;
    return beside === undefined || !this.sunLike() ? null : { ...beside, from: beside.at(beside.waits ? beside.today : this.beat) };
  }
  private lifeOf(t: Target): Life | null {
    return this.alive !== null && sameTarget(t, this.alive.of) ? this.alive.life : null;
  }

  constructor(canvas: HTMLCanvasElement, ink: HTMLCanvasElement, stars: Catalogue, space: Space, planets: Planets | null) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    const paper = ink.getContext("2d");
    if (gl === null || paper === null) throw new Error("WebGL2 is not available");
    this.canvas = canvas;
    this.ink = paper;
    this.gl = gl;
    this.stars = stars;
    this.space = space;
    this.planets = planets;
    this.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const log = [space.index.logMin, space.index.logMax] as const;
    this.finisher = new Finisher(gl);
    this.points = new PointLayers(gl, log);
    this.discs = new Discs(gl);
    const noise = noiseBlock(gl);
    this.backdrop = new Backdrop(gl);
    this.small = Math.min(screen.width, screen.height) < 700;
    this.show = new Show(gl, noise, this.points, this.small);
    this.show.apart = (at) => this.strangers?.apart(at) ?? null;
    this.portraits = new Portraits(this.gl, () => this.wakeSoon());
    this.show.ownOf = (index) => this.portraits.of(index);
    this.show.plant = (at, light) => this.helper.ask("tree", { at, light });
    this.show.onReady = () => {
      this.built = 0;
      this.wakeSoon();
    };
    this.bodies = new Bodies(gl, noise, this.small ? 6 : 12, () => this.wake());
    this.bodies.tiles.onReady = () => this.wake(); // the map of the world in front of you, and the next pieces are asked for by a picture
    this.warp = new Warp(gl);
    this.glare = new Glare(gl);
    this.lines = new Lines(gl);
    this.dark = plainTexture(gl, [0, 0, 0, 255]);

    const n = stars.rows;
    this.at = new Float32Array(n * 3);
    this.power = new Float32Array(n);
    const [l, b, mag, ly] = [stars.column("glon_deg"), stars.column("glat_deg"), stars.column("mag"), stars.derived.distLy];
    for (let i = 0; i < n; i++) {
      const known = ly[i] === ly[i];
      const p = place(l[i], b[i], known ? ly[i] : NaN);
      this.at.set(p, i * 3);
      // True brightness in Suns, as seen: from the magnitude and the distance alone.
      this.power[i] = known ? 10 ** (-0.4 * (mag[i] - 5 * Math.log10(ly[i] / 32.6156) - 4.83)) : 0;
    }
    // A star with no distance has no place in space. It is left out here and stays on the flat map's ring.
    const shown = this.at.map((x) => (x === x ? x : 1e9));
    this.points.setStars(shown, stars.derived.colourRgba, this.power);
    void this.plant("stars", this.at, this.power);
    const first = this.goalFor(this.target);
    this.pilot = new Pilot({ ...first, pose: { ...first.pose, dist: 9, yaw: first.pose.yaw - 0.7 } });
    this.pilot.calm = this.calm;
    // Opens with a slow pull back from the Sun's surroundings.
    if (this.calm) this.pilot.arrive(first);
    else this.pilot.fly(first, performance.now());

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener("webglcontextrestored", () => location.reload()); // why: every buffer is gone; starting again is simpler and as fast
    listen(canvas, this.hands());
    document.addEventListener("visibilitychange", () => this.wake());
    void this.bring();
  }

  // ---- loading what is not needed for the first picture ------------------------------------

  /** Takes in the named galaxies with their shapes. */
  private async seat(rows: Uint16Array, shapes: Int8Array): Promise<void> {
    const { discs, filled } = await this.helper.ask("seats", { rows, shapes, log: [this.space.index.logMin, this.space.index.logMax] });
    [this.seats, this.shapes, this.filled] = [discs.at, shapes, filled];
    this.discs.set(discs, this.discRoom);
  }
  /** The photographs that single galaxies have of their own. */
  private readonly portraits: Portraits;
  portraitOf(t: Target): Portrait | null {
    const model = this.galaxyModel(t);
    return model === null || 3 * model.index >= this.seats.length ? null : (this.portraits.all.get(model.index) ?? null);
  }
  /** What the photograph of each shows, in the same order. */
  private faces: Uint8Array | null = null;
  /** What the photograph of a galaxy shows; empty for all else and where nobody has judged it. */
  faceOf(t: Target): Face {
    const model = this.galaxyModel(t);
    return t.kind === "galaxy" ? (this.galaxies?.look(t)?.guessed.kind === false ? this.galaxies.face(t) : NO_FACE) : model === null ? NO_FACE : faceOf(this.faces, model.index);
  }
  /** Where a galaxy is, by its number: the named ones first, then those of the cubes. */
  private seatOf = (id: number): Vec3 => {
    if (3 * id < this.seats.length) return [this.seats[3 * id], this.seats[3 * id + 1], this.seats[3 * id + 2]];
    const t = this.galaxies!.at(id);
    return this.placeOf({ kind: "galaxy", ...t });
  };
  /** The galaxies and quasars without a name, in cubes (galaxies.ts). Fetched by those who leave our galaxy. */
  private galaxies: Galaxies | null = null;
  private askedGalaxies: Promise<Galaxies> | null = null;
  private bringGalaxies(): Promise<Galaxies> {
    return (this.askedGalaxies ??= this.openGalaxies());
  }
  private async openGalaxies(): Promise<Galaxies> {
    if (this.source === null) throw new Error("nobody said where the files are");
    const [{ Galaxies }, { loadGalaxies }, named] = await Promise.all([import("./galaxies"), import("./galaxytiles"), this.space.layer("galaxies")]);
    const { logMin, logMax } = this.space.index;
    const galaxies = new Galaxies(this.gl, this.source, this.helper, await loadGalaxies(this.source), this.discs, named, [logMin, logMax], this.discRoom, this.small, this.stays, () => this.wakeSoon(5));
    await built(this.gl);
    this.galaxies = galaxies;
    this.wake();
    return galaxies;
  }
  /** For how many cubes the galaxies can be more than points. */
  private get discRoom(): number {
    return this.small ? 40 : 150;
  }
  /** What is known of a galaxy or quasar of the cubes, with what is a guess marked as one. Null while its files are on the way, and for all else. */
  galaxyFacts(t: Target): GalaxyFacts | null {
    return t.kind === "galaxy" ? (this.galaxies?.facts(t) ?? null) : null;
  }
  /** The quasars that people know by name, by survey and number (quasarstories.ts). The page brings them after the first picture. */
  quasars: ReadonlyMap<string, FamousQuasar> = new Map();
  quasarOf(t: Target): FamousQuasar | null {
    if (t.kind === "deep") return t.layer === "galaxies" ? (this.quasars.get(this.deepNames?.galaxies?.[t.index]?.toLowerCase() ?? "") ?? null) : null;
    const who = this.galaxyFacts(t)?.who;
    return who == null ? null : (this.quasars.get(`${who.list} ${who.number}`) ?? null);
  }
  /** Its number in a survey, for a link; null before that is here. */
  listed(t: Target): Listed | null {
    if (t.kind === "invented") return 3 * t.galaxy < this.seats.length ? null : (this.galaxies?.listed(this.galaxies.at(t.galaxy)) ?? null);
    return t.kind === "galaxy" ? (this.galaxies?.listed(t) ?? null) : t.kind === "far" && elsewhere(t) ? (this.strangers?.listed(t) ?? null) : null;
  }
  /** How many questions about single galaxies have been answered, also with no: each time a card has something new to say. */
  private answers = 0;
  /** What each number that somebody asked for turned out to be: null where it is not on our map. */
  private readonly lookedUp = new Map<string, Target | "wait" | null>();
  /** Finds a galaxy by its number in a survey, or a star of another galaxy by Gaia's. The page asks again after "wait". */
  lookUp({ list, number, way }: Listed): Target | "wait" | null {
    const code = `${list}-${number}-${way ?? ""}`;
    const have = this.lookedUp.get(code);
    if (have !== undefined) return have;
    this.lookedUp.set(code, "wait");
    const search = async (): Promise<Target | null> => {
      if ((FAR_GALAXIES as readonly string[]).includes(list)) {
        await this.bringStrangers();
        const star = (await this.strangers?.find({ list, number, way })) ?? null;
        return star === null ? null : this.asKnown({ kind: "far", ...star });
      }
      const all = await this.bringGalaxies();
      const row = await all.find({ list, number, way });
      if (row !== null) await all.bring(row);
      return row === null ? null : this.asKnown({ kind: "galaxy", ...row });
    };
    void search().then((found) => {
      this.lookedUp.set(code, found);
      const t = this.target;
      if (t.kind === "listed" && t.list === list && t.number === number && found !== null) this.go(found);
      this.answers++;
      this.wake();
    }, (e: unknown) => {
      console.warn("this number could not be looked up", e);
      this.lookedUp.delete(code); // a lost connection can be tried again
    });
    return "wait";
  }
  /** The cubes of galaxies whose numbers were asked for, and came or could not be had. */
  private readonly numbered = new Set<string>();
  /** Fetches what a card says about one of them. */
  private async ask(t: Target): Promise<void> {
    if (t.kind !== "galaxy") return;
    const all = await this.bringGalaxies();
    await Promise.all([all.bring(t), all.who(t)]);
    this.answers++;
    this.labelled = this.built = 0;
    this.wake();
  }
  private async bring(): Promise<void> {
    await null; // why: the page says where the files are, and what to look at, just after it has made us
    const out = amongGalaxies(this.target);
    const sky = () => this.wear(this.small ? "sky_small" : "sky");
    if (!out) {
      sky();
      this.pictured();
    }
    const get = async (id: SpaceLayer) => {
      const rows = await this.space.layer(id);
      this.layers.set(id, rows);
      if (id === "galaxies") {
        const [shapes, faces] = await Promise.all([this.space.shapes(), this.space.faces().catch((e: unknown) => (console.warn("faces are guessed from types", e), null))]);
        this.faces = faces;
        await this.seat(rows, shapes);
        const listed = this.source === null ? new Map<number, Portrait>() : await loadPortraits(this.source, shapes.length / SHAPE_BYTES).catch((e: unknown) => (console.warn("the galaxies keep borrowed photographs", e), new Map<number, Portrait>()));
        this.portraits.set(everyPortrait(this.famousRows(), listed, (row) => shapes[SHAPE_BYTES * row + 4] < 20));
        this.discs.wearOwn(this.portraits.all);
      }
      this.points.setLayer(id, rows);
      if (id !== "hot" && id !== "galaxies") this.helper.ask("layer", { rows, log: [this.space.index.logMin, this.space.index.logMax], most: MOST_POWER }).then((grown) => this.trees.set(id, { ...grown, light: powerOf }), (e: unknown) => console.warn("these can be seen and not pointed at", e));
      // A link can ask for a thing before the file that says where it is has come.
      const t = this.target;
      if ((t.kind === "deep" && t.layer === id) || ((t.kind === "invented" || t.kind === "site") && id === "galaxies") || (t.kind === "mark" && this.rowAt(t.index)?.layer === id)) {
        // Who has moved since they came stays where they are. Until 2026-12-27 one who zoomed into Andromeda at once was thrown back out here.
        if (t.kind === "mark" && this.pilot.steered && this.placed) this.rename(this.asKnown(t));
        else this.go(t);
      }
      this.wakeSoon();
    };
    await this.bringGalaxy().catch((e: unknown) => console.warn("the galaxy's own file is not here", e)); // the photograph and the first list stand without it
    void import("./interiors").then((m) => {
      this.inner = m;
      this.told = ""; // the card has a button for it
      this.wake();
    }, (e: unknown) => console.warn("what lies in stars and worlds is not here", e));
    // What the first picture needs comes first: out there the galaxies and the web between them, in here the stars alone.
    const web = () => this.bringWeb().catch((e: unknown) => console.warn("the map of voids is not here", e)); // the galaxies stand without it
    if (out) {
      await this.bringGalaxies().catch((e: unknown) => console.warn("the far galaxies are not here", e));
      await web();
      this.pictured();
    }
    await this.stays;
    if (out) sky();
    for (const id of ["clusters", "globulars", "hot", "galaxies"] as const) await get(id).catch(() => undefined); // one missing layer must not stop the rest
    await this.bringHosts().catch((e: unknown) => console.warn("the list of far planets is not here", e));
    if (!out) await web();
    this.show.fetch(); // before anybody flies to a galaxy, so that it is there on arrival
    this.bringArt();
    await this.bringClouds().catch((e: unknown) => console.warn("the clouds are not here", e)); // the rest stands without them
    this.pack({ kind: "body", name: "Earth" }); // where most people go first
  }

  /** Asks for a picture once; until it is there, null. */
  private wear(name: string): WebGLTexture | null {
    const have = this.pictures.get(name);
    if (have !== undefined) return have;
    this.pictures.set(name, null);
    loadPicture(this.gl, `/data/pictures/${name}.webp`).then(
      (t) => {
        this.pictures.set(name, t);
        this.wake();
      },
      (e: unknown) => console.warn("a picture did not come, so the plain grey stays", e),
    );
    return null;
  }

  planetNames: PlanetNames = NO_PLANET_NAMES;
  deepNames: { readonly [layer: string]: readonly string[] } | null = null;
  /** The page brings the names. A link to a place in another galaxy waits for them, since its list goes by the galaxy's name. */
  nameDeep(names: { readonly [layer: string]: readonly string[] }): void {
    this.deepNames = names;
    if (this.target.kind === "site") this.go(this.target);
  }
  setText(text: StarText): void {
    this.text = text;
    this.called = text.proper.flatMap((name, row) => (name !== "" && this.power[row] > 0 ? [row] : []));
    this.labelled = this.built = 0;
    this.wakeSoon();
  }
  /** The measured shape of a star that bulges as it spins, or null. */
  spunOf(t: Target): Spun | null {
    const name = t.kind === "star" ? (this.text?.proper[t.row] ?? "") : "";
    return Object.hasOwn(SPUN, name) ? SPUN[name] : null;
  }
  /** The measured disc of gas round a hot star, or null. */
  discOf(t: Target): GasDisc | null {
    const name = t.kind === "star" ? (this.text?.name[t.row] ?? "") : "";
    return Object.hasOwn(DISCS, name) ? DISCS[name] : null;
  }

  // ---- what things are and where -----------------------------------------------------------

  starPlace(row: number): Vec3 {
    // From the angles again, in 64-bit numbers: the 32-bit copy on the card is too coarse close up.
    return place(this.stars.column("glon_deg")[row], this.stars.column("glat_deg")[row], this.stars.derived.distLy[row]);
  }
  starNumbers(row: number): StarNumbers {
    const T = this.stars.column("teff_k")[row];
    const kelvin = T > 0 ? T : 5500;
    const L = this.stars.column("lum_lsun")[row];
    // Where nobody has measured all its light, it follows from what we see of it: a hot star gives most of it in the ultraviolet.
    const lightSuns = L > 0 ? L : allLight(4.83 - 2.5 * Math.log10(Math.max(this.power[row], 1e-5)), kelvin);
    const R = this.spunOf({ kind: "star", row })?.waist ?? this.stars.column("radius_rsun")[row];
    return { kelvin, lightSuns, radiusSuns: R > 0 ? R : Math.sqrt(lightSuns) * (5772 / kelvin) ** 2 };
  }
  planetsOf(row: number): readonly Planet[] {
    return this.planets?.get(this.stars.column("star_id")[row]) ?? [];
  }
  /** Far stars with planets. Empty until their list is here. */
  hosts: readonly Host[] = [];
  /** Which of them are not in the tiles. */
  private alone: readonly number[] = [];
  private readonly hostAt = new Map<string, number>();
  private readonly systems = new Map<string, System>();
  /** The star and planets that a target belongs to: one of our own stars, or one of the far list. Null for anything else. */
  systemOf(t: Target): System | null {
    const key = t.kind === "star" || t.kind === "planet" ? `star${t.row}` : t.kind === "host" ? `host${t.index}` : t.kind === "world" ? `host${t.host}` : null;
    if (key === null) return null;
    let system = this.systems.get(key) ?? null;
    if (system === null) {
      if (t.kind === "star" || t.kind === "planet") {
        const numbers = this.starNumbers(t.row);
        system = { id: key, at: this.starPlace(t.row), numbers, mass: massGuess(numbers), planets: this.planetsOf(t.row) };
      } else {
        const host = this.hosts[t.kind === "world" ? t.host : (t as { index: number }).index];
        if (host === undefined) return null;
        system = systemOfHost(host);
      }
      this.systems.set(key, system);
    }
    return system;
  }
  /** The target that means planet `index` of the same star as `t`. */
  private planetTarget(t: Target, index: number): Target {
    return t.kind === "host" ? { kind: "world", host: t.index, index } : t.kind === "world" ? { kind: "world", host: t.host, index } : { kind: "planet", row: (t as { row: number }).row, index };
  }
  private isPlanet(t: Target): t is Extract<Target, { kind: "planet" | "world" }> {
    return t.kind === "planet" || t.kind === "world";
  }

  /** A star of the tiles: from its brightness and colour alone, so its size is a fair guess. Null until its cube is here. */
  farNumbers(t: FarTarget): (StarNumbers & { readonly mag: number; readonly measured: boolean }) | null {
    const tile = this.farTile(t);
    if (tile === null) return null;
    const heat = this.storyOf({ kind: "far", ...t })?.kelvin ?? tile.kelvin(t.row); // a spectrum tells it better than a colour
    const [mag, kelvin] = [tile.mag(t.row), heat ?? 5500];
    const lightSuns = allLight(mag, kelvin);
    return { kelvin, lightSuns, radiusSuns: Math.sqrt(lightSuns) * (5772 / kelvin) ** 2, mag, measured: heat !== null };
  }
  private farTile(t: FarTarget): Tile | null {
    return (elsewhere(t) ? this.strangers?.tile(t) : this.galactic?.tile(t.key)) ?? null;
  }
  private readonly imagined = new Map<string, ImaginedStar>();
  /** What the dice say of an invented star. Null while its galaxy is not here, and for a cube that is empty. Kept, because the numbers of a galaxy can go again when others need the room. */
  inventedStar(t: Target): ImaginedStar | null {
    if (t.kind !== "invented") return null;
    const key = `${t.galaxy}/${t.size}/${t.cube.join()}`;
    const known = this.imagined.get(key);
    if (known !== undefined) return known;
    const model = this.modelOf(t.galaxy);
    const star = model === null ? null : this.show.star(model, t.size, t.cube);
    if (model === null || star === null) return null;
    const { mag, kelvin } = starSort(star);
    const lightSuns = allLight(mag, kelvin);
    const made = { ...star, mag, kelvin, lightSuns, radiusSuns: Math.sqrt(lightSuns) * (5772 / kelvin) ** 2, home: model, homeName: this.nameOf(this.galaxyTarget(t.galaxy)) };
    this.imagined.set(key, made);
    return made;
  }
  private galaxyTarget(id: number): Target {
    return 3 * id < this.seats.length ? { kind: "deep", layer: "galaxies", index: id } : { kind: "galaxy", ...this.galaxies!.at(id) };
  }
  /** The galaxy that a target is or stands in, as it is drawn. */
  private homeModel(t: Target): GalaxyModel | null {
    return t.kind === "invented" ? (this.inventedStar(t)?.home ?? null) : t.kind === "site" ? (3 * t.galaxy < this.seats.length ? this.modelOf(t.galaxy) : null) : this.galaxyModel(t);
  }
  /** The galaxy that a target is or stands in, as a place with places of its own. Null for ours, and where even its type is a guess, since its arms would be one too. */
  galaxyRound(t: Target): { readonly model: GalaxyModel; readonly whole: Target } | null {
    if (t.kind === "mark" && / Cluster$/.test(this.space.index.landmarks[t.index].name)) return null; // a cluster of galaxies has no arms; its biggest galaxy is a place of its own
    const model = this.homeModel(t);
    if (model === null || model.index === FARTHEST_ID) return null; // nobody has seen an arm or a middle in the farthest one
    const whole = this.galaxyTarget(model.index);
    const facts = this.galaxyFacts(whole);
    return facts?.guessed.kind || facts?.quasar ? null : { model, whole };
  }
  /** What people tell about a star of another galaxy; null for all that are not famous. */
  storyOf(t: Target): Named | null {
    return t.kind === "far" && elsewhere(t) ? (this.strangers?.story(t) ?? null) : null;
  }
  /** What is known of a star of another galaxy. Null for all else, and until its numbers have come. */
  farStarFacts(t: Target): FarFacts | null {
    return t.kind === "far" && elsewhere(t) ? (this.strangers?.facts(t) ?? null) : null;
  }
  /** What Gaia calls a star of the tiles and how sure its distance is; the page asks when it shows a card. */
  async farAbout(t: FarTarget): Promise<About | null> {
    const about = (await (elsewhere(t) ? this.strangers?.about(t) : this.galactic?.about(t))) ?? null;
    if (about !== null) this.farNames.set(farCode(t), `Gaia ${t.in === undefined ? "DR3" : "DR4"} ${about.id}`);
    this.answers++;
    this.labelled = 0;
    this.wake();
    return about;
  }
  /** False while we wait for the place of what was asked for. */
  private placed = true;
  private readonly farNames = new Map<string, string>();
  placeOf(t: Target): Vec3 {
    switch (t.kind) {
      case "sun": return [0, 0, 0];
      case "body": return bodyPlace(bodyNamed(t.name)!, this.even);
      case "star": return this.starPlace(t.row);
      case "far": return (elsewhere(t) ? this.strangers?.place(t) : this.galactic?.tile(t.key)?.place(t.row)) ?? [0, 0, 0];
      case "host": return this.hosts[t.index]?.at ?? [0, 0, 0];
      case "planet":
      case "world": {
        const system = this.systemOf(t);
        return system === null ? [0, 0, 0] : plus(system.at, orbitOf(system, t.index).from);
      }
      case "deep": {
        const rows = this.layers.get(t.layer);
        return rows === undefined ? [0, 0, 0] : this.space.placeOf(rows, t.index);
      }
      case "galaxy": return this.galaxies?.tile(t.key)?.place(t.row) ?? [0, 0, 0];
      case "invented": return this.inventedStar(t)?.place ?? [0, 0, 0];
      case "site": return this.siteAt(t)?.at ?? [0, 0, 0];
      case "listed": return [0, 0, 0];
      case "mark": {
        // why not the landmark's own place: it is rounded, and the thing drawn there stands where its row says.
        const thing = this.rowAt(t.index);
        return thing === null ? this.space.index.landmarks[t.index].at : this.space.placeOf(this.layers.get(thing.layer)!, thing.index);
      }
      case "own": return this.own === null ? [0, 0, 0] : [this.own.at[3 * t.index], this.own.at[3 * t.index + 1], this.own.at[3 * t.index + 2]];
      case "nebula": return this.cloud(t.index) === null ? [0, 0, 0] : this.clouds!.place(t.index);
      case "void": return this.voids[t.index]?.at ?? [0, 0, 0];
      case "field": return this.field === null ? [0, 0, 0] : fieldPlace(this.field.data, t.index, STRETCH).at;
      case "scene": return t.id === "galaxy" ? this.space.index.landmarks[0].at : t.id === "group" ? this.between() : [0, 0, 0];
    }
  }

  /** Half way to the Andromeda Galaxy: near enough the middle of our group of galaxies. */
  private between(): Vec3 {
    const other = this.space.index.landmarks.find((m) => m.name === "Andromeda Galaxy");
    return scaled(other?.at ?? [1, 0, 0], 0.5);
  }

  /** The radius of a named galaxy's disc in light years, or null where nobody has measured it. */
  galaxyRadius(index: number): number | null {
    const code = this.shapes?.[index * 5 + 3] ?? 0;
    return code > 0 ? 100 * 10 ** (code / 20) : null;
  }

  has(layer: NamedLayer3): boolean {
    return this.layers.has(layer);
  }
  /** What a thing beyond the stars has in its middle, if that is a black hole we can defend. */
  hole(t: Target): (Hole & { readonly source: string | null; readonly where: string; readonly off?: number; /** How a famous quasar was weighed. */ readonly told?: HoleWeight | null }) | null {
    const s = this.sleeper(t);
    if (s !== null) return { at: s.at, suns: s.suns, fed: s.feeds === null ? 0 : 1, wide: s.feeds !== null, axis: this.sleeperAxis(s), seed: chance(s.name, 1), source: s.feeds?.weighed ?? "Gaia DR4", where: s.name };
    if (t.kind === "mark" && t.index === 0) {
      const { suns, fed, source } = WEIGHED["Centre of the Milky Way"];
      return { at: this.placeOf(t), suns, fed, source, axis: [0, 0, 1], seed: 0.4, where: "the Milky Way" };
    }
    const model = this.galaxyModel(t);
    if (model === null) return null;
    const known = this.heartName(model.index);
    const listed = Object.hasOwn(WEIGHED, known) ? undefined : this.space.measured.galaxies.get(model.index);
    // A quasar is a big hole at its meal. Nobody has weighed most of them, so it gets a usual weight for one: some hundreds of millions of Suns.
    const facts = this.galaxyFacts(t);
    const quasar = facts?.quasar ?? false;
    if (facts?.guessed.kind && !quasar) return null; // what is drawn there is a guess, and a hole in a guess would be one too many
    const told = this.quasarOf(t);
    const suns = told?.hole?.suns ?? listed?.suns ?? (quasar ? USUAL_HOLE : model.recipe.holeSuns);
    if (suns === 0) return null;
    const where = told?.name || known || this.deepNames?.galaxies?.[model.index] || "this galaxy";
    return { where: / (Galaxy|Cloud)$/.test(where) ? `the ${where}` : where, at: model.at, suns, fed: quasar || told !== null ? 1 : model.recipe.fed, axis: this.art?.way(this.artName(t), model.at, NORTH) ?? model.axis, seed: model.seed, source: told?.hole ? null : (listed?.by ?? WEIGHED[known]?.source ?? null), off: listed?.off, told: told?.hole ?? null };
  }
  /** The black hole that a landmark is, if it is one with a star beside it: asleep, or feeding on that star. */
  sleeper(t: Target): Sleeper | null {
    const { near } = this.space.measured;
    return t.kind === "mark" ? (near[t.index - (this.space.index.landmarks.length - near.length)] ?? null) : null;
  }
  private sleeperAxis = (s: Sleeper): Vec3 => cross(s.axes[0], s.axes[1]);
  /** The galaxy a target is, or is the middle of. */
  private galaxyModel(t: Target): GalaxyModel | null {
    if (this.isFarthest(t)) return this.farthest();
    const row = t.kind === "deep" && t.layer === "galaxies" ? t.index : t.kind === "galaxy" ? (this.galaxies?.has(t) ? this.galaxies.idOf(t) : -1) : t.kind === "mark" ? this.galaxyAt(t.index) : -1;
    return row < 0 ? null : this.modelOf(row);
  }
  isFarthest(t: Target): boolean {
    return t.kind === "mark" && this.space.index.landmarks[t.index].name === FARTHEST;
  }
  /** What the card of the farthest galaxy says after whom its distance is from; nothing for all else. */
  alsoMeasured(t: Target): string {
    return this.isFarthest(t) ? FARTHEST_WORDS : (this.art?.known(this.artName(t))?.words ?? "");
  }
  /** The papers behind what is special about it. */
  measuredBy(t: Target): readonly RefId[] {
    return this.art?.known(this.artName(t))?.by ?? [];
  }
  private farthestModel: GalaxyModel | null = null;
  private farthest(): GalaxyModel {
    if (this.farthestModel !== null) return this.farthestModel;
    const { at } = this.space.index.landmarks.find((m) => m.name === FARTHEST)!;
    this.points.setFamily("farthest", new Float32Array(3), Uint8Array.of(158, 200, 255, 255), Float32Array.of(1));
    return (this.farthestModel = young(this.show.model(FARTHEST_ID, at, farthestShape(at, NORTH), null, NO_FACE)));
  }
  private modelOf(id: number): GalaxyModel | null {
    if (this.filled === null) return null;
    if (3 * id < this.seats.length) return this.show.model(id, this.seatOf(id), this.filled.subarray(SHAPE_BYTES * id, SHAPE_BYTES * (id + 1)), this.heartName(id), faceOf(this.faces, id));
    const look = this.galaxies?.look(this.galaxies.at(id)) ?? null;
    if (look === null) return null;
    const t = this.galaxies!.at(id), facts = t.key.startsWith("q") ? this.galaxies!.facts(t) : null;
    return this.show.model(id, this.seatOf(id), look.shape, "", look.face, facts === null ? 0 : 10 ** (0.4 * (SUN_RED - facts.mag)));
  }
  /** The name under which its black hole may have been weighed. */
  private heartName(row: number): string {
    for (const [mark, found] of this.markRows) if (found?.layer === "galaxies" && found.index === row) {
      const { name } = this.space.index.landmarks[mark];
      return name === "Virgo Cluster" ? "Messier 87" : name; // the cluster's landmark is the galaxy in its heart
    }
    return "";
  }
  /** The star cluster a target is, with the usual numbers for its kind. */
  private clusterOf(t: Target): Cluster | null {
    const found = t.kind === "mark" ? this.rowAt(t.index) : t.kind === "deep" ? t : null;
    if (found === null || found.layer === "galaxies" || !this.layers.has(found.layer)) return null;
    return this.clusterAt(found.layer, found.index);
  }
  /** For a landmark that is a star cluster: which one. Null for all else. */
  clusterRow(mark: number): { readonly layer: "clusters" | "globulars"; readonly index: number } | null {
    const row = this.rowAt(mark);
    return row === null || row.layer === "galaxies" ? null : { layer: row.layer, index: row.index };
  }
  /** For a landmark that is a galaxy, or a crowd named after the one in its heart: which row it is. Null for all else. */
  galaxyRow(mark: number): number | null {
    const row = this.rowAt(mark);
    return row?.layer === "galaxies" ? row.index : null;
  }
  private clusterAt(layer: "clusters" | "globulars", index: number): Cluster {
    const at = this.space.placeOf(this.layers.get(layer)!, index);
    const id = `${layer}${index}`;
    // Our list holds every star down to magnitude 6.5 as seen from home, and the Sun's own magnitude is 4.74 from 10 parsecs.
    const most = 10 ** ((4.74 - 6.5) / 2.5) * (length(at) / 32.616) ** 2;
    const own = this.clusterNumbers(layer, index);
    // How deep a flat cluster is along our line of sight nobody has measured: we make it as deep as it is long.
    const packing = { ...(own.core > 0 && own.half > 0 ? { coreLy: own.core } : {}), ...(own.flat > 0 ? { pressed: { along: wayOf(unit(at), [0, 0, 1], own.turn + 90, 90), by: own.flat } } : {}), blueness: bluenessOf(own.blue, own.metals) };
    if (layer === "globulars") return { id, at, most, ...packing, halfLy: own.half || 10, years: 1.2e10, count: own.suns > 0 ? Math.min(40_000, starsIn(own.suns, 1.2e10, 0.55)) : 40_000 };
    const years = own.age > 0 ? 10 ** own.age : 2e8;
    return { id, at, most, halfLy: own.half || 7, years, count: own.suns > 0 ? Math.max(20, Math.min(12_000, starsIn(own.suns, years, 0.3))) : 400 };
  }
  /** Half-width in light years, age as a power of ten and weight in Suns; 0 where nobody has measured it. `ageBy` says who found the age.
   * For a ball of old stars also the width of its core, how flat it looks and how it lies (see `GlobularNumbers`). */
  clusterNumbers(layer: "clusters" | "globulars", index: number): { readonly half: number; readonly age: number; readonly suns: number; readonly ageBy: string; readonly core: number; readonly flat: number; readonly turn: number; readonly blue: number | null; readonly metals: number | null } {
    const { [layer]: c, clusters, globulars, agePapers } = this.space.measured;
    const old = layer === "globulars";
    const of = (column: readonly number[]): number => (old ? (column[index] ?? 0) : 0);
    return {
      half: c.half[index] ?? 0, age: c.age[index] ?? 0, suns: c.suns[index] ?? 0,
      ageBy: old ? "" : (agePapers[clusters.ageBy[index] ?? -1] ?? ""),
      core: of(globulars.core), flat: of(globulars.flat), turn: of(globulars.turn),
      blue: old ? (globulars.blue[index] ?? null) : null, metals: old ? (globulars.metals[index] ?? null) : null,
    };
  }

  /** How wide and how far every named galaxy is, for ranking one among them; NaN where nobody has measured it. */
  galaxyScales(): { readonly wide: Float64Array; readonly far: Float64Array } {
    const n = (this.layers.get("galaxies")?.length ?? 0) / 3;
    return {
      wide: Float64Array.from({ length: n }, (_, i) => this.galaxyRadius(i) ?? NaN),
      far: Float64Array.from({ length: n }, (_, i) => Math.hypot(this.seats[3 * i], this.seats[3 * i + 1], this.seats[3 * i + 2])),
    };
  }

  /** 1 round, 2 lens-shaped, 3 spiral, 4 barred spiral, 5 no clear shape, 6 round, small and faint, 0 not known. */
  galaxyType(index: number): number {
    const code = this.shapes?.[index * 5 + 4] ?? 0;
    return code === 11 ? 6 : Math.floor(code / 10);
  }

  /** The radius things are circled at: a flattened world's widest. */
  private radiusOf(t: Target): number {
    if (t.kind === "sun") return SUN_RADIUS_LY;
    if (t.kind === "body") return widestKm(bodyNamed(t.name)!) / KM_PER_LY;
    if (t.kind === "star") return this.lifeOf(t)?.radiusLy ?? this.starNumbers(t.row).radiusSuns * SUN_RADIUS_LY;
    if (t.kind === "far") return this.storyOf(t)?.dark ? 0 : this.lifeOf(t)?.radiusLy ?? (this.farNumbers(t)?.radiusSuns ?? 1) * SUN_RADIUS_LY;
    if (t.kind === "invented") return (this.inventedStar(t)?.radiusSuns ?? 1) * SUN_RADIUS_LY;
    if (t.kind === "host") return (this.systemOf(t)?.numbers.radiusSuns ?? 1) * SUN_RADIUS_LY;
    if (this.isPlanet(t)) {
      const system = this.systemOf(t);
      return system === null ? EARTH_RADIUS_LY : orbitOf(system, t.index).radiusLy; // a link can come before the list
    }
    if (t.kind === "field" && this.field !== null) return fieldPlace(this.field.data, t.index, STRETCH).radius * 0.7;
    return 0;
  }

  /** How far a thing with no surface reaches. */
  private spread(t: Target): number {
    return t.kind === "nebula" ? (this.clouds?.radius(t.index) ?? 0) : t.kind === "site" ? (this.siteAt(t)?.radiusLy ?? 0) : t.kind === "void" ? (this.voids[t.index]?.radiusLy ?? 0) : t.kind === "galaxy" ? (this.galaxyFacts(t)?.radiusLy ?? 0) : t.kind === "deep" && t.layer === "galaxies" ? (this.galaxyRadius(t.index) ?? 0) : 0;
  }

  /** How wide the dark middle of a black hole looks, or 0: light within 2.6 times its radius falls in. */
  private shadowOf(t: Target): number {
    const hole = this.hole(t);
    return hole === null ? 0 : 2.6 * holeRadiusLy(hole.suns);
  }

  /** The view a thing is first shown in: from where, how far, which way is up, and how near you may come. */
  private goalFor(t: Target): Goal {
    const p = this.closePose(t);
    const radius = this.radiusOf(t);
    const low = t.kind === "body" ? bodyNamed(t.name)!.low : 0.25;
    // On a tall, narrow screen the width decides what fits, so stand farther back.
    const dist = this.width < this.height && t.kind !== "void" ? (p.dist * 0.92 * this.height) / this.width / (this.height / this.width > 1.6 ? 1.25 : 1) : p.dist;
    const hole = this.hole(t);
    return { pose: { ...p, dist }, radius, floor: radius > 0 ? radius * low : hole !== null ? holeRadiusLy(hole.suns) * 2.2 : Math.max(1e-9, dist * 1e-4) };
  }
  /** The least distance from which a thing of this radius fits across the screen: farther off on a phone held upright. */
  private fitting(radius: number): number {
    return (radius / Math.tan((this.pilot.fov * Math.PI) / 360) * Math.max(1, this.height / Math.max(1, this.width))) / 0.88;
  }

  private closePose(t: Target): Pose {
    const focus = this.placeOf(t);
    const solar = t.kind === "sun" || t.kind === "body" || (t.kind === "scene" && t.id === "solar");
    if (t.kind === "scene") {
      const s = SCENES3[t.id];
      if (t.id === "group") {
        // Square to the line between the two big ones, so that both stand in the picture side by side.
        const [x, y] = unit(focus);
        // On a phone held upright the two would stand at the edges, so stand back a little more.
        return { focus, dist: s.dist * (this.width < 0.6 * this.height ? 1.35 : 1), ...anglesFor([y, -x, s.pitch], GALAXY_UP), basis: GALAXY_UP };
      }
      return { focus, dist: s.dist, yaw: t.id === "galaxy" ? Math.PI : 2.6, pitch: s.pitch, basis: solar ? basisFor(ECLIPTIC_POLE) : GALAXY_UP };
    }
    const system = this.isPlanet(t) ? this.systemOf(t) : null;
    const basis = solar ? basisFor(ECLIPTIC_POLE) : system !== null && this.isPlanet(t) ? basisFor(orbitOf(system, t.index).up) : GALAXY_UP;
    if (t.kind === "body" || this.isPlanet(t)) {
      // From the day side, a little to one side, so that some of the night shows.
      const star = t.kind === "body" ? ([0, 0, 0] as const) : (this.systemOf(t)?.at ?? [0, 0, 0]);
      const { yaw } = anglesFor(minus(star, focus), basis);
      const wide = t.kind === "body" && t.name === "Saturn" ? 7.2 : 4.1;
      return { focus, dist: this.radiusOf(t) * wide, yaw: yaw + 0.75, pitch: 0.3, basis };
    }
    const plane = this.lifeOf(t)?.basis;
    // A pair is first shown from the Earth's side, where the stars hide each other as they do for us.
    if (plane) return { focus, dist: Math.max(this.radiusOf(t) * 3.7, this.fitting(this.radiusOf(t))), ...anglesFor(scaled(focus, -1), plane), basis: plane };
    const worlds = t.kind === "star" || t.kind === "host" ? this.systemOf(t) : null;
    const wide = worlds === null ? null : openingOrbit(worlds);
    // Slantwise from above, so that nobody takes a star with planets for a bare one.
    if (wide !== null) return { focus, dist: Math.max(this.radiusOf(t) * 5, this.fitting(wide.orbit * 0.85)), yaw: this.pilot?.pose.yaw ?? 2.6, pitch: 0.6, basis: basisFor(wide.up) };
    // Two stars: slantwise from above their orbit, so that one sees the whole round.
    const round = this.lifeOf(t)?.beside;
    if (round) return { focus, dist: Math.max(this.radiusOf(t) * 5, this.fitting(round.reach)), ...facing(round) };
    // Upright and a little from above, so that one sees the bulge of its waist and one bright pole.
    const spun = this.spunOf(t);
    if (spun !== null) return { focus, dist: Math.max(this.radiusOf(t) * 5, this.fitting(this.radiusOf(t))), yaw: this.pilot?.pose.yaw ?? 2.6, pitch: 0.48, basis: basisFor(poleOf(spun, unit(focus), NORTH)) };
    // Slantwise from above, so that the disc is a ring with room round it and not a line.
    const disc = this.discOf(t);
    if (disc !== null) return { focus, dist: Math.max(this.radiusOf(t) * 5, this.fitting(this.radiusOf(t) * Math.min(disc.wide, 9))), yaw: this.pilot?.pose.yaw ?? 2.6, pitch: 0.42, basis: basisFor(discPole(disc, unit(focus), NORTH)) };
    const story = this.storyOf(t);
    // From our side and with north up, as in every photograph of it.
    if (story !== null && story.remains !== null) return { focus, dist: this.fitting(story.remains), ...anglesFor(scaled(focus, -1), basisFor(NORTH)), basis: basisFor(NORTH) };
    if (story?.dark) return { focus, dist: 60, yaw: this.pilot?.pose.yaw ?? 2.6, pitch: 0.2, basis }; // nothing is there to see, so the place is shown among its neighbours
    if (t.kind === "star" || t.kind === "sun" || t.kind === "far" || t.kind === "invented" || t.kind === "host") return { focus, dist: this.radiusOf(t) * 5, yaw: this.pilot?.pose.yaw ?? 2.6, pitch: 0.2, basis };
    if (t.kind === "own") return { focus, dist: Math.max(length(focus) * 0.12, 1e-7), yaw: this.pilot?.pose.yaw ?? 2.6, pitch: 0.3, basis };
    // Things beyond the stars are shown from our side, so they look as they do from here.
    const back = anglesFor(scaled(focus, -1), GALAXY_UP);
    if (t.kind === "nebula") {
      // As upright as in the picture that people know.
      const up = this.clouds?.up(t.index) ?? null, own = up === null ? basis : basisFor(up);
      return { focus, dist: Math.min(this.clouds === null ? 60 : Math.max(this.clouds.radius(t.index) * (this.clouds.photoOf(t.index) === null ? 3.6 : 2.7), this.fitting(this.clouds.radius(t.index) * (this.clouds.photoOf(t.index) === null ? 1 : 0.8))), length(focus) * 0.8), ...anglesFor(scaled(focus, -1), own), basis: own };
    }
    const site = this.siteAt(t);
    if (site !== null) return { focus, dist: site.gas !== null ? Math.max(site.radiusLy * 3, this.fitting(site.radiusLy)) : site.stars!.halfLy * 12, yaw: back.yaw, pitch: back.pitch, basis };
    if (t.kind === "void") {
      // The whole ball and what is round it, from the side with the fewest galaxies in the way.
      const dist = Math.max(1, this.fitting(this.spread(t)) * (this.width < this.height ? 1.05 : 1.5));
      const sides = Array.from({ length: 12 }, (_, i): Pose => ({ focus, dist, yaw: (i * Math.PI) / 6, pitch: 0.35, basis }));
      const crowd = (p: Pose): number => {
        const { eye } = lookOf(p);
        return [0.1, 0.25, 0.4, 0.55].reduce((sum, w) => sum + (this.crowdedAt(plus(eye, scaled(minus(focus, eye), w))) ?? 1), 0);
      };
      return sides.map((p) => ({ p, n: crowd(p) })).reduce((a, b) => (b.n < a.n ? b : a)).p;
    }
    const galaxy = this.galaxyModel(t);
    const cluster = this.clusterOf(t);
    const s = this.sleeper(t);
    // One that feeds: low over the disc, with the star on the right, where no card covers it, and a little nearer than the hole.
    if (s !== null && s.feeds !== null) return { focus, dist: Math.max(1.7 * s.au * LY_PER_AU + 3.6 * s.star.radiusSuns * SUN_RADIUS_LY, 0.6 * this.fitting(s.au * LY_PER_AU + s.star.radiusSuns * SUN_RADIUS_LY)), yaw: anglesFor(starBeside(s, this.days), basisFor(this.sleeperAxis(s))).yaw - 1.15, pitch: 0.36, basis: basisFor(this.sleeperAxis(s)) };
    // From above the plane of the orbit, so that its true shape shows, and not quite from the pole.
    if (s !== null) return { focus, dist: s.au * LY_PER_AU * 4.4 * (1 + 0.5 * s.squash), yaw: 0.6, pitch: 0.75, basis: basisFor(this.sleeperAxis(s)) };
    // The middle of our galaxy is seen from high above the disc. On the way in through the disc, stars and dust passed by: white, dark and white again.
    if (t.kind === "mark" && t.index === 0) return { focus, dist: 24_000, yaw: back.yaw, pitch: 0.65, basis };
    const jet = galaxy === null ? null : (this.art?.stand(this.artName(t), galaxy, NORTH, (ly) => this.fitting(ly)) ?? null);
    if (jet !== null) return jet;
    const own = this.portraitOf(t);
    // Far enough away for the tails of a crash, which are longer than the galaxies are wide.
    if (own?.crash && galaxy !== null) return { focus, dist: Math.max(galaxy.radiusLy * 3.4, 1.25 * length(focus) * Math.tan(own.half)), yaw: back.yaw, pitch: back.pitch, basis };
    const size = (t.kind !== "mark" || this.isFarthest(t)) && galaxy !== null ? galaxy.radiusLy * 3.4 : cluster !== null ? cluster.halfLy * (cluster.count > 5000 ? 14 : 9) : t.kind === "galaxy" ? 160_000 : t.kind === "mark" ? this.markSize(t.index) : 160;
    return { focus, dist: Math.min(size, length(focus) * 0.8), yaw: back.yaw, pitch: back.pitch, basis };
  }

  private markSize(index: number): number {
    const m = this.space.index.landmarks[index];
    return m.ly < 30_000 ? 160 : m.ly < 1e6 ? 60_000 : m.ly < 2e7 ? 260_000 : m.ly < 1e9 ? m.ly * 0.22 : 2e9;
  }

  // ---- being asked for things --------------------------------------------------------------

  go(asked: Target): void {
    const t = this.asKnown(asked);
    if (this.lent) this.setNow(); // the clock that ran among the stars of the heart
    if (t.kind === "field") return this.towards(t);
    if (t.kind === "scene" && t.id === "deep") return void this.openField();
    this.stage = "off";
    this.after = null;
    this.target = this.locked = t;
    this.picked = null;
    this.choices = [];
    this.hover = null;
    this.anchor = null;
    this.open = { share: 0, want: 0, push: 0, last: 0 };
    this.pack(t);
    this.placed = t.kind === "host" || t.kind === "world" ? this.systemOf(t) !== null : t.kind === "invented" ? this.inventedStar(t) !== null : t.kind === "site" ? this.siteAt(t) !== null : t.kind !== "far" || (elsewhere(t) ? this.strangers?.place(t) != null : this.farTile(t) !== null);
    if (t.kind === "listed") {
      const found = this.lookUp(t);
      if (found !== "wait" && found !== null) return this.go(found);
      this.placed = false;
      return this.wake();
    }
    if (t.kind === "galaxy") {
      // why the name too: a quasar is known by its number, and only then can one tell how long its jet is, and where to stop.
      const here = (this.galaxies?.has(t) ?? false) && (!t.key.startsWith("q") || this.numbered.has(t.key));
      void this.ask(t).catch((e: unknown) => console.warn("this galaxy did not come", e)).then(() => {
        this.numbered.add(t.key);
        if (!here && this.galaxies?.has(t) && sameTarget(this.target, t)) this.go(t);
      });
      this.placed = here;
      if (!here) return;
    }
    // why wait: where to stop depends on how long its jet is. Who set off before that was known stopped far too near.
    if (this.quasarOf(t) !== null && !this.artAnswered) return void this.bringArt().then(() => sameTarget(this.target, t) && this.go(t));
    if (t.kind === "site" && !this.placed) return void this.bringSites().then(() => this.siteAt(t) !== null && sameTarget(this.target, t) && this.go(t), (e: unknown) => console.warn("the places in other galaxies are not here", e));
    if (!this.placed && t.kind !== "far") return; // the list of far planets is still on its way, and asks again
    if (t.kind === "far" && !this.placed) {
      // A link can point at a star whose cube nobody has fetched. `bringGalaxy` comes back here as well.
      if (elsewhere(t)) return void this.bringStrangers().then(() => this.strangers?.bring(t)).then((here) => here && sameTarget(this.target, t) && this.go(t), (e: unknown) => console.warn("this star did not come", e));
      void this.galactic?.shelf?.bring(t.key).then((tile) => tile !== null && t.row < tile.node.count && sameTarget(this.target, t) && this.go(t));
      return;
    }
    if (t.kind === "nebula") this.bringClouds().catch((e: unknown) => console.warn(e));
    // why not yet: its place is in a file still on its way, and `bring` calls again when it is there.
    if (t.kind === "nebula" ? this.clouds !== null : t.kind === "void" ? t.index < this.voids.length : t.kind !== "deep" || this.layers.has(t.layer)) {
      const goal = this.goalFor(t);
      this.pilot.fly(goal, performance.now());
      // What a trip out of our galaxy needs is asked for as it begins, or the galaxies would change while one comes near.
      if (length(goal.pose.focus) + goal.pose.dist > 1e6) {
        const [eye, away] = [lookOf(goal.pose).eye, goal.pose.dist];
        this.bringGalaxies().then((all) => {
          const lit = this.lightOf(Math.max(away, 12), length(eye));
          all.expect("galaxies", eye, [lit.far, lit.behind].filter((e) => e.gain > DARK));
          all.expect("quasars", eye, [lit.quasars].filter((e) => e.gain > DARK));
        }, (e: unknown) => console.warn("the far galaxies are not here", e));
        this.show.fetch();
        this.wear("galaxies");
        this.portraits.fetch();
        if (t.kind === "deep" && t.layer === "galaxies") this.portraits.of(t.index); // asks for the sharp one, so that it is there on arrival
      }
    }
    this.labelled = this.built = 0;
    // why now: the card names the place as soon as somebody asks for it. The first picture of it can take a slow machine seconds.
    this.report(length(this.pilot.look().eye));
    this.wake();
  }
  /** The thing we look at gets its better name, and the eye stays where it is. */
  private rename(t: Target): void {
    const { pose, radius, floor } = this.goalFor(t);
    this.target = this.locked = t;
    if (!this.pilot.loose) this.pilot.adopt(pose.focus, radius, floor); // who circles nothing looks elsewhere, and is not turned back
    this.labelled = this.built = 0;
    this.report(length(this.pilot.look().eye));
  }
  /** Asks for a world's pictures as we set off, so that they are there when we arrive. */
  private pack(t: Target): void {
    if (t.kind !== "body") return;
    const { map, small, clouds, relief, rings } = bodyNamed(t.name)!.wears;
    if (map !== undefined) this.wear(small && this.small ? `${map}_small` : map);
    if (clouds !== undefined) this.wear(this.small ? `${clouds}_small` : clouds);
    if (relief !== undefined) this.wear(relief);
    if (rings !== undefined) this.wear(rings);
  }
  /** The field's own way round: ahead into it, and up as in the photograph. */
  private fieldLook(field: Field, towards: Vec3, focus: Vec3, fov: number): Goal {
    const { info } = field;
    const basis: Basis = [info.ahead, scaled(info.right, -1), info.up];
    return { pose: { focus, dist: 0, basis, ...anglesFor(scaled(towards, -1), basis) }, radius: 0, floor: 0, fov, standing: true };
  }
  /** From wherever we are: home, then up to the telescope, then into the picture. */
  private async openField(): Promise<void> {
    this.target = this.locked = { kind: "scene", id: "deep" };
    this.picked = null;
    this.choices = [];
    this.open = { share: 0, want: 0, push: 0, last: 0 };
    const sheet = this.wear("deepfield");
    if (this.field === null) {
      const data = await this.bringField();
      this.field ??= { data, draw: new DeepField(this.gl, data) };
    }
    if (this.target.kind !== "scene" || this.target.id !== "deep") return; // went elsewhere meanwhile
    const { data } = this.field;
    const { pilot } = this;
    const enter = () => {
      this.stage = "in";
      pilot.arrive(this.fieldLook(data, data.info.ahead, [0, 0, 0], FOV));
      this.labelled = this.built = 0;
      this.wake();
    };
    if (this.calm || this.stage === "in") return enter();
    this.stage = "aim";
    void sheet;
    pilot.fly(this.fieldLook(data, data.info.ahead, [0, 0, 0], FOV), performance.now());
    // The picture is square on the sky at 1/STRETCH of what we show, so this is where the two views are the same.
    const narrow = (2 * 180 * Math.atan(Math.tan((FOV * Math.PI) / 360) / STRETCH)) / Math.PI;
    this.after = () => {
      pilot.scope(narrow, performance.now(), 4.6);
      this.after = enter;
    };
    this.labelled = this.built = 0;
    this.wake();
  }
  private towards(t: Extract<Target, { kind: "field" }>): void {
    if (this.field === null) return;
    const { at, radius } = fieldPlace(this.field.data, t.index, STRETCH);
    const eye = this.pilot.look().eye;
    const way = unit(minus(at, eye));
    this.target = this.locked = t;
    this.picked = null;
    this.choices = [];
    this.pilot.fly(this.fieldLook(this.field.data, way, minus(at, scaled(way, radius * 7)), FOV), performance.now(), 4e8);
    this.wake();
  }

  /** Shows the visitor's own things among ours, and moves to where most of them are in view. Null takes them away. */
  setOwn(own: { at: Float32Array; reach: number; name: (i: number) => string } | null): void {
    this.own = own;
    this.trees.delete("own");
    this.points.setOwn(own?.at ?? new Float32Array(0));
    this.pick(null);
    if (own === null) return this.wake();
    const light = new Float32Array(own.at.length / 3).fill(1);
    void this.helper.ask("tree", { at: own.at, light }).then((tree) => this.own === own && this.trees.set("own", { tree, at: own.at, light: () => 1 }));
    const goal = this.goalFor({ kind: "scene", id: "neighbours" });
    this.go({ kind: "scene", id: "neighbours" });
    this.pilot.fly({ ...goal, pose: { ...goal.pose, dist: Math.max(own.reach * 2.4, 1e-6) } }, performance.now());
  }

  /** Marks a thing without going there, and locks on to it unless that would take a close-up away. */
  pick(t: Target | null, choices: readonly Target[] = []): void {
    this.picked = t === null || sameTarget(t, this.target) ? null : this.asKnown(t);
    this.choices = choices;
    if (t !== null && !this.closeUp()) {
      const known = this.asKnown(t);
      // Until 2026-12-27 one tap on a galaxy far behind the stars of Andromeda took all of its stars away.
      if (!beyondTheStars(this.pilot.reach(), length(minus(this.placeOf(known), this.pilot.look().eye)))) this.lockOn(known);
    }
    if (t !== null) this.ask(t).catch((e: unknown) => console.warn("its card stays short", e));
    this.wake();
  }
  /** The view turns to this and circles it from now on. The eye stays where it is. */
  lockOn(t: Target = this.locked): void {
    if (this.stage !== "off" || this.pilot.standing) return;
    if (this.open.want === 1) this.lookInside(false, false);
    const goal = this.goalFor(t);
    this.locked = t;
    this.anchor = null;
    this.pack(t);
    this.pilot.lock(goal.pose.focus, goal.radius, goal.floor);
    this.labelled = this.built = 0;
    this.wake();
  }
  /** The locked thing becomes the one the page is about, once the eye is near it. */
  private nearLocked(): void {
    const { pilot, locked } = this;
    if (pilot.travelling || pilot.loose || this.stage !== "off" || sameTarget(locked, this.target)) return;
    const goal = this.goalFor(locked);
    if (pilot.pose.dist > Math.max(goal.pose.dist * 1.6, goal.radius * 1500)) return;
    this.target = locked;
    this.picked = null;
    this.choices = [];
    this.labelled = this.built = 0;
  }

  /** Which row of which layer each landmark is; null when it is none of them. */
  private readonly markRows = new Map<number, { readonly layer: NamedLayer3; readonly index: number } | null>();
  private rowAt(mark: number): { readonly layer: NamedLayer3; readonly index: number } | null {
    const known = this.markRows.get(mark);
    if (known !== undefined) return known;
    const m = this.space.index.landmarks[mark];
    const layer: NamedLayer3 | null = m.source === "Cosmicflows-4" ? "galaxies" : m.source === "Hunt & Reffert 2023" ? "clusters" : m.source === "Baumgardt & Vasiliev 2021" ? "globulars" : null;
    const rows = layer === null ? undefined : this.layers.get(layer);
    if (layer !== null && rows === undefined) return null; // not loaded yet: ask again later
    const found = rows === undefined ? -1 : this.space.rowAt(rows, m.at); // both places come from the same row of the same list, so they agree but for rounding
    const row = layer === null || found < 0 ? null : { layer, index: found };
    this.markRows.set(mark, row);
    return row;
  }
  /** The landmark that a row is, if it is one. */
  private landmarkOf(layer: NamedLayer3, index: number): Target | null {
    for (const [mark, row] of this.markRows) if (row?.layer === layer && row.index === index) return { kind: "mark", index: mark };
    return null;
  }
  private galaxyAt(mark: number): number {
    const row = this.rowAt(mark);
    return row?.layer === "galaxies" ? row.index : -1;
  }
  /** The same thing under the name that says most: a landmark that is one galaxy becomes that galaxy, a star of the tiles with known planets its system. */
  private asKnown(t: Target): Target {
    if (t.kind === "deep" && t.layer === "galaxies") {
      const index = this.portraits.shownIn(t.index);
      return index === t.index ? t : { ...t, index };
    }
    if (t.kind === "galaxy") {
      const index = this.galaxies?.namedRow(t) ?? -1;
      return index < 0 ? t : { kind: "deep", layer: "galaxies", index };
    }
    if (t.kind === "far" && t.in !== undefined) {
      // Two of them go round a black hole that somebody weighed. The hole is what people come for, and its star is drawn beside it.
      const { index: { landmarks }, measured: { near } } = this.space;
      const i = near.findIndex((s) => s.name === this.storyOf(t)?.name);
      return i < 0 ? t : { kind: "mark", index: landmarks.length - near.length + i };
    }
    if (t.kind === "far") {
      const index = this.hostAt.get(`${t.key}/${t.row}`);
      return index === undefined ? t : { kind: "host", index };
    }
    if ((t.kind === "host" || t.kind === "world") && this.hosts.length > 0) {
      // A link can ask for one that is not in the list.
      const host = this.hosts[t.kind === "host" ? t.index : t.host];
      if (host === undefined) return { kind: "scene", id: "neighbours" };
      return t.kind === "world" && host.planets[t.index] === undefined ? { kind: "host", index: t.host } : t;
    }
    if (t.kind !== "mark" || / Cluster$/.test(this.space.index.landmarks[t.index].name)) return t;
    const index = this.galaxyAt(t.index);
    return index < 0 ? t : { kind: "deep", layer: "galaxies", index };
  }
  /** The everyday name of a galaxy that is also a landmark ("Andromeda Galaxy"), if we have met it. */
  private famous(index: number): string | null {
    for (const [mark, row] of this.markRows) {
      const { name } = this.space.index.landmarks[mark];
      if (row?.layer === "galaxies" && row.index === index && !/ Cluster$/.test(name)) return name;
    }
    return null;
  }

  private heart(): Report["heart"] {
    const hole = this.stage === "off" ? this.hole(this.target) : null;
    // why not the pilot's reach: that is a few thousand kilometres beside the Earth too, and a trip that sets off from there would count as being at the hole.
    if (hole === null) return "none";
    const far = length(this.pilot.from(hole.at));
    return far < holeRadiusLy(hole.suns) * 400 ? "near" : this.circling !== null && this.isOurHeart(this.target) && far < 4 * this.circling.stop ? "among" : "there";
  }
  private isOurHeart = (t: Target): boolean => t.kind === "mark" && t.index === 0;
  /** Dives to the black hole in the middle of what we look at. In our own galaxy one stops on the way, among the stars that go round it. */
  toHeart(): void {
    const hole = this.hole(this.target);
    if (hole === null || this.stage !== "off") return;
    if (this.isOurHeart(this.target)) {
      this.bringHeart();
      // why wait: who sets off before the stars are here would fly past them, straight to the hole.
      if (this.askedHeart !== null && !this.heartHere) return void this.askedHeart.then(() => { if (this.isOurHeart(this.target)) this.toHeart(); });
    }
    const wide = holeRadiusLy(hole.suns);
    if (this.circling !== null && this.isOurHeart(this.target) && this.heart() === "there") {
      // Seen from the Sun's side, a little from above. The clock starts when S2 begins to fall, and runs a year a second once we are there.
      this.pilot.fly({ pose: { focus: hole.at, dist: this.circling.stop, ...anglesFor(scaled(hole.at, -1), GALAXY_UP), basis: GALAXY_UP }, radius: 0, floor: wide * 2.2 }, performance.now());
      if (this.live && !this.calm) {
        this.setTime(this.circling.falling, 365.25);
        this.lent = true;
      }
      return this.wake();
    }
    this.pilot.fly({ pose: { focus: hole.at, dist: wide * 34, yaw: 0.6, pitch: 0.16, basis: basisFor(hole.axis) }, radius: 0, floor: wide * 2.2 }, performance.now());
    this.wake();
  }

  /** Stands at the star or world we look at (or at the Sun) and looks around. */
  stand(on: boolean): void {
    if (on === this.pilot.standing) return;
    if (!on) return this.go(this.target);
    const focus = this.placeOf(this.target);
    this.open = { share: 0, want: 0, push: 0, last: 0 };
    // Looking home: towards the Sun, or towards the Milky Way's centre when we are at home.
    const toHome = length(focus) > 0.1 ? scaled(focus, -1) : ([1, 0.12, 0.02] as const);
    const { yaw, pitch } = anglesFor(scaled(toHome, -1), GALAXY_UP);
    this.pilot.fly({ pose: { focus, dist: 0, yaw, pitch, basis: GALAXY_UP }, radius: 0, floor: 0, fov: 75, standing: true }, performance.now());
    this.labelled = this.built = 0;
    this.wake();
  }

  /** What lies in stars and worlds. It comes after the first picture, which nobody can open. */
  private inner: typeof import("./interiors") | null = null;
  /** The layers of the star or world we look at, or null when there is nothing to open. */
  interior(t: Target = this.target): Interior | null {
    if (this.inner === null) return null;
    if (t.kind === "sun") return this.inner.INTERIORS.Sun;
    if (t.kind === "body") return this.inner.INTERIORS[t.name] ?? null;
    if (t.kind === "star") {
      if (this.lifeOf(t)?.radiusLy) return null; // two stars: which one would open?
      const n = this.starNumbers(t.row);
      return this.inner.starInterior(kindOf(n), massGuess(n));
    }
    return null;
  }
  /** Cuts the ball open, or shuts it. `move` also takes the eye to where the cut is best seen. */
  lookInside(on: boolean, move = true): void {
    const layers = this.interior();
    if (layers === null || (this.open.want === 1) === on) return;
    this.open.want = on ? 1 : 0;
    this.open.push = 0;
    const whole = this.goalFor(this.target);
    const core = whole.radius * this.inner!.drawnTop(layers, 0);
    if (on) {
      const { pilot } = this;
      if (pilot.loose || pilot.travelling) pilot.arrive({ ...whole, pose: { ...whole.pose, yaw: pilot.pose.yaw } });
      if (move) {
        const dist = (this.width < this.height ? 2.3 * (this.height / this.width) * 0.8 : 3.05) * whole.radius;
        pilot.fly({ ...whole, radius: core, floor: whole.radius * 1.25 - core, pose: { ...pilot.pose, focus: whole.pose.focus, dist, pitch: Math.max(-0.3, Math.min(0.34, pilot.pose.pitch)) } }, performance.now());
      } else pilot.adopt(whole.pose.focus, core, whole.radius * 1.25 - core); // never so near that the layers fill the screen
    } else if (move) this.pilot.fly({ ...whole, pose: { ...this.pilot.pose, focus: whole.pose.focus, dist: Math.max(whole.pose.dist * 0.8, this.pilot.pose.dist) } }, performance.now());
    else this.pilot.adopt(whole.pose.focus, whole.radius, whole.floor);
    if (this.calm) this.open.share = this.open.want;
    this.labelled = this.built = 0;
    this.wake();
  }

  /** Says how many CSS pixels at the right a panel covers, when nothing else lies over the picture. */
  covered(px: number): void {
    this.setClear(px > 0 && this.width >= 900 ? { top: 0, right: px, bottom: 0, left: 0 } : null);
  }
  /** Says how many CSS pixels at each side are covered. What we look at then sits in the middle of the rest, and fits into it. */
  setClear(sides: Sides | null): void {
    this.sides = sides;
    this.centre();
    if (this.calm) this.clear.now = this.clear.want;
    this.wake();
  }
  private sides: Sides | null = null;
  /** Where the middle of the picture sits (from -1 to 1), and how much smaller everything is drawn to fit what is left: now, and where that is going. */
  private readonly clear = { now: [0, 0, 1] as Vec3, want: [0, 0, 1] as Vec3 };
  private get shift(): readonly [number, number] {
    return [this.clear.now[0], this.clear.now[1]];
  }
  private centre(): void {
    const { width: W, height: H, sides: s } = this;
    if (s === null) this.clear.want = W < 700 ? [0, 0.2, 1] : W < 1100 ? [0.12, 0.08, 1] : [0.1, 0.04, 1];
    else {
      // Things are shown to fit the shorter side of the screen, so only what is left of that has to be made up for.
      const wide = Math.max(W - s.left - s.right, 0.3 * W) / Math.min(W, 1.15 * H);
      const tall = Math.max(H - s.top - s.bottom, 0.3 * H) / Math.min(H, 1.15 * W);
      this.clear.want = [(s.left - s.right) / W, (s.bottom - s.top) / H, Math.min(1, wide, tall)];
    }
  }
  /** Leaves out the lines and all names but that of what we look at, so that the picture can speak. */
  setQuiet(on: boolean): void {
    this.quiet.want = on ? 1 : 0;
    this.labelled = 0;
    this.wake();
  }
  private readonly quiet = { share: 0, want: 0 };

  /** Zooms, towards what is at `x`, `y` on the screen when that is given. */
  zoom(factor: number, x: number | null = null, y: number | null = null): void {
    const { pilot } = this;
    if (this.stage !== "off") {
      // In the deep field, zooming is flying: along the way you point, or straight on.
      if (this.stage === "in") {
        const l = pilot.look();
        const f = this.focal() * (this.height / 2);
        const way = x === null || y === null ? l.ahead : unit(plus(l.ahead, plus(scaled(l.right, (x - (this.width / 2) * (1 + this.shift[0])) / f), scaled(l.up, ((this.height / 2) * (1 - this.shift[1]) - y) / f))));
        pilot.push(scaled(way, -Math.log(factor) * 1.5e9));
      }
    } else if (pilot.standing) pilot.zoom(factor);
    else {
      // why: a wheel or trackpad runs on after the hand has stopped, and must not end the flight just begun.
      if (pilot.travelling && pilot.progress(performance.now()) < 0.35) return;
      if (factor < 1 && pilot.atFloor() && this.interior() !== null && this.open.want === 0) {
        // Pushing on at the ground opens it, after a moment's rest: a long zoom in ends at the ground.
        const now = performance.now();
        if (now - this.open.last > 350) this.open.push = 1e-9;
        if (this.open.push > 0) this.open.push -= Math.log(factor);
        this.open.last = now;
        if (this.open.push > 0.7) this.lookInside(true, false);
      } else [this.open.push, this.open.last] = [0, performance.now()];
      if (factor > 1 && this.open.want === 1 && pilot.pose.dist > 4.2 * this.radiusOf(this.target)) this.lookInside(false, false);
      if (this.locked.kind === "scene" && x !== null && y !== null) {
        // Nothing is locked: hold still whatever is under the pointer, until the pointer moves.
        // why again when that was nothing: each step shows more, and what has come up under the pointer is what one is on the way to.
        if (this.anchor === null || this.anchor.target === null || Math.hypot(x - this.anchor.x, y - this.anchor.y) > 6) {
          const [found] = this.near(x, y);
          const [beside] = found === undefined ? this.near(x, y, 160) : [];
          this.anchor = { x, y, at: found?.at ?? this.onPlane(x, y, beside?.at ?? pilot.pose.focus), target: found?.target ?? null };
        }
        pilot.zoom(factor, this.anchor.at);
      } else pilot.zoom(factor);
    }
    this.wake();
  }
  /** The place under a pointer, as deep in the picture as `like`. */
  private onPlane(x: number, y: number, like: Vec3): Vec3 {
    const l = this.pilot.look();
    const half = this.height / 2;
    const deep = dot(minus(like, l.eye), l.ahead);
    const k = deep / this.focal();
    return plus(plus(l.eye, scaled(l.ahead, deep)), plus(scaled(l.right, ((x - (this.width / 2) * (1 + this.shift[0])) / half) * k), scaled(l.up, ((half * (1 - this.shift[1]) - y) / half) * k)));
  }

  setFigures(on: boolean): void {
    this.figures = on;
    if (on && !this.lines.has("figures")) {
      const rowOf = new Map<number, number>();
      this.stars.column("star_id").forEach((id, row) => rowOf.set(id, row));
      const ends: Vec3[] = [];
      for (const f of this.space.index.figures)
        for (const run of f.runs)
          for (let i = 1; i < run.length; i++) {
            const [a, b] = [rowOf.get(run[i - 1]), rowOf.get(run[i])];
            if (a === undefined || b === undefined || !(this.power[a] > 0) || !(this.power[b] > 0)) continue;
            ends.push(this.starPlace(a), this.starPlace(b));
          }
      this.lines.set("figures", ends, [0, 0, 0], 1, false);
    }
    this.labelled = this.built = 0;
    this.wake();
  }

  // ---- hands -------------------------------------------------------------------------------

  private hands(): Parameters<typeof listen>[1] {
    const { pilot } = this;
    const held: Record<string, readonly [number, number, number]> = { w: [1, 0, 0], s: [-1, 0, 0], d: [0, 1, 0], a: [0, -1, 0], e: [0, 0, 1], q: [0, 0, -1] };
    return {
      hold: () => {
        pilot.held = true;
        pilot.interrupt();
        this.wake();
      },
      turn: (dx, dy, at) => {
        this.hover = this.anchor = this.pointer = null;
        pilot.turn(dx, dy, this.height, at);
        this.wake();
      },
      release: (at) => {
        pilot.release(at);
        this.wake();
      },
      pan: (dx, dy, touch) => {
        // Two fingers never slide a locked thing away: every pinch has a little slide in it.
        if (touch && this.locked.kind !== "scene" && !pilot.loose) return;
        this.anchor = null;
        if (this.open.want === 0) pilot.pan(dx, dy, this.height);
        this.wake();
      },
      zoom: (factor, x, y) => this.zoom(factor, x, y),
      point: (x, y) => {
        this.pointer = { x, y };
        this.pointedAt = performance.now();
        this.wakeInk();
      },
      leave: () => {
        this.hover = this.pointer = null;
        this.wakeInk();
      },
      tap: (x, y, twice, touch) => {
        const found = this.near(x, y, touch ? 30 : 20);
        const best = found[0];
        if (best === undefined) {
          this.missed++; // why no more than that: a tap on nothing used to drop what was picked
          return this.wake();
        }
        if (twice || sameTarget(this.asKnown(best.target), this.picked)) return this.go(this.picked ?? best.target);
        // Things nearly as close to the finger as the best one: ask which was meant.
        const close = found.filter((n) => n.score < best.score + (touch ? 10 : 5)).map((n) => n.target).filter((t, i) => i === 0 || t.kind !== "galaxy" || this.nameOf(t).startsWith("PGC")).slice(0, 5); // nobody can choose between things without names
        this.pick(best.target, close.length > 1 ? close : []);
      },
      key: (name, down, shift) => {
        if (name in held) {
          if (down) this.keys.add(name);
          else this.keys.delete(name);
          this.wake();
          return true;
        }
        const by = shift ? 60 : 24;
        const act: Record<string, () => void> = {
          ArrowLeft: () => this.nudge(by, 0), ArrowRight: () => this.nudge(-by, 0), ArrowUp: () => this.nudge(0, by), ArrowDown: () => this.nudge(0, -by),
          "+": () => this.zoom(1 / 1.4), "=": () => this.zoom(1 / 1.4), "-": () => this.zoom(1.4),
          Enter: () => {
            if (this.picked !== null) return this.go(this.picked);
            const best = this.near((this.width / 2) * (1 + this.shift[0]), (this.height / 2) * (1 - this.shift[1]), 120).find((n) => !sameTarget(n.target, this.target));
            if (best !== undefined) this.pick(best.target);
          },
          f: () => this.lockOn(),
          Escape: () => {
            pilot.interrupt();
            this.pick(null);
          },
        };
        if (!Object.hasOwn(act, name)) return false;
        if (down) act[name]();
        return true;
      },
    };
  }
  /** A turn by key: a step, with no carrying on. */
  private nudge(dx: number, dy: number): void {
    this.pilot.turn(dx, dy, this.height, 0);
    this.pilot.release(1e12);
    this.wake();
  }
  private thrust(seconds: number): void {
    if (this.keys.size === 0) return;
    const on = (k: string): number => (this.keys.has(k) ? 1 : 0);
    this.anchor = null;
    if (this.open.want === 1) this.lookInside(false, false);
    if (this.stage === "in") {
      const l = this.pilot.look();
      const k = 2.4e9 * seconds;
      return this.pilot.push(plus(plus(scaled(l.ahead, (on("w") - on("s")) * k), scaled(l.right, (on("d") - on("a")) * k)), scaled(l.up, (on("e") - on("q")) * k)));
    }
    this.pilot.thrust(on("w") - on("s"), on("d") - on("a"), on("e") - on("q"), seconds);
  }

  // ---- time --------------------------------------------------------------------------------

  /** Whether the clock runs because we set it going, and not the visitor. */
  private lent = false;
  /** Sets the day and how many days pass each second. */
  setTime(days: number, rate: number): void {
    this.lent = false;
    this.days = this.toldDays = Math.max(FIRST_DAY, Math.min(LAST_DAY, days));
    this.rate = rate;
    this.live = false;
    this.keepUp();
    this.wake();
  }
  /** Back to this moment, at the speed of ordinary clocks. */
  setNow(): void {
    this.setTime(daysSince2000(new Date()), 0);
    this.live = true;
  }
  /** Moves the clock on. True while the worlds visibly move. */
  private passTime(now: number, gone: number): boolean {
    // why not in flight: the place we are flying to must hold still until we are there.
    if (this.pilot.travelling || this.stage !== "off") return false;
    if (this.live) this.days = daysSince2000(new Date());
    else if (this.rate !== 0) {
      this.days = Math.max(FIRST_DAY, Math.min(LAST_DAY, this.days + this.rate * gone));
      if (this.days === FIRST_DAY || this.days === LAST_DAY) this.rate = 0;
    }
    if (now - this.toldAt > 120) [this.toldDays, this.toldAt] = [this.days, now];
    this.keepUp();
    return this.rate !== 0;
  }
  /** What we circle or stand on moves, so the eye moves with it. */
  private keepUp(): void {
    if (this.locked.kind !== "body") return;
    const at = this.placeOf(this.locked);
    if (this.pilot.standing) this.pilot.pose = { ...this.pilot.pose, focus: at };
    else this.pilot.follow(at);
  }

  // ---- the clock ---------------------------------------------------------------------------

  wake(): void {
    this.moving = true;
    if (this.frame === 0 && !this.lost) this.frame = requestAnimationFrame(this.tick);
  }
  /** For what is only written over the picture: a ring, or a name that fades. The picture under it stays as it is. */
  private wakeInk(): void {
    this.inked = false;
    if (this.frame === 0 && !this.lost) this.frame = requestAnimationFrame(this.tick);
  }
  private inked = true;
  /** Where the mouse was last seen, until somebody has looked what is there. A mouse can move many times in one picture, and one look is enough. */
  private pointer: { readonly x: number; readonly y: number } | null = null;
  private pointedAt = 0;
  private lookUnder({ x, y }: { readonly x: number; readonly y: number }): void {
    this.pointer = null;
    if (this.pilot.travelling || this.open.want === 1) return;
    const best = this.near(x, y)[0];
    this.hover = best === undefined || sameTarget(best.target, this.target) ? null : best;
    this.canvas.style.cursor = this.hover === null ? "" : "pointer";
  }
  /** Makes a still picture finer after a while: never while the mouse moves, which has the first turn, and only as often as leaves the page as much time as it takes. */
  private refine(): void {
    if (this.finer !== 0) return;
    this.finer = window.setTimeout(() => {
      this.finer = 0;
      if (performance.now() - this.pointedAt < 150) return this.refine();
      this.due = true;
      if (this.frame === 0 && !this.lost) this.frame = requestAnimationFrame(this.tick);
    }, Math.max(48, this.cost));
  }
  private due = false;
  /** For files that arrive: each at once on the card, but a new picture only after `pause` times as long as one takes, or a slow machine does nothing but draw. Star cubes come by the hundred and wait longest. Three seconds at most, since the first picture of all is far slower than the rest. */
  private wakeSoon(pause = 1): void {
    if (this.soon) return;
    this.soon = true;
    setTimeout(() => {
      this.soon = false;
      this.wake();
    }, Math.min(3000, Math.max(150, pause * this.cost)));
  }
  private soon = false;
  /** Where the eye stood and looked in the last picture. */
  private seen: readonly number[] = [];
  /** The clock that a finer picture of the same view waits for, or 0. */
  private finer = 0;
  /** How long the last picture took until the page could go on, in milliseconds. */
  private cost = 0;
  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = -1; // `wake` now does nothing
  }

  private readonly tick = (now: number): void => {
    this.frame = 0;
    const gone = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.thrust(gone);
    const passing = this.passTime(now, gone);
    const before = this.pilot.look().eye;
    const alive = this.pilot.advance(now, gone) || this.keys.size > 0 || passing;
    this.catchAnchor();
    this.nearLocked();
    if (this.after !== null && !this.pilot.travelling) {
      const next = this.after;
      this.after = null;
      next();
    }
    const fading = this.settle(gone);
    if (this.pointer !== null) this.lookUnder(this.pointer);
    // A tick that finds everything as the last picture showed it draws nothing: one follows every movement, and on a slow machine it cost as much as the movement.
    const { eye, ahead, up } = this.pilot.look();
    const seen = [...eye, ...ahead, ...up, this.pilot.fov];
    // A boiling star does not need more than 30 pictures a second while you hold still.
    const lively = this.closeUp() && !this.calm;
    const { due } = this;
    if (alive || fading || this.moving || due || ((lively || seen.some((x, i) => x !== this.seen[i])) && now - this.lastDrawn > 32)) {
      if (alive) this.pace(now - this.lastDrawn, now); // before the drawing: a canvas that gets another size is empty until then
      this.moving = this.due = false;
      this.seen = seen;
      const from = performance.now();
      this.draw(now, before, gone);
      // why not when `draw` returns: it only hands the work over. A slow card holds the page up after that, and the next frame comes when it is done.
      requestAnimationFrame(() => (this.cost = performance.now() - from));
      this.lastDrawn = now;
    } else if (!this.inked || this.inkAlive) this.writeOver(this.pilot.look(), this.focal(), now, gone, false);
    this.inked = true;
    if (document.hidden) return;
    if (this.frame === 0 && (alive || fading || this.moving || this.inkAlive || (lively && this.cost < 100))) this.frame = requestAnimationFrame(this.tick);
    if (!alive && !fading && ((lively && this.cost >= 100) || this.show.busy || this.clouds?.busy || this.galactic?.busy || this.web?.busy)) this.refine();
  };

  /** A zoom that has come close to the thing under the pointer locks on to it. */
  private catchAnchor(): void {
    const t = this.anchor?.target ?? null;
    if (t === null || this.pilot.travelling || this.stage !== "off" || this.pilot.standing) return;
    const thing = this.asKnown(t);
    const goal = this.goalFor(thing);
    if (length(minus(goal.pose.focus, this.pilot.look().eye)) < Math.max(goal.pose.dist * 1.5, goal.radius * 1200)) this.lockOn(thing);
  }

  /** Moves on what eases by itself: the cut, the arrival's flash. True while something does. */
  private settle(gone: number): boolean {
    const o = this.open;
    this.flash = Math.max(0, this.flash - gone * 1.6);
    if (this.pilot.travelling && this.pilot.warp > 0) this.flown += gone * (0.35 + 1.1 * this.pilot.warp);
    let filling = false;
    for (const a of [this.around, this.quiet]) {
      filling ||= a.share !== a.want;
      // why: with motion off nothing eases. Each step is a whole picture, and on a slow machine they kept the page from its own work for seconds.
      a.share = this.calm ? a.want : a.want > a.share ? Math.min(1, a.share + gone / 0.8) : Math.max(0, a.share - gone / 0.8);
    }
    const e = this.adapted;
    if (this.calm) e.now = e.want;
    else if (Math.abs(e.want.power - e.now.power) > 0.01 || Math.abs(e.want.dim - e.now.dim) > 0.04 || Math.abs(e.want.sky - e.now.sky) > 0.01 || Math.abs(e.want.glow - e.now.glow) > 0.004) {
      filling = true;
      const share = 1 - Math.exp(-gone * 5);
      e.now = { power: mix(e.now.power, e.want.power, share), dim: mix(e.now.dim, e.want.dim, share), sky: mix(e.now.sky, e.want.sky, share), glow: mix(e.now.glow, e.want.glow, share) };
    }
    const c = this.clear;
    if (this.calm && c.now !== c.want) {
      filling = true;
      c.now = c.want;
    } else if (c.now !== c.want) {
      filling = true;
      // The same share of the way that is left in each moment, however long pictures take.
      const share = 1 - Math.exp(-gone * 7);
      c.now = c.now.map((x, i) => x + (c.want[i] - x) * share) as unknown as Vec3;
      if (c.now.every((x, i) => Math.abs(x - c.want[i]) < 5e-4)) c.now = c.want;
    }
    if (o.share === o.want) return filling || this.flash > 0;
    o.share = o.want > o.share ? Math.min(1, o.share + gone / 0.9) : Math.max(0, o.share - gone / 0.6);
    return true;
  }
  private inkAlive = false;
  /** How the eye has adapted to the stars it sees, and how it should (galactic.ts). */
  private readonly adapted: { now: Adapted & Squint; want: Adapted & Squint; /** The view was cut to another place, so there is nothing to ease from. */ cut?: boolean } = { now: OPEN_EYE, want: OPEN_EYE };
  /** How far the eye closes before the thing in front of it. */
  private squint(): Squint {
    const { pilot, target } = this;
    const n = target.kind === "sun" ? SUN_LOOK : target.kind === "far" ? this.farNumbers(target) : target.kind === "invented" ? this.inventedStar(target) : target.kind === "star" || target.kind === "host" ? (this.systemOf(target)?.numbers ?? null) : null;
    if (pilot.standing || pilot.loose) return OPEN_EYE;
    const near = logStep(this.radiusOf(target) / pilot.pose.dist, 0.002, 0.008);
    // The way to the middle itself has a law of its own (galactic.ts).
    const amid = target.kind === "mark" ? 1 : amidOld(length(minus(pilot.pose.focus, this.space.index.landmarks[0].at)), pilot.pose.dist);
    // The sky's glow goes down as its stars do.
    if (n !== null) {
      const { dim } = dazzle(n, pilot.pose.dist / LY_PER_AU);
      return { dim, sky: amid * 10 ** (-0.4 * USUAL * dim), glow: OPEN_EYE.glow };
    }
    // Beside a thing that a sun lights, an eye or a camera sees few stars.
    return { dim: near, sky: amid * (1 - 0.5 * near), glow: mix(OPEN_EYE.glow, target.kind === "body" || this.isPlanet(target) ? 0.03 : 0.12, near) };
  }

  /** Fewer pixels when the device cannot keep up, and all of them again when it can. */
  private pace(ms: number, now: number): void {
    // why the wait: the first seconds are spent loading, and each change needs time to show.
    if (now - this.settledAt >= 1500 && this.sharpness.after(ms, now, this.cost)) this.resize(this.width, this.height);
  }

  private closeUp(): boolean {
    const { pilot } = this;
    const circling = this.alive?.hold === null && this.lifeOf(this.target)?.beside?.waits === false; // two stars on their round
    return !pilot.standing && !pilot.loose && (circling || this.radiusOf(this.target) / pilot.pose.dist > 0.004);
  }

  resize(width: number, height: number): void {
    const other = Math.max(1, width) !== this.width || Math.max(1, height) !== this.height;
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.pixel = Math.min(devicePixelRatio || 1, 2) * this.sharpness.share;
    this.canvas.width = Math.round(this.width * this.pixel);
    this.canvas.height = Math.round(this.height * this.pixel);
    const sharp = Math.min(devicePixelRatio || 1, 2);
    this.ink.canvas.width = Math.round(this.width * sharp);
    this.ink.canvas.height = Math.round(this.height * sharp);
    this.ink.setTransform(sharp, 0, 0, sharp, 0, 0);
    this.finisher.resize(this.canvas.width, this.canvas.height);
    this.centre();
    if (other) this.clear.now = this.clear.want; // a window that changes its size is no moment for a glide
    this.settledAt = performance.now();
    this.labelled = this.built = 0;
    this.wake();
  }

  // ---- drawing -----------------------------------------------------------------------------

  private focal(): number {
    return this.clear.now[2] / Math.tan((this.pilot.fov * Math.PI) / 360);
  }

  /** How the galaxies and quasars of the cubes are lit, when what we look at is `R` light years off and the eye `eyeFar` from home. */
  private lightOf(R: number, eyeFar: number): { readonly far: Exposure; readonly behind: Exposure; readonly quasars: Exposure } {
    const crowd = (size: number, power: number): number => Math.min(1, (size / R) ** power);
    const ball = this.target.kind === "void";
    const far = Math.max(logStep(R, 1.2e8, 5e8), ball ? 1 : 0);
    const abroad = logStep(Math.max(eyeFar, 1), 3e5, 1e6) * (1 - this.show.filled);
    // From far out hundreds of thousands of points fall on few pixels, and lit as usual they would add up to one white blot.
    // So the faint ones step back behind the bright, which leaves points, threads and gaps to be seen.
    const [web, all] = [ball ? 0 : logStep(R, 1e9, 5e9), logStep(R, 1e10, 1e11)];
    return {
      far: { reach: R, gain: 0.0085 * far * crowd(1.6e9, 1.7) * (ball ? 3 : 1) * 1.5 ** web, power: mix(USUAL, 0.8, web), near: ball ? [0.15 * R, 0.5 * R] : undefined, most: 2.6 },
      // Nearer home the same galaxies are the far background of every view, as in any long exposure.
      behind: { reach: 2e8, gain: 0.012 * (1 - far) * Math.max(0.6 * abroad, logStep(R, 3e4, 3e5)), near: [DOTTED[0] * R, DOTTED[1] * R], most: 1.9 },
      // why so little: a usual quasar outshines the galaxy that counts as 1 some sixty times.
      quasars: { reach: R, gain: 3e-4 * logStep(R, 4e9, 3e10) * crowd(2.5e10, 0.8) * 18 ** all, power: mix(USUAL, 1.4, all), most: 3 },
    };
  }

  /** Draws one picture now. The loop calls this; so do the tests, which have no loop. */
  draw(now: number, before: Vec3 | null = null, gone = 0): void {
    const rising = gone > 0 && rises(this.cost);
    const { gl, finisher, pilot } = this;
    if (this.lost || finisher.light === null) return;
    const look = pilot.look();
    const f = this.focal();
    const [W, H] = [this.canvas.width, this.canvas.height];
    const v: PointView = { look, focal: [(f * H) / W, f], pixel: this.pixel, shift: this.shift };
    const pixelAngle = 2 / (f * H);
    const reach = pilot.standing ? 0 : pilot.reach();
    const eyeFar = length(look.eye);
    const time = this.calm ? 0 : now / 1000;
    const warp = this.calm ? 0 : pilot.warp;

    if (this.stage === "in" || (this.stage === "aim" && pilot.fov < 6)) return this.drawField(v, now, gone, warp, W, H);
    this.show.measure((at) => pilot.from(at), f * (this.height / 2), pilot.reach(), this.calm ? 0 : gone);
    this.onStage?.("sky");
    finisher.begin();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.disable(gl.DEPTH_TEST);

    // Round the eye: Gaia's photograph at home, where it is right, and everywhere else the galaxy as a body.
    const { galactic } = this;
    const home = galactic === null ? 1 - logStep(Math.max(eyeFar, 1), 700, 5000) : 1 - logStep(Math.max(eyeFar, 1), 25, 260);
    const sky = this.pictures.get("sky") ?? this.pictures.get("sky_small") ?? null;
    const seen = this.adapted;
    const squint = this.squint();
    if (gone === 0 || seen.cut === true) seen.now = { ...seen.now, ...squint, dim: seen.now.dim };
    const facing = seen.now.sky;
    const skyShare = sky === null ? 0 : home * (pilot.standing ? 0.2 : 0.17) * facing;
    if (skyShare > 0 && sky !== null) this.backdrop.drawSky(v, sky, skyShare);
    const milky = (1 - home) * (1 - logStep(Math.max(reach, 1), 2.5e6, 2e7)) * facing;
    if (milky > 0.001) {
      // Our own galaxy grows from far off like all the others: an eye that is g times nearer sees it g times wider.
      const middle = this.space.index.landmarks[0].at;
      const out = minus(look.eye, middle);
      const g = drawnWidth(length(out), reach);
      const nearer: PointView = g === 1 ? v : { ...v, look: { ...look, eye: plus(middle, scaled(out, 1 / g)) } };
      galactic?.drawGlow(nearer, finisher.light, milky * mix(0.3, 1.1, logStep(Math.max(reach, 1), 5000, 60_000)), pixelAngle, Math.max(reach / g, 1));
    } else galactic?.rest();
    const oldest = logStep(Math.max(reach, 1), 6e9, 6e10);
    if (oldest > 0) this.backdrop.drawOldest(v, this.wear("oldest_light") ?? this.dark, this.space.index.oldestLightLy, oldest * 0.09); // dark enough for the quasars before it to show as points

    this.onStage?.("stars");
    // Points, each layer exposed for the distance we look at.
    const R = Math.max(reach, 12);
    this.lit = { cosmos: [] };
    const crowd = (size: number, power: number): number => Math.min(1, (size / R) ** power);
    const travel = 1 + 1.5 * warp;
    // Before a glowing cloud the eye is set for the cloud, or the bright young stars that light it would hide it.
    const cloudy = (this.target.kind === "nebula" && this.clouds !== null) || (this.siteAt(this.target)?.gas ?? null) !== null ? mix(0.12, 1, logStep(reach / this.spread(this.target), 6, 40)) : 1;
    this.show.hush = cloudy;
    // The same in and round a ball of old stars, whose light is counted in that of its own giants: the few of them on our map stood out as white blobs.
    const balls = this.show.clusters.filter((c) => c.count > 5000).map((c) => length(pilot.from(c.at)) / c.halfLy);
    const packed = mix(0.1, 1, logStep(Math.min(80, ...balls), 20, 80));
    const starGain = 1.7 * cloudy * packed * Math.min(1, (12 / R) ** 1.05) * crowd(1500, 1.5);
    const bare = { reach: R, gain: pilot.standing ? 2.2 : starGain * travel, most: 11 };
    const crowded = (eyeFar < 3e5 ? galactic?.adapt(v, bare, FULL_SKY * this.width * this.height) : null) ?? { power: USUAL, dim: 0 };
    seen.want = { ...squint, power: crowded.power, dim: crowded.dim + squint.dim };
    if (gone === 0 || seen.cut === true) seen.now = seen.want; // no time passes, so there is nothing to ease
    seen.cut = false;
    const starlight = { ...bare, gain: bare.gain * 10 ** (-0.4 * seen.now.dim), power: seen.now.power };
    this.points.drawStars(v, starlight, this.hiddenRow());
    this.lit.stars = starlight;
    if (eyeFar < 3e5) this.lit.tiles = starlight;
    if (eyeFar < 3e5) this.points.drawFamily("hosts", v, starlight, this.sunLike() ? this.alone.indexOf(this.target.kind === "host" ? this.target.index : this.target.kind === "world" ? this.target.host : -1) : -1);
    if (eyeFar < 3e5 && galactic !== null) {
      // Two milliseconds a picture, or a tenth of what one takes on a slow machine, which would else need hundreds of pictures.
      galactic.drawStars(v, starlight, this.sunLike() ? this.tileRow(this.target) : null, gone === 0 ? Infinity : Math.max(2, 0.1 * this.cost), rising);
      if (galactic.late) this.moving = true;
    }
    // A fine ring round every star with planets, among the near stars, where one can tell them apart.
    if (!pilot.standing) this.points.drawRings(v, 1.6 * R, 0.6 * logStep(Math.max(reach, 1e-3), 0.3, 2) * (1 - logStep(R, 40, 150)) * (1 - 0.7 * warp) * (1 - this.quiet.share));
    // Hot stars bright enough to be in our list are mostly near us, so from far off they would look
    // like a burst round the Sun. That is our choice of stars and not the sky, so they fade out first.
    // With the tiles here most of them are drawn already, each in its own colour.
    const hot = (galactic?.shelf == null ? 1 : 0.35) * logStep(R, 400, 2500) * (1 - logStep(R, 9_000, 40_000));
    this.points.drawLayer("hot", v, { reach: R, gain: 0.0022 * hot, near: [30, 200], most: 2.4 }, [0.72, 0.84, 1]);
    const clusters = logStep(R, 150, 1500) * (1 - logStep(R, 14_000, 70_000));
    this.lit.clusters = { reach: R, gain: 0.35 * clusters, most: 5 };
    this.points.drawLayer("clusters", v, this.lit.clusters, [0.75, 0.9, 1]);
    this.lit.globulars = { reach: R, gain: 0.12 * logStep(R, 1500, 9000) * crowd(150_000, 1.2) * (1 - logStep(R, 8e5, 2e6)), most: 3.4 };
    this.points.drawLayer("globulars", v, this.lit.globulars, [1, 0.84, 0.62]);
    this.onStage?.("galaxies");
    // Beside or inside another galaxy its neighbours stay in the sky. They used to go out with it.
    const abroad = logStep(Math.max(eyeFar, 1), 3e5, 1e6) * (1 - this.show.filled); // where one galaxy fills the view no eye sees the faint ones behind it, as none does here
    const lit = this.lightOf(R, eyeFar);
    if (lit.far.gain + lit.behind.gain + lit.quasars.gain > DARK) this.bringGalaxies().catch((e: unknown) => console.warn("the far galaxies are not here", e));
    const { galaxies } = this;
    const behindDrawn = galaxies !== null && galaxies.drawn > 0 && lit.behind.gain > DARK;
    const near = Math.max(logStep(R, 6e4, 6e5), 0.6 * abroad) * (1 - logStep(R, 1.5e8, 6e8));
    if (near > 0) {
      this.portraits.fetch();
      if (this.portraits.step(gone)) this.moving = true;
      this.discs.draw(v, Math.max(R, 3e6 * abroad), near * 1.5, pixelAngle, R, behindDrawn, this.wear("galaxies"), this.portraits.sheets, this.portraits.lines, NORTH, this.show.heroes.map((h) => ({ index: h.model.index, share: h.share })));
    } else this.discs.rest();
    this.onStage?.("models");
    const from = (at: Vec3): Vec3 => pilot.from(at);
    this.show.ball = this.target.kind === "invented" && this.closeUp() ? this.target : null;
    this.show.drawGalaxies(v, finisher.light, from, reach, pixelAngle, NORTH);
    this.show.drawClusters(v, from, R);
    const model = this.target.kind === "galaxy" || this.target.kind === "deep" || this.target.kind === "mark" ? this.galaxyModel(this.target) : null;
    if (model !== null && (this.quasarOf(this.target) !== null || model.recipe.holeMeasured)) {
      this.bringArt();
      if (this.art !== null && !pilot.standing) this.art.drawJets(this.artName(this.target), model.at, from(model.at), NORTH, v, holeRadiusLy(this.hole(this.target)?.suns ?? 1));
    }
    if (this.farthestModel !== null && this.isFarthest(this.target)) {
      // A spark until it is wide enough for its model: between here and there is nothing that anybody has mapped.
      const share = this.show.heroes.find((h) => h.model === this.farthestModel)?.share ?? 0;
      const eye = from(this.farthestModel.at);
      if (share < 1) this.points.drawFamily("farthest", { ...v, look: { ...look, eye } }, { reach: length(eye), gain: 9 * (1 - share), most: 8 });
    }
    const left = this.storyOf(this.target)?.remains ?? null;
    const guests = this.gasIn(from, 1 / pixelAngle);
    if (left !== null) {
      this.bringWrecks();
      const at = this.placeOf(this.target), eye = from(at), share = logStep(left / length(eye) / pixelAngle, 4, 16);
      if (this.wrecks !== null && share > 0 && this.storyOf(this.target)!.gone !== null) this.wrecks.rings.draw(v, at, scaled(eye, -1), NORTH, this.days, share);
      else if (this.wrecks !== null && share > 0) guests.push({ cloud: this.wrecks.shellOf(at, NORTH), share: 0.45 * share }); // it is faint, and must not hide the stars in it
    }
    if (this.clouds !== null) this.clouds.guests = guests;
    if (this.clouds !== null && (eyeFar < 2e5 || guests.length > 0)) {
      this.points.drawFamily("clouds", v, { reach: R, gain: 0.10 * logStep(R, 250, 2500) * (1 - logStep(R, 40_000, 150_000)), most: 7 });
      this.clouds.draw(v, finisher.light, from, pixelAngle);
    }
    if (this.isOurHeart(this.target) && !pilot.standing) {
      this.bringHeart();
      const at = from(this.placeOf(this.target));
      this.circling?.draw({ ...v, look: { ...look, eye: at } }, length(at), this.days, 1 - this.quiet.share);
    }
    const s = this.sleeper(this.target);
    if (s !== null && !pilot.standing) this.show.drawBeside(s.name, s.star.kelvin, v, minus(from(s.at), starBeside(s, this.days)), Math.max(reach, s.au * LY_PER_AU));
    // The brightest stars of the galaxies round ours, each where Gaia saw it. Their lists are fetched on the way out.
    if (reach > 2e4 || eyeFar > 6e4) this.bringStrangers().catch((e: unknown) => console.warn("the stars of other galaxies are not here", e));
    if (this.strangers !== null && !pilot.standing && R < 3e7) {
      const { target } = this;
      const lit = (r: number): number => 1.7 * cloudy * Math.min(1, (12 / r) ** 1.05) * Math.min(1, (1500 / r) ** 1.5) * 10 ** (-0.4 * squint.dim);
      const skip = target.kind === "far" && elsewhere(target) && this.sunLike() ? target : null;
      this.lit.strangers = { reach: R, gain: lit(R) };
      if (this.strangers.draw(v, R, pixelAngle, lit, skip, gone, gone === 0 ? Infinity : Math.max(1, 0.05 * this.cost), rising)) this.moving = true;
    }
    this.onStage?.("web");
    // Where galaxies crowd, where they are missing, and where nobody has looked.
    const ball = this.target.kind === "void" ? (this.voids[this.target.index] ?? null) : null;
    const webby = Math.max(logStep(R, 1.2e7, 1.2e8), ball === null ? 0 : 1) * (1 - logStep(R, 6e9, 2.5e10));
    if (webby > 0.001 && this.web !== null) this.web.draw(v, finisher.light, R, webby * 0.55, this.around.share, this.small, ball);
    else this.web?.rest();
    if (galaxies !== null) {
      const { around, web } = this;
      const deep = 2.6e8 + 2 * eyeFar;
      const shots = [
        { exposure: lit.far, dressed: web?.dressed(around.share, false, undefined, ball), left: (at: Vec3) => web?.left(at, this.crowdedAt(at), around.share, undefined, ball) ?? 1 },
        { exposure: lit.behind, dressed: web?.dressed(0, true, deep), left: (at: Vec3) => web?.left(at, this.crowdedAt(at), 0, deep) ?? 1 },
      ].filter((s) => s.exposure.gain > DARK);
      this.lit.cosmos = shots;
      const ms = gone === 0 ? Infinity : Math.max(1, 0.05 * this.cost); // half of what the stars get: a galaxy at the edge of sight can wait for the next picture
      const late = galaxies.draw("galaxies", v, shots, [1, 0.86, 0.68], ms, rising);
      this.lit.quasars = lit.quasars;
      if ((lit.quasars.gain > DARK && galaxies.draw("quasars", v, [{ exposure: lit.quasars }], [0.68, 0.78, 1], ms, rising)) || late) this.moving = true;
      if (!pilot.travelling) for (const kind of ["galaxies", "quasars"] as const) galaxies.expect(kind, null, []);
    }

    this.onStage?.("near things");
    if (warp > 0.02 && before !== null) this.points.drawStreaks(v, before, { reach: R, gain: starGain * travel * 1.6 }, W, H);

    if (this.own !== null) this.points.drawOwn(v, R);
    if (!pilot.standing) this.show.drawHole(this.hole(this.target), v, finisher.light, from, pixelAngle, 0, { picture: sky ?? this.dark, share: skyShare });
    this.drawLines(v, reach, eyeFar);
    this.shots3 = [];
    if (!pilot.standing) this.drawBalls({ view: v, pixelAngle, width: W, height: H, time }, gone);
    this.worlds3?.resize(W, H);
    this.worlds3?.draw(this.shots3, { focal: v.focal, shift: this.shift, pixelAngle });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const middle = warp > 0.01 ? Warp.middle(look, v.focal, this.shift, pilot.heading) : null;
    if (middle !== null) this.warp.draw(middle, warp, this.flown, W, H);
    if (pilot.travelling && warp > 0.6) this.flash = 0.5; // held while at speed, and let go on arrival
    const glow = this.adapted.now.glow + 0.1 * warp;
    this.onStage?.("finish");
    finisher.end(W, H, glow, 1 + (warp > 0.6 ? 0 : 0.5 * this.flash), middle === null ? 0 : warp, middle ?? undefined);

    this.onStage?.("names");
    this.writeOver(look, f, now, gone);
    this.report(eyeFar);
    this.onStage?.(null);
  }

  /** The deep field: from home through the telescope, or from inside with everything stretched. */
  private drawField(v: PointView, now: number, gone: number, warp: number, W: number, H: number): void {
    const { finisher, gl, pilot } = this;
    const aim = this.stage === "aim";
    this.worlds3?.draw([], { focal: v.focal, shift: this.shift, pixelAngle: 1 });
    finisher.begin();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.disable(gl.DEPTH_TEST);
    if (aim) {
      // The nearer sky thins out as the view narrows, and the galaxies behind it come up.
      const near = logStep(pilot.fov, 0.4, 6);
      const sky = this.pictures.get("sky") ?? this.pictures.get("sky_small") ?? null;
      if (sky !== null && near > 0) this.backdrop.drawSky(v, sky, 0.2 * near * near);
      this.points.drawStars(v, { reach: 12, gain: 2.2, most: 11 }, [-1, -1]);
    }
    const sheet = this.wear("deepfield");
    if (this.field !== null && sheet !== null) this.field.draw.draw(v, sheet, aim ? 1 : STRETCH, aim ? 1 - logStep(pilot.fov, 0.25, 2.5) : 1);
    const middle = warp > 0.01 ? Warp.middle(v.look, v.focal, this.shift, pilot.heading) : null;
    finisher.end(W, H, 0.05, 1, middle === null ? 0 : warp, middle ?? undefined);
    this.writeOver(v.look, this.focal(), now, gone);
    this.report(length(v.look.eye));
  }

  /** Which rows of the galaxy list the famous ones are; -1 for one that is not in it. */
  private famousRows(): readonly number[] {
    return FAMOUS.map(([name]) => {
      const index = this.space.index.landmarks.findIndex((m) => m.name === name);
      const t = index < 0 ? null : this.asKnown({ kind: "mark", index });
      return t?.kind === "deep" ? t.index : -1;
    });
  }

  /** Which star of the tiles a target is, or belongs to. */
  private tileRow(t: Target): { readonly key: string; readonly row: number } | null {
    return t.kind === "far" ? (t.in === undefined ? t : null) : t.kind === "host" ? (this.hosts[t.index]?.tile ?? null) : t.kind === "world" ? (this.hosts[t.host]?.tile ?? null) : null;
  }
  /** The star we stand on or see as a ball is not also drawn as a point. */
  private hiddenRow(): readonly [number, number] {
    const t = this.target;
    if (t.kind !== "star" && t.kind !== "planet") return [-1, -1];
    return [this.pilot.standing || this.sunLike() ? t.row : -1, this.besideOf(t)?.row ?? -1];
  }
  /** Whether the star we look at, or whose planet we look at, is near enough to be drawn as a sun, with its disc and glare, and no longer as one point among the others. */
  private sunLike(): boolean {
    const t = this.target;
    const [system, stray] = [this.systemOf(t), t.kind === "far" ? this.farNumbers(t) : null];
    const [numbers, at] = [system?.numbers ?? stray, system?.at ?? this.placeOf(t)];
    const far = length(minus(at, this.pilot.look().eye));
    // why: on the map the second star stands still. As soon as one can tell the two apart it has to move, or it would jump to its place on the way in.
    if ((this.lifeOf(t)?.beside?.reach ?? 0) / far > 3e-4) return true;
    return numbers !== null && sunLike(numbers.radiusSuns * SUN_RADIUS_LY, far, at);
  }

  private drawLines(v: PointView, reach: number, eyeFar: number): void {
    const loud = 1 - this.quiet.share;
    if (loud <= 0) return;
    const solar = loud * logStep(Math.max(reach, 1e-9), 3e-7, 6e-6) * (1 - logStep(Math.max(reach, 1e-9), 4e-3, 5e-2)) * (eyeFar < 0.5 ? 1 : 0);
    if (solar > 0.01)
      for (const name of PLANET_NAMES) {
        if (!this.lines.has(name) || Math.abs(this.days - this.orbitsOf) > 3000) this.lines.set(name, orbitPath(name, this.days, 512), [0, 0, 0], LY_PER_AU, true);
        this.lines.draw(name, v, name === "Pluto" ? [0.03 * solar, 0.03 * solar, 0.035 * solar] : [0.09 * solar, 0.085 * solar, 0.075 * solar]);
      }
    if (solar > 0.01 && Math.abs(this.days - this.orbitsOf) > 3000) this.orbitsOf = this.days;
    const t = this.target;
    const system = this.systemOf(t);
    if (system !== null) {
      const s = system.at;
      system.planets.forEach((p, i) => {
        if (p.periodD === null && p.au == null) return;
        const id = `${system.id}/${i}`;
        const where = orbitOf(system, i);
        if (!this.lines.has(id)) {
          const [a, b] = basisFor(where.up);
          const ring = Array.from({ length: 256 }, (_, k): Vec3 => {
            const w = (k / 256) * 2 * Math.PI;
            return [0, 1, 2].map((j) => where.orbit * (Math.cos(w) * a[j] + Math.sin(w) * b[j])) as unknown as Vec3;
          });
          this.lines.set(id, ring, [0, 0, 0], where.orbit, true);
        }
        const share = loud * logStep(Math.max(reach, 1e-12), where.orbit * 0.08, where.orbit * 0.6) * (1 - logStep(Math.max(reach, 1e-12), where.orbit * 60, where.orbit * 900));
        this.lines.draw(id, { ...v, look: { ...v.look, eye: minus(v.look.eye, s) } }, [0.2 * share, 0.18 * share, 0.15 * share]);
      });
    }
    const other = this.besideOf(t);
    if (other !== null) {
      const id = `round ${JSON.stringify(t)}`;
      if (!this.lines.has(id)) this.lines.set(id, [...other.ring], [0, 0, 0], other.reach, true);
      const share = loud * logStep(Math.max(reach, 1e-12), other.reach * 0.05, other.reach * 0.4) * (1 - logStep(Math.max(reach, 1e-12), other.reach * 60, other.reach * 900));
      this.lines.draw(id, { ...v, look: { ...v.look, eye: minus(v.look.eye, this.placeOf(t)) } }, [0.16 * share, 0.15 * share, 0.13 * share]);
    }
    const s = this.sleeper(t);
    if (s !== null && s.feeds === null) {
      const size = s.au * LY_PER_AU;
      if (!this.lines.has(s.name)) this.lines.set(s.name, Array.from({ length: 256 }, (_, k) => pathAt(s, (k / 128) * Math.PI)), [0, 0, 0], size, true);
      const share = loud * logStep(Math.max(reach, 1e-12), size * 0.08, size * 0.6) * (1 - logStep(Math.max(reach, 1e-12), size * 60, size * 900));
      this.lines.draw(s.name, { ...v, look: { ...v.look, eye: this.pilot.from(s.at) } }, [0.09 * share, 0.085 * share, 0.075 * share]);
    }
    // For the nearest stars, a flat disc with rings every 5 light years and a stalk from it to
    // each star: without something to stand on, the eye cannot tell near from high.
    const floor = loud * logStep(Math.max(reach, 1e-3), 3, 9) * (1 - logStep(Math.max(reach, 1e-3), 45, 110)) * (this.pilot.standing ? 0 : 1) * (eyeFar < 120 ? 1 : 0);
    if (floor > 0.01) {
      if (!this.lines.has("floor")) this.makeFloor();
      this.lines.draw("floor", v, [0.030 * floor, 0.036 * floor, 0.046 * floor]);
      this.lines.draw("stalks", v, [0.055 * floor, 0.05 * floor, 0.036 * floor]);
    }
    if (this.figures) {
      const share = loud * 0.055 * (1 - logStep(Math.max(reach, 1), 900, 9000));
      this.lines.draw("figures", v, [share * 0.72, share * 0.86, share]);
    }
  }

  private makeFloor(): void {
    const rings: Vec3[] = [];
    for (const r of [5, 10, 15, 20])
      for (let i = 0; i < 180; i++) for (const k of [i, i + 1]) rings.push([r * Math.cos((k * Math.PI) / 90), r * Math.sin((k * Math.PI) / 90), 0]);
    for (const a of [0, 1, 2, 3]) rings.push([0, 0, 0], [20 * Math.cos((a * Math.PI) / 2), 20 * Math.sin((a * Math.PI) / 2), 0]);
    this.lines.set("floor", rings, [0, 0, 0], 1, false);
    this.lines.set("stalks", this.nearest(13).flatMap(({ row }) => {
      const p = this.starPlace(row);
      return [p, [p[0], p[1], 0] as Vec3];
    }), [0, 0, 0], 1, false);
  }

  /** Every star within so many light years of the Sun, nearest first. */
  private nearest(ly: number): { row: number; ly: number }[] {
    const all: { row: number; ly: number }[] = [];
    this.stars.derived.distLy.forEach((d, row) => d < ly && all.push({ row, ly: d }));
    return all.sort((a, b) => a.ly - b.ly);
  }

  /** Stars and worlds near enough to have a size on the screen. */
  private drawBalls(s: Shot, gone: number): void {
    const { time, pixelAngle } = s;
    const eye = s.view.look.eye;
    const jobs: { far: number; draw: () => void }[] = [];
    const t = this.target;
    let tiled = false;
    const add = (at: Vec3, radiusLy: number, glowReach: number, draw: (b: Omit<Ball, "axes">, big: number) => void, room = false) => {
      const from = minus(at, eye);
      const far = length(from);
      const big = radiusLy / far / pixelAngle; // radius in device pixels
      if (big * glowReach > 0.8 && (room || far > radiusLy * 1.0001 || this.open.share === 1)) jobs.push({ far, draw: () => draw({ from, radiusLy }, big) });
    };
    const star = (at: Vec3, plain: StarNumbers, seed: number, mine: boolean, near?: boolean) => {
      const spun = mine ? this.spunOf(t) : null;
      const sun = plain === SUN_LOOK;
      const now = mine ? (this.lifeOf(t)?.look(this.lookFor(plain, seed), plain, this.beat) ?? null) : null;
      const numbers = now?.star ?? plain;
      const usual = now?.look ?? this.lookFor(plain, seed);
      const disc = mine ? this.discOf(t) : null;
      const look = spun !== null ? { ...usual, spun: spunLook(spun) } : disc !== null ? { ...usual, disc: Math.min(disc.wide * 1.35, 14) } : usual;
      const turned = (): Ball["axes"] => {
        if (sun) return axesOf({ spin: SUN_SPIN }, this.even);
        const axes = basisFor(spun !== null ? poleOf(spun, unit(at), NORTH) : disc !== null ? discPole(disc, unit(at), NORTH) : [chance(`t${seed}`, 1) - 0.5, chance(`t${seed}`, 2) - 0.5, 1]);
        // A star that shows its turning keeps to its own light: the side that faced the Earth in its dimmest moment comes round with the beat.
        const a = typeof now?.turn === "number" ? Math.atan2(-dot(at, axes[1]), -dot(at, axes[0])) + now.turn * 2 * Math.PI : time * 0.012;
        const mix = (p: Vec3, q: Vec3): Vec3 => plus(scaled(p, Math.cos(a)), scaled(q, Math.sin(a)));
        return [mix(axes[0], axes[1]), mix(axes[1], scaled(axes[0], -1)), axes[2]];
      };
      add(at, numbers.radiusSuns * SUN_RADIUS_LY, 15, (b, big) => {
        const axes = turned();
        this.bodies.drawStar(s, { ...b, axes }, sun ? { ...look, light: 0.98, ragged: look.ragged * 0.5, dark: 0.66, colour: [1, 0.93, 0.80] } : look, sun && big > 8 ? this.wear("sun_field") : null, sun && this.ultra, mine ? this.cut(axes, at, look.spun?.flat ?? 1) : null);
      });
      // A star with a disc is shown from farther away than others, where its glare would still leave a white dot on its face.
      const face = (numbers.radiusSuns * SUN_RADIUS_LY) / length(minus(at, eye)) / pixelAngle / s.height;
      shine(minus(at, eye), at, numbers, look.colour, disc === null ? 1 : 1 - logStep(face, 0.02, 0.05), undefined, undefined, near);
    };
    // The glare round a star. Where its disc is wide the eye is set for it, and sees none.
    const shine = (from: Vec3, at: Vec3, numbers: StarNumbers, colour: Vec3, bare = 1, order = length(from), widest = numbers.radiusSuns, near?: boolean) => {
      const far = length(from);
      const wide = (numbers.radiusSuns * SUN_RADIUS_LY) / far;
      const light = dazzle(numbers, far / LY_PER_AU).light * (1 - logStep(wide / pixelAngle / s.height, 0.02, 0.12)) * bare;
      // Its middle stays as wide and white as the point that it takes the place of, until the disc is as wide. Else a star would shrink on the way in.
      const was = asPoint(visibleSuns(numbers), far, (length(at) > 6e4 ? this.lit.strangers : this.lit.stars) ?? { reach: 1, gain: 0 });
      const left = near ?? sunLike(numbers.radiusSuns * SUN_RADIUS_LY, far, at) ? bare * (1 - logStep((widest * SUN_RADIUS_LY) / far / pixelAngle / s.view.pixel / was.half, 0.5, 1.2)) : 0;
      if (light > 0.03 || left > 0) jobs.push({ far: order, draw: () => this.glare.draw(s.view, unit(from), light, colour, (s.height / s.view.pixel) * s.view.focal[1] / 1500, [was.half, left * was.strong ** left]) });
    };
    const two = (at: Vec3, pair: Life) => {
      add(at, pair.radiusLy!, 5, (b) => pair.draw!(s, this.bodies, b.from, this.beat), true); // the ball round both is mostly empty, and one may well be in it
      const middle = minus(at, eye);
      // Both glares lie over both discs, which are drawn in one go. From afar the two were one point, so both change over to discs as one.
      const both = pair.both!(middle, this.beat), widest = Math.max(...both.map((x) => x.star.radiusSuns));
      for (const x of both) shine(x.from, at, x.star, this.lookFor(x.star, 0).colour, x.open, 0.99 * length(middle), widest, this.sunLike());
    };
    if (length(eye) < 0.3) {
      star([0, 0, 0], SUN_LOOK, 3.7, t.kind === "sun");
      for (const b of BODIES) {
        const at = bodyPlace(b, this.even);
        add(at, widestKm(b) / KM_PER_LY, b.style.rings ? 2.4 : 1, (ball, big) => {
          const mine = t.kind === "body" && t.name === b.name;
          if (mine && b.wears.tiles !== undefined && big > 350) tiled = true;
          this.world(s, ball, b, at, big, mine);
        });
      }
    }
    const system = this.systemOf(t);
    if (system !== null) {
      const { at, numbers } = system;
      const pair = this.lifeOf(t);
      if (pair?.draw) two(at, pair);
      else star(at, numbers, chance(system.id.replace("star", "s"), 3) * 30, t.kind === "star", this.besideOf(t) === null ? undefined : true);
      const other = this.besideOf(t);
      // As a point until its disc is as wide, like the star we came to: else it would come in weaker than it was on the map.
      if (other !== null) star(plus(at, other.from), other.star, chance(`${system.id}b`, 3) * 30, false, true);
      const tint = this.lookFor(numbers, 0).colour;
      const soft: Vec3 = [0.75 + 0.25 * tint[0], 0.75 + 0.25 * tint[1], 0.75 + 0.25 * tint[2]]; // the eye gets used to the colour of its light
      system.planets.forEach((p, i) => {
        const w = orbitOf(system, i);
        const { style } = impression(p, warmthOf(system, i), system.numbers.kelvin);
        add(plus(at, w.from), w.radiusLy, style.tail === null ? 1.2 : 60, (ball) => this.bodies.drawWorld(s, { ...ball, axes: basisFor(w.up) }, style, style.rings ? { rings: this.wear("rings") } : {}, unit(scaled(w.from, -1)), soft, 1, null));
      });
    }
    if (t.kind === "far" || t.kind === "invented") {
      const numbers = t.kind === "far" ? this.farNumbers(t) : this.inventedStar(t);
      const pair = this.lifeOf(t);
      if (pair?.draw) two(this.placeOf(t), pair);
      else if (numbers !== null) star(this.placeOf(t), numbers, chance(t.kind === "far" ? `${t.in ?? ""}${t.key}${t.row}` : `${t.galaxy}${t.size}${t.cube.join()}`, 3) * 30, false);
    }
    const beside = this.sleeper(t);
    if (beside?.feeds) this.bringMeal();
    // why pilot.from: a place thousands of light years off, less another, has lost the last few hundred kilometres.
    if (beside?.feeds && this.meal !== null) {
      const from = scaled(this.pilot.from(beside.at), -1);
      const far = length(from);
      // Not through `add`: here the eye goes in between the star and the hole.
      if ((beside.au * LY_PER_AU * 5) / far / pixelAngle > 0.8) jobs.push({ far, draw: () => this.meal!(s, this.bodies, from, beside, this.days) });
      shine(plus(from, starBeside(beside, this.days)), beside.at, beside.star, this.lookFor(beside.star, 0).colour, 1, 0.99 * far);
    }
    else if (beside !== null) star(plus(beside.at, starBeside(beside, this.days)), beside.star, chance(beside.name, 3) * 30, false);
    jobs.sort((a, b) => b.far - a.far).forEach((j) => j.draw());
    if (tiled && this.bodies.tiles.advance(gone)) this.moving = true;
  }

  /** A planet's warmth in kelvin: from the archive, or from its star's light and its orbit. */
  warmth(row: number, index: number): number {
    return warmthOf(this.systemOf({ kind: "star", row })!, index);
  }

  private readonly looks = new Map<string, StarLook>();
  private lookFor(n: StarNumbers, seed: number): StarLook {
    const key = `${n.kelvin}/${n.radiusSuns}/${seed}`;
    let look = this.looks.get(key);
    if (look === undefined) this.looks.set(key, (look = starLook(n, seed)));
    return look;
  }

  /** The opening in the ball we look at, always turned to face the eye. */
  private cut(axes: Ball["axes"], at: Vec3, flat: number): Cut | null {
    const layers = this.open.share > 0 ? this.interior() : null;
    if (layers === null) return null;
    const e = minus(this.pilot.look().eye, at);
    const lon = Math.atan2(dot(e, axes[1]), dot(e, axes[0])) + 0.36; // a little to one side, so that one face is seen well and some of the ground stays
    const share = this.open.share * this.open.share * (3 - 2 * this.open.share);
    const wide = this.radiusOf(this.target);
    // Captions sit on the face to the right, each a little higher than the last.
    const a = lon + HALF_CUT * share;
    const out = plus(scaled(axes[0], Math.cos(a)), scaled(axes[1], Math.sin(a)));
    let inner = 0;
    this.captions = layers.layers.map((l, i) => {
      const top = this.inner!.drawnTop(layers, i);
      const r = i === 0 ? top * 0.55 : i === layers.layers.length - 1 && top - inner < 0.08 ? (top + inner) / 2 : inner + (top - inner) * 0.5;
      inner = top;
      const up = -0.42 + (0.95 * i) / Math.max(1, layers.layers.length - 1);
      return { name: l.name, more: l.what, at: plus(at, scaled(plus(scaled(out, Math.cos(up)), scaled(axes[2], Math.sin(up) * flat)), r * wide)) };
    });
    return { open: share, lon, layers: this.inner!.paintLayers(layers), soft: layers.soft };
  }
  private captions: { name: string; more: string; at: Vec3 }[] = [];

  private world(s: Shot, ball: Omit<Ball, "axes">, b: Body, at: Vec3, big: number, mine: boolean): void {
    const { wears } = b;
    const pictures = {
      // A world a few pixels wide needs no picture yet; one in sight gets the size that suits the screen.
      map: wears.map === undefined ? null : big < 2 ? (this.pictures.get(wears.map) ?? null) : this.wear(wears.small && this.small ? `${wears.map}_small` : wears.map),
      relief: wears.relief !== undefined && big > 60 ? this.wear(wears.relief) : null,
      clouds: wears.clouds !== undefined && big > 4 ? this.wear(this.small ? `${wears.clouds}_small` : wears.clouds) : null,
      night: wears.night !== undefined && big > 20 ? this.wear(wears.night) : null,
      rings: wears.rings !== undefined ? this.wear(wears.rings) : null,
      tiles: mine ? (wears.tiles ?? null) : null,
    };
    const axes = axesNow(b, this.even, at);
    const style = { ...PLAIN_STYLE, ...b.style, flat: b.wide?.flat ?? 1 };
    if (this.worlds3 !== null && big > 6 && this.pilot.warp < 0.02 && in3(b) && !(mine && this.open.share > 0)) {
      const looks = looks3(b);
      if (this.worlds3.has(looks)) {
        this.shots3.push(this.shotOf(s, ball, b, looks, axes, at, big));
        // What is behind it must not shine through: a black ball in the main picture.
        return this.bodies.drawWorld(s, { ...ball, axes }, { ...style, look: "ground", air: null, gain: 0, steep: 0 }, {}, axes[0], WHITE, 0, null);
      }
    }
    if (mine && wears.tiles !== undefined && big > 350) this.wantTiles(s, { ...ball, axes }, style.flat, wears.tiles);
    this.bodies.drawWorld(s, { ...ball, axes }, style, pictures, scaled(at, -1 / length(at)), WHITE, this.cloudy ? 1 : 0, mine ? this.cut(axes, at, style.flat) : null);
  }

  /** The same world for the WebGPU picture: everything in its own axes and radii. */
  private shotOf(s: Shot, ball: Omit<Ball, "axes">, b: Body, looks: WorldLooks, axes: Ball["axes"], at: Vec3, big: number): WorldShot {
    const own = (a: Vec3): Vec3 => axes.map((x) => dot(x, a)) as unknown as Vec3;
    const l = s.view.look;
    // Whatever could stand between it and the Sun: its planet, or its moons.
    const near = BODIES.filter((o) => o !== b && (b.orbit === undefined ? o.orbit?.of === b.name : o.name === b.orbit.of)).slice(0, 4);
    return {
      looks, big, cloudy: this.cloudy, eye: own(scaled(ball.from, -1 / ball.radiusLy)), right: own(l.right), up: own(l.up), ahead: own(l.ahead),
      sun: own(scaled(at, -1 / length(at))), sunWide: SUN_RADIUS_LY / length(at),
      bodies: near.map((o) => [...own(scaled(minus(bodyPlace(o, this.even), at), 1 / ball.radiusLy)), o.radiusKm / KM_PER_LY / ball.radiusLy] as const),
    };
  }

  /** Asks for the pieces of ground in view: rays through a grid of points on the screen, nearest the middle first. */
  private wantTiles(s: Shot, ball: Ball, flat: number, set: NonNullable<Body["wears"]["tiles"]>): void {
    const own = (a: Vec3): Vec3 => ball.axes.map((x) => dot(x, a)) as unknown as Vec3;
    const l = s.view.look;
    const [right, up, ahead] = [own(l.right), own(l.up), own(l.ahead)];
    const c = scaled(own(ball.from), 1 / ball.radiusLy);
    const tall = (a: Vec3): Vec3 => [a[0], a[1], a[2] / flat];
    const found = new Map<string, { cell: [number, number]; far: number }>();
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++) {
        const [x, y] = [(i / 4) / s.view.focal[0], (j / 4) / s.view.focal[1]];
        const r = tall(unit(plus(ahead, plus(scaled(right, x), scaled(up, y)))));
        const m = tall(c);
        const [rr, along] = [dot(r, r), dot(m, r) / dot(r, r)];
        const gap = length(minus(scaled(r, along), m));
        if (gap >= 1 || along <= 0) continue;
        const p = minus(scaled(r, along - Math.sqrt((1 - gap * gap) / rr)), m);
        const u = Math.atan2(p[1], p[0]) / (2 * Math.PI) + 0.5;
        const w = 0.5 - Math.atan2(p[2] * flat, Math.hypot(p[0], p[1])) / Math.PI;
        const cell: [number, number] = [Math.min(set.across - 1, Math.floor(u * set.across)), Math.min(set.across / 2 - 1, Math.floor((w * set.across) / 2))];
        const far = Math.hypot(i, j);
        const key = cell.join("_");
        if (far < (found.get(key)?.far ?? 1e9)) found.set(key, { cell, far });
      }
    this.bodies.tiles.want(set, [...found.values()].sort((a, b) => a.far - b.far).map((x) => x.cell));
  }

  // ---- words on the picture ----------------------------------------------------------------

  /** Names, rings and lines, on a canvas of their own over the picture. `anew` also chooses again what gets a name and what a model. */
  /** A part at the right edge, half way up, that stays free of names: how wide and how high. The page has words of its own there. */
  free: readonly [wide: number, high: number] | null = null;
  private writeOver(look: Look, f: number, now: number, gone: number, anew = true): void {
    this.write(look, f, now, gone, anew);
    // why not a mask in the style sheet: a browser would work through it for the whole window, for every picture, on top of ours.
    if (this.free !== null && this.width >= 700) this.ink.clearRect(this.width - this.free[0], (this.height - this.free[1]) / 2, ...this.free);
  }
  private write(look: Look, f: number, now: number, gone: number, anew = true): void {
    const { pilot, ink } = this;
    if (anew && now - this.labelled > (this.rate === 0 && !this.lifeOf(this.target)?.beside ? 260 : 0)) { // names go along with worlds that move
      this.labelled = now;
      this.labels = this.choose(look, f).filter((l) => l.strong || this.quiet.want === 0);
    }
    if (anew && now - this.built > 260) {
      this.built = now;
      this.build(f);
    }
    if (anew && this.show.fading) this.moving = true;
    ink.clearRect(0, 0, this.width, this.height);
    const paper: Paper = { ink, look, focal: f, width: this.width, height: this.height, shift: this.shift };
    const r = pilot.standing ? 0 : this.radiusOf(this.target);
    // Names behind the star or world in front of us are hidden by it.
    const ball = r > 0 ? { at: this.placeOf(this.target), radiusLy: r } : null;
    const open = this.open.share;
    this.inkAlive = drawLabels(paper, this.fades, this.labels, this.calm ? 0 : gone, (pilot.travelling ? 0.3 : 1) * (1 - 0.7 * open), ball);
    if (open > 0.6 && ball !== null) {
      const m = onPaper(paper, ball.at);
      const size = (r / Math.sqrt(Math.max(m.depth ** 2 - r * r, 1e-300))) * f * (this.height / 2);
      drawCaptions(paper, this.captions, Number.isFinite(size) ? m.x + size : this.width, (open - 0.6) / 0.4);
    }
    const ring = (t: Target, picked: boolean, words = true) => {
      const at = this.placeOf(t);
      const far = length(minus(at, look.eye));
      const size = (this.radiusOf(t) / far) * f * (this.height / 2);
      drawRing(paper, at, size, words ? this.nameOf(t) || "A galaxy" : "", words ? this.howFar(far) : "", picked, picked && !this.calm ? now / 2600 : 0.785);
    };
    // A void has no edge of its own. This one is where the list puts it, and dashed so that it reads as drawn.
    if (this.target.kind === "void") drawEdge(paper, this.placeOf(this.target), this.spread(this.target), 1 - this.quiet.share);
    if (this.art !== null && !pilot.standing && this.quasarOf(this.target) !== null) this.art.drawSeen(paper, this.artName(this.target), this.placeOf(this.target), pilot.from(this.placeOf(this.target)));
    if (pilot.travelling) return;
    if (this.hover !== null && !sameTarget(this.hover.target, this.picked)) {
      // Two names on one spot cannot be read. The picked one keeps its own, and the pointer's gets only its ring.
      const [a, b] = [this.hover.at, this.picked === null ? null : this.placeOf(this.picked)].map((at) => (at === null ? null : onPaper(paper, at)));
      ring(this.hover.target, false, b === null || Math.abs(a!.y - b.y) > 40 || Math.abs(a!.x - b.x) > 240);
    }
    // From far off, a ring keeps showing what is locked.
    if (this.picked === null && this.locked.kind !== "scene" && !pilot.loose && !pilot.standing && !pilot.travelling && (Math.max(this.radiusOf(this.locked), this.shadowOf(this.locked), this.locked.kind === "nebula" || this.locked.kind === "site" || this.locked.kind === "void" ? this.spread(this.locked) : 0) / pilot.pose.dist) * f * (this.height / 2) < 5) ring(this.locked, true, false); // its name is there already
    if (this.picked !== null) {
      ring(this.picked, true);
      this.inkAlive ||= !this.calm;
    }
  }
  /** "4.2 light years away", or kilometres and Earth-to-Sun distances close by. */
  private howFar(ly: number): string {
    if (ly > 0.05) return `${formatLy(Number(ly.toPrecision(2)))} light years from here`;
    const km = ly * KM_PER_LY;
    return km < 2e7 ? `${Number(km.toPrecision(2)).toLocaleString("en-GB")} km from here` : `${Number((km / 1e6).toPrecision(2)).toLocaleString("en-GB")} million km from here`;
  }

  /** Which names to show: what we look at, then the things that stand out most. */
  private choose(look: Look, f: number): Label[] {
    const out: Label[] = [];
    if (this.stage === "in" || (this.stage === "aim" && this.pilot.fov < 20)) return out;
    const reach = this.pilot.reach();
    const aspect = this.width / this.height;
    const seen = (p: Vec3): boolean => {
      const s = project(look, f, p);
      return s.depth > 0 && Math.abs(s.x) < aspect && Math.abs(s.y) < 1;
    };
    const t = this.target;
    if (!this.pilot.standing && t.kind !== "scene") {
      const r = this.radiusOf(t);
      const wide = this.spread(t);
      if (this.shadowOf(t) / reach > 0.03) return out; // beside a black hole its name is on its card, and the sky behind is bent, so no name would point at its star
      // The name of a cloud that fills the view is on its card, and would lie on what there is to see.
      if (r / reach < 0.02 && !((t.kind === "nebula" || t.kind === "site") && wide / reach > 0.08)) out.push({ text: this.nameOf(t), at: this.placeOf(t), strong: true, offset: t.kind === "void" ? 0 : Math.min(0.32 * this.width, (wide / reach) * f * (this.height / 2) * 0.8) });
    }
    if (length(look.eye) < 0.05 && !this.pilot.standing) {
      if (t.kind !== "sun") out.push({ text: "Sun", at: [0, 0, 0], strong: false, offset: 0 });
      for (const b of BODIES) {
        const at = bodyPlace(b, this.even);
        const far = length(minus(at, look.eye));
        const share = b.orbit === undefined ? 1 : (b.orbit.km / KM_PER_LY / far) * f;
        const isTarget = t.kind === "body" && t.name === b.name;
        if (isTarget || share < 0.06 || (widestKm(b) / KM_PER_LY / far) * f > 0.05) continue;
        out.push({ text: b.name, at, strong: false, offset: 0, dot: true });
      }
      if (out.length > 4) return out;
    }
    const system = this.systemOf(t);
    if (system !== null)
      system.planets.forEach((p, i) => {
        if (this.isPlanet(t) && t.index === i) return;
        const w = orbitOf(system, i);
        const star = t.kind === "star" || t.kind === "planet" ? this.properOf(t.row) : system.id;
        if (!((w.orbit / Math.max(reach, w.orbit * 0.2)) * f > 0.05)) return;
        const at = plus(system.at, w.from);
        // Most are far under a pixel from where their orbits fit the view, so a spot of their colour stands for them.
        const tiny = (w.radiusLy / length(minus(at, look.eye))) * f * (this.height / 2) < 2.5;
        const { style } = impression(p, warmthOf(system, i), system.numbers.kelvin);
        out.push({ text: p.name.replace(star, "").trim() || p.name, at, strong: false, offset: 0, dot: true, fill: tiny ? `rgb(${style.colourB.map((c) => Math.round(255 * (c / Math.max(...style.colourB)) ** (1 / 1.6))).join(" ")})` : undefined });
      });
    const other = this.besideOf(t);
    if (other !== null && reach < other.reach * 40) out.push({ text: other.row < 0 ? "Its partner" : this.nameOf({ kind: "star", row: other.row }), at: plus(this.placeOf(t), other.from), strong: false, offset: 0, dot: false });
    const s = this.sleeper(t);
    if (s !== null && reach < s.au * LY_PER_AU * 60 && reach > s.au * LY_PER_AU * 0.3) out.push({ text: "Its star", at: plus(s.at, starBeside(s, this.days)), strong: false, offset: 0, dot: true });
    if (this.circling !== null && this.isOurHeart(t)) for (const s of this.circling.named(reach, this.days)) out.push({ text: s.name, at: plus(this.placeOf(t), s.from), strong: false, offset: 0, dot: s.first });
    const R = Math.max(reach, 12);
    if (R < 6000 && this.text !== null) {
      if (length(look.eye) > 0.2 && t.kind !== "sun") out.push({ text: "Sun", at: [0, 0, 0], strong: false, offset: 0, dot: this.pilot.standing || R > 40, home: true });
      // Among the nearest stars their names matter more than the bright ones far behind.
      if (!this.pilot.standing && t.kind === "scene" && t.id === "neighbours" && R < 60) {
        for (const s of this.nearest(13)) out.push({ text: this.properOf(s.row), at: this.starPlace(s.row), strong: false, offset: 0, dot: true, quiet: s.ly > 11.5 && this.text.proper[s.row] === "" });
        return out;
      }
      // Of those with a proper name, the brightest from here.
      const best: { row: number; light: number }[] = [];
      const most = this.pilot.standing ? 24 : 14;
      for (const i of this.called) {
        if (((t.kind === "star" || t.kind === "planet") && t.row === i) || other?.row === i) continue;
        const [x, y, z] = [this.at[3 * i] - look.eye[0], this.at[3 * i + 1] - look.eye[1], this.at[3 * i + 2] - look.eye[2]];
        const light = this.power[i] / (x * x + y * y + z * z);
        if (best.length === most && light <= best[most - 1].light) continue;
        if (!seen([this.at[3 * i], this.at[3 * i + 1], this.at[3 * i + 2]])) continue;
        best.push({ row: i, light });
        best.sort((a, b) => b.light - a.light);
        if (best.length > most) best.pop();
      }
      for (const b of best) if (b.light * R * R > (this.pilot.standing ? 0.4 : 0.05)) out.push({ text: this.text.proper[b.row], at: this.starPlace(b.row), strong: false, offset: 0 });
    }
    if (R > 60 && !this.pilot.standing)
      this.space.index.landmarks.forEach((m, i) => {
        if ((t.kind === "mark" && t.index === i) || (t.kind === "deep" && t.layer === "galaxies" && this.galaxyAt(i) === t.index) || (t.kind === "far" && this.nameOf(t) === m.name)) return;
        const far = length(minus(m.at, look.eye));
        const right = m.ly < 3e4 ? R < 6e4 && R > m.ly * 0.12 : m.ly < 1e6 ? R > 3e4 && R < 3e6 : R > m.ly * 0.04 && R < m.ly * 14;
        if ((right || (i === 0 && R > 2000 && R < 3e5)) && far < R * 6) out.push({ text: m.name, at: m.at, strong: false, offset: 0, dot: true });
      });
    if (this.strangers !== null && !this.pilot.standing && R > 60)
      for (const n of this.strangers.famous()) if (!(t.kind === "far" && sameTarget(t, { kind: "far", ...n.star })) && !this.space.index.landmarks.some((m) => m.name === n.name)) out.push({ text: n.name, at: n.at, strong: false, offset: 0, dot: true });
    if (!this.pilot.standing && R > 20)
      for (const { site, target } of this.sitesSeen((at) => minus(at, look.eye), 1)) {
        const far = length(minus(site.at, look.eye));
        // One name for each that is no wider than the picture and not far behind what we look at.
        if (!sameTarget(target, t) && far > 1.5 * site.radiusLy && far < 2.5 * R) out.push({ text: site.real.name, at: site.at, strong: false, offset: 0, dot: true });
      }
    if (this.clouds !== null && !this.pilot.standing && R > 150 && R < 1.2e4)
      for (let i = 0; i < this.clouds.famous; i++) {
        const c = this.clouds.list[i];
        if (!(t.kind === "nebula" && t.index === i) && R > c.ly * 0.12 && length(minus(c.at, look.eye)) < R * 3) out.push({ text: c.name, at: c.at, strong: false, offset: 0, dot: true, quiet: i > 25 });
      }
    if (R > 4000 && R < 4e5) out.push({ text: "Sun", at: [0, 0, 0], strong: false, offset: 0, dot: true, home: true });
    if (R >= 4e5) out.push({ text: R < 3e7 ? "Milky Way" : "You are here", at: [0, 0, 0], strong: false, offset: 0, dot: true, home: true });
    if (R > 8e5 && R < 4e8) out.push(...this.galaxyNames(look, f, seen));
    for (const i of this.voidsNamed(R)) if (!(t.kind === "void" && t.index === i)) out.push({ text: this.voids[i].name, at: this.voids[i].at, strong: false, offset: 0, dot: true });
    if (this.figures && this.pilot.standing && this.pilot.fov < 90) this.addFigureNames(out, look);
    return out;
  }

  /** Picks what is large enough on the screen for a model of its own: what we look at, then the biggest others. */
  private build(f: number): void {
    const { pilot } = this;
    const perRadian = f * (this.height / 2);
    const models: GalaxyModel[] = [];
    const clusters: Cluster[] = [];
    const reach = pilot.reach();
    const mine = this.homeModel(this.target);
    if (mine !== null) models.push(mine);
    const { eye } = pilot.look();
    if (this.filled !== null && reach < 3e7 && length(eye) > 1e5) {
      const best: { i: number; big: number }[] = [];
      const has = new Set(this.show.heroes.map((h) => h.model.index));
      const { ahead } = pilot.look();
      const edge = Math.atan(Math.hypot(this.width / this.height, 1) / f); // the cone round the picture, corners too
      this.discs.wide(eye, 26 / perRadian, reach, (i, big) => {
        if (i === mine?.index) return;
        const at = this.seatOf(i);
        const way = minus(at, eye);
        const far = length(way);
        if (reachesIn(dot(way, ahead) / far, edge, big, (length(at) * Math.tan(this.portraits.all.get(i)?.half ?? 0)) / far)) best.push({ i, big: has.has(i) ? big * STAYS : big });
      });
      best.sort((a, b) => b.big - a.big).slice(0, 3 - models.length).forEach((b) => models.push(this.modelOf(b.i)!));
    }
    if (reach < 6e8 && length(eye) > 1e5) this.galaxies?.dress(eye, reach, 1 / (perRadian * this.pixel));
    const cluster = this.clusterOf(this.target);
    if (cluster !== null) clusters.push(cluster);
    const seen = pilot.standing ? [] : this.sitesSeen((at) => pilot.from(at), perRadian).sort((a, b) => (sameTarget(b.target, this.target) ? 1e9 : b.big) - (sameTarget(a.target, this.target) ? 1e9 : a.big));
    for (const { site, big, target } of seen) if (site.stars !== null && big > 14) clusters.push({ ...site.stars, share: sameTarget(target, this.target) ? 1 : Math.min(1, (big - 14) / 26) });
    if (mine !== null && reach < 4 * mine.radiusLy) this.bringSites().catch((e: unknown) => console.warn("the places in other galaxies are not here", e));
    // One that has a photograph of its own waits for it, or an invented shape would stand there first.
    if (models.length > 0) this.portraits.fetch(); // the Clouds of Magellan are nearer than the place where the discs begin
    this.show.choose(models.filter((m) => m.index < 0 || 3 * m.index >= this.seats.length || this.portraits.settled(m.index)), clusters);
    // Among worlds or beside a star the others stay away: Gaia's picture of the sky has them already.
    this.clouds?.choose(this.target.kind === "nebula" ? this.target.index : -1, reach > 1 && !pilot.standing, eye, perRadian);
  }

  /** The voids that people speak of, where the view is wide enough for them. */
  private voidsNamed(R: number): number[] {
    return this.voids.flatMap((v, i) => (v.kind === "famous" && R > v.radiusLy * 1.5 && R < v.radiusLy * 25 ? [i] : []));
  }

  /** The rows of the stars and of the galaxies that have a name and not only a number, so that writing names goes through hundreds and not a hundred thousand. */
  private called: readonly number[] = [];
  private calledGalaxies: { readonly names: readonly string[] | null; readonly rows: readonly number[] } = { names: null, rows: [] };
  /** The galaxies that look biggest from here and have a name rather than a number. */
  private galaxyNames(look: Look, f: number, seen: (p: Vec3) => boolean): Label[] {
    const rows = this.layers.get("galaxies");
    const names = this.deepNames?.galaxies;
    if (rows === undefined || names === undefined || this.shapes === null) return [];
    const best: { i: number; big: number; at: Vec3 }[] = [];
    const t = this.target;
    if (this.calledGalaxies.names !== names) this.calledGalaxies = { names, rows: names.flatMap((n, i) => (n.startsWith("PGC") || this.shapes![5 * i + 3] <= 0 ? [] : [i])) };
    for (const i of this.calledGalaxies.rows) {
      if ((t.kind === "deep" && t.index === i)) continue;
      const at = this.space.placeOf(rows, i);
      const big = ((this.galaxyRadius(i) ?? 0) / length(minus(at, look.eye))) * f;
      if (big < 0.0022 || (best.length === 10 && big <= best[9].big) || !seen(at)) continue;
      best.push({ i, big, at });
      best.sort((a, b) => b.big - a.big);
      if (best.length > 10) best.pop();
    }
    return best.map((b) => ({ text: names[b.i], at: b.at, strong: false, offset: 0 }));
  }

  private figureMiddles: { name: string; at: Vec3 }[] | null = null;
  private addFigureNames(out: Label[], look: Look): void {
    if (length(look.eye) > 8) return; // far from home the figures have come apart, and their names mean nothing
    if (this.figureMiddles === null) {
      const rowOf = new Map<number, number>();
      this.stars.column("star_id").forEach((id, row) => rowOf.set(id, row));
      this.figureMiddles = this.space.index.figures.map((g) => {
        const dirs = g.runs.flat().map((id) => rowOf.get(id)).filter((r): r is number => r !== undefined && this.power[r] > 0).map((r) => unit(this.starPlace(r)));
        const sum = dirs.reduce<Vec3>((a, d) => [a[0] + d[0], a[1] + d[1], a[2] + d[2]], [0, 0, 0]);
        return { name: g.name, at: scaled(unit(sum), 1e6) };
      });
    }
    for (const m of this.figureMiddles) if (dot(unit(m.at), look.ahead) > 0.5) out.push({ text: m.name, at: m.at, strong: false, offset: 0, faint: true });
  }

  private properOf(row: number): string {
    return this.text === null ? "" : this.text.proper[row] || this.text.name[row];
  }
  nameOf(t: Target): string {
    switch (t.kind) {
      case "sun": return "Sun";
      case "body": return t.name;
      case "star": return this.properOf(t.row);
      case "invented": return "An imagined star";
      case "site": return this.siteAt(t)?.real.name ?? "";
      case "far": return this.storyOf(t)?.name ?? this.farNames.get(farCode(t)) ?? "A star that Gaia measured";
      case "host": return this.hosts[t.index]?.name ?? "";
      case "planet":
      case "world": return this.systemOf(t)?.planets[t.index].name ?? "";
      case "mark": return this.space.index.landmarks[t.index].name;
      case "deep": return this.quasarOf(t)?.name ?? (t.layer === "galaxies" ? this.famous(t.index) : null) ?? this.deepNames?.[t.layer]?.[t.index] ?? "";
      case "galaxy": {
        const who = this.galaxyFacts(t)?.who;
        return this.quasarOf(t)?.name ?? (who?.list === "pgc" ? `PGC ${who.number}` : t.key.startsWith("q") ? "A quasar" : "A galaxy");
      }
      case "listed": return (FAR_GALAXIES as readonly string[]).includes(t.list) ? `Gaia DR4 ${t.number}` : `${t.list.toUpperCase()} ${t.number}`;
      case "nebula": return this.cloud(t.index)?.name ?? "";
      case "void": return this.voids[t.index]?.name ?? "";
      case "own": return this.own?.name(t.index) ?? "";
      case "field": return this.fieldFlag(t.index) ? "A star of our own galaxy" : `Galaxy ${this.field?.data.rows[t.index * FIELD_COLUMNS + 7] ?? ""}`;
      case "scene": return SCENES3[t.id].name;
    }
  }
  private fieldFlag(index: number): boolean {
    return ((this.field?.data.rows[index * FIELD_COLUMNS + 8] ?? 0) & STAR_FLAG) !== 0;
  }
  /** How far a galaxy of the deep field is, how long its light took, and whether its spectrum was read. */
  fieldFacts(index: number): { ly: number; info: Field["info"]; star: boolean; read: boolean } | null {
    if (this.field === null) return null;
    const { data } = this.field;
    return { ly: lyOf(data, index), info: data.info, star: this.fieldFlag(index), read: (data.rows[index * FIELD_COLUMNS + 8] & 1) === 1 };
  }

  // ---- telling the page --------------------------------------------------------------------

  private report(eyeFar: number): void {
    const { pilot } = this;
    const round = (x: number): number => Number(x.toPrecision(2));
    const heart = this.heart();
    const r: Report = {
      target: this.target, standing: pilot.standing && this.stage === "off", reachLy: round(pilot.reach()), fromSunLy: round(eyeFar),
      flying: pilot.travelling, speed: pilot.travelling ? Number(pilot.speed.toPrecision(1)) : 0,
      picked: this.picked, choices: this.choices, missed: this.missed,
      lock: { target: this.locked, on: !pilot.loose || this.locked.kind === "scene" }, inside: this.open.want === 1, stage: this.stage, heart, timed: this.stage === "off" && !pilot.travelling && (heart === "among" || (eyeFar < 0.02 && (pilot.standing || pilot.reach() < 0.02))), loaded: this.layers.size + (this.clouds === null ? 0 : 1) + (this.voids.length > 0 ? 1 : 0) + (this.hosts.length > 0 ? 1 : 0) + this.answers,
      around: this.feel(pilot.look().eye),
      clock: { days: Number(this.toldDays.toFixed(3)), rate: this.rate, live: this.live },
    };
    const key = JSON.stringify(r);
    if (key === this.told) return;
    this.told = key;
    this.onReport(r);
  }

  /** How each kind of point was exposed in the last picture. What is not in here was not drawn, and cannot be pointed at. */
  private lit: Lit = { cosmos: [] };
  /** A second thread for what would hold the page up. */
  private readonly helper = new Helper();
  /** The points in trees, for pointing (pointing.ts) and for finding the nearest. A kind whose tree is not here yet can be seen and not pointed at. */
  private readonly trees = new Map<string, { readonly tree: Tree; readonly at: Float32Array; readonly light: (i: number) => number }>();
  private async plant(id: string, at: Float32Array, light: Float32Array): Promise<void> {
    const tree = await this.helper.ask("tree", { at, light });
    this.trees.set(id, { tree, at, light: (i) => light[i] });
  }
  /** What the last look at the pointer cost: how many things it went through. For measuring. */
  looked = 0;

  /** What is under a pointer: everything within reach of it, best first. */
  private near(px: number, py: number, reachPx = 24): readonly Near<Target>[] {
    const look = this.pilot.look();
    const f = this.focal();
    if (this.stage !== "off") return this.stage === "in" ? this.nearInField(px, py, look, f, this.height / 2, reachPx) : [];
    const { lit, trees } = this;
    const finder = new Finder<Target>({ look, focal: f, width: this.width, height: this.height, shift: this.shift }, px, py, reachPx, sameTarget);
    if (this.pilot.reach() < AMONG_STARS) finder.backdrop = 2e7; // among the stars of any galaxy, those are meant before a galaxy far behind them
    const t = this.target;
    const r = this.radiusOf(t);
    if (r > 0 && !this.pilot.standing) finder.hide(this.placeOf(t), r); // a world in front of us hides what is behind it
    const reach = Math.max(this.pilot.reach(), 12);
    if (length(look.eye) < 0.5) for (const b of BODIES) {
      const at = bodyPlace(b, this.even);
      const share = b.orbit === undefined ? 1 : (b.orbit.km / KM_PER_LY / length(minus(at, look.eye))) * f;
      if (share > 0.06) finder.offer(at, widestKm(b) / KM_PER_LY, b.orbit === undefined ? 6 : 3, () => ({ kind: "body", name: b.name }));
    }
    if (reach < 4e5) finder.offer([0, 0, 0], SUN_RADIUS_LY, 4, () => ({ kind: "sun" }));
    const system = this.systemOf(t);
    system?.planets.forEach((_, i) => {
      const w = orbitOf(system, i);
      if (this.pilot.reach() < w.orbit * 200) finder.offer(plus(system.at, w.from), w.radiusLy, 6, () => this.planetTarget(t, i));
    });
    const other = this.besideOf(t);
    if (other !== null && other.row >= 0) finder.offer(plus(this.placeOf(t), other.from), other.star.radiusSuns * SUN_RADIUS_LY, 8, () => ({ kind: "star", row: other.row }));
    const point = (id: string, exposure: Exposure | undefined, more: { readonly bonus?: number; readonly most?: number; readonly left?: (i: number, at: Vec3) => number }, make: (i: number) => Target): void => {
      const points = trees.get(id);
      if (points !== undefined && exposure !== undefined) finder.points({ ...points, exposure, ...more }, make);
    };
    point("stars", lit.stars, {}, (row) => ({ kind: "star", row }));
    if (lit.tiles !== undefined) {
      point("hosts", lit.tiles, { bonus: 2 }, (k) => ({ kind: "host", index: this.alone[k] })); // a star with planets is worth more than its light
      this.galactic?.offer(finder, look.eye, lit.tiles, (star) => this.asKnown({ kind: "far", ...star }));
    }
    this.show.offer(finder, (at) => this.pilot.from(at), (galaxy, size, cube): Target => ({ kind: "invented", galaxy, size, cube }));
    if (reach > 20) for (const { site, target } of this.sitesSeen((at) => this.pilot.from(at), 1)) finder.offer(site.at, 0, 5, () => target);
    this.strangers?.offer(finder, (star): Target => ({ kind: "far", ...star }));
    if (reach > 60) for (const { at, star } of this.strangers?.famous() ?? []) finder.offer(at, 0, 5, () => ({ kind: "far", ...star }));
    for (const layer of ["clusters", "globulars"] as const) point(layer, lit[layer], {}, (index) => this.landmarkOf(layer, index) ?? { kind: "deep", layer, index });
    // Those without a name, and quasars. One that has a name after all comes out under that.
    const { galaxies } = this;
    for (const { exposure, left } of lit.cosmos) galaxies?.offer("galaxies", finder, look.eye, exposure, MOST_DRESSED, left, (g) => this.asKnown({ kind: "galaxy", ...g }));
    if (lit.quasars !== undefined && lit.quasars.gain > DARK) galaxies?.offer("quasars", finder, look.eye, lit.quasars, 1, () => 1, (g): Target => ({ kind: "galaxy", ...g }));
    if (reach > 60) this.space.index.landmarks.forEach((m, index) => reach > m.ly * 0.04 && reach < m.ly * 30 && finder.offer(m.at, 0, 5, () => this.asKnown({ kind: "mark", index })));
    const { clouds } = this;
    if (clouds !== null && reach > 60 && reach < 4e4) clouds.list.forEach((c, index) => (index < clouds.famous || reach > 600) && finder.offer(c.at, 0, index < clouds.famous ? 5 : 0, () => ({ kind: "nebula", index })));
    for (const index of this.voidsNamed(reach)) finder.offer(this.voids[index].at, 0, 5, () => ({ kind: "void", index }));
    const named = (this.layers.get("galaxies")?.length ?? 0) / 3;
    this.discs.offer(finder, look.eye, (i): Target => (i < named ? { kind: "deep", layer: "galaxies", index: i } : { kind: "galaxy", ...galaxies!.at(i) }));
    point("own", { reach: 1, gain: 1e30 }, { bonus: 6 - 8 }, (index) => ({ kind: "own", index }));
    this.looked = finder.looked;
    return finder.found;
  }

  private nearInField(px: number, py: number, look: Look, f: number, half: number, reachPx: number): Near<Target>[] {
    const found: Near<Target>[] = [];
    const { data } = this.field!;
    const [cx, cy] = [(this.width / 2) * (1 + this.shift[0]), half * (1 - this.shift[1])];
    for (let i = 0; i < data.info.count; i++) {
      const { at, radius } = fieldPlace(data, i, STRETCH);
      const s = project(look, f, at);
      if (!(s.depth > radius)) continue;
      const size = (radius / s.depth) * f * half;
      if (size < 1) continue; // a speck nobody could mean
      const score = Math.hypot(cx + s.x * half - px, cy - s.y * half - py) - 0.6 * size;
      if (score < reachPx * 0.6) found.push({ target: { kind: "field", index: i }, at, score });
    }
    return found.sort((a, b) => a.score - b.score).slice(0, 12);
  }

  /** What is under a finger, or null. */
  under(px: number, py: number): Target | null {
    return this.near(px, py)[0]?.target ?? null;
  }

  /** How bright a star looks from where the eye is, as a magnitude, and the Sun too. */
  fromHere(row: number): { mag: number; ly: number } {
    const s = seenFrom(this.pilot.look().eye, this.starPlace(row));
    return { ly: s.ly, mag: 4.83 - 2.5 * Math.log10(this.power[row]) + 5 * Math.log10(s.ly / 32.6156) };
  }

  /** For the tests and for taking pictures: put the camera somewhere, with no flight. */
  jump(t: Target, change: Partial<Pose> = {}): void {
    this.target = this.locked = t;
    this.anchor = null;
    this.stage = "off";
    this.open = { share: 0, want: 0, push: 0, last: 0 };
    const goal = this.goalFor(t);
    this.pilot.arrive({ ...goal, pose: { ...goal.pose, ...change }, standing: change.dist === 0 });
    this.labelled = this.built = 0;
    this.adapted.cut = true;
    this.wake();
  }
}
