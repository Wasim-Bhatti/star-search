// Study tier: SUPPORTING
//
// The missions: things to find or to do, each with a check that looks only at where you are, and
// what there is to learn once it is done.
//
// Approach and trade-offs:
//   A check is a plain question about one moment, so it cannot matter how somebody got there: by
//   search, by flying or by luck. It goes by measured numbers, so a star whose width we had to guess
//   never counts as the widest. No points, no clock and no streaks to lose: the reward is the
//   sentence at the end, with its source.
import type { Report, Target } from "../space/engine";
import type { RefId } from "./cite";
import { worldInSky } from "./sky";
import { numbersOf, type World } from "./subject";

export type Moment = { readonly report: Report; readonly world: World };
export type Mission = {
  readonly id: string; readonly name: string; readonly ask: string; readonly hint: string;
  /** What to know once it is done. */
  readonly learnt: string;
  readonly refs: readonly RefId[];
  /** A page that says so, where no paper of our list does. The addresses are written here and nowhere else. */
  readonly page?: { readonly name: string; readonly url: string };
  readonly done: (m: Moment) => boolean;
};

const there = (r: Report): boolean => !r.flying;
const starAt = (t: Target): t is Target & { kind: "star" } => t.kind === "star";
const isMark = (m: Moment, name: string): boolean => m.report.target.kind === "mark" && m.world.space.index.landmarks[m.report.target.index].name === name;
/** How far apart the Sun and the Moon stand, in degrees, seen from the Earth's middle. */
export function sunToMoon(days: number): number {
  const RAD = Math.PI / 180;
  const [s, m] = [worldInSky("Sun", days), worldInSky("Moon", days)];
  return Math.hypot((((m.ra - s.ra + 540) % 360) - 180) * Math.cos(s.dec * RAD), m.dec - s.dec);
}
/** Nearer than this, the middle of the Moon's shadow falls on the Earth: 0.95 degrees is how wide the Earth's radius looks from the Moon. */
const SHADOW = 0.95;

export const MISSIONS: readonly Mission[] = [
  {
    id: "next-door", name: "The star next door", ask: "Visit the star nearest to the Sun.", hint: "It has \"near\" in its name, in Latin. Try the search.",
    learnt: "Proxima Centauri. Its light needs a little over four years to get to us. Voyager 1, which leaves the Solar System at 17 km a second, would need about 75,000.",
    refs: ["gaia3"], page: { name: "NASA, Voyager 1", url: "https://science.nasa.gov/mission/voyager/voyager-1/" },
    done: ({ report: r, world: w }) => there(r) && starAt(r.target) && w.stars.column("hip")[r.target.row] === 70890,
  },
  {
    id: "old-light", name: "Light from before the calendar", ask: "Find a star whose light set out before the year 1.", hint: "It must be more than about 2,000 light years away. Nu Cephei is one that you can see without a telescope: search for \"Nu Cep\".",
    learnt: "You see that star as it was in ancient times. To look far away is always to look back.",
    refs: [], done: ({ report: r, world: w }) => there(r) && starAt(r.target) && numbersOf(r.target, w).ly > new Date().getFullYear(),
  },
  {
    id: "giant", name: "Too big for our sky", ask: "Find a star so wide that it would swallow the Earth's orbit.", hint: "You need a red supergiant, 215 times as wide as the Sun or more.",
    learnt: "Put in the Sun's place, it would reach past us. It swelled up when the hydrogen in its middle ran out. Its outer gas is thinner than the air you breathe.",
    refs: [], page: { name: "Wikipedia, Red supergiant", url: "https://en.wikipedia.org/wiki/Red_supergiant" },
    done: ({ report: r, world: w }) => there(r) && starAt(r.target) && numbersOf(r.target, w).radiusSuns > 215,
  },
  {
    id: "ember", name: "A star the size of the Earth", ask: "Find a white dwarf.", hint: "The field guide in this logbook can show you one.",
    learnt: "It is what is left of a star like the Sun: about half the Sun's weight in a ball the size of the Earth. A teaspoon of it weighs several tonnes.",
    refs: ["gaia3"], done: ({ report: r, world: w }) => there(r) && starAt(r.target) && numbersOf(r.target, w).radiusSuns < 0.05,
  },
  {
    id: "another-earth", name: "A planet like ours in size", ask: "Find a planet of another star that is about as wide as the Earth.", hint: "TRAPPIST-1 has seven planets, and most of them will do.",
    learnt: "Its width is known because it passes in front of its star and dims it a little each time. Nobody has seen its face, and for most such planets nobody knows whether they have air.",
    refs: ["exoplanets"], done: ({ report: r, world: w }) => { const n = numbersOf(r.target, w).radiusEarths; return there(r) && r.target.kind === "planet" && n > 0.8 && n < 1.25; },
  },
  {
    id: "look-home", name: "Look back at the Sun", ask: "Stand on another star, more than 10 light years away, and look at its sky.", hint: "Fly to a star and press \"Look at the sky from here\".",
    learnt: "From 33 light years away, the Sun is a star of magnitude 4.8: you would only just see it, on a dark night. From most stars on this map you would need a telescope to find it.",
    refs: [], done: ({ report: r, world: w }) => r.standing && starAt(r.target) && numbersOf(r.target, w).ly > 10,
  },
  {
    id: "inside", name: "Open a world", ask: "Look inside a planet, a moon or a star.", hint: "Fly to one and press \"Look inside\".",
    learnt: "Nobody has been there. The deepest hole ever drilled goes 12 km down, and the middle of the Earth is 6,371 km away. We know the layers by listening to earthquakes.",
    refs: ["poles"], page: { name: "Wikipedia, Kola Superdeep Borehole", url: "https://en.wikipedia.org/wiki/Kola_Superdeep_Borehole" },
    done: ({ report: r }) => r.inside,
  },
  {
    id: "heart", name: "Into the heart", ask: "Go to the black hole in the middle of a galaxy.", hint: "Fly to a big galaxy and press \"Go to its black hole\".",
    learnt: "The bright ring is light that the hole has bent round itself. The first picture of such a ring was shown in 2019: the black hole of Messier 87.",
    refs: ["holes"], page: { name: "ESO press release 1907", url: "https://www.eso.org/public/news/eso1907/" },
    done: ({ report: r, world: w }) => r.heart === "near" && w.universe.sleeper(r.target) === null,
  },
  {
    id: "asleep", name: "A hole nobody can see", ask: "Find one of the black holes that sleep near us.", hint: "Search for \"black hole\".",
    learnt: "No light of its own has ever been seen from it. The Gaia spacecraft watched the star beside it for years and saw that star go round nothing.",
    refs: ["gaia4"], done: ({ report: r, world: w }) => there(r) && w.universe.sleeper(r.target)?.feeds === null,
  },
  {
    id: "feast", name: "A hole at its meal", ask: "Find a black hole that pulls gas from a star.", hint: "The first one that astronomers agreed on is in the Swan. Search for \"Cygnus X-1\".",
    learnt: "Black holes give no light. Gas on its way into one does: it gets so hot that it shines in X-rays. That is how most of the known black holes in our galaxy were found.",
    refs: ["corral"], done: ({ report: r, world: w }) => there(r) && (w.universe.sleeper(r.target)?.feeds ?? null) !== null,
  },
  {
    id: "eclipse", name: "Shadow on the Earth", ask: "Move the clock to an eclipse of the Sun.", hint: "Go to the Earth. One is on 2 August 2027, at about 10:00 UTC, over Egypt. Set the day, then let time run slowly.",
    learnt: "The Moon is 400 times narrower than the Sun, and about 400 times nearer. That is why it can just cover the Sun, and why the dark spot on the ground is so small.",
    refs: ["orbits"],
    done: ({ report: r }) => r.target.kind === "body" && (r.target.name === "Earth" || r.target.name === "Moon") && sunToMoon(r.clock.days) < SHADOW,
  },
  {
    id: "field", name: "The dark spot of sky", ask: "Fly into the Hubble Ultra Deep Field.", hint: "Press \"Deep field\" in the row of steps, then scroll or pinch until you are among the galaxies.",
    learnt: "Hubble looked at one dark spot, a tenth as wide as the full Moon, for over eleven days in all. It found about 10,000 galaxies there.",
    refs: ["hudf", "field"], done: ({ report: r }) => r.stage === "in",
  },
  {
    id: "farthest", name: "As far as anybody has looked", ask: "Find the farthest galaxy whose distance is measured.", hint: "Its name begins with \"MoM\".",
    learnt: "Its light set out when the universe was about 280 million years old: 2% of its age now. It is brighter than anybody expected so early.",
    refs: ["farthest"], done: (m) => there(m.report) && isMark(m, "MoM-z14"),
  },
];
/** The missions that this moment completes. */
export const doneNow = (m: Moment, already: ReadonlySet<string>): Mission[] => MISSIONS.filter((x) => !already.has(x.id) && x.done(m));
