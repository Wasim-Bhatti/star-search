// Study tier: PLUMBING
//
// How crowded it is here, as a small picture with a sentence, and the key to the colours of the cosmic web.
// The words are worked out in `crowd.ts`.
import { useState } from "react";
import type { Around, Universe } from "../../lib/space/engine";
import { PillButton } from "../frame";
import { crowdDots, crowdWords } from "./crowd";

/** Twenty places in a square of 24, spread as evenly as a sunflower's seeds. */
const SEATS = Array.from({ length: 20 }, (_, i) => { const [r, a] = [11 * Math.sqrt((i + 0.5) / 20), i * 2.39996]; return [12 + r * Math.cos(a), 12 + r * Math.sin(a)] as const; });
/** Which seats fill first: far apart, so that few dots look lonely and not huddled in the middle. */
const ORDER = [12, 3, 17, 7, 19, 1, 14, 9, 5, 16, 11, 0, 18, 6, 13, 2, 15, 8, 10, 4];

export function Crowd({ around }: { around: Around }) {
  const words = crowdWords(around);
  if (words === null) return null;
  return (
    <span className="crowd">
      <svg viewBox="0 0 24 24" aria-hidden="true" data-known={around.known}>
        {around.known && around.ratio !== null ? ORDER.slice(0, crowdDots(around.ratio)).map((i) => <circle key={i} cx={SEATS[i][0]} cy={SEATS[i][1]} r={1.1} />) : <path d="M2 8l6-6M2 16L16 2M2 22L22 2M8 22L22 8M16 22l6-6" />}
      </svg>
      {words}
    </span>
  );
}

/** The key to the web's colours, with a switch that fills the empty places. */
export function WebKey({ universe }: { universe: Universe }) {
  const [on, setOn] = useState(false);
  return (
    <div className="webkey">
      <ul>
        <li data-of="crowd">Crowded</li><li data-of="usual">As usual</li><li data-of="void">Lonely</li><li data-of="blind">Nobody has looked</li>
      </ul>
      <p className="space__honest">The colours and the glow stand for how many galaxies there are. They are not light.</p>
      <PillButton aria-pressed={on} onClick={() => { universe.showAround(!on); setOn(!on); }}>Show the voids</PillButton>
    </div>
  );
}
