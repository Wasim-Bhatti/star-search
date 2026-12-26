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
import type { Life } from "../../lib/space/living";
import type { Ready } from "./look";

export type Alive = { readonly life: Life; readonly held: boolean; readonly hold: (at: number | null) => void };

/** The life of the star in this row, once it is known; null for a quiet star and for row -1. */
export function useLife(ready: Ready | null, row: number): Alive | null {
  const [now, setNow] = useState<{ readonly row: number; readonly life: Life; readonly held: boolean } | null>(null);
  useEffect(() => {
    if (ready === null || row < 0) return;
    const { universe, stars, source } = ready;
    let live = true;
    import("../../lib/space/living")
      .then(({ bringLife }) => bringLife(stars, source, row, universe.starNumbers(row), universe.starPlace(row)))
      .then((life) => {
        if (live && life !== null) setNow({ row, life, held: universe.animate(row, life) });
      }, (e: unknown) => console.warn("no light curve for this star", e)); // the star stays as it was
    return () => {
      live = false;
      setNow(null);
      universe.animate(row, null);
    };
  }, [ready, row]);
  if (ready === null || now === null || now.row !== row) return null;
  return { life: now.life, held: now.held, hold: (at) => { ready.universe.holdBeat(at); setNow({ ...now, held: at !== null }); } };
}
