// Study tier: SUPPORTING
//
// The lower half of the card: the story of the thing, where it stands in your own sky, what is
// near it, and where every number comes from.
//
// Approach and trade-offs:
//   Four tabs and not one long card: each answers a different question, and on a phone a long card
//   would hide the picture. The tab stays the same from one thing to the next, so somebody who hops from
//   neighbour to neighbour, or checks one source after another, need not open it again each time.
//   An article is quoted word for word with a link to the very version that was read. We do not
//   shorten or reword it, since then nobody could check it against the original.
import { useEffect, useMemo, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import type { Report, Target } from "../../lib/space/engine";
import type { Stories } from "../../lib/space/stories";
import { foundWords, guidePage, itemOf, knownThings, versionOf, type GuidePage } from "../../lib/guide/articles";
import { asText, bibtex, linkOf, listOf, REFS, type Cited, type Ref } from "../../lib/guide/cite";
import { apartWords, around, type Around } from "../../lib/guide/near";
import { aid, constellation, eveningMonth, nightAt, parseBorders, reach, showing, type Borders } from "../../lib/guide/sky";
import { inSky, keyOf, type World } from "../../lib/guide/subject";
import { nowInDays, whereWords } from "../../lib/guide/tonight";
import { Icon, PillButton } from "../frame";
import { Wonders } from "../space/Wonders";
import { PlacePicker } from "./PlacePicker";
import { citedFor } from "./sources";
import { askPlace, change, guideSource, useGuide } from "./state";

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const TABS = [["story", "Story"], ["sky", "In your sky"], ["near", "Nearby"], ["sources", "Sources"]] as const;

type Props = {
  readonly world: World; readonly target: Target; readonly title: string; readonly go: (t: Target) => void; readonly report: Report;
  readonly stories: Stories; readonly counted: string | null; /** True when you are there, and not only pointing at it. */ readonly here: boolean; readonly onNext: (found: ReadonlySet<string>) => void;
  /** The science panel has its own story of a star, so there only the other three are shown. */ readonly plain?: boolean;
};

/** Runs a question whose answer comes later, and forgets the answer if the question has changed by then. */
function useLater<T>(ask: () => Promise<T>, on: readonly unknown[]): T | null {
  const [got, setGot] = useState<{ on: readonly unknown[]; value: T } | null>(null);
  useEffect(() => {
    let live = true;
    ask().then((value) => { if (live) setGot({ on, value }); }, (e: unknown) => console.warn(e));
    return () => { live = false; };
  }, on);
  return got !== null && got.on.every((x, i) => x === on[i]) ? got.value : null;
}

export function CardTabs(p: Props) {
  const { world: w, target: t } = p;
  const { tab } = useGuide();
  const key = keyOf(t, w);
  const page = useLater(async () => (key === null ? null : guidePage(guideSource, key)), [key]);
  const tabs = p.plain === true ? TABS.slice(1) : TABS;
  const shown = tabs.some(([id]) => id === tab) ? tab : tabs.at(-1)![0];
  if (t.kind === "scene" || t.kind === "own") return null;
  return (
    <Tabs.Root className="guide" value={shown} onValueChange={(v) => change({ tab: v })}>
      <Tabs.List className="guide__tabs" aria-label="More about it">
        {tabs.map(([id, name]) => <Tabs.Trigger key={id} value={id}>{name}</Tabs.Trigger>)}
      </Tabs.List>
      {p.plain === true ? null : <Tabs.Content value="story"><Story {...p} page={page} /></Tabs.Content>}
      <Tabs.Content value="sky"><Sky world={w} target={t} page={page} /></Tabs.Content>
      <Tabs.Content value="near"><Near world={w} target={t} go={p.go} days={p.report.clock.days} /></Tabs.Content>
      <Tabs.Content value="sources"><Sources world={w} target={t} title={p.title} page={page} bare={p.plain === true} /></Tabs.Content>
    </Tabs.Root>
  );
}

function Story({ world: w, target, title, stories, counted, here, onNext, page }: Props & { page: GuidePage | null }) {
  const entry = page?.entry ?? null;
  const article = entry?.article ?? null;
  const known = useLater(async () => (await knownThings(guideSource)).find((k) => k.key === keyOf(target, w)) ?? null, [keyOf(target, w)]);
  const also = known?.also.filter((n) => n !== title) ?? [];
  const found = entry === null ? null : foundWords(entry);
  return (
    <>
      <Wonders key={title} name={title} stories={stories} counted={counted} here={here} onNext={onNext} />
      {also.length > 0 ? <p className="guide__line">Also called {also.slice(0, 4).join(", ")}.</p> : null}
      {found !== null ? <p className="guide__line">{found}</p> : null}
      {article !== null ? (
        <figure className="guide__quote">
          <blockquote cite={versionOf(article)}>{article.says}</blockquote>
          <figcaption><a href={versionOf(article)} target="_blank" rel="noopener noreferrer">Wikipedia, {article.title}</a>, as it was on {DAY.format(new Date(page!.read))}. Licence CC BY-SA 4.0.{/light[- ]year|\bMly\b|parsec/.test(article.says) ? " It may go by other measurements than our map does." : ""}</figcaption>
        </figure>
      ) : null}
      {page !== null && article === null && !stories.has(title) ? <p className="guide__small">We found no encyclopedia article about it. Most things on this map have none.</p> : null}
    </>
  );
}

let borders: Promise<Borders> | null = null;
const loadBorders = (): Promise<Borders> => (borders ??= guideSource.json("borders.json", 100_000).then(parseBorders).catch((e: unknown) => { borders = null; throw e; }));

function Sky({ world: w, target: t, page }: { world: World; target: Target; page: GuidePage | null }) {
  const { spot } = useGuide();
  useEffect(askPlace, []);
  const lines = useLater(loadBorders, []);
  const there = useMemo(() => inSky(t, w), [t, w]);
  const today = nowInDays();
  const tonight = useMemo(() => {
    if (there === null || spot === null) return null;
    const night = nightAt(spot, today);
    if (night === null) return "The night does not get dark there now.";
    const s = showing(there.at, spot, night);
    if (s !== null) return whereWords(s, night, spot.zone);
    const { most } = reach(there.at(night.from), spot.lat);
    return most <= 0 ? "It never rises there." : most < 12 ? "It never climbs clear of the horizon there." : "It is not up in the dark tonight.";
  }, [there, spot, Math.floor(today * 24)]);
  if (there === null) return <p className="guide__line">{t.kind === "sun" ? "You see it every clear day. Never look straight at it, and never through binoculars or a telescope." : "This is where you are standing."}</p>;
  const at = there.at(today);
  const mag = there.mag ?? page?.entry?.mag ?? null;
  return (
    <>
      <p className="guide__line">{lines === null ? "Looking up its constellation…" : <>It stands in the constellation <strong>{constellation(at, lines)}</strong>{there.moves ? " today" : ""}.</>}{there.moves ? "" : ` It is best placed on ${eveningMonth(at.ra)} evenings.`}</p>
      <p className="guide__line">{there.aid ?? (mag === null ? "We have no measurement of how bright it looks." : aid(mag, there.wide))}</p>
      {tonight !== null ? <p className="guide__line"><strong>Tonight:</strong> {tonight}</p> : null}
      <PlacePicker />
    </>
  );
}

function Near({ world: w, target: t, go, days }: { world: World; target: Target; go: (t: Target) => void; days: number }) {
  const day = Math.round(days * 4) / 4; // worlds move: every six hours is often enough for a list
  const found: Around | null | "none" = useLater(async () => (await around(t, w, day)) ?? ("none" as const), [JSON.stringify(t), w, t.kind === "body" ? day : 0]);
  if (found === null) return <p className="guide__line">Measuring…</p>;
  if (found === "none" || found.list.length === 0) return <p className="guide__line">Nothing on our map is near it.</p>;
  return (
    <>
      <h3 className="guide__head">{found.what}</h3>
      <ul className="guide__list">
        {found.list.map((n) => (
          <li key={n.name + n.ly}><button type="button" onClick={() => go(n.target)}><span>{n.name}</span> <span>{n.beside === true ? "beside it" : apartWords(n.ly)}</span> <Icon name="go" /></button></li>
        ))}
      </ul>
      <p className="guide__small">{found.loose ? "Distances out here are less sure than the gaps between neighbours, so take the order with care." : "Counted from here, and not from the Earth."}{found.list.some((n) => n.beside) ? " Where it says \"beside it\", the two are too close together for our distances to tell how far apart." : ""}</p>
    </>
  );
}

/** `bare`: the numbers stand in a table above already, so each reference says instead what it is for. */
function Sources({ world: w, target: t, title, page, bare }: { world: World; target: Target; title: string; page: GuidePage | null; bare: boolean }) {
  const [said, setSaid] = useState("");
  const cited = useLater(() => citedFor(t, w, page?.entry ?? null), [JSON.stringify(t), w, page]);
  useEffect(() => setSaid(""), [title]);
  if (cited === null) return <p className="guide__line">Looking them up…</p>;
  const refs = listOf(cited);
  const copy = (text: string, what: string) => {
    navigator.clipboard.writeText(text).then(() => setSaid(`Copied ${what}.`), () => setSaid("Your browser would not let us copy."));
  };
  const today = DAY.format(new Date());
  const article = page?.entry?.article ?? null;
  return (
    <>
      {bare ? null : <dl className="guide__cited">
        {cited.map((l: Cited) => (
          <div key={l.what}><dt>{l.what}</dt><dd>{l.value}<span>{l.from}{l.refs.length > 0 ? ` ${l.refs.map((id) => `[${refs.indexOf(id) + 1}]`).join("")}` : ""}</span></dd></div>
        ))}
      </dl>}
      <ol className="guide__refs">
        {refs.map((id) => { const r: Ref = REFS[id]; return <li key={id}>{r.authors} ({r.year}). <a href={linkOf(r)} target="_blank" rel="noopener noreferrer">{r.title}</a>. {r.where}.{bare ? ` For: ${cited.filter((l) => l.refs.includes(id)).map((l) => l.what.toLowerCase()).join(", ")}.` : ""}</li>; })}
      </ol>
      {article !== null && itemOf(article) !== null ? <p className="guide__small">The same thing elsewhere: <a href={itemOf(article)!} target="_blank" rel="noopener noreferrer">Wikidata</a>, with its numbers in other catalogues.</p> : null}
      <div className="space__acts">
        <PillButton onClick={() => copy(asText(title, cited, location.href, today), "the numbers and their sources")}>Copy with sources</PillButton>
        {refs.length > 0 ? <PillButton onClick={() => copy(refs.map(bibtex).join("\n\n"), `${refs.length} reference${refs.length === 1 ? "" : "s"} as BibTeX`)}>Copy as BibTeX</PillButton> : null}
      </div>
      <p className="guide__small" role="status">{said}</p>
    </>
  );
}
