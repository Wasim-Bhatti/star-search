// Study tier: PLUMBING
//
// "Happening now": the eclipses and showers of shooting stars that come next, and what stands in the
// sky over your own place tonight. The sums and the tables are in `lib/guide/events.ts` and `tonight.ts`.
import { useMemo, useState } from "react";
import type { Target } from "../../lib/space/engine";
import { coming, eclipseWords, showerWords, untilWords, type Coming } from "../../lib/guide/events";
import { above, worldInSky } from "../../lib/guide/sky";
import type { World } from "../../lib/guide/subject";
import { nowInDays } from "../../lib/guide/tonight";
import { PillButton } from "../frame";
import { dateOf } from "../space/Timeline";
import { useGuide } from "./state";
import { Tonight } from "./Tonight";

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const FIRST = 4;
/** The clock is set this long before the deepest moment: half an hour, so that one sees it begin. */
const EARLY = 1 / 48;

export function Happening({ world, go, setTime }: { world: World; go: (t: Target) => void; setTime: (days: number) => void }) {
  const { spot } = useGuide();
  const [all, setAll] = useState(false);
  const now = nowInDays();
  const list = useMemo(() => coming(now, 26), [Math.floor(now)]);
  const say = ({ what, at }: Coming): string => {
    if (what.kind === "shower") return showerWords(what, at, spot);
    const up = what.of === "Moon" && spot !== null ? (above(worldInSky("Moon", at), spot, at).high > 5 ? ` The Moon is up over ${spot.label} then.` : ` The Moon is down over ${spot.label} then.`) : "";
    return `${eclipseWords(what).say} It can be seen from ${what.where}.${up}`;
  };
  return (
    <>
      <section aria-label="Coming up">
        <ul className="events">
          {(all ? list : list.slice(0, FIRST)).map((c) => (
            <li key={`${c.what.kind}${c.at}`}>
              <p className="events__when"><strong>{untilWords(c.at - now)}</strong> {DAY.format(dateOf(c.at))}</p>
              <h3>{c.what.kind === "shower" ? `The ${c.what.name}` : eclipseWords(c.what).name}</h3>
              <p>{say(c)}</p>
              {c.what.kind === "eclipse" ? <PillButton onClick={() => setTime(c.at - EARLY)}>Watch it from space</PillButton> : null}
            </li>
          ))}
        </ul>
        {list.length > FIRST ? <button type="button" className="guide__plain" onClick={() => setAll(!all)}>{all ? "Show only the next few" : `Show all ${list.length} of the next two years`}</button> : null}
        <p className="guide__small">Sources: <a href="https://eclipse.gsfc.nasa.gov/eclipse.html" target="_blank" rel="noopener noreferrer">NASA's eclipse predictions</a> by Fred Espenak; <a href="https://www.imo.net/files/meteor-shower/cal2026.pdf" target="_blank" rel="noopener noreferrer">the International Meteor Organization's calendar</a>, with each day worked out from the Earth's place on its orbit.</p>
      </section>
      <section id="tonight" aria-label="Tonight"><Tonight world={world} go={go} /></section>
    </>
  );
}
