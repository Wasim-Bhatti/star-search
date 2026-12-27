// Study tier: SUPPORTING
//
// Keeps what earlier pictures worked out. A costly layer is worked out for few pixels each time, always
// slightly different ones, and laid over what was there before, turned to where the eye looks now.
//
// Approach and trade-offs:
//   `patient.ts` starts again with every movement, so a turning view is rough. But things thousands of
//   light years off do not shift when you only turn your head: they slide across the screen, and we can
//   say exactly to where. So the last picture is looked up at the place each line of sight had in it,
//   and the new sample is added to that. Games do this under the name temporal upsampling. A turning view
//   is then as fine as a still one, for the cost of a sixth of the pixels.
//   When the eye moves through space near things do shift, and memory would smear them. `keep` says how
//   much of it may stay: all when only turning, little when the step was large against the nearest gas.
//   Whoever goes round a galaxy moves and turns at once, and looking a pixel up by its direction alone laid the old
//   picture beside the new one: two galaxies, and stripes between them. So a caller can say where the thing is (`Sheet`). Each
//   line of sight is then followed to the flat sheet the thing lies in, and that place is looked up in the old picture.
//   Only what stands high above the sheet still smears a little.
//   The count of samples behind each pixel travels with it in the fourth number.
import { dot, scaled, unit, type Look } from "../camera";
import { length, type Vec3 } from "../frame";
import { bind, freeTarget, makeTarget, Program, SCREEN_VERTEX, type GL, type Target } from "./kit";
import type { PointView } from "./points";

const MERGE = `
#define SURE 8.0
in vec2 vUv; out vec4 o;
uniform sampler2D uFresh, uPast; uniform vec3 uRight, uUp, uAhead, uRightWas, uUpWas, uAheadWas; uniform vec2 uFocal, uShift, uFocalWas, uShiftWas, uNudge, uSize; uniform float uKeep, uMost; uniform vec3 uMoved, uSheet;
void main() {
  vec2 q = (vUv * 2.0 - 1.0 - uShift) / uFocal;
  vec3 d = uAhead + q.x * uRight + q.y * uUp;
  d += uMoved * max(dot(d, uSheet), 0.0); // the place on the sheet, as seen from where the eye was; past the sheet's horizon only the direction counts
  vec3 s = vec3(dot(d, uRightWas), dot(d, uUpWas), dot(d, uAheadWas));
  vec2 was = (s.xy / max(s.z, 1e-4) * uFocalWas + uShiftWas) * 0.5 + 0.5;
  vec4 past = s.z > 0.0 && was.x > 0.0 && was.x < 1.0 && was.y > 0.0 && was.y < 1.0 ? texture(uPast, was) : vec4(0.0);
  float n = min(past.a * uKeep, uMost);
  // The new samples nearest to this pixel, each with its own weight: they were taken a little off their pixels' middles.
  vec2 at = vUv * uSize - 0.5 - uNudge, base = floor(at);
  vec3 sum = vec3(0.0); float weight = 0.0;
  for (int y = 0; y <= 1; y++) for (int x = 0; x <= 1; x++) {
    vec2 cell = base + vec2(x, y), off = cell - at;
    float w = exp(-4.5 * dot(off, off));
    sum += w * texelFetch(uFresh, ivec2(clamp(cell, vec2(0.0), uSize - 1.0)), 0).rgb; weight += w;
  }
  if (n >= SURE) { o = vec4((past.rgb * n + sum) / (n + weight), n + weight); return; }
  // With little remembered a pixel takes the smooth mean of its neighbours, and sharpens from there. Each neighbour began its
  // steps at another place, in a pattern whose mean over three by three is even: over fewer it shows as a fine grid.
  vec3 wide = vec3(0.0);
  for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) {
    vec2 cell = base + vec2(x, y), v = clamp(2.0 - abs(cell - at), 0.0, 1.0);
    wide += v.x * v.y * texelFetch(uFresh, ivec2(clamp(cell, vec2(0.0), uSize - 1.0)), 0).rgb;
  }
  float trust = n / SURE;
  vec3 fresh = mix(wide / 9.0, sum / weight, trust * trust);
  weight = max(weight, 0.6);
  o = vec4((past.rgb * n + fresh * weight) / (n + weight), n + weight);
}`;
const LAY = `
in vec2 vUv; out vec4 o; uniform sampler2D uFrom; uniform float uShare;
void main() { o = vec4(texture(uFrom, vUv).rgb * uShare, 0.0); }`;

/** How many samples a still view gathers for each pixel before it stops, and how many it may lean on while it turns. */
const [STILL, TURNING] = [22, 9];
/** How many pictures a still view goes on getting better for; only a few where each takes longer than `LONG` milliseconds. */
const [ENOUGH, FEW, LONG] = [48, 14, 150];
/** How many samples a still view takes for one picture, where pictures come at least this fast (milliseconds). */
const [AT_ONCE, QUICK] = [4, 90];
/** The least share of its usual width that a sample is drawn at when pictures come late. */
const LEAST_EFFORT = 0.45;
/** The golden ratio's relatives: they spread any number of samples evenly over a square. */
const spread = (i: number): readonly [number, number] => [((i * 0.7548776662) % 1) - 0.5, ((i * 0.5698402910) % 1) - 0.5];
type Was = { readonly look: Look; readonly focal: readonly [number, number]; readonly shift: readonly [number, number]; readonly key: string };
export type Paint = (nudge: readonly [number, number], shake: number, width: number, height: number) => void;

/** The flat sheet that a thing lies in: its middle as seen from the eye, and which way is up from it. */
export type Sheet = { readonly at: Vec3; readonly up: Vec3 };
/** The two numbers the shader needs: the eye's step in distances to the sheet's middle, and n so that dot(d, n) is 1 over how many such distances the line d is long. */
export function onSheet({ at, up }: Sheet, step: Vec3): { readonly uMoved: Vec3; readonly uSheet: Vec3 } {
  const [far, sight] = [length(at), unit(at)];
  const facing = dot(sight, up);
  // Seen from its edge a sheet is a line, and says little about where things are: then one that faces the eye stands in for it.
  const t = Math.min(1, Math.max(0, (Math.abs(facing) - 0.08) / 0.27));
  const n = unit([0, 1, 2].map((i) => (1 - t) * sight[i] + t * Math.sign(facing) * up[i]) as unknown as Vec3);
  return { uMoved: scaled(step, 1 / far), uSheet: scaled(n, 1 / dot(sight, n)) };
}
/** How much of the memory may stay after the eye moved `step` when the nearest thing worth seeing is `near` away. */
export const keepAfter = (step: number, near: number): number => (step === 0 ? 1 : Math.exp(-14 * (step / Math.max(near, 1e-12))));

/**
 * How much work the next sample may be, from how long the last picture took (milliseconds). Down at once when late, up slowly:
 * a view that stalls is worse than a rough one that sharpens a moment later. A gap over a second is a pause, and says nothing.
 */
export const effortAfter = (effort: number, ms: number): number => (ms > 1000 ? effort : Math.max(LEAST_EFFORT, Math.min(1, effort * (ms > 90 ? 0.7 : ms < 35 ? 1.08 : 1))));

export class Steady {
  private readonly gl: GL;
  private readonly merge: Program;
  private readonly lay: Program;
  private fresh: Target | null = null;
  private past: Target | null = null;
  private next: Target | null = null;
  private was: Was | null = null;
  private count = 0;
  private stood = 0;

  constructor(gl: GL) {
    this.gl = gl;
    this.merge = new Program(gl, SCREEN_VERTEX, MERGE);
    this.lay = new Program(gl, SCREEN_VERTEX, LAY);
  }

  /** True while a still view can get better yet. */
  get busy(): boolean {
    return this.was !== null && this.stood < this.enough;
  }
  private enough = ENOUGH;
  private last = 0;
  private effort = 1;
  rest(): void {
    this.was = null;
  }
  /** Gathers anew without forgetting: what changed comes in softly, as each sample is laid over those before. */
  again(): void {
    this.stood = 0;
  }

  /**
   * `fine` is the memory's share of the picture's width, `rough` that of each new sample. `near` is how far off the
   * nearest thing is that would shift as the eye moves. `key` names what is drawn: when it changes, all is forgotten.
   * `sheet` is where it lies, if it is a thing one can go round. Then `near` is about what sticks out of the sheet.
   */
  draw(into: Target, v: PointView, key: string, fine: number, rough: number, near: number, share: number, paint: Paint, sheet: Sheet | null = null): void {
    const { gl } = this;
    const size = (k: number): [number, number] => [Math.max(2, Math.round(into.width * k)), Math.max(2, Math.round(into.height * k))];
    const [W, H] = size(fine);
    const now = performance.now();
    this.effort = effortAfter(this.effort, now - this.last);
    // In steps of a tenth, or every picture would ask the card for memory of a new size.
    const [w, h] = size(fine * rough * (Math.ceil(this.effort * 10) / 10));
    if (this.past?.width !== W || this.past.height !== H) {
      [this.past, this.next].forEach((t) => freeTarget(gl, t));
      [this.past, this.next] = [makeTarget(gl, W, H, true), makeTarget(gl, W, H, true)];
      this.was = null;
    }
    if (this.fresh?.width !== w || this.fresh.height !== h) {
      freeTarget(gl, this.fresh);
      this.fresh = makeTarget(gl, w, h, true);
    }
    const { was } = this;
    const same = (a: Vec3, b: Vec3): boolean => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
    const known = was !== null && was.key === key;
    const still = known && same(was.look.eye, v.look.eye) && same(was.look.ahead, v.look.ahead) && same(was.look.up, v.look.up) && was.focal[1] === v.focal[1] && was.shift[0] === v.shift[0];
    // A still picture takes several samples at once: each time all the rest of the picture is drawn again with them.
    const many = still && this.stood > 1 && now - this.last < QUICK ? AT_ONCE : 1;
    this.stood = still ? this.stood + many : 0;
    gl.disable(gl.BLEND);
    if (this.stood > 1 && this.busy) this.enough = now - this.last > LONG ? FEW : ENOUGH;
    this.last = now;
    if (!still || this.busy) for (let i = 0; i < many; i++) {
      this.count++;
      const nudge = spread(this.count);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fresh!.frame);
      gl.viewport(0, 0, w, h);
      paint([(2 * nudge[0]) / w, (2 * nudge[1]) / h], (this.count * 0.618034) % 1, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.next!.frame);
      gl.viewport(0, 0, W, H);
      const from = this.was ?? { look: v.look, focal: v.focal, shift: v.shift };
      const moved: Vec3 = known ? [v.look.eye[0] - was.look.eye[0], v.look.eye[1] - was.look.eye[1], v.look.eye[2] - was.look.eye[2]] : [0, 0, 0];
      this.merge.use({
        uFresh: bind(gl, 0, this.fresh!.texture), uPast: bind(gl, 1, this.past!.texture), uRight: v.look.right, uUp: v.look.up, uAhead: v.look.ahead, uFocal: v.focal, uShift: v.shift,
        uRightWas: from.look.right, uUpWas: from.look.up, uAheadWas: from.look.ahead, uFocalWas: from.focal, uShiftWas: from.shift,
        uNudge: nudge, uSize: [w, h], uKeep: known ? keepAfter(length(moved), near) : 0, uMost: still ? STILL : TURNING,
        ...(sheet === null ? { uMoved: [0, 0, 0], uSheet: [0, 0, 0] } : onSheet(sheet, moved)),
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      [this.past, this.next] = [this.next, this.past];
      this.was = { look: { ...v.look }, focal: v.focal, shift: v.shift, key };
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.frame);
    gl.viewport(0, 0, into.width, into.height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.lay.use({ uFrom: bind(gl, 0, this.past!.texture), uShare: share });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
