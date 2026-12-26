// Study tier: SUPPORTING
//
// Places to visit inside another galaxy: the stars there that have a name and a story.
//
// Approach and trade-offs:
//   A galaxy seen from outside is one thing, and once people had seen it whole there was nothing to do there. This
//   gives it places, each with what it is in plain words first and its name after, since "A star that vanished from sight"
//   invites and "M31-2014-DS1" does not. The list stays while you are at one of its places, so the next is one press
//   away and so is the galaxy as a whole. Three stand on the card and the rest behind a button: the picture must stay in
//   sight on a phone. It shows only what our files hold, so a galaxy without named stars has no list.
import { useEffect, useState } from "react";
import { fetchSource } from "../../lib/data";
import type { FarGalaxy, Target, Universe } from "../../lib/space/engine";
import { FAMOUS, parseNamed, type Named } from "../../lib/space/farnames";
import { SPACE_BASE } from "../../lib/space/universe";
import { FAR_HOMES } from "./facts";
import { placesIn } from "./placelist";

let asked: Promise<readonly Named[]> | null = null;
const names = (): Promise<readonly Named[]> => (asked ??= fetchSource(SPACE_BASE).json(FAMOUS, 100_000).then(parseNamed).catch((e: unknown) => { asked = null; throw e; }));

const FIRST = 3;
type Props = { readonly universe: Universe; readonly home: FarGalaxy; readonly at: Target; readonly go: (t: Target) => void };
export default function Places({ universe, home, at, go }: Props) {
  const [named, setNamed] = useState<readonly Named[]>([]);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let live = true;
    names().then((n) => live && setNamed(n), (e: unknown) => console.warn("the places in this galaxy did not come", e));
    return () => { live = false; };
  }, []);
  const places = placesIn(home, named);
  if (places.length === 0) return null;
  const here = universe.nameOf(at);
  const inside = at.kind === "far";
  // Whoever is at one of them sees the ones after it, so that pressing the first again and again goes through them all.
  const from = places.findIndex((p) => p.name === here) + 1;
  const shown = all ? places : [...places.slice(from), ...places.slice(0, from)].slice(0, FIRST);
  return (
    <section className="space__places" aria-label={`Places to visit in ${FAR_HOMES[home].name}`}>
      <p className="space__worldshead">{inside ? `More places in ${FAR_HOMES[home].name}` : "Places to visit in it"}</p>
      <ul>
        {shown.map((p) => (
          <li key={p.name}>
            <button type="button" aria-current={p.name === here ? "location" : undefined} onClick={() => go(p.target)}><strong>{p.what}</strong><span>{p.name}</span></button>
          </li>
        ))}
      </ul>
      {places.length > FIRST ? <button type="button" className="space__allplaces" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Fewer places" : `All ${places.length} places`}</button> : null}
    </section>
  );
}
