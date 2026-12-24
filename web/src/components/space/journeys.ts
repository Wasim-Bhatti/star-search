// Study tier: PLUMBING
//
// The guided journeys: a few stops each, with a sentence or two to read at every one. A stop
// names the thing it visits by its catalogue number or name, so its facts and its place always
// come from the data, and this file holds words only. Every word that states a fact is listed in
// docs/quality/claims.json.
import type { Target } from "../../lib/space/engine";

/** A star by its Hipparcos number, a landmark by name, or a plain target. */
export type Stop = { readonly to: Target | { readonly hip: number; readonly planet?: string } | { readonly mark: string }; readonly stand?: boolean; readonly say: string };
export type Journey = { readonly id: string; readonly name: string; readonly line: string; readonly stops: readonly Stop[] };

export const JOURNEYS: readonly Journey[] = [
  {
    id: "out",
    name: "From home to the edge",
    line: "Eight stops, from the Earth to the oldest light.",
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
  },
  {
    id: "lives",
    name: "The lives of stars",
    line: "Small, middling, swollen, dying and dead.",
    stops: [
      { to: { hip: 70890 }, say: "Proxima Centauri, the nearest star to the Sun. It is small and cool, and will shine for far longer than the universe has existed so far." },
      { to: { kind: "sun" }, say: "Our own star, about halfway through its life." },
      { to: { hip: 32349 }, say: "Sirius, the brightest star in the night sky. It is hotter than the Sun, and burns its fuel much faster." },
      { to: { hip: 69673 }, say: "Arcturus. Once it was much like the Sun. Now the fuel in its middle has run out, and it has swollen." },
      { to: { hip: 27989 }, say: "Betelgeuse. A heavy star near its end. One day it will explode, and people on Earth will see it in daytime." },
    ],
  },
  {
    id: "elsewhere",
    name: "Other people's skies",
    line: "Stand somewhere else and look back.",
    stops: [
      { to: { kind: "sun" }, stand: true, say: "The night sky from home, with the figures people have drawn on it. Drag to look round." },
      { to: { hip: 71683 }, stand: true, say: "The same sky from Alpha Centauri. Most figures change only a little. But there is one more bright star near Cassiopeia: our Sun." },
      { to: { hip: 91262 }, stand: true, say: "From Vega, most figures have already come apart. Most stars in a figure are not near each other at all. They only line up for us." },
      { to: { hip: 21421 }, stand: true, say: "From Aldebaran, the Sun is so faint that you would hardly find it. Almost none of the figures we know is left." },
    ],
  },
];
