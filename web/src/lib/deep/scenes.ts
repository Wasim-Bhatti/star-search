// Study tier: SUPPORTING
//
// What is on the map at each distance: which layers show, how strongly, and the few words
// that say what you are looking at.
//
// Approach and trade-offs:
//   One zoom runs from the nearest star to the oldest light, ten thousand million times
//   farther. No single set of dots can serve all of it: at a million light years every star
//   is inside one pixel, and at a thousand no galaxy is on the screen. So each layer has a
//   window, in light years of reach, in which it fades in and (for some) out again. A fade
//   is a straight line in the logarithm of the reach, because the zoom is one, so it takes
//   the same number of wheel turns at every scale. Neighbouring windows overlap on purpose:
//   the last scale is still visible, shrinking to the middle, when the next arrives, which
//   is what tells a visitor that this is the same place seen from farther away.
//   The nearby galaxies give way to the web early, for a reason of truth and not of looks: each of
//   their distances is uncertain by about a fifth, which at half a billion light years smears
//   every group into a streak pointing at us. DESI's redshifts do not have that fault.
//   The windows are choices about reading, not facts about the sky. The facts (positions,
//   counts) come only from the data; nothing is moved, thinned or invented here.
//   Colour also has a meaning. Star clusters in the disc are blue-white, since the young ones
//   are led by hot stars; globular clusters are amber, since only old, cool stars are left;
//   galaxies are a warm white, the mixed light of both; quasars are blue, as their light is.
//   These are one colour per kind of thing, not a measurement of each, and the words say
//   "blue dots" so nobody has to guess.
//
// Cost: O(1) per layer per frame.
import type { LayerId } from "./deep";

/** Fades in from `inFrom` to `inTo` and, when given, out from `outFrom` to `outTo` (light years of reach). */
export type Window = { readonly inFrom: number; readonly inTo: number; readonly outFrom?: number; readonly outTo?: number };

const ramp = (x: number, from: number, to: number): number => {
  const t = (Math.log10(x) - Math.log10(from)) / (Math.log10(to) - Math.log10(from));
  return t < 0 ? 0 : t > 1 ? 1 : t;
};

export function windowAt(w: Window, reachLy: number): number {
  const rise = ramp(reachLy, w.inFrom, w.inTo);
  return w.outFrom === undefined || w.outTo === undefined ? rise : rise * (1 - ramp(reachLy, w.outFrom, w.outTo));
}

export type LayerStyle = {
  readonly window: Window;
  /** Red, green, blue, 0 to 255. */
  readonly rgb: readonly [number, number, number];
  /** Diameter of a dot in CSS pixels, and how solid it is. */
  readonly sizePx: number;
  readonly opacity: number;
  /** Hundreds of thousands of dots: drawn fainter on a small screen, where they share fewer pixels. */
  readonly dense?: true;
  /** Beyond this reach the dots crowd together, so each is drawn fainter in step (light years). */
  readonly crowdsFrom?: number;
  /** The file is fetched when the view reaches this far, a little before it is needed. */
  readonly loadAt: number;
};

/** The data layers, and the dots under the landmarks' names. */
export type DrawnId = LayerId | "marks";

export const LAYER_STYLES: Record<DrawnId, LayerStyle> = {
  marks: { window: { inFrom: 200, inTo: 600 }, rgb: [240, 236, 226], sizePx: 4, opacity: 0.9, loadAt: 0 },
  clusters: { window: { inFrom: 300, inTo: 1500, outFrom: 4e5, outTo: 3e6 }, rgb: [178, 203, 255], sizePx: 2.2, opacity: 0.75, crowdsFrom: 12_000, loadAt: 120 },
  globulars: { window: { inFrom: 4000, inTo: 15_000, outFrom: 1e6, outTo: 8e6 }, rgb: [255, 190, 120], sizePx: 3.6, opacity: 0.95, loadAt: 1200 },
  galaxies: { window: { inFrom: 5e5, inTo: 2e6, outFrom: 3e8, outTo: 9e8 }, rgb: [255, 236, 214], sizePx: 1.8, opacity: 0.6, loadAt: 1e5 },
  web: { window: { inFrom: 1.5e8, inTo: 6e8 }, rgb: [255, 222, 188], sizePx: 1.3, opacity: 0.55, dense: true, crowdsFrom: 1.2e9, loadAt: 2e7 },
  // why: it carries on where `web` stops, so it must look the same there, or the join draws a circle that is not in the sky.
  web_far: { window: { inFrom: 3e8, inTo: 1.2e9 }, rgb: [255, 222, 188], sizePx: 1.3, opacity: 0.55, dense: true, crowdsFrom: 1.2e9, loadAt: 2e8 },
  quasars: { window: { inFrom: 4e9, inTo: 1.2e10 }, rgb: [150, 184, 255], sizePx: 1.5, opacity: 0.5, dense: true, crowdsFrom: 1.5e10, loadAt: 1e9 },
};

/** The view circle's radius the strengths were chosen at, in pixels. A phone's is about half. */
const CHOSEN_AT_PX = 340;

/** How solid a layer's dots are at this reach, from 0 (not drawn) to 1. A smaller picture crowds sooner. */
export function strengthAt(style: LayerStyle, reachLy: number, radiusPx = CHOSEN_AT_PX): number {
  const smaller = Math.min(1, radiusPx / CHOSEN_AT_PX);
  const crowd = style.crowdsFrom === undefined ? 1 : Math.min(1, ((style.crowdsFrom / reachLy) * (style.dense ? 1 : smaller)) ** 0.8);
  return windowAt(style.window, reachLy) * style.opacity * crowd * (style.dense ? smaller ** 1.4 : 1);
}

/** Single stars fade once they have all shrunk into the middle of the screen. */
const STARS_OUT: Window = { inFrom: 0.1, inTo: 1, outFrom: 20_000, outTo: 200_000 };
export const starsAt = (reachLy: number): number => windowAt(STARS_OUT, reachLy);

/**
 * How bright a star's dot is drawn in the crowded middle as the view widens. Past 60 light years
 * thousands of them share it, and dots add their light, so each gives a little up.
 */
export const starCrowding = (reachLy: number, radiusPx = CHOSEN_AT_PX): number => Math.min(1, ((60 / reachLy) * (radiusPx / CHOSEN_AT_PX)) ** 0.55);

/** The outline of our Galaxy's disc: about 100,000 light years across, round its centre. */
export const MILKY_WAY_RADIUS_LY = 50_000;
export const milkyWayAt = (reachLy: number): number =>
  windowAt({ inFrom: 15_000, inTo: 60_000, outFrom: 8e5, outTo: 3e6 }, reachLy);

export type Scene = { readonly upTo: number; readonly title: string; readonly text: string };

/** The words for each stretch of the zoom, nearest first. Plain enough for a twelve-year-old. */
export const SCENES: readonly Scene[] = [
  { upTo: 60, title: "The stars next door", text: "Most of them are small red stars, too faint to see without a telescope." },
  { upTo: 700, title: "Our neighbourhood", text: "Inside 100 light years are the stars of the published census. Farther out are only stars you can see by eye." },
  { upTo: 15_000, title: "The stars in our night sky", text: "The pale blue dots are star clusters: families of stars that were born together." },
  { upTo: 600_000, title: "The Milky Way", text: "Our whole Galaxy. The blue dots are clusters in its flat disc. The amber dots are balls of very old stars around it." },
  { upTo: 5e7, title: "The galaxies near us", text: "Every dot is now a whole galaxy. We know how far each one is to about one part in five." },
  { upTo: 4e8, title: "Clusters of galaxies", text: "Galaxies gather in crowds. The biggest hold more than a thousand." },
  { upTo: 7e9, title: "The cosmic web", text: "One thin slice of the sky. Galaxies line up in walls and threads with great gaps between. Some directions look fuller because telescopes have spent longer there." },
  { upTo: Infinity, title: "The edge of what we can see", text: "The blue dots are quasars: giant black holes, shining as they feed. The outer ring is where the oldest light comes from. The dark band inside it is not empty: things there are too faint for these surveys." },
];
export function sceneAt(reachLy: number): Scene {
  return SCENES.find((s) => reachLy < s.upTo) ?? SCENES[SCENES.length - 1];
}
