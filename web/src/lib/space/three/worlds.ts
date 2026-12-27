// Study tier: SUPPORTING
//
// The worlds of the Solar System drawn with Three.js on WebGPU, on a canvas of their own over the
// main picture. Loaded after the first picture is up, and only where WebGPU works; everywhere
// else gl/world.ts goes on drawing them.
//
// Approach and trade-offs:
//   A world is a ball cut into patches, one for each square of its map, so that a patch in sight
//   can wear its own sharp picture while the rest wear the small one of the whole world. This is
//   how a globe of any detail can be shown with a fixed amount of memory, and the way to real
//   mountains later: a patch can be given more points.
//   Each world is its own little scene in its own axes and radii, with the camera brought to it.
//   Two worlds a light minute apart then never share a number too big for the graphics card.
//   The two canvases do not know each other's depth. That is right for worlds, which hide what is
//   behind them, and the main picture leaves a black ball where one is drawn here.
import {
  BackSide, BufferAttribute, BufferGeometry, Camera, ClampToEdgeWrapping, CustomBlending, Group, LinearFilter, LinearMipmapLinearFilter,
  LinearSRGBColorSpace, Mesh, NoColorSpace, NodeMaterial, NoToneMapping, OneFactor, OneMinusSrcAlphaFactor, RepeatWrapping, Scene, SphereGeometry, Texture, Vector2, Vector3, Vector4,
  WebGPURenderer, type UniformNode,
} from "three/webgpu";
import { attribute, float, positionGeometry, texture, uniform, uv, vec2, vec3, vec4, wgsl, wgslFn } from "three/tsl";
import { stamped } from "../../data/stamp";
import type { Vec3 } from "../frame";
import { EDGE, GROUND, HELPERS } from "./shade";

export type WorldLooks = {
  readonly name: string; readonly map: string; readonly relief: string | null; readonly clouds: string | null; readonly night: string | null;
  readonly tiles: { readonly map: string; readonly across: number; readonly extra: string | null; readonly planes: number } | null;
  readonly flat: number; readonly limb: number; readonly steep: number; readonly gain: number;
  readonly air: { readonly depth: Vec3; readonly height: number; readonly colour: Vec3; readonly lobe: number; readonly dust: number } | null;
};
/** One world in one picture. Every direction and place is in the world's own axes and radii. */
export type WorldShot = {
  readonly looks: WorldLooks; readonly eye: Vec3; readonly right: Vec3; readonly up: Vec3; readonly ahead: Vec3; readonly sun: Vec3;
  /** The Sun's radius in the sky, radians, and up to four bodies that may stand in front of it. */
  readonly sunWide: number; readonly bodies: readonly (readonly [number, number, number, number])[];
  readonly cloudy: boolean;
  /** Its radius on the screen in device pixels. */
  readonly big: number;
};
export type Frame = { readonly focal: readonly [number, number]; readonly shift: readonly [number, number]; readonly pixelAngle: number };

const POINTS = 40; // a side of a patch
const MOST_TILES = 26;
const PIXELS = 1024;
const RIM = 8;
type Uniforms = { eye: UniformNode<"vec3", Vector3>; sun: UniformNode<"vec3", Vector3>; sunWide: UniformNode<"float", number>; pixel: UniformNode<"float", number>; cloudy: UniformNode<"float", number>; bodies: UniformNode<"vec4", Vector4>[] };
type Tile = { state: "wanted" | "ready"; map: Texture; extra: Texture | null; material: NodeMaterial | null; used: number };

/** A camera whose lens and place are simply given. */
class Eye extends Camera {
  updateProjectionMatrix(): void {
    // why empty: the renderer calls it to fit its own idea of depth, and ours already has it.
  }
}

/** A piece of a flattened ball between two longitudes and two latitudes. `uv` runs over the whole map, `own` over the piece. */
function patch(across: number, i: number, j: number, flat: number): BufferGeometry {
  const n = POINTS + 1;
  const [at, whole, own, index] = [new Float32Array(n * n * 3), new Float32Array(n * n * 2), new Float32Array(n * n * 2), [] as number[]];
  for (let y = 0, k = 0; y < n; y++)
    for (let x = 0; x < n; x++, k++) {
      const [u, v] = [(i + x / POINTS) / across, (j + y / POINTS) / (across / 2)];
      const [lon, lat] = [(u - 0.5) * 2 * Math.PI, (0.5 - v) * Math.PI];
      at.set([Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat) * flat], k * 3);
      whole.set([u, v], k * 2);
      own.set([(RIM + (x / POINTS) * (PIXELS - 2 * RIM)) / PIXELS, (RIM + (y / POINTS) * (PIXELS - 2 * RIM)) / PIXELS], k * 2);
      if (x < POINTS && y < POINTS) index.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(at, 3));
  g.setAttribute("uv", new BufferAttribute(whole, 2));
  g.setAttribute("own", new BufferAttribute(own, 2));
  g.setIndex(index);
  return g;
}

async function picture(path: string, wrap: boolean): Promise<Texture> {
  const res = await fetch(stamped(`/data/pictures/${path}.webp`), { credentials: "same-origin", redirect: "error" });
  if (!res.ok) throw new Error(`${path}: the server answered ${res.status}`);
  const t = new Texture(await createImageBitmap(await res.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" }));
  t.colorSpace = NoColorSpace; // the shader turns screen colours into light itself
  t.flipY = false;
  t.wrapS = wrap ? RepeatWrapping : ClampToEdgeWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

const helpers = wgsl(HELPERS);
const ground = wgslFn(GROUND, [helpers]);
const edge = wgslFn(EDGE, [helpers]);

class World {
  readonly scene = new Scene();
  private readonly looks: WorldLooks;
  private readonly u: Uniforms;
  private readonly patches: { mesh: Mesh; middle: Vec3; key: string }[] = [];
  private readonly tiles = new Map<string, Tile>();
  private plain: NodeMaterial | null = null;
  private night: Texture | null = null;
  private readonly wake: () => void;
  private frames = 0;
  ready = false;

  constructor(looks: WorldLooks, wake: () => void) {
    this.looks = looks;
    this.wake = wake;
    this.u = {
      eye: uniform(new Vector3()), sun: uniform(new Vector3(1, 0, 0)), sunWide: uniform(0.005), pixel: uniform(0.001), cloudy: uniform(1),
      bodies: [0, 1, 2, 3].map(() => uniform(new Vector4())),
    };
    void this.dress();
  }

  private async dress(): Promise<void> {
    const { looks } = this;
    const get = (name: string | null) => (name === null ? null : picture(name, true));
    const [map, relief, clouds, night] = await Promise.all([get(looks.map), get(looks.relief), get(looks.clouds), get(looks.night)]);
    this.night = night;
    this.plain = this.material({ map: map!, relief, clouds, night }, false);
    const across = looks.tiles?.across ?? 8;
    const all = new Group();
    for (let j = 0; j < across / 2; j++)
      for (let i = 0; i < across; i++) {
        const mesh = new Mesh(patch(across, i, j, looks.flat), this.plain);
        const [lon, lat] = [((i + 0.5) / across - 0.5) * 2 * Math.PI, (0.5 - (j + 0.5) / (across / 2)) * Math.PI];
        this.patches.push({ mesh, middle: [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)], key: `${i}_${j}` });
        all.add(mesh);
      }
    this.scene.add(all);
    if (looks.air !== null) this.scene.add(this.shell(looks.air));
    this.ready = true;
    this.wake();
  }

  private airNumbers() {
    const a = this.looks.air;
    return {
      depth: vec4(...(a?.depth ?? [0, 0, 0]), a?.height ?? 0.001), haze: vec4(a?.dust ?? 0, a?.lobe ?? 0, this.looks.gain, 0), tint: vec3(...(a?.colour ?? [1, 1, 1])),
    };
  }

  /** `own`: the pictures cover one patch and not the whole world. */
  private material(p: { map: Texture; relief: Texture | null; clouds: Texture | null; night: Texture | null }, own: boolean): NodeMaterial {
    const { looks, u } = this;
    const m = new NodeMaterial();
    const at = own ? attribute<"vec2">("own", "vec2") : uv();
    const across = own ? (looks.tiles?.across ?? 8) * (PIXELS / (PIXELS - 2 * RIM)) : 1;
    // Slopes lie in two pictures one above the other; the join is kept a dot away.
    const plane = (k: number) => texture(p.relief!, vec2(at.x, at.y.clamp(0.0008, 0.9992).mul(0.5).add(0.5 * k))).r;
    const slope = p.relief === null ? vec2(0.502, 0.502) : vec2(plane(0), plane(1));
    const cloudsOf = (t: Texture) => {
      const place = positionGeometry;
      const flatWay = place.xy.length().max(0.05);
      const east = vec3(place.y.negate(), place.x, 0).div(flatWay);
      const north = place.normalize().cross(east);
      const day = place.normalize().dot(u.sun).max(0.2);
      const wide = float(across / (2 * Math.PI)).div(flatWay);
      const tall = float(across / Math.PI);
      const to = (e: number, n: number) => vec2(at.x.add(wide.mul(e)), at.y.sub(tall.mul(n)));
      const sunward = vec2(at.x.add(wide.mul(east.dot(u.sun)).mul(0.0021).div(day)), at.y.sub(tall.mul(north.dot(u.sun)).mul(0.0021).div(day)));
      return vec4(texture(t, at).r, texture(t, to(0.0011, 0)).r, texture(t, to(0, 0.0011)).r, texture(t, sunward).r).mul(u.cloudy);
    };
    const cloud = p.clouds === null ? vec4(0, 0, 0, 0) : cloudsOf(p.clouds);
    const night = p.night === null ? float(0) : texture(p.night, uv()).r;
    const air = this.airNumbers();
    m.fragmentNode = ground({
      at: positionGeometry, eye: u.eye, sun: u.sun, raw: texture(p.map, at).rgb, slope, cloud, night, flat1: float(looks.flat), ...air,
      form: vec4(looks.clouds === null ? 0 : 1, looks.limb, p.relief === null ? 0 : looks.steep, looks.name === "Moon" ? 1 : 0),
      bodyA: u.bodies[0], bodyB: u.bodies[1], bodyC: u.bodies[2], bodyD: u.bodies[3], sunWide: u.sunWide, pixel: u.pixel,
    });
    return m;
  }

  private shell(a: NonNullable<WorldLooks["air"]>): Mesh {
    const m = new NodeMaterial();
    m.fragmentNode = edge({ at: positionGeometry, eye: this.u.eye, sun: this.u.sun, flat1: float(this.looks.flat), ...this.airNumbers() });
    m.side = BackSide;
    m.transparent = true;
    m.depthWrite = false;
    m.blending = CustomBlending;
    m.blendSrc = OneFactor;
    m.blendDst = OneMinusSrcAlphaFactor;
    const g = new SphereGeometry(1 + 9.2 * a.height, 192, 96);
    g.rotateX(Math.PI / 2);
    g.scale(1, 1, this.looks.flat);
    const mesh = new Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  }

  /** Chooses the patches in sight that are worth their own picture, and takes them off those that are not. */
  private choose(shot: WorldShot): void {
    const set = this.looks.tiles;
    if (set === null || shot.big < 420) return;
    this.frames++;
    const far = Math.hypot(...shot.eye);
    const seen = this.patches.map((p) => {
      const c = p.middle;
      const to: Vec3 = [c[0] - shot.eye[0], c[1] - shot.eye[1], c[2] - shot.eye[2]];
      const facing = -(to[0] * c[0] + to[1] * c[1] + to[2] * c[2]) / Math.hypot(...to);
      const ahead = to[0] * shot.ahead[0] + to[1] * shot.ahead[1] + to[2] * shot.ahead[2];
      const aside = Math.hypot(...to) ** 2 - ahead ** 2;
      return { p, facing, off: Math.sqrt(Math.max(aside, 0)) / Math.max(ahead, 1e-3), gap: Math.hypot(...to) };
    }).filter((s) => s.facing > -0.35 && s.gap < far + 0.2).sort((a, b) => a.gap - b.gap + 0.3 * (a.off - b.off)).slice(0, MOST_TILES - 6);
    let asked = 0;
    for (const { p } of seen) {
      const have = this.tiles.get(p.key);
      if (have !== undefined) have.used = this.frames;
      else if (asked++ < 3) void this.bring(p.key);
    }
    if (this.tiles.size > MOST_TILES)
      for (const [key, t] of [...this.tiles].sort((a, b) => a[1].used - b[1].used).slice(0, this.tiles.size - MOST_TILES)) {
        if (t.state !== "ready" || t.used === this.frames) continue;
        this.patches.find((p) => p.key === key)!.mesh.material = this.plain!;
        t.material?.dispose();
        t.map.dispose();
        t.extra?.dispose();
        this.tiles.delete(key);
      }
  }
  private async bring(key: string): Promise<void> {
    const set = this.looks.tiles!;
    const t: Tile = { state: "wanted", map: new Texture(), extra: null, material: null, used: this.frames };
    this.tiles.set(key, t);
    try {
      const [map, extra] = await Promise.all([picture(`tiles/${set.map}/${key}`, false), set.extra === null ? null : picture(`tiles/${set.extra}/${key}`, false)]);
      [t.map, t.extra] = [map, extra];
      t.material = this.material({ map, relief: set.planes === 2 ? extra : null, clouds: set.planes === 1 ? extra : null, night: this.night }, true);
      this.patches.find((p) => p.key === key)!.mesh.material = t.material;
      t.state = "ready";
      this.wake();
    } catch {
      // why quietly: the patch goes on wearing the small picture, and is asked for again next time it is new.
    }
  }

  prepare(shot: WorldShot, frame: Frame, eye: Eye): void {
    const { u } = this;
    u.eye.value.set(...shot.eye);
    u.sun.value.set(...shot.sun);
    u.sunWide.value = shot.sunWide;
    u.pixel.value = frame.pixelAngle;
    u.cloudy.value = shot.cloudy ? 1 : 0;
    u.bodies.forEach((b, i) => b.value.set(...(shot.bodies[i] ?? [0, 0, 0, 0])));
    const far = Math.hypot(...shot.eye);
    const [near, end] = [Math.max((far - 1) * 0.5, far - 1.6), far + 1.6];
    const [fx, fy] = frame.focal;
    // x and y as in the main picture; depth runs from 0 to 1 as WebGPU wants it.
    eye.projectionMatrix.set(fx, 0, -frame.shift[0], 0, 0, fy, -frame.shift[1], 0, 0, 0, -end / (end - near), (-end * near) / (end - near), 0, 0, -1, 0);
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    const [r, up, a] = [shot.right, shot.up, shot.ahead];
    eye.matrixWorld.set(r[0], up[0], -a[0], shot.eye[0], r[1], up[1], -a[1], shot.eye[1], r[2], up[2], -a[2], shot.eye[2], 0, 0, 0, 1);
    eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    this.choose(shot);
  }
}

export class Worlds3 {
  private readonly renderer: WebGPURenderer;
  private readonly worlds = new Map<string, World>();
  private readonly eye = new Eye();
  private readonly wake: () => void;
  private empty = true;

  private constructor(renderer: WebGPURenderer, wake: () => void) {
    this.renderer = renderer;
    this.wake = wake;
    this.eye.matrixAutoUpdate = false;
    this.eye.matrixWorldAutoUpdate = false;
    this.show(false);
  }
  /**
   * Takes the canvas off the page while no world is on it. Until 2026-12-27 it lay over every star and galaxy as well, clear
   * and as large as the window, and the browser had to blend it into each picture.
   */
  private show(some: boolean): void {
    this.empty = !some;
    this.renderer.domElement.style.visibility = some ? "" : "hidden"; // why not display: showing it again would lay out the page
  }

  /** Null where WebGPU is missing or refuses. */
  static async start(canvas: HTMLCanvasElement, wake: () => void, onLost: () => void): Promise<Worlds3 | null> {
    if (!("gpu" in navigator) || (await navigator.gpu.requestAdapter()) === null) return null;
    const renderer = new WebGPURenderer({ canvas, alpha: true, antialias: true });
    await renderer.init();
    if (!("isWebGPUBackend" in renderer.backend)) return null;
    renderer.onDeviceLost = onLost; // the card went away: the first renderer takes over again
    renderer.autoClear = false;
    renderer.toneMapping = NoToneMapping;
    renderer.outputColorSpace = LinearSRGBColorSpace; // the shader has already turned light into screen colours
    renderer.setClearColor(0x000000, 0);
    return new Worlds3(renderer, wake);
  }

  /** True once this world can be drawn here. Asks for its pictures the first time. */
  has(looks: WorldLooks): boolean {
    let w = this.worlds.get(looks.name);
    if (w === undefined) this.worlds.set(looks.name, (w = new World(looks, this.wake)));
    return w.ready;
  }

  resize(width: number, height: number): void {
    const now = this.renderer.getDrawingBufferSize(new Vector2());
    if (now.x !== width || now.y !== height) this.renderer.setDrawingBufferSize(width, height, 1);
  }

  /** Draws these worlds, given farthest first. */
  draw(shots: readonly WorldShot[], frame: Frame): void {
    if (shots.length === 0 && this.empty) return;
    this.renderer.clear();
    this.show(shots.length > 0);
    for (const shot of shots) {
      const w = this.worlds.get(shot.looks.name)!;
      w.prepare(shot, frame, this.eye);
      this.renderer.render(w.scene, this.eye);
      this.renderer.clearDepth();
    }
  }
}
