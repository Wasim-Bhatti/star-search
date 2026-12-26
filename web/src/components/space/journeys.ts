// Study tier: PLUMBING
//
// The guided journeys: a few stops each, with a sentence or two to read at every one. A stop
// names the thing it visits by its catalogue number or name, so its facts and its place always
// come from the data, and this file holds words only. Every word that states a fact is listed in
// docs/quality/claims.json.
import type { Target } from "../../lib/space/engine";

/** A star by its Hipparcos number, a landmark by name, or a plain target. */
export type Stop = { readonly to: Target | { readonly hip: number; readonly planet?: string } | { readonly mark: string }; readonly stand?: boolean; readonly say: string };
export type Journey = {
  readonly id: string; readonly name: string; readonly line: string;
  /** The colour it is told in. */ readonly aura: readonly [number, number, number];
  /** Its stops as a constellation, in a field 100 wide and 40 high: it is drawn star by star as you go. */ readonly shape: readonly (readonly [number, number])[];
  readonly stops: readonly Stop[];
  /** What to take home. */ readonly end: string;
};

export const JOURNEYS: readonly Journey[] = [
  {
    id: "out",
    name: "From home to the edge",
    line: "Eight stops, from the Earth to the oldest light.",
    aura: [227, 197, 138],
    shape: [[4, 34], [16, 22], [27, 28], [40, 14], [54, 20], [67, 8], [82, 18], [96, 5]],
    stops: [
      { to: { kind: "body", name: "Earth" }, say: "This is where you are now. The bright side is where it is day at this moment." },
      { to: { kind: "scene", id: "solar" }, say: "The Sun and its planets, each where it really is today. Light crosses this whole picture in about half a day." },
      { to: { kind: "scene", id: "neighbours" }, say: "The nearest stars. Each is at its measured distance, so turn the view and see that the sky is deep." },
      { to: { mark: "Pleiades" }, say: "The Seven Sisters: a family of stars, born together, still close to each other." },
      { to: { kind: "scene", id: "galaxy" }, say: "The Milky Way. Nobody has ever seen it from here. This is a model, built from the arms that radio telescopes have traced." },
      { to: { mark: "Andromeda Galaxy" }, say: "The nearest big galaxy. You can see it from Earth with your own eyes, on a dark autumn night." },
      { to: { kind: "scene", id: "web" }, say: "Every point is a galaxy. They gather in walls and threads with great empty spaces between. The straight dark edges are where the three surveys we use stop." },
      { to: { kind: "scene", id: "all" }, say: "The oldest light, all round us. It set out when the universe was new and hot, before there were any stars." },
    ],
    end: "You have gone from home to the oldest light there is. Everybody you have ever met comes from the first of those eight stops.",
  },
  {
    id: "lives",
    name: "The lives of stars",
    line: "Small, middling, swollen, dying and dead.",
    aura: [255, 206, 166],
    shape: [[8, 30], [30, 20], [50, 6], [70, 18], [92, 32]],
    stops: [
      { to: { hip: 70890 }, say: "Proxima Centauri, the nearest star to the Sun. It is small and cool, and will shine for far longer than the universe has existed so far." },
      { to: { kind: "sun" }, say: "Our own star, about halfway through its life." },
      { to: { hip: 32349 }, say: "Sirius, the brightest star in the night sky. It is hotter than the Sun, and burns its fuel much faster." },
      { to: { hip: 69673 }, say: "Arcturus. Once it was much like the Sun. Now the fuel in its middle has run out, and it has swollen." },
      { to: { hip: 27989 }, say: "Betelgeuse. A heavy star near its end. One day it will explode, and people on Earth will see it in daytime." },
    ],
    end: "How heavy a star is decides how its story goes. The Sun's is about half told.",
  },
  {
    id: "clouds",
    name: "From cloud to cloud",
    line: "How stars are born, and what they leave behind.",
    aura: [246, 156, 164],
    shape: [[6, 14], [22, 30], [42, 24], [58, 8], [78, 12], [94, 32]],
    stops: [
      { to: { kind: "nebula", index: 0 }, say: "The Orion Nebula. Stars are being born in here now, and the hottest of the young ones make the gas glow." },
      { to: { mark: "Pleiades" }, say: "Later the gas is gone, and a family of stars is left. Now each of them burns its fuel, the heavy ones fastest." },
      { to: { kind: "nebula", index: 38 }, say: "The Helix Nebula. A star like the Sun ends quietly: it blows its outer layers away, and what is left in the middle cools for ever." },
      { to: { kind: "nebula", index: 26 }, say: "The Crab Nebula. A heavy star ends in an explosion. People in China saw the light of this one arrive in the year 1054." },
      { to: { kind: "nebula", index: 28 }, say: "The Veil Nebula, about 21,000 years after another explosion. The gas has spread out and grown thin. One day it will be part of new stars." },
      { to: { mark: "Gaia BH3" }, say: "Some heavy stars leave a black hole. This one weighs about 31 Suns, and all you can see is the star that goes round it." },
    ],
    end: "Cloud, star, and cloud again. The iron in your blood was made in stars that ended before the Sun began.",
  },
  {
    id: "pairs",
    name: "Two stars in one",
    line: "Five points of light, and none of them is a single star.",
    aura: [184, 206, 252],
    shape: [[10, 10], [30, 30], [50, 12], [70, 30], [90, 10]],
    stops: [
      { to: { hip: 14576 }, say: "Algol. Every 2.87 days a cooler star passes in front of a hotter one, and for some hours Algol fades. You can see that with your own eyes." },
      { to: { hip: 65474 }, say: "Spica. Two hot, heavy stars, so near each other that one round takes four days. Each pulls the other out of shape." },
      { to: { hip: 24608 }, say: "Capella. Two giants, each about ten times as wide as the Sun, one as warm as it and one a little cooler. They take 104 days to go round." },
      { to: { hip: 93174 }, say: "Epsilon Coronae Australis. These two touch each other. One round takes 14 hours." },
      { to: { mark: "Gaia BH1" }, say: "Here one of the two is a black hole. It is dark. Astronomers found it because the star beside it goes round something that they could not see." },
    ],
    end: "A point of light can hold more than one sun. Nearly half of the stars like ours have a partner.",
  },
  {
    id: "dark",
    name: "What black holes eat",
    line: "Five of them, from one that sleeps to one that weighs millions of Suns.",
    aura: [184, 181, 203],
    shape: [[6, 32], [26, 16], [50, 26], [72, 8], [94, 20]],
    stops: [
      { to: { mark: "Gaia BH1" }, say: "This one sleeps. Next to nothing falls in, so it is dark. Only the star that goes round it gives it away." },
      { to: { mark: "A0620-00" }, say: "Here the star is so near that one round takes less than 8 hours. The hole pulls it into the shape of a drop, and gas spills over at the tip." },
      { to: { mark: "V404 Cygni" }, say: "This hole rests for decades. All that time gas piles up round it. Then much of it falls in at once, as it last did in 2015, and it can outshine all else in X-rays." },
      { to: { mark: "Cygnus X-1" }, say: "The first thing in the sky that most astronomers agreed is a black hole. Its star blows off a strong wind, and the hole catches part of it. It has shone in X-rays ever since it was found in 1964." },
      { to: { mark: "Centre of the Milky Way" }, say: "The middle of our galaxy. The hole here weighs about 4.3 million Suns, and eats very little. You can fly up to it when this journey is over." },
    ],
    end: "You cannot see any of them. Each was found by what it does to the things around it.",
  },
  {
    id: "worlds",
    name: "Worlds of other suns",
    line: "Four planets and a crowded star, from a year of 26 hours to one like ours.",
    aura: [150, 220, 214],
    shape: [[6, 28], [26, 10], [48, 24], [72, 8], [94, 22]],
    stops: [
      { to: { kind: "world", host: 85, index: 0 }, say: "HD 209458 b, a giant close to its star. In 1999 it was the first planet that anybody saw pass in front of another sun. The star grew a little dimmer, as it still does every three and a half days." },
      { to: { kind: "world", host: 142, index: 0 }, say: "WASP-12 b. It is so near its star that a year lasts 26 hours. The star pulls it out of round, and slowly takes its gas." },
      { to: { kind: "host", index: 359 }, say: "Kepler-90, a star with eight known planets, as many as the Sun has. All of them would fit between the Sun and the Earth." },
      { to: { kind: "world", host: 470, index: 4 }, say: "Kepler-186 f. It is not much wider than the Earth, and its sun is small and red. It gets less than half the light we get. With enough air, there could be seas. Some astronomers are not sure yet that it is there." },
      { to: { kind: "world", host: 1578, index: 0 }, say: "Kepler-452 b. Its star is much like ours, and its year lasts 385 days. Astronomers still argue about whether it is there at all." },
    ],
    end: "Nobody has seen the face of any of these worlds. We drew them from their size and their warmth. The stars, the sizes and the years are real.",
  },
  {
    id: "empty",
    name: "Full and empty",
    line: "A crowd of galaxies, two great voids, and the pattern they make.",
    aura: [160, 184, 250],
    shape: [[8, 10], [36, 32], [64, 14], [92, 30]],
    stops: [
      { to: { mark: "Virgo Cluster" }, say: "The Virgo Cluster. More than a thousand galaxies live close together here. It is the nearest great crowd to us." },
      { to: { kind: "void", index: 0 }, say: "The Local Void. It begins right beside our own group of galaxies and is almost 200 million light years wide. In it are about a quarter as many galaxies as in the space around it. The blue is ours: a real void is black." },
      { to: { kind: "void", index: 1 }, say: "The Boötes Void. Light needs about 300 million years to cross it. The light that comes out today went in before there were dinosaurs." },
      { to: { kind: "scene", id: "web" }, say: "Now all of it at once. The galaxies stand in walls and threads, and between them lies one void after another. Most of space is like that." },
    ],
    end: "Most of space is empty. You live in one of the places where something is.",
  },
  {
    id: "elsewhere",
    name: "Other people's skies",
    line: "Stand somewhere else and look back.",
    aura: [204, 219, 255],
    shape: [[10, 28], [36, 8], [64, 30], [90, 12]],
    stops: [
      { to: { kind: "sun" }, stand: true, say: "The night sky from home, with the figures people have drawn on it. Drag to look round." },
      { to: { hip: 71683 }, stand: true, say: "The same sky from Alpha Centauri. Most figures change only a little. But there is one more bright star near Cassiopeia: our Sun." },
      { to: { hip: 91262 }, stand: true, say: "From Vega, most figures have already come apart. Most stars in a figure are not near each other at all. They only line up for us." },
      { to: { hip: 21421 }, stand: true, say: "From Aldebaran, the Sun is so faint that you would hardly find it. Almost none of the figures we know is left." },
    ],
    end: "The figures in the sky belong to one place. Seen from anywhere else, the same stars draw others.",
  },
];
