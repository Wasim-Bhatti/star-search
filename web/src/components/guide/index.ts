// Study tier: PLUMBING
//
// The guide, as the page fetches it: in one piece, after the first picture is up. Nothing here is
// needed to see the universe, so nobody waits for it.
import "./guide.css";
import { loadRefs } from "../../lib/guide/cite";
import { fetchSource } from "../../lib/data";
import { SPACE_BASE } from "../../lib/space/universe";
import type { Stories } from "../../lib/space/stories";
import type { World } from "../../lib/guide/subject";
import { loadTales, type Tale } from "../../lib/guide/tales";
import { wondersOf, type Wonder } from "../../lib/guide/wonders";
import { guideSource } from "./state";

export { Atlas } from "./Atlas";
export { CardTabs } from "./CardTabs";
export { Watcher } from "./Watcher";
export { knownThings } from "../../lib/guide/articles";
export { guideSource } from "./state";
export { nextWonder } from "../../lib/guide/wonders";
let tales: readonly Tale[] = [];
/** What the guide needs before it can show: the papers behind the numbers, and the stories of what lies far outside. */
export const ready = async (): Promise<void> => {
  // why the catch: without these stories the wonders are fewer, and all else works.
  const far = loadTales(fetchSource(SPACE_BASE)).then((t) => { tales = t; }, (e: unknown) => console.warn("The far wonders did not load", e));
  await Promise.all([loadRefs(guideSource), far]);
};
export const wonders = (stories: Stories, w: World): readonly Wonder[] => wondersOf(stories, w, tales);
