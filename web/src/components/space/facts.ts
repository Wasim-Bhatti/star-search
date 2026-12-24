// Study tier: SUPPORTING
//
// The words on the Explore card: for whatever is being looked at, what it is, a few true
// things worth telling somebody, and how much of the picture is real.
//
// Approach and trade-offs:
//   Every number is worked out from the same figures the science panel shows, by the short
//   formulas here, and never typed in. Comparisons are chosen by size, so nothing is "0.0
//   Suns wide". The last line always says what was measured and what was drawn, because a
//   convincing picture of something nobody has seen is the easiest way for this page to
//   mislead.
import type { Planet } from "../../lib/data";
import type { SceneId } from "../../lib/space/engine";
import { formatLy } from "../../lib/render";
import { impression } from "../../lib/space/worlds";
import { kindOf, KIND_WORDS, type StarNumbers } from "../../lib/space/starlook";

export type Card = { readonly title: string; readonly what: string; readonly lines: readonly string[]; readonly honest: string };

const about = (x: number, figures = 2): string => {
  const r = Number(x.toPrecision(figures));
  return r >= 1e6 ? formatLy(r) : r.toLocaleString("en-GB", { maximumSignificantDigits: figures });
};
const lightYears = (ly: number): string => `${formatLy(Number(ly.toPrecision(2)))} light years`;

/** When the light we see set out: "in about 1590", or how long ago, for the far past. */
export function lightLeft(ly: number, year: number): string {
  if (ly < 1.5) return "The light you see from it left about a year ago.";
  if (ly < 60) return `The light you see from it left about ${about(ly)} years ago.`;
  const left = Math.round((year - ly) / 10) * 10;
  if (left > 0) return `The light you see from it left in about the year ${left}.`;
  if (left > -3000) return `The light you see from it left in about ${-left} BC.`;
  return `The light you see from it left about ${about(ly)} years ago.`;
}

export function widthWords(radiusSuns: number): string {
  if (radiusSuns < 0.05) return `It is about ${about(radiusSuns * 109.1)} times as wide as the Earth, and as heavy as a star.`;
  if (radiusSuns < 0.8) return `It is about ${Math.round(radiusSuns * 100)}% as wide as the Sun.`;
  if (radiusSuns < 1.25) return "It is about as wide as the Sun.";
  if (radiusSuns < 215) return `It is about ${about(radiusSuns)} times as wide as the Sun.`;
  // The Earth's orbit is 215 solar radii across its half, Mars's 328, Jupiter's 1,120.
  const past = radiusSuns > 1120 ? "Jupiter" : radiusSuns > 328 ? "Mars" : "the Earth";
  return `It is about ${about(radiusSuns)} times as wide as the Sun. In the Sun's place, it would reach past the orbit of ${past}.`;
}

export function lightWords(lightSuns: number): string {
  if (lightSuns > 1.4) return `It gives out about ${about(lightSuns)} times as much light as the Sun.`;
  if (lightSuns > 0.7) return "It gives out about as much light as the Sun.";
  return `The Sun gives out about ${about(1 / lightSuns)} times as much light.`;
}

export function starCard(name: string, n: StarNumbers, ly: number, planets: number, rough: boolean, year: number): Card {
  const kind = kindOf(n);
  const [first, ...rest] = KIND_WORDS[kind].split(/(?<=\.) /);
  return {
    title: name,
    what: first,
    lines: [
      ...rest,
      `It is ${rough ? "roughly" : "about"} ${lightYears(ly)} away. ${lightLeft(ly, year)}`,
      widthWords(n.radiusSuns),
      lightWords(n.lightSuns),
      `Its surface is about ${about(n.kelvin - 273.15)} °C.`,
      ...(planets > 0 ? [`We know of ${planets} planet${planets === 1 ? "" : "s"} going round it.`] : []),
    ],
    honest: "Its place, colour, size and brightness come from measurements. The pattern on its surface is drawn to fit those numbers. Telescopes have pictured the surface of only a few stars.",
  };
}

export function planetCard(p: Planet, warmth: number, orbitAu: number, starName: string): Card {
  const size = p.radiusEarth ?? 2;
  const { words } = impression(p.name, size, warmth);
  const year = p.periodD === null ? null : p.periodD < 2 ? `${about(p.periodD * 24)} hours` : p.periodD < 700 ? `${about(p.periodD)} days` : `${about(p.periodD / 365.25)} of our years`;
  return {
    title: p.name,
    what: `A planet of ${starName}: ${words}.`,
    lines: [
      p.radiusEarth !== null ? `It is about ${about(p.radiusEarth)} times as wide as the Earth.` : "Nobody has measured its width.",
      ...(year !== null ? [`Its year lasts about ${year}. It is about ${about(orbitAu)} times as far from its star as we are from the Sun.`] : []),
      `Without any air to warm it, it would be about ${about(warmth - 273.15)} °C.`,
      ...(p.year !== null ? [`Found in ${Math.round(p.year)}.`] : []),
    ],
    honest: "Artist's impression. Its size and orbit are measured or worked out. Its face is invented, because nobody has a picture of it, and so are the tilt of its orbit and where it is on it today.",
  };
}

const GALAXY_KINDS = ["a galaxy", "a round (elliptical) galaxy", "a lens-shaped galaxy", "a spiral galaxy", "a barred spiral galaxy", "a galaxy with no clear shape"] as const;
export function galaxyCard(name: string, code: number, radiusLy: number | null, ly: number): Card {
  const kind = GALAXY_KINDS[code] ?? GALAXY_KINDS[0];
  return {
    title: name,
    what: `${kind[0].toUpperCase()}${kind.slice(1)}.`,
    lines: [
      `It is about ${lightYears(ly)} away, so we see it as it was ${ly > 1e8 ? "about that long" : `about ${about(ly)} years`} ago.`,
      radiusLy === null ? "Nobody has measured its size well." : `It is about ${lightYears(radiusLy * 2)} across. The Milky Way's bright disc is about 100,000.`,
    ],
    honest: radiusLy === null
      ? "Its place is measured. Its look is only a sketch."
      : "Its place, size, type and tilt are measured. The arms and colours are drawn in, and a photograph cannot tell us which edge of it is the nearer one.",
  };
}

/** The scale steps: what each shows, and how much of it is real. */
export const SCENE_WORDS: Record<SceneId, { what: string; honest: string }> = {
  solar: { what: "The Sun and its planets, each where it is today.", honest: "The orbits and places are worked out for this moment. The moons' places along their orbits are not, except our own Moon's." },
  neighbours: { what: "The stars around us, each at its measured distance.", honest: "Colours are the stars' own. The band of light behind is the Milky Way as the Gaia spacecraft mapped it." },
  sky: { what: "Every star people can see with their own eyes and whose distance is known, and thousands more.", honest: "They thin out with distance only because faint, far stars are not in our list. Space does not." },
  galaxy: { what: "Our galaxy: hundreds of billions of stars, and we are inside it.", honest: "This is a model. On our side the arms follow what radio telescopes have traced. The far side is a guess in the same style. Nobody has seen our galaxy from outside." },
  group: { what: "The galaxies nearest to ours.", honest: "Places, sizes and tilts are measured. The arms and colours are drawn in." },
  web: { what: "Half a million galaxies, in walls and threads.", honest: "The straight edges are where the three surveys we use stop, and not the edge of anything real. Long streaks that point at us are not real: galaxies in a crowd move fast, and that blurs their distances." },
  all: { what: "All that light has had time to reach us from.", honest: "The outer shell is a real map of the oldest light, made by the Planck spacecraft, with its tiny differences in warmth made visible. The two pale fans are quasars, the bright hearts of far galaxies. They fan out because the survey we use looked in those directions, and dust in our own galaxy hides others." },
};

export const SUN_CARD: Card = {
  title: "The Sun",
  what: "Our star.",
  lines: ["It holds almost everything in the Solar System: more than 99.8% of the weight.", "About a million Earths would fit inside it.", "Its light takes a little over eight minutes to reach us."],
  honest: "Its size, colour and tilt are measured. Today's spots are not shown: this pattern is drawn.",
};
