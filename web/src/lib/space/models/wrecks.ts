// Study tier: SUPPORTING
//
// What is left where a star of another galaxy blew up: the three rings of Supernova 1987A, and the shell
// round a star in Andromeda that flares up every year.
//
// Approach and trade-offs:
//   Measured, and used as they are: how wide each ring is, how it leans and where it hangs in space, how
//   fast the wreck of the star flies apart, and how long, wide and thick the shell is. So one can fly round
//   to the side and see that the three rings are an hourglass, which no telescope can show.
//   Ours: the knots along the rings (there are some thirty bright spots in the inner one, at places we did
//   not take over), the lumps in the wreck, the depth of the shell, and all brightness.
//   The rings are strings of soft beads. Gas drawn by walking along each line of sight, as in `gas.ts`,
//   steps right over a thread as thin as these. The shell is thick enough, so `Clouds` draws it.
import { cross, dot, plus, scaled, unit } from "../camera";
import { minus, type Vec3 } from "../frame";
import { Program, type GL } from "../gl/kit";
import type { PointView } from "../gl/points";
import { chance } from "../worlds";
import type { Guest } from "./clouds";

const RAD = Math.PI / 180;
/** The ways on the sky at a place, as seen from home: towards us, west and north, turned by `turn` degrees from north to west. */
export function skyFrame(at: Vec3, north: Vec3, turn: number): readonly [near: Vec3, west: Vec3, north: Vec3] {
  const home = unit(at), up = unit(minus(north, scaled(home, dot(north, home)))), east = cross(up, home);
  const [c, s] = [Math.cos(turn * RAD), Math.sin(turn * RAD)];
  return [scaled(home, -1), plus(scaled(east, -c), scaled(up, -s)), plus(scaled(up, c), scaled(east, -s))];
}

/** A ring of gas: its radius and its middle (towards us, west, north) in light years, and by how many degrees it leans from lying flat on the sky, its north side to us. */
export type Ring = { readonly radius: number; readonly middle: Vec3; readonly lean: number; readonly thick: number; readonly light: number; readonly knots: number };
/**
 * Tziamtzis and others 2011, figure 5, whose frame is turned by 9 degrees. The leans are in their text too. The inner ring
 * is 0.8 seconds of arc in radius at 49.59 kiloparsecs (Rosu and others 2024). The thicknesses are ours.
 */
export const RINGS: readonly Ring[] = [
  { radius: 0.63, middle: [0, 0, 0], lean: 43, thick: 0.024, light: 0.62, knots: 30 },
  { radius: 1.48, middle: [-0.76, 0.23, 0.99], lean: 45, thick: 0.026, light: 0.17, knots: 9 },
  { radius: 1.56, middle: [0.91, 0.12, -0.61], lean: 38, thick: 0.026, light: 0.17, knots: 9 },
];
const RINGS_TURN = 9;
/** The day it was seen to explode, 23 February 1987, in days from the start of 2000. */
const BLAST = -4695.2;
/** The bright wreck reaches as far as gas gets at 3,000 km a second (Rosu and others 2024). In light years a day. */
const WRECK_SPEED = 3000 / 299_792.458 / 365.25;
export const wreckRadius = (days: number): number => Math.max(0, days - BLAST) * WRECK_SPEED;

/** The points of a ring, `share` from 0 to 1 round it, seen from the place of the blast. */
export const onRing = (r: Ring, [near, west, north]: ReturnType<typeof skyFrame>, share: number): Vec3 => {
  const a = share * 2 * Math.PI, [c, s] = [Math.cos(a) * r.radius, Math.sin(a) * r.radius];
  return plus(plus(scaled(near, r.middle[0] + s * Math.sin(r.lean * RAD)), scaled(west, r.middle[1] + c)), scaled(north, r.middle[2] + s * Math.cos(r.lean * RAD)));
};

const BEADS = `
layout(location = 0) in vec4 aAt; layout(location = 1) in vec4 aLight;
uniform vec3 uFrom, uRight, uUp, uAhead; uniform vec2 uFocal, uShift; uniform float uWreck; out vec2 vAt; out vec3 vLight;
void main() {
  // The last number marks a lump of the wreck, which flies outwards.
  bool flies = aLight.w > 0.5;
  vec3 p = aAt.xyz * (flies ? uWreck : 1.0) + uFrom;
  vec3 s = vec3(dot(p, uRight), dot(p, uUp), dot(p, uAhead));
  vAt = (vec2(gl_VertexID % 2, gl_VertexID / 2) * 2.0 - 1.0) * 2.6;
  float size = aAt.w * (flies ? uWreck : 1.0);
  // One the eye flies through is let go, or it would fill the picture.
  vLight = aLight.rgb * smoothstep(1.0, 5.0, s.z / max(size, 1e-6));
  gl_Position = s.z > 0.0 ? vec4((s.xy + vAt * size) * uFocal + uShift * s.z, 0.0, s.z) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const SOFT = `
in vec2 vAt; in vec3 vLight; uniform float uShare; out vec4 o;
void main() { o = vec4(vLight * (exp(-dot(vAt, vAt)) - 0.0012) * uShare, 0.0); if (o.r + o.g + o.b <= 0.0) discard; }`;

/** Every bead as eight numbers: its place and size, its colour, and whether it flies outwards. */
export function beads(frame: ReturnType<typeof skyFrame>): Float32Array {
  const out: number[] = [];
  RINGS.forEach((r, k) => {
    const n = Math.ceil((2 * Math.PI * r.radius) / (r.thick * 0.55));
    const dice = (i: number): number => chance("Supernova 1987A", 1000 * (k + 1) + i);
    const spots = Array.from({ length: r.knots }, (_, i) => ({ at: (i + 0.7 * dice(i)) / r.knots, light: 0.35 + 1.9 * dice(i + 100) ** 2, wide: (0.0045 + 0.005 * dice(i + 200)) * (30 / r.knots) }));
    for (let i = 0; i < n; i++) {
      const share = i / n;
      const knots = spots.reduce((sum, s) => sum + s.light * Math.exp(-(((((share - s.at + 1.5) % 1) - 0.5) / s.wide) ** 2)), 0);
      const light = r.light * (k === 0 ? 0.09 + 0.5 * knots : 0.15 + 0.1 * knots);
      const off = (j: number): number => (dice(i + j) - 0.5) * r.thick * 0.5;
      const [x, y, z] = onRing(r, frame, share);
      // Hydrogen and nitrogen shine red. Where the blast has hit the inner ring it is hot, and paler.
      const hot = k === 0 ? Math.min(1, knots) * 0.5 : 0;
      out.push(x + off(300), y + off(5000), z + off(9000), r.thick, light, light * (0.36 + 0.5 * hot), light * (0.24 + 0.46 * hot), 0);
    }
  });
  // The wreck: two uneven lobes, north and south of the blast, with a dark gap between them.
  const [near, west, north] = frame;
  for (let i = 0; i < 260; i++) {
    const d = (j: number): number => chance("Sanduleak -69 202", 10 * i + j);
    const [z, a, r] = [2 * d(0) - 1, 2 * Math.PI * d(1), Math.cbrt(d(2))];
    const s = Math.sqrt(1 - z * z);
    const [e, w, n] = [0.62 * r * s * Math.cos(a), 0.62 * r * s * Math.sin(a), r * z];
    const light = 0.026 * (0.2 + 1.2 * d(3) ** 2) * Math.min(1, Math.abs(n) * 2.6 + 0.12) * (n > 0 ? 0.8 : 1.15);
    const at = plus(plus(scaled(near, e), scaled(west, w)), scaled(north, n));
    out.push(...at, 0.06 + 0.09 * d(4), light, light * 0.36, light * 0.22, 1);
  }
  return Float32Array.from(out);
}

/**
 * The shell round M31N 2008-12a (Darnley and others 2019): 67 parsecs from middle to end and 45 to the side, with a bright shell that
 * takes up the outer 22%. The star is 13 parsecs from its middle. Both ways on the sky, 39 and 318 degrees from north through east, are read off their figure 1.
 * Nobody knows how deep it is; we make it as deep as it is long.
 */
const PC = 3.2616;
export const SHELL = { long: 67 * PC, short: 45 * PC, thick: 0.22, turn: 39, off: 13 * PC, offTurn: 318 } as const;
export function shellOf(at: Vec3, north: Vec3): Guest {
  const [, west, along] = skyFrame(at, north, -SHELL.turn);
  const [near, , aside] = skyFrame(at, north, -SHELL.offTurn);
  return {
    at: plus(at, scaled(aside, SHELL.off)), radiusLy: SHELL.long, seed: 0.37, axes: [west, scaled(near, -1), along],
    recipe: { form: 1, slim: SHELL.short / SHELL.long, shell: 1 - SHELL.thick / 2, thick: SHELL.thick / 2, waist: 1, open: 0, oxygen: 0, torn: 0.35, facing: 0, star: 0 },
  };
}

export class Rings {
  private readonly gl: GL;
  private readonly program: Program;
  private readonly beads = new Map<string, { readonly vao: WebGLVertexArrayObject | null; readonly count: number }>();
  constructor(gl: GL) {
    this.gl = gl;
    this.program = new Program(gl, BEADS, SOFT);
  }
  /** `from` runs from the eye to the place of the blast, `days` is the date from the start of 2000. */
  draw(v: PointView, at: Vec3, from: Vec3, north: Vec3, days: number, share: number): void {
    const { gl } = this;
    const key = at.join();
    let made = this.beads.get(key);
    if (made === undefined) {
      const data = beads(skyFrame(at, north, RINGS_TURN));
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const i of [0, 1]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, 16 * i);
        gl.vertexAttribDivisor(i, 1);
      }
      this.beads.set(key, (made = { vao, count: data.length / 8 }));
    }
    gl.bindVertexArray(made.vao);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.program.use({ uFrom: from, uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift, uWreck: Math.min(wreckRadius(days), RINGS[0].radius), uShare: share });
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, made.count);
    gl.bindVertexArray(null);
  }
}
