// Study tier: SUPPORTING
//
// What makes one famous quasar unlike another: where its jet points and how long it is, how much of
// its light is a beam aimed at us, and the several pictures of it that a galaxy in front makes.
//
// Approach and trade-offs:
//   Every number in `KNOWN` is measured, and names its paper. The rest follows from the special theory
//   of relativity. Gas that flies almost as fast as light throws its light forward: it looks brighter
//   by the "Doppler factor" to a power, from the front, and fainter from behind and from the side. So a
//   blazar blinds an eye that comes from the Earth, and fades when the eye leaves the beam. Of the
//   two jets, the one that comes towards the eye is bright, whichever side one looks from.
//   Lengths are seen from the side only in part. The angle to our line of sight turns them into true
//   ones, and for the big jets that angle is known badly. The card says so.
//   How a galaxy in front bends the light holds for the Earth alone: from another place the pictures
//   would stand elsewhere. So they are shown as what they are, a view through a telescope at home, in
//   a round window beside the quasar, and it goes when the eye leaves the line from home.
import { anglesFor, basisFor, cross, dot, plus, scaled, unit, type Pose } from "../camera";
import { length, minus, type Vec3 } from "../frame";
import { Program, type GL } from "../gl/kit";
import type { PointView } from "../gl/points";
import type { RefId } from "../../guide/cite";
import { onPaper, type Paper } from "../labels";
import { discKelvin } from "./recipe";
import { outshines, type GalaxyModel, type Lamp } from "./show";

const RAD = Math.PI / 180;

/** How fast the gas near the hole flies, as the Lorentz factor, and how far its way is from the line to us, in degrees. */
export type Beam = { readonly gamma: number; readonly theta: number; /** The share of the light we see that is this beam. */ readonly share: number };
export type Jet = {
  /** Its length as we see it, in light years, and the way on the sky: degrees from north through east. */ readonly seen: number; readonly turn: number;
  /** Degrees between it and the line to us. */ readonly theta: number; /** Where it begins to shine, as a share of its length. */ readonly from: number;
};
/** Seconds of arc to the east and north, and how bright, in magnitudes. `lens` is the galaxy in front. */
export type Seen = { readonly pictures: readonly (readonly [east: number, north: number, mag: number])[]; readonly lens: { readonly at: readonly [number, number]; readonly mag: number } | null };
export type Known = { readonly beam?: Beam; readonly turn?: number; readonly jet?: Jet; readonly seen?: Seen; /** For one that our lists give no light of its own. */ readonly lamp?: Lit; readonly words: string; /** The papers behind it (guide/cite.ts). */ readonly by: readonly RefId[] };
/** The light of its middle as it reaches us, in Suns, and how much of the red, green and blue the dust round it lets through. */
export type Lit = { readonly suns: number; readonly dust?: Vec3 };

const MOJAVE = "How fast its beam flies and where it points are measured with radio telescopes (Homan and others 2021).";
const BEAMS: readonly RefId[] = ["blazarBeams", "blazarWays"], LENSES: readonly RefId[] = ["lenses"];
const CASTLES = "The places and the light of its pictures are measured (CASTLES survey, Kochanek and others). You see them in the round window, as a telescope at home does.";
const blazar = (gamma: number, theta: number, turn: number): Known => ({ by: BEAMS, beam: { gamma, theta, share: 1 }, turn, words: `${MOJAVE} When you leave the beam it grows faint. How faint, we worked out from that speed.` });

const HYVONEN = "The light of its middle is measured apart from the galaxy round it (Hyvönen and others 2007). Its beam changes from month to month, and we show one steady light.";

/** By the name on the card. */
export const KNOWN: Readonly<Record<string, Known>> = {
  "3C 273": {
    by: [...BEAMS, "jet273"],
    beam: { gamma: 16, theta: 2.4, share: 0.1 }, jet: { seen: 212_000, turn: 222, theta: 7, from: 0.5 },
    words: `${MOJAVE} The long jet is measured: 23 seconds of arc, bright in its outer half (Meyer and others 2016). It leans between 4 and 7 degrees from our line of sight. We take 7, which makes it 1.7 million light years long. Its width and colour are ours.`,
  },
  "3C 279": {
    by: [...BEAMS, "jet279"],
    beam: { gamma: 71.6, theta: 0.12, share: 1 }, jet: { seen: 106_000, turn: 205, theta: 8, from: 0.05 },
    words: `${MOJAVE} Its long jet is measured: 5 seconds of arc (Cheung 2002). It leans at most 8 degrees from our line of sight. We take 8, so it could be longer still. Its width and colour are ours.`,
  },
  "PKS 0637-752": {
    by: ["jet0637"],
    jet: { seen: 279_000, turn: 278, theta: 6, from: 0.25 },
    words: "Its long jet is measured: 12 seconds of arc (Schwartz and others 2000). It leans at most 6 degrees or so from our line of sight. We take 6, which makes it 2.7 million light years long. Its width and colour are ours.",
  },
  "Messier 87": {
    by: ["jet87", "jet87Lean"],
    jet: { seen: 5_300, turn: 289.6, theta: 17, from: 0.03 },
    words: "Its jet is measured: 20 seconds of arc (Marshall and others 2002), leaning 17 degrees from our line of sight (Walker and others 2018). Its width and colour are ours.",
  },
  "3C 454.3": blazar(25.8, 0.83, 271),
  "BL Lacertae": blazar(11.9, 2.6, 192),
  "OJ 287": blazar(25.6, 0.73, 257),
  "CTA 102": blazar(32.7, 0.6, 124),
  "S5 0014+81": blazar(13.1, 10.2, 184),
  "TXS 0506+056": blazar(1.49, 33.3, 186),
  // Their middles measured apart from the galaxies round them: -20.9 in blue light, -21.5 in yellow light (table 3).
  "Markarian 421": { ...blazar(1.86, 2.3, 337), lamp: { suns: 3.4e10 }, by: [...BEAMS, "blazarHosts"], words: `${MOJAVE} ${HYVONEN}` },
  "Markarian 501": { ...blazar(1.63, 15.7, 164), lamp: { suns: 3.3e10 }, by: [...BEAMS, "blazarHosts"], words: `${MOJAVE} ${HYVONEN}` },
  // 7.9e44 erg a second at 510 nanometres behind the dust, which takes 1.54 magnitudes at 550 nanometres, 1.26 at 640 and 2.09 at 440 (their law for grains all round).
  "Markarian 231": {
    by: ["mrk231Dust"],
    lamp: { suns: 6.9e10, dust: [1, 0.77, 0.47] },
    words: "Dust lies all round its bright middle. A quarter of the light comes through, more of the red than of the blue. Both are worked out from its measured light (Leighly and others 2014). Without the dust it would be blue.",
  },
  "Twin Quasar": { seen: { pictures: [[0, 0, 16.71], [1.229, -6.048, 16.78]], lens: { at: [1.406, -5.027], mag: 17.12 } }, words: CASTLES, by: LENSES },
  "Cloverleaf": { seen: { pictures: [[0, 0, 17.77], [0.744, 0.168, 17.84], [-0.492, 0.713, 18.06], [0.354, 1.04, 18.15]], lens: { at: [0.142, 0.561], mag: 21 } }, words: CASTLES, by: LENSES },
  "PG 1115+080": { seen: { pictures: [[1.328, -2.034, 16.42], [1.477, -1.576, 16.85], [-0.341, -1.961, 18.37], [0, 0, 17.91]], lens: { at: [0.381, -1.344], mag: 18.92 } }, words: CASTLES, by: LENSES },
  "HE 0435-1223": { seen: { pictures: [[0, 0, 17.84], [-1.476, 0.553, 18.39], [-2.467, -0.603, 18.41], [-0.939, -1.614, 18.62]], lens: { at: [-1.165, -0.573], mag: 18.85 } }, words: CASTLES, by: LENSES },
  "RX J1131-1231": { seen: { pictures: [[0.588, 1.12, 17.77], [0.618, 2.307, 18.11], [0, 0, 18.19], [-2.517, 1.998, 19.81]], lens: { at: [-1.444, 1.706], mag: 17.88 } }, words: CASTLES, by: LENSES },
  "APM 08279+5255": { seen: { pictures: [[0, 0, 15.25], [-0.199, -0.327, 15.64], [-0.1, -0.105, 16.93]], lens: null }, words: `${CASTLES} The galaxy that bends its light has not been seen.`, by: LENSES },
};

/** How many times higher every wave of light comes in, from gas that flies this fast at this angle to the line of sight. */
export function doppler(gamma: number, degrees: number): number {
  const speed = Math.sqrt(1 - 1 / gamma ** 2);
  return 1 / (gamma * (1 - speed * Math.cos(degrees * RAD)));
}
/** A steady jet looks brighter by the factor to this power: two for the crowding of light, and 0.8 for the slope of its spectrum. */
const POWER = 2.8;
/** Never less than this share of a beam: what else shines there. */
const LEFT = 0.01;

/** The way a jet flies, from how it lies on the sky. `home` is the way from us to it. */
export function wayOf(home: Vec3, north: Vec3, turn: number, theta: number): Vec3 {
  const up = unit(minus(north, scaled(home, dot(north, home))));
  const east = cross(up, home);
  const [a, t] = [turn * RAD, theta * RAD];
  return plus(scaled(home, -Math.cos(t)), scaled(plus(scaled(up, Math.cos(a)), scaled(east, Math.sin(a))), Math.sin(t)));
}

const JET = `
uniform vec3 uFrom, uWay, uRight, uUp, uAhead; uniform vec2 uFocal, uShift; uniform float uWide; out vec2 vAt; out float vSeen;
void main() {
  float t = float(gl_VertexID / 2) / 96.0, side = float(gl_VertexID % 2) * 2.0 - 1.0;
  vec3 p = uWay * t + uFrom, across = cross(uWay, p);
  float far = max(length(p), 1e-6), size = length(across);
  p += (size > 1e-6 ? across / size : uUp) * side * uWide * (0.12 + 0.88 * sqrt(t));
  vAt = vec2(t, side);
  // An eye inside the jet sees it thin out before it, and not end in a wall.
  vSeen = smoothstep(uWide * 0.5, uWide * 20.0, far);
  vec3 s = vec3(dot(p, uRight), dot(p, uUp), dot(p, uAhead));
  gl_Position = vec4(s.xy * uFocal + uShift * s.z, 0.0, s.z);
}`;
const LIGHT = `
in vec2 vAt; in float vSeen; out vec4 o; uniform float uGain, uBegin, uSeed;
float knots(float x) {
  float sum = 0.0;
  for (int i = 0; i < 9; i++) {
    float k = float(i), at = (k + 0.3 + 0.5 * fract(sin(k * 12.9 + uSeed * 78.2) * 43758.5)) / 9.0, w = 0.010 + 0.012 * fract(sin(k * 39.3 + uSeed * 11.1) * 24634.6);
    sum += exp(-pow((x - at) / w, 2.0)) * (0.35 + 0.65 * fract(sin(k * 7.7 + uSeed * 5.0) * 9631.1));
  }
  return sum;
}
void main() {
  float t = vAt.x, bend = 0.25 * sin(t * 21.0 + uSeed * 9.0) * t, v = vAt.y - bend;
  float body = exp(-v * v * 9.0) * 0.45 + exp(-v * v * 2.5) * 0.10;
  float along = smoothstep(uBegin * 0.85, uBegin * 1.05 + 0.02, t) + 0.10;
  float light = body * along * (0.20 + 2.4 * knots(t) * exp(-v * v * 7.0)) * smoothstep(1.0, 0.93, t) * smoothstep(1.0, 0.8, abs(vAt.y));
  // Where it runs into the thin gas between the galaxies it piles up and spreads.
  light += 0.30 * exp(-pow((t - 0.93) / 0.03, 2.0) - vAt.y * vAt.y * 3.0) * smoothstep(1.0, 0.8, abs(vAt.y));
  o = vec4(mix(vec3(0.55, 0.74, 1.0), vec3(1.0, 0.72, 0.50), smoothstep(0.55, 1.0, t)) * light * uGain * vSeen, 1.0);
}`;

/** The eye works on ratios, so what is a hundred times brighter looks seven times so. The same power as for the hearts of galaxies (show.ts). */
const EYE = 0.42;
/** The big jets have slowed down. Nobody knows by how much; statistics of many say to a few times (Meyer and others 2016 and papers there). */
const SLOWED = 2;

/** How much of a jet is drawn beside its hole, in the hole's radii. Radio telescopes see it begin nearer than that (Messier 87, Walker and others 2018). */
const START = 400;
const smoothBetween = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 0 at `a`, 1 at `b` and beyond, evenly in between by powers. */
const smooth = (a: number, b: number, x: number): number => smoothBetween(Math.log(a), Math.log(b), Math.log(x));

export class QuasarArt {
  private readonly program: Program;
  private readonly none: WebGLVertexArrayObject;
  private readonly gl: GL;
  constructor(gl: GL) {
    this.gl = gl;
    this.program = new Program(gl, JET, LIGHT);
    this.none = gl.createVertexArray();
  }
  known = (name: string): Known | null => (Object.hasOwn(KNOWN, name) ? KNOWN[name] : null);

  /** Which way its near jet flies; null where nobody has measured it. */
  way(name: string, at: Vec3, north: Vec3): Vec3 | null {
    const k = this.known(name);
    const [turn, theta] = [k?.jet?.turn ?? k?.turn, k?.jet?.theta ?? k?.beam?.theta];
    return turn === undefined || theta === undefined ? null : wayOf(unit(at), north, turn, theta);
  }

  /** How long its big jet truly is, in light years; 0 without one. */
  reach(name: string): number {
    const jet = this.known(name)?.jet;
    return jet === undefined ? 0 : jet.seen / Math.sin(jet.theta * RAD);
  }

  /**
   * Where to stop at one whose jet is longer than its galaxy is wide, else null. `fits` says how far off something so long fills the picture.
   * From its side, whole, and to the right, where no card covers it: from home it points almost at us.
   */
  stand(name: string, m: GalaxyModel, north: Vec3, fits: (ly: number) => number): Pose | null {
    const long = this.reach(name), way = this.way(name, m.at, north);
    if (way === null || long <= m.radiusLy) return null;
    const aside = unit(cross(way, unit(m.at)));
    const basis = basisFor(plus(cross(aside, way), scaled(way, 0.25)));
    // why half its length more: its tip comes that much nearer to the eye.
    return { focus: m.at, dist: 0.5 * long + fits(0.87 * long), ...anglesFor(plus(scaled(way, 0.5), scaled(aside, 0.87)), basis), basis };
  }

  /** How bright its middle is for this eye, beside what we see from home. `eye` is seen from it. */
  share(name: string, at: Vec3, eye: Vec3, north: Vec3): number {
    const beam = this.known(name)?.beam;
    const way = this.way(name, at, north);
    if (beam === undefined || way === null) return 1;
    // why not the measured angle itself: the jet of the picture may lean more than the beam, so both are told from the line to us.
    const off = Math.acos(Math.max(-1, Math.min(1, dot(unit(eye), unit(scaled(at, -1)))))) / RAD;
    const most = doppler(beam.gamma, beam.theta);
    return 1 - beam.share + beam.share * Math.max(LEFT, Math.min(1, (doppler(beam.gamma, beam.theta + off) / most) ** POWER));
  }

  /**
   * What its middle is like for this eye: its light by our lists or as measured apart, and `hole` the weight of its black hole in Suns.
   * A disc has the colour of its heat, and the heaviest holes have the coolest discs. A beam has no such heat: its colours are more even, so it is paler.
   */
  lamp(name: string, m: GalaxyModel, hole: number, eye: Vec3, north: Vec3): Lamp {
    const known = this.known(name), lit = known?.lamp;
    const blue = smoothBetween(2.6, 4.6, 1 + Math.log2(discKelvin(hole) / 2500));
    const tint: Vec3 = (known?.beam?.share ?? 0) > 0.5 ? [0.74, 0.84, 1] : [0.8 - 0.44 * blue, 0.88 - 0.3 * blue, 1];
    return { times: (lit === undefined ? m.heart : outshines(lit.suns, m.radiusLy)) * this.share(name, m.at, eye, north), tint: lit?.dust === undefined ? tint : [1, (0.87 / 0.75) * lit.dust[1], lit.dust[2] / 0.75] };
  }

  /** Both of its jets. `eye` is seen from the quasar, and `hole` is the radius of its black hole: close to that one sees where they begin. */
  drawJets(name: string, at: Vec3, eye: Vec3, north: Vec3, v: PointView, hole: number): void {
    const [far, way] = [length(eye), this.way(name, at, north)];
    if (way === null) return;
    const big = this.known(name)?.jet, all = this.reach(name);
    if (big !== undefined) this.draw(way, eye, v, all, 0.028, big.from, big.turn % 7, smooth(60, 12, far / all) * smooth(0.002, 0.02, far / all));
    this.draw(way, eye, v, START * hole, 0.05, 0, 3.1, 0.7 * smooth(20 * START, 2 * START, far / hole));
  }
  private draw(way: Vec3, eye: Vec3, v: PointView, long: number, wide: number, from: number, seed: number, share: number): void {
    if (share <= 0.01) return;
    this.gl.bindVertexArray(this.none);
    for (const side of [1, -1]) {
      const lean = Math.acos(Math.max(-1, Math.min(1, side * dot(way, unit(eye))))) / RAD;
      this.program.use({
        uFrom: scaled(eye, -1 / long), uWay: scaled(way, side), uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift,
        uWide: wide, uBegin: from, uSeed: side * 0.37 + seed, uGain: share * 1.7 * Math.min(1.6, doppler(SLOWED, lean) ** (POWER * EYE)),
      });
      this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 2 * 97);
    }
    this.gl.bindVertexArray(null);
  }

  /** The round window with what a telescope at home sees. `eye` is seen from the quasar. Says whether it drew one. */
  drawSeen(p: Paper, name: string, at: Vec3, eye: Vec3): boolean {
    const seen = this.known(name)?.seen;
    const cos = dot(unit(eye), unit(scaled(at, -1)));
    const share = Math.min(1, Math.max(0, (cos - 0.64) / 0.2)) * Math.min(1, Math.max(0, 6 - (12 * length(eye)) / length(at)));
    if (seen === undefined || share <= 0.02) return false;
    const { ink } = p;
    const r = Math.max(48, Math.min(120, 0.115 * Math.min(p.width, p.height)));
    const s = onPaper(p, at);
    const room = s.x + 3.4 * r + 90 < p.width; // on a narrow screen it stands above
    const [x, y] = [room ? s.x + 2.4 * r : s.x, Math.max(r + 70, s.y - (room ? 2.2 : 2.4) * r)];
    const all = [...seen.pictures.map(([a, b]) => [a, b] as const), ...(seen.lens === null ? [] : [seen.lens.at])];
    const [e0, e1, n0, n1] = [0, 1].flatMap((k) => [Math.min(...all.map((a) => a[k])), Math.max(...all.map((a) => a[k]))]);
    const wide = Math.max(e1 - e0, n1 - n0);
    const scale = (1.15 * r) / wide;
    const put = (east: number, north: number): [number, number] => [x - (east - (e0 + e1) / 2) * scale, y - (north - (n0 + n1) / 2) * scale]; // east is on the left, as on every map of the sky
    const spot = ([cx, cy]: readonly [number, number], size: number, inner: string, outer: string): void => {
      const g = ink.createRadialGradient(cx, cy, 0, cx, cy, size);
      g.addColorStop(0, inner);
      g.addColorStop(0.22, inner);
      g.addColorStop(0.4, outer);
      g.addColorStop(1, "rgb(0 0 0 / 0)");
      ink.fillStyle = g;
      ink.fillRect(cx - size, cy - size, 2 * size, 2 * size);
    };
    ink.save();
    ink.globalAlpha = share;
    ink.strokeStyle = "#8f8a7d";
    ink.lineWidth = 1;
    const [dx, dy] = [s.x - x, s.y - y], far = Math.hypot(dx, dy);
    ink.beginPath();
    ink.moveTo(x + (dx / far) * r, y + (dy / far) * r);
    ink.lineTo(s.x - (dx / far) * 14, s.y - (dy / far) * 14);
    ink.stroke();
    ink.beginPath();
    ink.arc(x, y, r, 0, 2 * Math.PI);
    ink.fillStyle = "#040406";
    ink.fill();
    ink.stroke();
    ink.clip();
    ink.globalCompositeOperation = "lighter";
    if (seen.lens !== null) spot(put(...seen.lens.at), r * 0.42, "rgb(255 196 128 / 0.75)", "rgb(196 112 52 / 0.35)");
    const brightest = Math.min(...seen.pictures.map((q) => q[2]));
    for (const [east, north, mag] of seen.pictures) {
      const light = 10 ** (-0.4 * (mag - brightest) * 0.6);
      spot(put(east, north), r * 0.30 * Math.sqrt(light), "rgb(236 244 255)", `rgb(110 160 255 / ${0.5 * light})`);
    }
    ink.restore();
    ink.save();
    ink.globalAlpha = share;
    ink.textAlign = "center";
    ink.font = "500 13px Satoshi, system-ui, sans-serif";
    ink.lineWidth = 4;
    ink.lineJoin = "round";
    ink.strokeStyle = "rgb(0 0 0 / 0.75)";
    ink.fillStyle = "#edebe6";
    const times = ["", "once", "twice", "three times", "four times"][seen.pictures.length];
    [`From the Earth: ${times}`, ...(seen.lens === null ? [] : ["A galaxy in front bends its light"])].forEach((line, i) => {
      ink.strokeText(line, x, y + r + 20 + 17 * i);
      ink.fillText(line, x, y + r + 20 + 17 * i);
      ink.font = "400 12px Satoshi, system-ui, sans-serif";
    });
    ink.restore();
    return true;
  }
}
