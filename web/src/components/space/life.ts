// Study tier: SUPPORTING
//
// Wakes the star we go to: brings its measured light and lets the engine draw it alive, one star or two.
//
// Approach and trade-offs:
//   This belongs to where we are, not to what the card shows. The strip under the picture did it once, but
//   it goes when the card is closed, and in flight. Two stars are seen best from a place of their own, so waking them
//   starts a short flight: that hid the strip, the strip put the stars to sleep, the arrival showed it again,
//   and a double star blinked between one star and two for ever. Now the star wakes on the way there and
//   sleeps when we leave.
import { useEffect, useState } from "react";
import { sameTarget, type Living } from "../../lib/space/engine";
import type { Life } from "../../lib/space/living";
import type { Ready } from "./look";

export type Alive = { readonly life: Life; readonly held: boolean; readonly hold: (at: number | null) => void };

/** The life of this star, once it is known; null for a quiet star and for none. */
export function useLife(ready: Ready | null, star: Living | null): Alive | null {
  const [now, setNow] = useState<{ readonly of: Living; readonly life: Life; readonly held: boolean } | null>(null);
  const code = JSON.stringify(star); // the page makes a new object for the same star with every report
  // Which star of another galaxy it is, and where it stands, comes with files of that galaxy, some time after we set out.
  const gaia = star?.kind === "far" && ready !== null && ready.universe.farNumbers(star) !== null ? (ready.universe.storyOf(star)?.gaia ?? null) : null;
  useEffect(() => {
    const of = JSON.parse(code) as Living | null;
    if (ready === null || of === null || (of.kind === "far" && gaia === null)) return;
    const { universe, stars, source } = ready;
    let live = true;
    import("../../lib/space/living")
      .then(({ bringLife, farLife }) => (of.kind === "far" ? farLife(gaia, universe.placeOf(of)) : bringLife(stars, source, of.row, (row) => universe.starNumbers(row), universe.starPlace(of.row))))
      .then((life) => {
        if (live && life !== null) setNow({ of, life, held: universe.animate(of, life) });
      }, (e: unknown) => console.warn("no light curve for this star", e)); // the star stays as it was
    return () => {
      live = false;
      setNow(null);
      universe.animate(of, null);
    };
  }, [ready, code, gaia]);
  if (ready === null || now === null || star === null || !sameTarget(now.of, star)) return null;
  return { life: now.life, held: now.held, hold: (at) => { ready.universe.holdBeat(at); setNow({ ...now, held: at !== null }); } };
}
