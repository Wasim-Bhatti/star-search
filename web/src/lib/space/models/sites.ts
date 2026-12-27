// Study tier: SUPPORTING
//
// Real clouds, wrecks and star clusters inside other galaxies, as things to fly to: how wide each is, which way it
// lies, and which of our two models draws it.
//
// Approach and trade-offs:
//   Our own galaxy's clouds are drawn by `clouds.ts` and its clusters by `show.ts`, from a few numbers each. The same
//   two draw these, so all that is new here is where the numbers come from. Used as they were measured: the place on
//   the sky, both widths and the way the long side points, the age, the weight, and the circle that holds half the light.
//   The width in light years follows from the distance of the galaxy.
//   Not measured, and ours: how deep a cloud is (as deep as it is long), its lumps, its colours, and each star in it.
//   Where nobody has measured a width, a usual one is drawn, and `guessed` says so, for the card.
//   A cloud where stars are born is lit by a crowd and not by one star, so it gets a loose, young family in its middle.
import { basisFor, plus, scaled, skyFrame } from "../camera";
import type { Vec3 } from "../frame";
import { chance } from "../worlds";
import type { Guest, Recipe } from "./clouds";
import { starsIn } from "./measured";
import { isSite, standsAt, type RealPlace } from "./placed";
import type { Cluster, GalaxyModel } from "./show";

export type Site = {
  readonly real: RealPlace; readonly at: Vec3;
  /** Whether its depth follows from the galaxy's disc. If not, it is a guess. */ readonly sure: boolean;
  /** How far it reaches from its middle, in light years, and whether that is a usual width and not its own. */ readonly radiusLy: number; readonly guessed: boolean;
  readonly gas: Guest | null; readonly stars: Cluster | null;
};

/** Half the usual width of each kind in light years, for those without a measured one. In a cluster it is the circle that holds half the light. */
const USUAL = { cloud: 100, remnant: 25, cluster: 12 } as const;
/** Known shapes: this one is a bubble with a smooth, thin skin on every photograph. */
const SHAPES: Readonly<Record<string, Partial<Recipe>>> = { "SNR 0509-67.5": { shell: 0.92, thick: 0.045, torn: 0.2, oxygen: 0 } };

export function siteOf(m: GalaxyModel, real: RealPlace, north: Vec3): Site | null {
  if (!isSite(real)) return null;
  const spot = standsAt(m, real), [x, y, z] = basisFor(m.axis);
  const at = plus(m.at, scaled(plus(plus(scaled(x, spot.at[0]), scaled(y, spot.at[1])), scaled(z, spot.at[2])), m.radiusLy));
  const { look, kind, name } = real;
  const long = look?.long == null ? null : Math.tan((look.long / 120) * (Math.PI / 180)) * Math.hypot(...at);
  const dice = (n: number): number => chance(name, n);
  const id = `site ${m.index} ${name}`;
  if (kind === "cluster") {
    const halfLy = look?.half ?? (long === null ? USUAL.cluster : 0.25 * long), years = look?.age ?? 1e8;
    const lightest = years > 5e9 ? 0.55 : 0.3;
    const count = look?.suns == null ? 2500 : Math.max(60, Math.min(12_000, starsIn(look.suns, years, lightest)));
    return {
      real, at, sure: spot.sure, radiusLy: long ?? 4 * halfLy, guessed: long === null && look?.half == null,
      gas: long === null ? null : gasOf(at, long, look!, kind, dice, north, name), stars: { id, at, halfLy, years, count, most: Infinity },
    };
  }
  const radiusLy = long ?? USUAL[kind as "cloud" | "remnant"];
  return {
    real, at, sure: spot.sure, radiusLy, guessed: long === null, gas: gasOf(at, radiusLy, look, kind, dice, north, name),
    stars: kind === "cloud" ? { id, at, halfLy: 0.3 * radiusLy, years: look?.age ?? 3e6, count: 600, most: Infinity } : null,
  };
}

function gasOf(at: Vec3, radiusLy: number, look: RealPlace["look"], kind: RealPlace["kind"], dice: (n: number) => number, north: Vec3, name: string): Guest {
  // Its long side lies along the third of its axes, and it is as deep as it is long.
  const [near, aside, along] = skyFrame(at, north, -(look?.angle ?? 180 * dice(4)));
  const slim = look?.long != null && look.short !== null ? look.short / look.long : 0.75 + 0.25 * dice(1);
  const young = look?.age != null && look.age < 2500;
  const recipe: Recipe = kind === "remnant"
    ? { form: 1, slim, shell: young ? 0.8 : 0.88, thick: young ? 0.11 : 0.05, waist: 1, open: 0, oxygen: 0.5, torn: young ? 0.5 : 0.75, facing: 0, star: 0, ...SHAPES[name] }
    : { form: 0, slim, shell: 0.46 + 0.16 * dice(2), thick: 0.3, waist: 1, open: 0, oxygen: 0.25 + 0.2 * dice(3), torn: 0.9, facing: 0, star: 0 };
  return { at, radiusLy, seed: dice(9), axes: [aside, scaled(near, -1), along], recipe };
}
