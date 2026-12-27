// Study tier: SUPPORTING
//
// The colour a thing lends to the page while you are with it: its name, its rail mark and its
// numbers are drawn in it, so that Betelgeuse feels warm and Rigel cold before a word is read.
//
// Approach and trade-offs:
//   The colour is the thing's own wherever anybody has measured one. A star's follows from its heat,
//   by the same ramp that paints it. A nebula's is the line its gas shines in: red for hydrogen,
//   green for oxygen with two electrons gone (the "planetary" kind), blue for the electrons that whirl
//   through what an explosion left. A galaxy's says how old its stars are. Only a planet of
//   another star has a guess, the same one its face is drawn with. Each colour is then mixed
//   with white until words in it can be read on our panels, which keeps the hue and gives up depth.
import { writeStarColour } from "../../lib/data/derive";
import { FAR_GALAXIES, type SceneId, type Target, type Universe } from "../../lib/space/engine";
import { discHeat } from "../../lib/space/models/recipe";
import { impression } from "../../lib/space/models/otherworlds";
import { warmthOf } from "../../lib/space/systems";

export type Rgb = readonly [number, number, number];
/** Read off natural-colour photographs by spacecraft, lightened. */
const WORLDS: Readonly<Record<string, Rgb>> = {
  Mercury: [190, 178, 166], Venus: [240, 222, 178], Earth: [142, 197, 240], Moon: [208, 205, 198], Mars: [232, 156, 112], Jupiter: [230, 196, 154], Saturn: [238, 213, 158],
  Uranus: [168, 226, 230], Neptune: [146, 184, 246], Pluto: [222, 194, 164], Io: [238, 218, 124], Europa: [218, 202, 180], Ganymede: [196, 184, 168], Callisto: [182, 168, 150],
  Titan: [242, 182, 98], Enceladus: [222, 238, 246], Triton: [230, 208, 198], Charon: [194, 186, 178],
};
const CLOUDS = { hii: [246, 156, 164], planetary: [142, 226, 200], remnant: [164, 188, 250], dust: [178, 196, 244], birth: [255, 178, 128], shed: [250, 170, 204] } as const;
const [OLD, YOUNG, FAINT]: readonly Rgb[] = [[244, 208, 156], [184, 206, 252], [218, 211, 203]];
/** By HyperLEDA's type: unknown, round, lens, spiral, barred, shapeless, dwarf. */
const GALAXIES: readonly Rgb[] = [FAINT, OLD, OLD, YOUNG, YOUNG, YOUNG, FAINT];
/** The disc of gas round a hole, as we draw it, and the grey of one that gives no light. */
const [FED, ASLEEP]: readonly Rgb[] = [[255, 184, 128], [184, 181, 203]];
/** The blue that empty places have in the cosmic web. */
const HOLLOW: Rgb = [140, 170, 250];
const MOLTEN: Rgb = [255, 158, 104];
const SCENES: Readonly<Record<SceneId, Rgb>> = {
  solar: [255, 232, 204], neighbours: [227, 197, 138], sky: [204, 219, 255], galaxy: [236, 214, 174], group: YOUNG, web: [188, 184, 236], deep: [240, 184, 158], all: [244, 176, 132],
};

const light = ([r, g, b]: Rgb): number => {
  const [x, y, z] = [r, g, b].map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * x + 0.7152 * y + 0.0722 * z;
};
/** Our lightest panel, `--selected` (#2a2925), as light. */
const PANEL = light([42, 41, 37]);
/** Mixes in white until the colour stands out from every panel by 4.5 to 1, which WCAG asks of words. */
export function legible(rgb: Rgb): Rgb {
  let out = rgb;
  for (let white = 0; white <= 1 && (light(out) + 0.05) / (PANEL + 0.05) < 4.5; white += 0.05) out = rgb.map((c) => Math.round(c + (255 - c) * white)) as unknown as Rgb;
  return out;
}

const ramp = new Uint8Array(4);
const starRgb = (kelvin: number): Rgb => {
  writeStarColour(ramp, 0, kelvin);
  return [ramp[0], ramp[1], ramp[2]];
};
/** `near`: we stand in front of the black hole in its middle. */
export function auraOf(t: Target, u: Universe, near: boolean): Rgb {
  const beside = u.sleeper(t);
  if (beside !== null) return beside.feeds === null ? ASLEEP : FED;
  if (near || (t.kind === "galaxy" && t.key.startsWith("q"))) { // of a quasar we see little else
    const hole = u.hole(t);
    const hot = hole === null ? null : discHeat(hole);
    return hot === null ? FED : legible(starRgb(hot));
  }
  switch (t.kind) {
    case "sun": return starRgb(5772);
    case "body": return WORLDS[t.name] ?? FAINT;
    case "star": return legible(starRgb(u.starNumbers(t.row).kelvin));
    case "far": return legible(starRgb(u.farNumbers(t)?.kelvin ?? 5772));
    case "invented": return legible(starRgb(u.inventedStar(t)?.kelvin ?? 5772));
    case "host": return legible(starRgb(u.systemOf(t)?.numbers.kelvin ?? 5772));
    case "planet": case "world": {
      const system = u.systemOf(t);
      if (system === null) return FAINT;
      const p = system.planets[t.index];
      const { style } = impression(p, warmthOf(system, t.index), system.numbers.kelvin);
      // The land would be grey on both. What one sees first is the sea, and the cracks that glow.
      if (style.look === "sea") return WORLDS.Earth;
      if (style.look === "lava") return MOLTEN;
      if (style.heat[0] > 2200 || (style.heat[2] === 0 && style.heat[0] > 700)) return legible(starRgb(style.heat[0])); // it shines by itself
      return legible(style.colourB.map((c) => Math.round(255 * Math.min(1, c) ** (1 / 2.2))) as unknown as Rgb);
    }
    case "site": {
      const s = u.siteAt(t);
      return s?.stars == null || s.real.kind === "cloud" ? CLOUDS[s?.real.kind === "remnant" ? "remnant" : "hii"] : s.stars.years > 1e9 ? OLD : YOUNG;
    }
    case "nebula": return CLOUDS[u.cloud(t.index)?.kind ?? "hii"];
    case "deep": return t.layer === "globulars" ? OLD : t.layer === "clusters" ? YOUNG : GALAXIES[u.galaxyType(t.index)] ?? FAINT;
    case "galaxy": {
      const g = u.galaxyFacts(t);
      return g === null || g.guessed.kind ? FAINT : GALAXIES[g.kind] ?? FAINT;
    }
    // Seen from home, before anybody has gone there: most stars that we have in other galaxies are hot and blue, and a quasar is the light of its disc.
    case "listed": return (FAR_GALAXIES as readonly string[]).includes(t.list) ? YOUNG : FED;
    case "mark": {
      const row = u.clusterRow(t.index);
      if (row !== null) return row.layer === "globulars" ? OLD : YOUNG;
      const galaxy = u.galaxyRow(t.index);
      return u.isFarthest(t) ? YOUNG : galaxy === null ? OLD : GALAXIES[u.galaxyType(galaxy)] ?? FAINT;
    }
    case "void": return HOLLOW;
    case "field": return SCENES.deep;
    case "own": return SCENES.neighbours;
    case "scene": return SCENES[t.id];
  }
}
export const css = (c: Rgb): string => `rgb(${c[0]} ${c[1]} ${c[2]})`;
