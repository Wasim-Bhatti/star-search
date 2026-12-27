// Study tier: SUPPORTING
//
// The card: the name of what you are looking at, one sentence, its numbers, one surprise, and what you
// can do there. Everything else waits behind "More about it".
//
// Approach and trade-offs:
//   One card once held all we know, and people met a wall of text beside the picture. Now the first
//   look can be read in one breath, and each further step is a choice. While you fly, only the name
//   is there, so that the thing itself makes the entrance. At most two actions stand on the card, picked
//   by what is special here; the rest are behind "More" with the story, the sky, the
//   neighbours and the sources.
import { WebKey } from "./Crowd";
import { lazy, Suspense, useReducer, useState } from "react";
import { formatLy } from "../../lib/render";
import { length } from "../../lib/space/frame";
import { sameTarget, type Report, type Target } from "../../lib/space/engine";
import type { Stories } from "../../lib/space/stories";
import { ours } from "../../lib/guide/progress";
import { Icon, PillButton, RoundButton } from "../frame";
import type { Card as Words, insideCard } from "./facts";
import type { Alive } from "./life";
import type { Ready } from "./look";
import type { Opened } from "./OwnTable";
import { homeOf, SIGNS } from "./placelist";
import { useProgress } from "./progress";
import { Readings } from "./Readings";
import type { Reading } from "./readings";
import { Wonders } from "./Wonders";

const LightStrip = lazy(() => import("./LightStrip"));
const Places = lazy(() => import("./Places"));

type Props = {
  readonly ready: Ready; readonly report: Report; /** What the card is about: what is picked, or else what we look at. */ readonly shown: Target; readonly card: Words;
  readonly layers: ReturnType<typeof insideCard> | null; readonly alive: Alive | null; readonly list: readonly Reading[]; readonly stories: Stories; readonly wonders: ReadonlySet<string>; readonly counted: string | null; readonly own: Opened | null;
  readonly science: boolean; readonly onScience: () => void; readonly go: (t: Target) => void; readonly onClose: () => void;
  readonly more: boolean; readonly onMore: (more: boolean) => void; /** The tabs of the guide, once it has come. */ readonly children: React.ReactNode;
};

export function Card({ ready, report, shown, card, layers, alive, list, stories, wonders, counted, own, science, onScience, go, onClose, more, onMore, children }: Props) {
  const u = ready.universe;
  const { target, picked } = report;
  const [cloudy, setCloudy] = useState(u.cloudy);
  const [ultra, setUltra] = useState(u.ultra);
  const { found } = useProgress();
  const [, again] = useReducer((n: number) => n + 1, 0);
  const sign = SIGNS.get(JSON.stringify(shown)); // The star is imagined, and the place that it stands at is real: the size and heat of the star would read as those of the place.
  const near = report.heart === "near" && picked === null;
  const among = report.heart === "among" && picked === null;
  const starRow = shown.kind === "star" || shown.kind === "planet" ? shown.row : -1;
  const ownRow = shown.kind === "own" && own?.placed ? { row: own.placed.row[shown.index], table: own.table } : null;
  const standable = picked === null && !report.inside && (target.kind === "sun" || target.kind === "star" || target.kind === "planet" || target.kind === "body" || target.kind === "far" || target.kind === "host" || target.kind === "world");
  const opens = picked === null && !report.standing && u.interior(target) !== null;
  const settled = picked === null && layers === null;
  const travelling = report.flying && picked === null;
  const placed = settled && !near && !among && !report.standing && (homeOf(target, card.title) !== null || u.galaxyRound(target) !== null);
  // A quasar and a star of another galaxy bring their story with them, as the first of their lines. It is too good to wait behind "More".
  const told = wonders.has(card.title) && !stories.has(card.title) ? (card.lines[0] ?? null) : null;
  const nth = ours(found, wonders).indexOf(card.title);

  const acts = [
    picked !== null ? <PillButton key="go" className="pill--go" onClick={() => go(picked)}>Fly there <Icon name="go" /></PillButton> : null,
    near || among ? <PillButton key="out" onClick={() => go(target)}>Back out</PillButton> : null,
    (report.heart === "there" || among) && settled ? <PillButton key="heart" onClick={() => u.toHeart()}><Icon name="inside" /> Go to its black hole</PillButton> : null,
    opens ? <PillButton key="inside" aria-pressed={report.inside} onClick={() => u.lookInside(!report.inside)}><Icon name="inside" /> {report.inside ? "Close it" : "Look inside"}</PillButton> : null,
    standable ? <PillButton key="stand" aria-pressed={report.standing} onClick={() => u.stand(!report.standing)}><Icon name="eye" /> {report.standing ? "Step back" : "See the sky from here"}</PillButton> : null,
  ].filter((a) => a !== null);
  const extra = [
    ...acts.slice(2),
    target.kind === "body" && target.name === "Earth" && settled ? <PillButton key="clouds" aria-pressed={cloudy} onClick={() => { u.cloudy = !cloudy; setCloudy(!cloudy); u.wake(); }}><Icon name="cloud" /> Clouds</PillButton> : null,
    target.kind === "sun" && settled && !report.standing ? <PillButton key="ultra" aria-pressed={ultra} onClick={() => { u.ultra = !ultra; setUltra(!ultra); u.wake(); }}><Icon name="solar" /> Ultraviolet</PillButton> : null,
    starRow >= 0 && !science ? <PillButton key="science" onClick={onScience}>All its numbers</PillButton> : null,
  ].filter((a) => a !== null);
  const honest = (layers ?? card).honest;
  const folds = card.lines.length > 0 || honest !== "" || extra.length > 0;

  return (
    <section className={`space__card${more ? " is-open" : ""}`} aria-live="polite" data-flying={travelling || undefined}>
      <RoundButton className="space__shut" label="Close" onClick={onClose}><Icon name="close" /></RoundButton>
      {report.choices.length > 1 && picked !== null ? (
        <div className="space__which" role="group" aria-label="Which one did you mean?">
          {report.choices.map((t) => <button key={JSON.stringify(t)} type="button" aria-pressed={sameTarget(t, picked)} onClick={() => u.pick(t, report.choices)}>{u.nameOf(t) || "A galaxy"}{t.kind === "galaxy" ? `, ${formatLy(Number(length(u.placeOf(t)).toPrecision(2)))} light years` : ""}</button>)}
        </div>
      ) : null}
      <h2>{layers?.title ?? sign?.name ?? card.title}</h2>
      <p className="space__what">{layers?.what ?? sign?.what ?? card.what}</p>
      {travelling ? null : (
        <div className="space__rest">
          {layers !== null ? (
            <ol className="space__layers">{layers.layers.map((l) => <li key={l.name}><strong>{l.name}</strong> {l.what}{science ? <span>{l.span}</span> : null}</li>)}</ol>
          ) : ownRow !== null ? (
            <dl className="space__cells">{ownRow.table.columns.slice(0, 40).map((c, i) => <div key={i}><dt>{c.name}{c.unit !== "" ? ` (${c.unit})` : ""}</dt><dd>{c.text?.[ownRow.row] ?? c.numbers?.[ownRow.row]?.toString() ?? ""}</dd></div>)}</dl>
          ) : report.standing && picked === null ? null : <Readings list={sign === undefined ? list : list.filter((r) => r.draw.kind === "line" && !r.draw.heat)} />}
          {settled ? <PlanetButtons ready={ready} current={target} go={go} /> : null}
          {layers === null && !report.standing ? <Wonders key={card.title} name={card.title} stories={stories} counted={counted} told={told} nth={nth} all={wonders.size} /> : null}
          {placed ? <Suspense fallback={null}><Places universe={u} landmarks={ready.space.index.landmarks} title={card.title} at={target} go={go} onSigns={again} /></Suspense> : null}
          {settled && alive !== null ? <Suspense fallback={null}><LightStrip universe={u} alive={alive} /></Suspense> : null}
          {report.standing && picked === null ? <p className="space__honest">Each star is where you would see it from here, and as bright. The band of light behind them is made stronger than your eyes could see it.</p> : null}
          {settled && target.kind === "scene" && target.id === "web" ? <WebKey universe={u} /> : null}
          {acts.length > 0 || folds ? (
            <div className="space__acts">
              {acts.slice(0, 2)}
              {folds ? <PillButton aria-expanded={more} onClick={() => onMore(!more)}>{more ? "Less" : "More about it"}</PillButton> : null}
            </div>
          ) : null}
          {more ? (
            <div className="space__deep">
              {extra.length > 0 ? <div className="space__acts">{extra}</div> : null}
              {sign === undefined ? null : <p className="space__worldshead">The imagined star in front of you</p>}
              {layers === null && card.lines.length > 0 ? <ul>{card.lines.filter((l) => l !== told).map((l) => <li key={l}>{l}</li>)}</ul> : null}
              {children}
              {honest !== "" && !report.standing ? <p className="space__honest">{honest}</p> : null}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

function PlanetButtons({ ready, current, go }: { ready: Ready; current: Target; go: (t: Target) => void }) {
  if (current.kind !== "star" && current.kind !== "planet" && current.kind !== "host" && current.kind !== "world") return null;
  const planets = ready.universe.systemOf(current)?.planets ?? [];
  if (planets.length === 0) return null;
  const ours = current.kind === "star" || current.kind === "planet";
  const star: Target = ours ? { kind: "star", row: current.row } : { kind: "host", index: current.kind === "host" ? current.index : current.host };
  const world = (index: number): Target => (star.kind === "star" ? { kind: "planet", row: star.row, index } : { kind: "world", host: (star as { index: number }).index, index });
  return (
    <>
      <p className="space__worldshead">{planets.length === 1 ? "One known planet goes round this star" : `${planets.length} known planets go round this star`}</p>
      <div className="space__worlds" role="group" aria-label="Its planets">
        <button type="button" aria-pressed={sameTarget(current, star)} onClick={() => go(star)}>Star</button>
        {planets.map((p, index) => (
          <button key={p.name} type="button" aria-pressed={sameTarget(current, world(index))} onClick={() => go(world(index))}>{p.name.split(" ").at(-1)}</button>
        ))}
      </div>
    </>
  );
}
