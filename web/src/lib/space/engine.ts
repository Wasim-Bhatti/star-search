// Study tier: SUPPORTING
//
// The 3D view as one object: it owns the camera, decides what to draw and how bright, reads the
// mouse, fingers and keys, and tells the page what is being looked at.
//
// Approach and trade-offs:
//   The page (Preact) never runs during a frame. It asks for things ("go there", "stand here")
//   and is told when something it shows has changed. Everything that moves lives here in plain
//   fields, so sixty frames a second make no garbage.
//   What to draw follows from one number, the reach: how far off the thing is that we look at.
//   Each layer gets an exposure from it (see gl/points.ts). The balls (stars and worlds close
//   up) are drawn last, farthest first, over the points.
//   Nothing is drawn while nothing changes: a still view of the galaxies costs no battery. A
//   star close up boils, so that keeps going, at 30 frames a second when you are not moving.
import type { Catalogue, Planet, Planets } from "../data";
import { anglesFor, basisFor, clampPitch, dot, flyTo, GALAXY_UP, lookOf, project, scaled, unit, type Look, type Pose } from "./camera";
import { length, minus, place, seenFrom, type Vec3 } from "./frame";
import { Backdrop } from "./gl/backdrop";
import { Bodies, type Ball, type StarLook } from "./gl/bodies";
import { Discs } from "./gl/discs";
import { loadPicture, noiseBlock, plainTexture, type GL } from "./gl/kit";
import { Lines } from "./gl/lines";
import { PointLayers, type PointView } from "./gl/points";
import { Finisher } from "./gl/post";
import { drawLabels, type Label } from "./labels";
import { daysSince2000, LY_PER_AU, orbitPath, PLANET_NAMES } from "./planets";
import { massGuess, starLook, type StarNumbers } from "./starlook";
import type { Space, SpaceLayer } from "./universe";
import { axesNow, BODIES, bodyNamed, bodyPlace, chance, EARTH_RADIUS_LY, ECLIPTIC_POLE, impression, KM_PER_LY, orbitLy, SUN_RADIUS_LY, type Body } from "./worlds";

export type NamedLayer3 = "clusters" | "globulars" | "galaxies";
export type Target =
  | { readonly kind: "sun" }
  | { readonly kind: "body"; readonly name: string }
  | { readonly kind: "star"; readonly row: number }
  | { readonly kind: "planet"; readonly row: number; readonly index: number }
  | { readonly kind: "deep"; readonly layer: NamedLayer3; readonly index: number }
  | { readonly kind: "mark"; readonly index: number }
  | { readonly kind: "scene"; readonly id: SceneId };
export const SCENES3 = {
  solar: { name: "The Solar System", dist: 62 * LY_PER_AU, pitch: 0.42 },
  neighbours: { name: "The nearest stars", dist: 24, pitch: 0.42 },
  sky: { name: "The stars you can see", dist: 900, pitch: 0.5 },
  galaxy: { name: "The Milky Way", dist: 118_000, pitch: 0.85 },
  group: { name: "Our nearest galaxies", dist: 4.4e6, pitch: 0.3 },
  web: { name: "The cosmic web", dist: 1.5e9, pitch: 0.25 },
  all: { name: "Everything we can see", dist: 1.35e11, pitch: 0.35 },
} as const;
export type SceneId = keyof typeof SCENES3;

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
};

export type StarText = { readonly proper: readonly string[]; readonly name: readonly string[] };
const SUN_LOOK: StarNumbers = { kelvin: 5772, radiusSuns: 1, lightSuns: 1 };
const FOV = 50;
const MIN_FOV = 4;
const MAX_FOV = 100;
const FARTHEST = 2.4e11;
const step = (x: number, a: number, b: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Like `step`, on powers of ten: distances here span seventeen of them. */
const logStep = (x: number, a: number, b: number): number => step(Math.log(x), Math.log(a), Math.log(b));

export class Universe {
  readonly canvas: HTMLCanvasElement;
  private readonly ink: CanvasRenderingContext2D;
  private readonly gl: GL;
  private readonly finisher: Finisher;
  private readonly points: PointLayers;
  private readonly discs: Discs;
  private readonly backdrop: Backdrop;
  private readonly bodies: Bodies;
  private readonly lines: Lines;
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

  private pose: Pose;
  private target: Target = { kind: "scene", id: "neighbours" };
  private standing = false;
  private fov = FOV;
  /** Moves the middle of the view out from under the card. */
  private shift: readonly [number, number] = [0, 0];
  private wantDist: number;
  private spin = { yaw: 0, pitch: 0 };
  private flight: { path: ReturnType<typeof flyTo>; began: number; seconds: number; last: Vec3 } | null = null;
  private speed = 0;
  private width = 1;
  private height = 1;
  private pixel = 1;
  private quality = 1;
  private slow = 0;
  private frame = 0;
  private lastTime = 0;
  private lastDrawn = 0;
  private moving = true;
  private lost = false;
  private labels: Label[] = [];
  private labelled = 0;
  private told = "";
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private press: { x: number; y: number; t: number } | null = null;
  private readonly calm: boolean;
  /** Days since 2000 for the planets. Normally now. */
  days = daysSince2000(new Date());
  figures = false;
  onReport: (r: Report) => void = () => undefined;
  onPick: (t: Target | null) => void = () => undefined;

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
    this.discs = new Discs(gl, log);
    const noise = noiseBlock(gl);
    this.backdrop = new Backdrop(gl, noise);
    this.bodies = new Bodies(gl, noise);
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
    this.pose = this.poseFor(this.target);
    this.pose = { ...this.pose, dist: 9, yaw: this.pose.yaw - 0.7 };
    this.wantDist = SCENES3.neighbours.dist;

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener("webglcontextrestored", () => location.reload()); // why: every buffer is gone; starting again is simpler and as fast
    this.listen();
    void this.bring();
  }

  // ---- loading what is not needed for the first picture ------------------------------------

  private async bring(): Promise<void> {
    const small = Math.min(screen.width, screen.height) < 700;
    this.wear(small ? "sky_small" : "sky");
    const get = async (id: SpaceLayer) => {
      const rows = await this.space.layer(id);
      this.layers.set(id, rows);
      if (id === "galaxies") {
        this.shapes = await this.space.shapes();
        this.discs.set(rows, this.shapes);
        if (this.target.kind === "mark" && this.asGalaxy(this.target) !== this.target) this.go(this.target);
      }
      this.points.setLayer(id, rows);
      this.wake();
    };
    for (const id of ["clusters", "globulars", "hot", "galaxies", "cosmos", "quasars"] as const) await get(id).catch(() => undefined); // one missing layer must not stop the rest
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
      () => undefined, // the plain grey ball stays
    );
    return null;
  }

  deepNames: { readonly [layer: string]: readonly string[] } | null = null;
  setText(text: StarText): void {
    this.text = text;
    this.labelled = 0;
    this.wake();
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
    const lightSuns = L > 0 ? L : Math.max(this.power[row], 1e-5);
    const R = this.stars.column("radius_rsun")[row];
    return { kelvin, lightSuns, radiusSuns: R > 0 ? R : Math.sqrt(lightSuns) * (5772 / kelvin) ** 2 };
  }
  planetsOf(row: number): readonly Planet[] {
    return this.planets?.get(this.stars.column("star_id")[row]) ?? [];
  }
  /** Where a planet of another star is drawn. Its distance is worked out; its place on the orbit is not known. */
  private planetPlace(row: number, index: number): { at: Vec3; radiusLy: number; orbit: number; up: Vec3 } {
    const p = this.planetsOf(row)[index];
    const orbit = orbitLy(p.periodD ?? 30, massGuess(this.starNumbers(row)));
    const id = `star${row}`;
    const up = unit([chance(id, 5) - 0.5, chance(id, 6) - 0.5, 0.35 + chance(id, 7) * 0.4]);
    const [a, b] = basisFor(up);
    const angle = chance(p.name, 9) * 2 * Math.PI;
    const s = this.starPlace(row);
    return {
      at: [0, 1, 2].map((i) => s[i] + orbit * (Math.cos(angle) * a[i] + Math.sin(angle) * b[i])) as unknown as Vec3,
      radiusLy: (p.radiusEarth ?? 2) * EARTH_RADIUS_LY,
      orbit,
      up,
    };
  }

  placeOf(t: Target): Vec3 {
    switch (t.kind) {
      case "sun": return [0, 0, 0];
      case "body": return bodyPlace(bodyNamed(t.name)!, this.days);
      case "star": return this.starPlace(t.row);
      case "planet": return this.planetPlace(t.row, t.index).at;
      case "deep": {
        const rows = this.layers.get(t.layer);
        return rows === undefined ? [0, 0, 0] : this.space.placeOf(rows, t.index);
      }
      case "mark": return this.space.index.landmarks[t.index].at;
      case "scene": return t.id === "galaxy" ? this.space.index.landmarks[0].at : [0, 0, 0];
    }
  }

  /** The radius of a named galaxy's disc in light years, or null where nobody has measured it. */
  galaxyRadius(index: number): number | null {
    const code = this.shapes?.[index * 5 + 3] ?? 0;
    return code > 0 ? 100 * 10 ** (code / 20) : null;
  }

  /** 1 round, 2 lens-shaped, 3 spiral, 4 barred spiral, 5 no clear shape, 0 not known. */
  galaxyType(index: number): number {
    return Math.floor((this.shapes?.[index * 5 + 4] ?? 0) / 10);
  }

  private radiusOf(t: Target): number {
    if (t.kind === "sun") return SUN_RADIUS_LY;
    if (t.kind === "body") return bodyNamed(t.name)!.radiusKm / KM_PER_LY;
    if (t.kind === "star") return this.starNumbers(t.row).radiusSuns * SUN_RADIUS_LY;
    if (t.kind === "planet") return this.planetPlace(t.row, t.index).radiusLy;
    return 0;
  }

  /** The view a thing is first shown in: from where, how far, and which way is up. */
  private poseFor(t: Target): Pose {
    const p = this.closePose(t);
    // On a tall, narrow screen the width decides what fits, so stand farther back.
    return this.width < this.height ? { ...p, dist: (p.dist * 0.92 * this.height) / this.width / (this.height / this.width > 1.6 ? 1.25 : 1) } : p;
  }
  private closePose(t: Target): Pose {
    const focus = this.placeOf(t);
    const solar = t.kind === "sun" || t.kind === "body" || (t.kind === "scene" && t.id === "solar");
    if (t.kind === "scene") {
      const s = SCENES3[t.id];
      return { focus, dist: s.dist, yaw: t.id === "galaxy" ? Math.PI : t.id === "group" ? 0.54 : 2.6, pitch: s.pitch, basis: solar ? basisFor(ECLIPTIC_POLE) : GALAXY_UP };
    }
    const basis = solar ? basisFor(ECLIPTIC_POLE) : t.kind === "planet" ? basisFor(this.planetPlace(t.row, t.index).up) : GALAXY_UP;
    if (t.kind === "body" || t.kind === "planet") {
      // From the day side, a little to one side, so that some of the night shows.
      const star = t.kind === "body" ? ([0, 0, 0] as const) : this.starPlace(t.row);
      const { yaw } = anglesFor(minus(star, focus), basis);
      const wide = t.kind === "body" && t.name === "Saturn" ? 7.2 : 4.1;
      return { focus, dist: this.radiusOf(t) * wide, yaw: yaw + 0.75, pitch: 0.3, basis };
    }
    if (t.kind === "star" || t.kind === "sun") return { focus, dist: this.radiusOf(t) * 5, yaw: this.pose?.yaw ?? 2.6, pitch: 0.2, basis };
    // Things beyond the stars are shown from our side, so they look as they do from here.
    const back = anglesFor(scaled(focus, -1), GALAXY_UP);
    const size = t.kind === "deep" && t.layer === "galaxies" ? (this.galaxyRadius(t.index) ?? 30_000) * 4 : t.kind === "deep" && t.layer === "globulars" ? 420 : t.kind === "deep" ? 160 : this.markSize(t.index);
    return { focus, dist: Math.min(size, length(focus) * 0.8), yaw: back.yaw, pitch: back.pitch, basis };
  }

  private markSize(index: number): number {
    const m = this.space.index.landmarks[index];
    return m.ly < 30_000 ? (index === 0 ? 9_000 : 160) : m.ly < 1e6 ? 60_000 : m.ly < 2e7 ? 260_000 : m.ly < 1e9 ? m.ly * 0.22 : 2e9;
  }

  // ---- being asked for things --------------------------------------------------------------

  go(asked: Target): void {
    const t = this.asGalaxy(asked);
    this.target = t;
    this.standing = false;
    this.fov = FOV;
    this.start(this.poseFor(t));
  }

  private readonly markGalaxy = new Map<number, number>();
  /** A landmark that is one galaxy becomes that galaxy, with its measured size and tilt. */
  private asGalaxy(t: Target): Target {
    const rows = this.layers.get("galaxies");
    if (t.kind !== "mark" || rows === undefined) return t;
    const m = this.space.index.landmarks[t.index];
    if (m.source !== "Cosmicflows-4" || /Cluster/.test(m.name)) return t;
    let found = this.markGalaxy.get(t.index) ?? -1;
    if (found < 0) {
      let gap = m.ly * 2e-3; // both places come from the same row of the same list, so they agree but for rounding
      for (let i = 0; i < rows.length / 3; i++) {
        const d = length(minus(this.space.placeOf(rows, i), m.at));
        if (d < gap) [gap, found] = [d, i];
      }
      if (found >= 0) this.markGalaxy.set(t.index, found);
    }
    return found < 0 ? t : { kind: "deep", layer: "galaxies", index: found };
  }
  /** The everyday name of a galaxy that is also a landmark ("Andromeda Galaxy"), if we have met it. */
  private famous(index: number): string | null {
    for (const [mark, i] of this.markGalaxy) if (i === index) return this.space.index.landmarks[mark].name;
    return null;
  }

  /** Stands at the star or world we look at (or at the Sun) and looks around. */
  stand(on: boolean): void {
    if (on === this.standing) return;
    this.standing = on;
    if (!on) return this.go(this.target);
    const focus = this.placeOf(this.target);
    // Looking home: towards the Sun, or towards the Milky Way's centre when we are at home.
    const toHome = length(focus) > 0.1 ? scaled(focus, -1) : ([1, 0.12, 0.02] as const);
    const { yaw, pitch } = anglesFor(scaled(toHome, -1), GALAXY_UP);
    this.fov = 75;
    this.start({ focus, dist: 0, yaw, pitch, basis: GALAXY_UP });
  }

  private start(to: Pose): void {
    this.wantDist = to.dist;
    this.spin = { yaw: 0, pitch: 0 };
    if (this.calm) {
      this.pose = to;
      this.flight = null;
    } else {
      const path = flyTo(this.pose, to);
      this.flight = { path, began: performance.now(), seconds: path.seconds, last: lookOf(this.pose).eye };
    }
    this.labelled = 0;
    this.wake();
  }

  /** Says how many CSS pixels at the right a panel covers, so the view can keep its middle in what is left. */
  covered(px: number): void {
    this.panel = px;
    this.centre();
    this.wake();
  }
  private panel = 0;
  private centre(): void {
    if (this.panel > 0 && this.width >= 900) this.shift = [-this.panel / this.width, 0.04];
    else this.shift = this.width < 700 ? [0, 0.3] : this.width < 1100 ? [0.12, 0.08] : [0.1, 0.04];
  }

  zoom(factor: number): void {
    if (this.flight !== null) return;
    if (this.standing) this.fov = Math.max(MIN_FOV, Math.min(MAX_FOV, this.fov * factor));
    else {
      const nearest = Math.max(this.radiusOf(this.target) * 1.25, 1e-12);
      this.wantDist = Math.max(nearest, Math.min(FARTHEST, this.wantDist * factor));
    }
    this.wake();
  }

  turn(dx: number, dy: number): void {
    if (this.flight !== null) return;
    const k = ((this.fov * Math.PI) / 180 / this.height) * (this.standing ? 1 : 2.2);
    const way = this.standing ? -1 : 1;
    this.pose = { ...this.pose, yaw: this.pose.yaw - way * dx * k, pitch: clampPitch(this.pose.pitch + way * dy * k) };
    this.spin = { yaw: -way * dx * k, pitch: way * dy * k };
    this.wake();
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
    this.labelled = 0;
    this.wake();
  }

  // ---- the clock ---------------------------------------------------------------------------

  wake(): void {
    this.moving = true;
    if (this.frame === 0 && !this.lost) this.frame = requestAnimationFrame(this.tick);
  }
  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = -1; // `wake` now does nothing
  }

  private readonly tick = (now: number): void => {
    this.frame = 0;
    const gone = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const alive = this.advance(now, gone);
    const close = this.closeUp();
    // A boiling star does not need more than 30 pictures a second while you hold still.
    if (alive || this.moving || now - this.lastDrawn > 32) {
      this.moving = false;
      this.draw(now);
      if (alive) this.pace(now - this.lastDrawn);
      this.lastDrawn = now;
    }
    if ((alive || this.moving || (close && !this.calm)) && this.frame === 0 && !document.hidden) this.frame = requestAnimationFrame(this.tick);
  };

  /** If the device cannot keep up, draw fewer pixels: a softer picture that moves beats a sharp one that sticks. */
  private pace(ms: number): void {
    if (ms > 200) return;
    this.slow = this.slow * 0.9 + (ms > 26 ? 1 : 0) * 0.1;
    if (this.slow > 0.8 && this.quality > 0.45) {
      this.quality *= 0.8;
      this.slow = 0;
      this.resize(this.width, this.height);
    }
  }

  private advance(now: number, gone: number): boolean {
    if (this.flight !== null) {
      const t = (now - this.flight.began) / 1000 / this.flight.seconds;
      this.pose = this.flight.path.at(Math.max(0, t));
      const eye = lookOf(this.pose).eye;
      // Light years per second of real time, in units of light's own speed.
      this.speed = gone > 0 ? (length(minus(eye, this.flight.last)) / gone) * 31_557_600 : 0;
      this.flight.last = eye;
      if (t >= 1) {
        this.flight = null;
        this.speed = 0;
        this.labelled = 0;
      }
      return true;
    }
    let alive = false;
    if (!this.standing && Math.abs(Math.log(this.wantDist / this.pose.dist)) > 1e-4) {
      const k = this.calm ? 1 : 1 - Math.exp(-gone / 0.11);
      this.pose = { ...this.pose, dist: this.pose.dist * (this.wantDist / this.pose.dist) ** k };
      alive = true;
    }
    if (this.press === null && !this.calm && Math.hypot(this.spin.yaw, this.spin.pitch) > 2e-5) {
      const k = Math.exp(-gone / 0.35);
      this.spin = { yaw: this.spin.yaw * k, pitch: this.spin.pitch * k };
      this.pose = { ...this.pose, yaw: this.pose.yaw + this.spin.yaw, pitch: clampPitch(this.pose.pitch + this.spin.pitch) };
      alive = true;
    }
    return alive;
  }

  private closeUp(): boolean {
    return !this.standing && this.radiusOf(this.target) / this.pose.dist > 0.004;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.pixel = Math.min(devicePixelRatio || 1, 2) * this.quality;
    this.canvas.width = Math.round(this.width * this.pixel);
    this.canvas.height = Math.round(this.height * this.pixel);
    const sharp = Math.min(devicePixelRatio || 1, 2);
    this.ink.canvas.width = Math.round(this.width * sharp);
    this.ink.canvas.height = Math.round(this.height * sharp);
    this.ink.setTransform(sharp, 0, 0, sharp, 0, 0);
    this.finisher.resize(this.canvas.width, this.canvas.height);
    this.centre();
    this.labelled = 0;
    this.wake();
  }

  // ---- drawing -----------------------------------------------------------------------------

  private focal(): number {
    return 1 / Math.tan((this.fov * Math.PI) / 360);
  }

  /** Draws one picture now. The loop calls this; so do the tests, which have no loop. */
  draw(now: number): void {
    const { gl, finisher, pose } = this;
    if (this.lost || finisher.light === null) return;
    const look = lookOf(pose);
    const f = this.focal();
    const [W, H] = [this.canvas.width, this.canvas.height];
    const v: PointView = { look, focal: [(f * H) / W, f], pixel: this.pixel, shift: this.shift };
    const pixelAngle = 2 / (f * H);
    const reach = this.standing && this.flight === null ? 0 : pose.dist;
    const eyeFar = length(look.eye);
    const time = this.calm ? 0 : now / 1000;

    finisher.begin();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.disable(gl.DEPTH_TEST);

    // Round the eye: Gaia's picture near the Sun, the model of the Milky Way farther off.
    const home = 1 - logStep(Math.max(eyeFar, 1), 700, 5000);
    const sky = this.pictures.get("sky") ?? this.pictures.get("sky_small") ?? null;
    const facing = this.closeUp() ? 0.5 : 1;
    if (home > 0 && sky !== null) this.backdrop.drawSky(v, sky, home * (this.standing ? 0.2 : 0.17) * facing);
    const milky = (1 - home) * (1 - logStep(Math.max(reach, 1), 2.5e6, 2e7));
    if (milky > 0.001) this.backdrop.drawGalaxy(v, finisher.light, milky * (reach < 6000 ? 0.9 : 2.3), Math.min(W, H) * 0.42 > 420 ? 0.36 : 0.45);
    const oldest = logStep(Math.max(reach, 1), 6e9, 6e10);
    if (oldest > 0) this.backdrop.drawOldest(v, this.wear("oldest_light") ?? this.dark, this.space.index.oldestLightLy, oldest * 0.3);

    // Points, each layer exposed for the distance we look at.
    const R = Math.max(reach, 12);
    const crowd = (size: number, power: number): number => Math.min(1, (size / R) ** power);
    const starGain = 1.7 * Math.min(1, (12 / R) ** 1.05) * crowd(1500, 1.5);
    this.points.drawStars(v, { reach: R, gain: this.standing ? 2.2 : starGain, most: 11 }, this.hiddenRow());
    // Hot stars bright enough to be in our list are mostly near us, so from far off they would look
    // like a burst round the Sun. That is our choice of stars and not the sky, so they fade out first.
    const hot = logStep(R, 400, 2500) * (1 - logStep(R, 9_000, 40_000));
    this.points.drawLayer("hot", v, { reach: R, gain: 0.0022 * hot, near: [30, 200], most: 2.4 }, [0.72, 0.84, 1]);
    const clusters = logStep(R, 150, 1500) * (1 - logStep(R, 14_000, 70_000));
    this.points.drawLayer("clusters", v, { reach: R, gain: 0.35 * clusters, most: 5 }, [0.75, 0.9, 1]);
    this.points.drawLayer("globulars", v, { reach: R, gain: 0.12 * logStep(R, 1500, 9000) * crowd(150_000, 1.2), most: 3.4 }, [1, 0.84, 0.62]);
    const near = logStep(R, 6e4, 6e5) * (1 - logStep(R, 1.5e8, 6e8));
    this.discs.draw(v, R, near * 1.5, pixelAngle);
    const far = logStep(R, 1.2e8, 5e8);
    this.points.drawLayer("cosmos", v, { reach: R, gain: 0.0085 * far * crowd(1.6e9, 0.7), most: 2.6 }, [1, 0.86, 0.68]);
    this.points.drawLayer("quasars", v, { reach: R, gain: 0.012 * logStep(R, 1.5e9, 8e9) * crowd(2.5e10, 0.8), most: 2.2 }, [0.68, 0.78, 1]);

    this.drawLines(v, reach, eyeFar);
    if (!this.standing || this.flight !== null) this.drawBalls(v, time, pixelAngle, W, H);
    finisher.end(W, H, this.closeUp() ? 0.16 : 0.13, 1);

    this.writeLabels(look, f, now);
    this.report(eyeFar);
  }

  /** The star we stand on or see as a ball is not also drawn as a point. */
  private hiddenRow(): number {
    const t = this.target;
    if (t.kind !== "star" && t.kind !== "planet") return -1;
    return this.standing || (this.starNumbers(t.row).radiusSuns * SUN_RADIUS_LY) / this.pose.dist > 2e-5 || t.kind === "planet" ? t.row : -1;
  }

  private drawLines(v: PointView, reach: number, eyeFar: number): void {
    const solar = logStep(Math.max(reach, 1e-9), 3e-7, 6e-6) * (1 - logStep(Math.max(reach, 1e-9), 4e-3, 5e-2)) * (eyeFar < 0.5 ? 1 : 0);
    if (solar > 0.01)
      for (const name of PLANET_NAMES) {
        if (!this.lines.has(name)) this.lines.set(name, orbitPath(name, this.days, 512), [0, 0, 0], LY_PER_AU, true);
        this.lines.draw(name, v, name === "Pluto" ? [0.03 * solar, 0.03 * solar, 0.035 * solar] : [0.09 * solar, 0.085 * solar, 0.075 * solar]);
      }
    const t = this.target;
    if (t.kind === "star" || t.kind === "planet") {
      const s = this.starPlace(t.row);
      this.planetsOf(t.row).forEach((p, i) => {
        if (p.periodD === null) return;
        const id = `${t.row}/${i}`;
        const where = this.planetPlace(t.row, i);
        if (!this.lines.has(id)) {
          const [a, b] = basisFor(where.up);
          const ring = Array.from({ length: 256 }, (_, k): Vec3 => {
            const w = (k / 256) * 2 * Math.PI;
            return [0, 1, 2].map((j) => where.orbit * (Math.cos(w) * a[j] + Math.sin(w) * b[j])) as unknown as Vec3;
          });
          this.lines.set(id, ring, [0, 0, 0], where.orbit, true);
        }
        const share = logStep(Math.max(reach, 1e-12), where.orbit * 0.08, where.orbit * 0.6) * (1 - logStep(Math.max(reach, 1e-12), where.orbit * 60, where.orbit * 900));
        this.lines.draw(id, { ...v, look: { ...v.look, eye: minus(v.look.eye, s) } }, [0.09 * share, 0.085 * share, 0.075 * share]);
      });
    }
    // For the nearest stars, a flat disc with rings every 5 light years and a stalk from it to
    // each star: without something to stand on, the eye cannot tell near from high.
    const floor = logStep(Math.max(reach, 1e-3), 3, 9) * (1 - logStep(Math.max(reach, 1e-3), 45, 110)) * (this.standing ? 0 : 1) * (eyeFar < 120 ? 1 : 0);
    if (floor > 0.01) {
      if (!this.lines.has("floor")) this.makeFloor();
      this.lines.draw("floor", v, [0.030 * floor, 0.036 * floor, 0.046 * floor]);
      this.lines.draw("stalks", v, [0.055 * floor, 0.05 * floor, 0.036 * floor]);
    }
    if (this.figures) {
      const share = 0.055 * (1 - logStep(Math.max(reach, 1), 900, 9000));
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
  private drawBalls(v: PointView, time: number, pixelAngle: number, W: number, H: number): void {
    const eye = v.look.eye;
    type Job = { far: number; draw: () => void };
    const jobs: Job[] = [];
    const t = this.target;
    const add = (at: Vec3, radiusLy: number, glowReach: number, draw: (b: Omit<Ball, "axes">, big: number) => void) => {
      const from = minus(at, eye);
      const far = length(from);
      const big = radiusLy / far / pixelAngle; // radius in device pixels
      if (big * glowReach > 0.8 && far > radiusLy * 1.0001) jobs.push({ far, draw: () => draw({ from, radiusLy }, big) });
    };
    const star = (at: Vec3, numbers: StarNumbers, seed: number) => {
      const look = this.lookFor(numbers, seed);
      const axes = basisFor(numbers === SUN_LOOK ? ECLIPTIC_POLE : [chance(`t${seed}`, 1) - 0.5, chance(`t${seed}`, 2) - 0.5, 1]);
      const turn = time * 0.012;
      const x = [0, 1, 2].map((i) => axes[0][i] * Math.cos(turn) + axes[1][i] * Math.sin(turn)) as unknown as Vec3;
      const y = [0, 1, 2].map((i) => axes[1][i] * Math.cos(turn) - axes[0][i] * Math.sin(turn)) as unknown as Vec3;
      add(at, numbers.radiusSuns * SUN_RADIUS_LY, 15, (b) => this.bodies.drawStar(v, { ...b, axes: [x, y, axes[2]] }, look, time, pixelAngle, W, H));
    };
    if (length(eye) < 0.3) {
      star([0, 0, 0], SUN_LOOK, 3.7);
      const white: Vec3 = [1, 0.96, 0.9];
      for (const b of BODIES) {
        const at = bodyPlace(b, this.days);
        add(at, b.radiusKm / KM_PER_LY, b.style.rings ? 2.4 : 1, (ball) => this.world(v, ball, b, at, white, time, pixelAngle, W, H));
      }
    }
    if (t.kind === "star" || t.kind === "planet") {
      const at = this.starPlace(t.row);
      const numbers = this.starNumbers(t.row);
      star(at, numbers, chance(`s${t.row}`, 3) * 30);
      const tint = this.lookFor(numbers, 0).colour;
      this.planetsOf(t.row).forEach((p, i) => {
        const w = this.planetPlace(t.row, i);
        const { style } = impression(p.name, p.radiusEarth ?? 2, this.warmth(t.row, i));
        add(w.at, w.radiusLy, 1.2, (ball) => this.bodies.drawWorld(v, { ...ball, axes: basisFor(w.up) }, style, [null, null], unit(minus(at, w.at)), tint, 1.5, time, pixelAngle, W, H));
      });
    }
    jobs.sort((a, b) => b.far - a.far).forEach((j) => j.draw());
  }

  /** A planet's warmth in kelvin: from the archive, or from its star's light and its orbit. */
  warmth(row: number, index: number): number {
    const p = this.planetsOf(row)[index];
    if (p.kelvin !== null) return p.kelvin;
    const au = orbitLy(p.periodD ?? 30, massGuess(this.starNumbers(row))) / LY_PER_AU;
    return (278 * this.starNumbers(row).lightSuns ** 0.25) / Math.sqrt(au);
  }

  private readonly looks = new Map<string, StarLook>();
  private lookFor(n: StarNumbers, seed: number): StarLook {
    const key = `${n.kelvin}/${n.radiusSuns}/${seed}`;
    let look = this.looks.get(key);
    if (look === undefined) this.looks.set(key, (look = starLook(n, seed)));
    return look;
  }

  private world(v: PointView, ball: Omit<Ball, "axes">, b: Body, at: Vec3, light: Vec3, time: number, pixelAngle: number, W: number, H: number): void {
    const map = b.picture === null ? null : this.wear(b.picture);
    const more = b.name === "Earth" ? (this.wear("earth_more") ?? this.dark) : null;
    this.bodies.drawWorld(
      v, { ...ball, axes: axesNow(b, this.days, at) },
      { look: "map", colourA: [0.5, 0.5, 0.5], colourB: [0.6, 0.6, 0.6], air: [0, 0, 0], airDepth: 0, bands: 4, seed: 5, rings: false, ...b.style },
      [map, more], scaled(at, -1 / length(at)), light, b.name === "Saturn" || b.name === "Venus" ? 0.95 : b.name === "Moon" || b.name === "Mercury" ? 2.6 : b.name === "Jupiter" ? 1.0 : 1.4, time, pixelAngle, W, H,
    );
  }

  // ---- names on the picture ----------------------------------------------------------------

  private writeLabels(look: Look, f: number, now: number): void {
    if (now - this.labelled > 260) {
      this.labelled = now;
      this.labels = this.choose(look, f);
    }
    const r = this.standing ? 0 : this.radiusOf(this.target);
    // Names behind the star or world in front of us are hidden by it.
    const ball = r > 0 ? { at: this.placeOf(this.target), radiusLy: r } : null;
    drawLabels(this.ink, this.labels, look, f, this.width, this.height, this.flight === null ? 1 : 0.35, ball, this.shift);
  }

  /** Which names to show: what we look at, then the things that stand out most. */
  private choose(look: Look, f: number): Label[] {
    const out: Label[] = [];
    const reach = this.pose.dist;
    const aspect = this.width / this.height;
    const seen = (p: Vec3): boolean => {
      const s = project(look, f, p);
      return s.depth > 0 && Math.abs(s.x) < aspect && Math.abs(s.y) < 1;
    };
    const t = this.target;
    if (!this.standing && t.kind !== "scene") {
      const r = this.radiusOf(t);
      if (r / reach < 0.02) out.push({ text: this.nameOf(t), at: this.placeOf(t), strong: true, offset: 0 });
    }
    if (length(look.eye) < 0.05 && !this.standing) {
      if (t.kind !== "sun") out.push({ text: "Sun", at: [0, 0, 0], strong: false, offset: 0 });
      for (const b of BODIES) {
        const at = bodyPlace(b, this.days);
        const far = length(minus(at, look.eye));
        const share = b.orbit === undefined ? 1 : (b.orbit.km / KM_PER_LY / far) * f;
        const isTarget = t.kind === "body" && t.name === b.name;
        if (isTarget || share < 0.06 || (b.radiusKm / KM_PER_LY / far) * f > 0.05) continue;
        out.push({ text: b.name, at, strong: false, offset: 0, dot: true });
      }
      if (out.length > 4) return out;
    }
    if (t.kind === "star" || t.kind === "planet")
      this.planetsOf(t.row).forEach((p, i) => {
        if (t.kind === "planet" && t.index === i) return;
        const w = this.planetPlace(t.row, i);
        if ((w.orbit / Math.max(reach, w.orbit * 0.2)) * f > 0.05) out.push({ text: p.name.replace(this.properOf(t.row), "").trim() || p.name, at: w.at, strong: false, offset: 0, dot: true });
      });
    const R = Math.max(reach, 12);
    if (R < 6000 && this.text !== null) {
      if (length(look.eye) > 0.2 && t.kind !== "sun") out.push({ text: "Sun", at: [0, 0, 0], strong: false, offset: 0, dot: this.standing || R > 40, home: true });
      // Among the nearest stars their names matter more than the bright ones far behind.
      if (!this.standing && t.kind === "scene" && t.id === "neighbours" && R < 60) {
        for (const s of this.nearest(13)) out.push({ text: this.properOf(s.row), at: this.starPlace(s.row), strong: false, offset: 0, dot: true, quiet: s.ly > 11.5 && this.text.proper[s.row] === "" });
        return out;
      }
      // One pass over every star, keeping the brightest from here that have a proper name.
      const best: { row: number; light: number }[] = [];
      const most = this.standing ? 24 : 14;
      for (let i = 0; i < this.power.length; i++) {
        if (!(this.power[i] > 0) || this.text.proper[i] === "") continue;
        if ((t.kind === "star" || t.kind === "planet") && t.row === i) continue;
        const [x, y, z] = [this.at[3 * i] - look.eye[0], this.at[3 * i + 1] - look.eye[1], this.at[3 * i + 2] - look.eye[2]];
        const light = this.power[i] / (x * x + y * y + z * z);
        if (best.length === most && light <= best[most - 1].light) continue;
        if (!seen([this.at[3 * i], this.at[3 * i + 1], this.at[3 * i + 2]])) continue;
        best.push({ row: i, light });
        best.sort((a, b) => b.light - a.light);
        if (best.length > most) best.pop();
      }
      for (const b of best) if (b.light * R * R > (this.standing ? 0.4 : 0.05)) out.push({ text: this.text.proper[b.row], at: this.starPlace(b.row), strong: false, offset: 0 });
    }
    if (R > 60 && !this.standing)
      this.space.index.landmarks.forEach((m, i) => {
        if ((t.kind === "mark" && t.index === i) || (t.kind === "deep" && t.layer === "galaxies" && this.markGalaxy.get(i) === t.index)) return;
        const far = length(minus(m.at, look.eye));
        const right = m.ly < 3e4 ? R < 6e4 && R > m.ly * 0.12 : m.ly < 1e6 ? R > 3e4 && R < 3e6 : R > m.ly * 0.04 && R < m.ly * 14;
        if ((right || (i === 0 && R > 2000 && R < 3e5)) && far < R * 6) out.push({ text: m.name, at: m.at, strong: false, offset: 0, dot: true });
      });
    if (R > 4000 && R < 4e5) out.push({ text: "Sun", at: [0, 0, 0], strong: false, offset: 0, dot: true, home: true });
    if (R >= 4e5) out.push({ text: R < 3e7 ? "Milky Way" : "You are here", at: [0, 0, 0], strong: false, offset: 0, dot: true, home: true });
    if (R > 8e5 && R < 4e8) out.push(...this.galaxyNames(look, f, seen));
    if (this.figures && this.standing && this.fov < 90) this.addFigureNames(out, look);
    return out;
  }

  /** The galaxies that look biggest from here and have a name rather than a number. */
  private galaxyNames(look: Look, f: number, seen: (p: Vec3) => boolean): Label[] {
    const rows = this.layers.get("galaxies");
    const names = this.deepNames?.galaxies;
    if (rows === undefined || names === undefined || this.shapes === null) return [];
    const best: { i: number; big: number; at: Vec3 }[] = [];
    const t = this.target;
    for (let i = 0; i < names.length; i++) {
      if (names[i].startsWith("PGC") || this.shapes[5 * i + 3] <= 0 || (t.kind === "deep" && t.index === i)) continue;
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
      case "planet": return this.planetsOf(t.row)[t.index].name;
      case "mark": return this.space.index.landmarks[t.index].name;
      case "deep": return (t.layer === "galaxies" ? this.famous(t.index) : null) ?? this.deepNames?.[t.layer]?.[t.index] ?? "";
      case "scene": return SCENES3[t.id].name;
    }
  }

  // ---- telling the page --------------------------------------------------------------------

  private report(eyeFar: number): void {
    const round = (x: number): number => Number(x.toPrecision(2));
    const r: Report = {
      target: this.target, standing: this.standing, reachLy: round(this.pose.dist), fromSunLy: round(eyeFar),
      flying: this.flight !== null, speed: this.flight === null ? 0 : Number(this.speed.toPrecision(1)),
    };
    const key = JSON.stringify(r);
    if (key === this.told) return;
    this.told = key;
    this.onReport(r);
  }

  // ---- mouse, fingers, keys ----------------------------------------------------------------

  private listen(): void {
    const c = this.canvas;
    c.addEventListener("pointerdown", (e) => {
      c.setPointerCapture(e.pointerId);
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.press = this.fingers.size === 1 ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
      this.spin = { yaw: 0, pitch: 0 };
      this.pinch = 0;
    });
    c.addEventListener("pointermove", (e) => {
      const was = this.fingers.get(e.pointerId);
      if (was === undefined) return;
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.fingers.size === 1) this.turn(e.clientX - was.x, e.clientY - was.y);
      else {
        const [a, b] = [...this.fingers.values()];
        const apart = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch > 0 && apart > 0) this.zoom((this.pinch / apart) ** 1.6);
        this.pinch = apart;
      }
    });
    const up = (e: PointerEvent) => {
      const p = this.press;
      this.fingers.delete(e.pointerId);
      this.press = null;
      if (e.type === "pointerup" && p !== null && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6 && e.timeStamp - p.t < 500) {
        const box = c.getBoundingClientRect();
        this.onPick(this.under(e.clientX - box.left, e.clientY - box.top));
      }
      this.wake();
    };
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoom(Math.exp(Math.max(-90, Math.min(90, e.deltaY)) * (e.deltaMode === 1 ? 0.06 : 0.0032)));
    }, { passive: false });
    c.addEventListener("keydown", (e) => {
      const by = e.shiftKey ? 60 : 24;
      const act: Record<string, () => void> = {
        ArrowLeft: () => this.turn(by, 0), ArrowRight: () => this.turn(-by, 0), ArrowUp: () => this.turn(0, by), ArrowDown: () => this.turn(0, -by),
        "+": () => this.zoom(1 / 1.4), "=": () => this.zoom(1 / 1.4), "-": () => this.zoom(1.4),
      };
      const f = act[e.key];
      if (f === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      f();
      this.spin = { yaw: 0, pitch: 0 };
    });
    document.addEventListener("visibilitychange", () => this.wake());
  }

  /** What is under a finger: the nearest thing within reach of it, big things first. */
  under(px: number, py: number): Target | null {
    const look = lookOf(this.pose);
    const f = this.focal();
    const half = this.height / 2;
    let best: Target | null = null;
    let score = 24; // CSS pixels: a finger's width
    const offer = (at: Vec3, t: Target, bonus: number, radiusLy = 0) => {
      const s = project(look, f, at);
      if (!(s.depth > 0)) return;
      const d = Math.hypot((this.width / 2) * (1 + this.shift[0]) + s.x * half - px, half * (1 - this.shift[1]) - s.y * half - py) - (radiusLy / s.depth) * f * half - bonus;
      if (d < score) {
        score = d;
        best = t;
      }
    };
    const reach = Math.max(this.pose.dist, 12);
    if (length(look.eye) < 0.5) for (const b of BODIES) {
      const at = bodyPlace(b, this.days);
      const share = b.orbit === undefined ? 1 : (b.orbit.km / KM_PER_LY / length(minus(at, look.eye))) * f;
      if (share > 0.06) offer(at, { kind: "body", name: b.name }, b.orbit === undefined ? 6 : 3, b.radiusKm / KM_PER_LY);
    }
    if (reach < 4e5) offer([0, 0, 0], { kind: "sun" }, 4, SUN_RADIUS_LY);
    const t = this.target;
    if (t.kind === "star" || t.kind === "planet") this.planetsOf(t.row).forEach((_, i) => {
      const w = this.planetPlace(t.row, i);
      if (this.pose.dist < w.orbit * 200) offer(w.at, { kind: "planet", row: t.row, index: i }, 6, w.radiusLy);
    });
    if (reach < 6000) for (let i = 0; i < this.power.length; i++) {
      if (!(this.power[i] > 0)) continue;
      const p: Vec3 = [this.at[3 * i], this.at[3 * i + 1], this.at[3 * i + 2]];
      const far = length(minus(p, look.eye));
      const light = (this.power[i] * reach * reach) / (far * far);
      if (light > 0.01) offer(p, { kind: "star", row: i }, Math.min(8, 2 * Math.log10(1 + light * 10)));
    }
    if (reach > 60) this.space.index.landmarks.forEach((m, i) => reach > m.ly * 0.04 && reach < m.ly * 30 && offer(m.at, { kind: "mark", index: i }, 5));
    const rows = this.layers.get("galaxies");
    if (rows !== undefined && reach > 1e5 && reach < 6e8) for (let i = 0; i < rows.length / 3; i++) {
      if ((this.shapes?.[i * 5 + 3] ?? 0) > 0) offer(this.space.placeOf(rows, i), { kind: "deep", layer: "galaxies", index: i }, 0, this.galaxyRadius(i) ?? 0);
    }
    return best;
  }

  /** How bright a star looks from where the eye is, as a magnitude, and the Sun too. */
  fromHere(row: number): { mag: number; ly: number } {
    const s = seenFrom(lookOf(this.pose).eye, this.starPlace(row));
    return { ly: s.ly, mag: 4.83 - 2.5 * Math.log10(this.power[row]) + 5 * Math.log10(s.ly / 32.6156) };
  }

  /** For the tests and for taking pictures: put the camera somewhere, with no flight. */
  jump(t: Target, change: Partial<Pose> = {}): void {
    this.target = t;
    this.standing = change.dist === 0;
    this.pose = { ...this.poseFor(t), ...change };
    this.wantDist = this.pose.dist;
    this.flight = null;
    this.labelled = 0;
    this.wake();
  }
}
