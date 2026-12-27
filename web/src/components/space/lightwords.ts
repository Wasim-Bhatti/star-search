// Study tier: SUPPORTING
//
// The words on the light strip: what the star does, by how much, and what in the picture is measured.
//
// Approach and trade-offs:
//   Each sentence is made from the same numbers that drive the picture, so the two cannot disagree. The
//   strip always says how long the real repeat takes and how much the light really changes, because the
//   picture runs faster and, for all but pairs, stronger. What is ours and not measured is named.
//   The curve holds 50 steps, each the mean of a fiftieth of a round. That smooths noise away, and the
//   bottom of a short dip with it: so a measured dip is told as "at least".
import type { Eye, Life } from "../../lib/space/living";
import { LY_PER_AU } from "../../lib/space/planets";
import { SUN_RADIUS_LY } from "../../lib/space/worlds";
import { sharedArea } from "../../lib/space/models/pair";

const short = (x: number, digits = 2): string => Number(x.toPrecision(digits)).toLocaleString("en-GB");
export function spanWords(days: number): string {
  if (days * 24 < 1.5) return `${short(days * 1440)} minutes`;
  if (days < 2) return `${short(days * 24)} hours`;
  return days < 1000 ? `${short(days, 3)} days` : `${short(days / 365.25, 3)} years`;
}
export function shareWords(share: number): string {
  return share >= 0.0095 ? `${short(share * 100)}%` : `${short(share * 1000)} parts in a thousand`;
}

const SEEN = "The curve is from NASA's TESS satellite, in 50 steps, which round off a short dip.";

/** A step of 5 magnitudes is a hundred times in light. */
const toEye = (eye: Eye | undefined): string =>
  eye === undefined ? "" : ` To the eye it goes from magnitude ${eye.range[0]} to ${eye.range[1]}, a loss of ${shareWords(1 - 100 ** ((eye.range[0] - eye.range[1]) / 5))} (${eye.by}).`;

export type LightWords = { readonly title: string; readonly line: string; readonly honest: string };
/** Two stars far enough apart that each is a star of its own. */
function roundWords(two: NonNullable<Life["beside"]>): LightWords {
  const [near, far] = [Math.min(...two.apart), Math.max(...two.apart)];
  const every = spanWords(two.days);
  return {
    title: `Two stars, once round every ${every}`,
    line: far / near < 1.1 ? `They stay about ${short(far)} times as far apart as the Earth is from the Sun.` : `At their closest they are ${short(near)} times as far apart as the Earth is from the Sun, and ${short(far)} times at their farthest.`,
    honest: `The curve shows how far apart they are. Astronomers followed ${two.grade <= 2 ? "" : "part of "}this round with telescopes (Sixth Catalog of Orbits of Visual Binary Stars, orbit ${two.by}). Seen from here the mirror image would look the same, so near and far may be the wrong way round. ${two.row < 0 ? "The heat and width of the partner follow from its brightness. " : ""}Both circle a point between them; we stay with this one. ${two.waits ? "The picture shows where they are today." : `Here one round takes 14 seconds, and starts where they are today; the real one takes ${every}.`}`,
  };
}
export function lightWords(life: Life): LightWords {
  if (life.manner === "round") return roundWords(life.beside!);
  const deep = 1 - Math.min(...life.light);
  const every = spanWords(life.days);
  const least = life.measured ? "at least " : "";
  const pace = `Here one round takes 14 seconds; the real one takes ${every}.`;
  const { couple } = life;
  if (couple !== null) {
    const { pair } = couple;
    const hides = sharedArea(pair.hot, pair.cool, pair.tilt * (1 - Math.abs(pair.squash))) > 0;
    const apart = couple.apartLy / LY_PER_AU;
    const line = !hides
      ? `From here neither hides the other. ${life.measured ? `Their light changes by ${least}${shareWords(deep)}, as we see each from its long side and its end.` : ""}`
      : `Twice a round one hides part of the other. At the deepest point ${least}${shareWords(deep)} of the light is gone${life.measured ? ", as TESS saw it in red light" : ""}.${toEye(couple.eye)}`;
    return {
      title: `${couple.kind === "touching" ? "Two stars that touch" : "Two stars"}, once round every ${every}`,
      line: line.trim(),
      honest: [
        couple.by !== null ? `Sizes, heat, distance and tilt as measured: ${couple.by}.`
          : `We worked this shape out from the curve alone (it fits to ${shareWords(couple.off)}). Another pair could give nearly the same curve. The distance between them, about ${apart < 0.1 ? `${short(couple.apartLy / SUN_RADIUS_LY)} times the Sun's radius` : `${short(apart)} times the Earth's from the Sun`}, rests on a guess of their weight.`,
        couple.guess ?? "",
        couple.kind === "one fills its lobe" ? "The cooler star spills gas. Its way is worked out from gravity, its brightness is drawn." : "",
        life.measured ? SEEN : "The curve is worked out, not measured.",
        "Which way the orbit lies on the sky is drawn.", pace,
      ].filter((s) => s !== "").join(" "),
    };
  }
  const changes = `Its light changes by at least ${shareWords(deep)}.`;
  if (life.manner === "patches") return {
    title: `Turns once every ${every}`, line: `Darker patches come into view and leave again. ${changes}`,
    honest: `Which sides are dark follows from the curve. How many patches there are, their shape, how dark they are and how high up they sit is drawn. ${SEEN} ${pace}`,
  };
  if (life.manner === "breath") return {
    title: `Swells and shrinks every ${every}`, line: `It is hottest and brightest while it grows. ${changes}`,
    honest: `The rhythm is measured. How far it swells is drawn, about as much as such stars do. ${SEEN} ${pace}`,
  };
  return {
    title: `Trembles every ${every}`, line: `Warmer and cooler waves run round it, set off deep inside. ${changes}`,
    honest: `The rhythm is measured. The pattern is drawn, and far stronger than it is. ${SEEN} ${pace}`,
  };
}
