// Study tier: PLUMBING
//
// The guide, as the page fetches it: in one piece, after the first picture is up. Nothing here is
// needed to see the universe, so nobody waits for it.
import "./guide.css";
import { loadRefs } from "../../lib/guide/cite";
import { guideSource } from "./state";

export { Atlas } from "./Atlas";
export { CardTabs } from "./CardTabs";
export { Watcher } from "./Watcher";
export { knownThings } from "../../lib/guide/articles";
export { guideSource } from "./state";
/** What the guide needs before it can show: the papers behind the numbers. */
export const ready = (): Promise<void> => loadRefs(guideSource);
