// Study tier: PLUMBING
//
// The list for tonight: what stands in the sky over your own place this coming night, when, and what you
// need to see it. Each line flies there. The sums are in `lib/guide/tonight.ts`.
import { useEffect, useMemo } from "react";
import type { Target } from "../../lib/space/engine";
import type { World } from "../../lib/guide/subject";
import { clockAt, nowInDays, tonight, whereWords, type Seen } from "../../lib/guide/tonight";
import { Icon } from "../frame";
import { PlacePicker } from "./PlacePicker";
import { askPlace, useGuide } from "./state";

const DATE = (zone: string): Intl.DateTimeFormat => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: zone });

export function Tonight({ world, go }: { world: World; go: (t: Target) => void }) {
  const { spot } = useGuide();
  useEffect(askPlace, []);
  const list = useMemo(() => (spot === null ? null : tonight(world, spot, nowInDays())), [world, spot]);
  if (spot === null) return <><h3>Tonight, over your head</h3><p>Working out your sky…</p></>;
  return (
    <>
      <h3>Tonight, over your head</h3>
      {list === null ? <p>The night does not get dark there now. Try another place.</p> : (
        <p>{DATE(spot.zone).format((list.night.from + 10_957.5) * 86_400_000)}. Dark from {clockAt(list.night.from, spot.zone)} to {clockAt(list.night.to, spot.zone)}.</p>
      )}
      <PlacePicker />
      {list === null ? null : (
        <>
          <Group name="Worlds" list={list.worlds} go={go} say={(s) => whereWords(s.show, list.night, spot.zone)} none="No planet stands clear of the horizon while it is dark." />
          <Group name="Farther away" list={list.far} go={go} say={(s) => whereWords(s.show, list.night, spot.zone)} none="None of the famous clusters and galaxies is up." />
          <Group name="Bright stars" list={list.stars} go={go} say={(s) => whereWords(s.show, list.night, spot.zone)} none="None of the brightest stars is up." />
        </>
      )}
      <p className="guide__small">Times are good to about ten minutes, and hills, houses and clouds are not in the sums.</p>
    </>
  );
}

function Group({ name, list, go, say, none }: { name: string; list: readonly Seen[]; go: (t: Target) => void; say: (s: Seen) => string; none: string }) {
  return (
    <section aria-label={name}>
      <h4 className="guide__head">{name}</h4>
      {list.length === 0 ? <p>{none}</p> : (
        <ul className="guide__list">
          {list.map((s) => (
            <li key={s.name}><button type="button" onClick={() => go(s.target)}>
              <span>{s.name}{s.note !== "" ? <small>{s.note}</small> : null}</span> <Icon name="go" />
              <em>{say(s)} {s.aid}</em>
            </button></li>
          ))}
        </ul>
      )}
    </section>
  );
}
