// Study tier: PLUMBING
//
// Every word the map shows, in one place, so they can be read and checked together. The
// standard is Wasim's: "pure and simple even to a 12 year old". One idea per sentence,
// everyday words first, British spelling, no em dashes. The wording of the caption, the ring
// labels, the outer ring and the ladder comes from the designer's notes
// (`docs/design/map-concept.md`, `build-notes.md`).

export const WORDS = {
  caption: "Towards the centre of the Milky Way",
  earthName: "Sun and Earth",
  earthHere: "You are here",
  outerNote: "Outer ring: distance unknown, direction only.",
  edgeRing: "the edge of the full list",
  ladderThisView: "This view",
  ladderEach: "Each mark is a hundred times farther",
  milkyWay: "The disc of the Milky Way",
  oldestLight: "The oldest light there is",
  travel: "Travel outward",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  legendTitle: "How to read the map",
  legend: [
    ["Place", "Everything is at its real distance from us, in its direction around the Galaxy."],
    ["Size", "A bigger dot looks brighter from Earth. A glow means you can see it without a telescope."],
    ["Edge", "Inside 100 light years: the stars of the published census. Farther out: only stars you can see by eye."],
    ["Centre", "Stars inside the small circle are too close to tell apart, so they are drawn as dust."],
  ],
  legendMarks: [
    ["sure", "Sure: we know how far it is, to about one part in ten."],
    ["rough", "Rough: a hollow ring. We know the distance only roughly."],
    ["unknown", "Unknown: on the outer ring. We know only which way it is."],
  ],
  loading: "Loading the stars",
  noDrawing: "Your browser cannot draw the map. How it works and About the data still work.",
} as const;

/** The text alternative for the picture, before the live figures. */
export function describeMap(stars: { sure: number; rough: number; unknown: number }, reach: string): string {
  const total = stars.sure + stars.rough + stars.unknown;
  return (
    `A map of ${total} stars around the Sun, each at its real distance and in its direction around the Milky Way. ` +
    `The centre of the Milky Way is at the top. ${stars.sure} stars have a sure distance and are filled dots. ` +
    `${stars.rough} have a rough distance and are hollow rings. ` +
    `${stars.unknown} have no known distance, so they sit on the outer ring and show only their direction. ` +
    `This view reaches ${reach} light years.`
  );
}
