// Study tier: SUPPORTING
//
// The depth rail's scale: eight places from home to the edge, evenly spaced, though each is hundreds
// or thousands of times farther than the one before.
//
// Approach and trade-offs:
//   The mark goes by how far you are from the Sun and not by how wide the view is, since "how far from
//   home am I?" is the question a traveller asks. Between two places it moves by the logarithm of
//   the distance, so ten times farther is the same step anywhere between them.
import { SCENES3, type SceneId, type Target } from "../../lib/space/engine";
import { LY_PER_AU } from "../../lib/space/planets";

export type Depth = { readonly name: string; readonly icon: "home" | SceneId; readonly to: Target; readonly ly: number };
const scene = (id: SceneId, name: string): Depth => ({ name, icon: id, to: { kind: "scene", id }, ly: SCENES3[id].dist });
export const DEPTHS: readonly Depth[] = [
  { name: "Earth", icon: "home", to: { kind: "body", name: "Earth" }, ly: LY_PER_AU },
  scene("solar", "Planets"), scene("neighbours", "Near stars"), scene("sky", "Stars"), scene("galaxy", "Milky Way"), scene("group", "Galaxies"), scene("web", "Cosmic web"), scene("all", "Everything"),
];
/** Where a distance from the Sun falls on the rail: 0 at the Earth, 7 at everything. */
export function along(ly: number): number {
  const last = DEPTHS.length - 1;
  if (!(ly > DEPTHS[0].ly)) return 0;
  if (ly >= DEPTHS[last].ly) return last;
  const i = DEPTHS.findIndex((d) => d.ly > ly) - 1;
  return i + Math.log(ly / DEPTHS[i].ly) / Math.log(DEPTHS[i + 1].ly / DEPTHS[i].ly);
}
