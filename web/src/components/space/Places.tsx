// Study tier: SUPPORTING
//
// Places to visit inside another galaxy: the stars there that have a name and a story, and spots that every galaxy has.
//
// Approach and trade-offs:
//   A galaxy seen from outside is one thing, and once people had seen it whole there was nothing to do there. This
//   gives it places, each with what it is in plain words first and its name after, since "A star that vanished from sight"
//   invites and "M31-2014-DS1" does not. Real places with a story come first (realplaces.ts), then named stars, then stars
//   that blew up. After them stand the spots that follow from the galaxy's
//   measured shape (models/spots.ts), and those say that their star is imagined. The list stays while you are at one of its
//   places, so the next is one press away and so is the galaxy as a whole. Few stand on the card and the rest behind a
//   button: the picture must stay in sight on a phone.
import { useEffect, useMemo, useState } from "react";
import { fetchSource } from "../../lib/data";
import type { Target, Universe } from "../../lib/space/engine";
import { FAMOUS, parseNamed, type Named } from "../../lib/space/farnames";
import { SPACE_BASE } from "../../lib/space/universe";
import { FAR_HOMES } from "./facts";
import { homeOf, placesIn, SIGNS, spotsOf, type Place } from "./placelist";
import { bringReal, honestWords, putUp, realIn, type Real } from "./realplaces";
import { Cite } from "./Wonders";

let asked: Promise<readonly Named[]> | null = null;
const names = (): Promise<readonly Named[]> => (asked ??= fetchSource(SPACE_BASE).json(FAMOUS, 100_000).then(parseNamed).catch((e: unknown) => { asked = null; throw e; }));

const FIRST = 4;
type Props = { readonly universe: Universe; readonly landmarks: readonly { readonly name: string }[]; readonly title: string; readonly at: Target; readonly go: (t: Target) => void; /** Called when a star here turns out to stand at a real place, so that the card takes its name. */ readonly onSigns: () => void };
export default function Places({ universe, landmarks, title, at, go, onSigns }: Props) {
  const own = homeOf(at, title);
  const mark = at.kind === "far" && own !== null ? landmarks.findIndex((m) => FAR_HOMES[own].name === `the ${m.name}`) : -1;
  const round = universe.galaxyRound(mark < 0 ? at : { kind: "mark", index: mark });
  // Beside an imagined star the list is still that of the whole galaxy, its named stars included.
  const home = own ?? (round === null ? null : homeOf(round.whole, universe.nameOf(round.whole)));
  const [named, setNamed] = useState<readonly Named[]>([]);
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (home === null) return;
    let live = true;
    names().then((n) => live && setNamed(n), (e: unknown) => console.warn("the places in this galaxy did not come", e));
    return () => { live = false; };
  }, [home]);
  const model = round?.model ?? null;
  const spots = useMemo(() => (model === null ? [] : spotsOf(model.index, model)), [model]);
  const [lists, setLists] = useState<Awaited<ReturnType<typeof bringReal>> | null>(null);
  useEffect(() => {
    let live = true;
    bringReal().then((l) => live && setLists(l), (e: unknown) => console.warn("the real places in galaxies did not come", e));
    return () => { live = false; };
  }, []);
  const listed = model === null ? "" : (universe.deepNames?.galaxies?.[model.index] ?? "");
  const real = useMemo(() => (model === null || lists === null || listed === "" ? [] : realIn(model, listed, lists)), [model, listed, lists]);
  useEffect(() => { if (putUp(real)) onSigns(); }, [real, onSigns]);
  const stars = home === null ? [] : placesIn(home, named);
  // The star that became Supernova 1987A is on both lists. It is the real thing, so one goes to it and not to an imagined star beside it.
  const star = (p: Real): Place | undefined => stars[named.filter((n) => n.in === home).findIndex((n) => n.also.replace("Supernova", "SN") === p.name)];
  const told = real.filter((p) => p.real.source !== null).map((p) => star(p) ?? p);
  const places: (Place | Real)[] = [...told, ...stars.filter((p) => !told.includes(p)), ...real.filter((p) => p.real.source === null), ...spots];
  if (places.length === 0) return null;
  const inside = at.kind === "far" || at.kind === "invented" || at.kind === "site";
  const code = JSON.stringify(at);
  const sign = SIGNS.get(code)?.name ?? "imagined";
  const isHere = ({ name, target }: Place): boolean => (target.kind === "site" ? JSON.stringify(target) === code : target.kind === "invented" ? JSON.stringify(target) === code && name === sign : at.kind === "far" && name === universe.nameOf(at));
  // Whoever is at one of them sees the ones after it, so that pressing the first again and again goes through them all.
  const from = places.findIndex(isHere) + 1;
  const shown = all ? places : [...places.slice(from), ...places.slice(0, from)].slice(0, FIRST);
  const called = home !== null ? FAR_HOMES[home].name : round === null ? title : universe.nameOf(round.whole);
  const galaxy = home === null && / (Galaxy|Cloud)$/.test(called) ? `the ${called}` : called;
  const here = real.find(isHere);
  const visit = (p: Place) => {
    if ("real" in p && p.target.kind === "invented") SIGNS.set(JSON.stringify(p.target), p);
    go(p.target);
  };
  return (
    <section className="space__places" aria-label={`Places to visit in ${galaxy}`}>
      {here === undefined ? null : (
        <div className="space__fact space__here">
          <p>{here.real.story}</p>
          <div className="space__cite">{here.real.source === null ? <span>From the Asiago list of exploded stars.</span> : <Cite story={here.real.source} quote={here.real.source.quote} />}</div>
          <p className="space__honest">{honestWords(here)}</p>
        </div>
      )}
      <p className="space__worldshead">{inside ? `More places in ${galaxy}` : "Places to visit in it"}</p>
      <ul>
        {shown.map((p) => (
          <li key={p.what + p.name}>
            <button type="button" aria-current={isHere(p) ? "location" : undefined} onClick={() => visit(p)}><strong>{p.what}</strong><span>{p.name}</span></button>
          </li>
        ))}
        {inside && round !== null ? <li><button type="button" onClick={() => go(round.whole)}><strong>The whole galaxy</strong><span>Back out, to see it from outside</span></button></li> : null}
      </ul>
      {places.length > FIRST ? <button type="button" className="space__allplaces" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Fewer places" : `All ${places.length} places`}</button> : null}
    </section>
  );
}
