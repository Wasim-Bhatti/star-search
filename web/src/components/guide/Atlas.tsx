// Study tier: SUPPORTING
//
// The Atlas: one place for all there is to do. The wonders you have found, drawn as a constellation of
// your own; the journeys; what is happening in the sky; and the logbook.
//
// Approach and trade-offs:
//   The chart runs from home at the left to the edge at the right, and each step is ten times
//   farther, so it is a true map of distance with everything on it. A line joins your finds in the
//   order you made them, which makes every visitor's chart different. What you have not found is a
//   faint dot and a riddle, never a lock: pressing a riddle flies there. One chapter is open at a time, since
//   a list of seventy is a chore to anybody and a list of ten is not.
import { useEffect, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import type { Target } from "../../lib/space/engine";
import type { World } from "../../lib/guide/subject";
import { CHAPTERS, outward, type Wonder } from "../../lib/guide/wonders";
import { formatLy } from "../../lib/render";
import { Icon } from "../frame";
import { auraOf, css } from "../space/aura";
import { JOURNEYS, type Journey } from "../space/journeys";
import { useProgress } from "../space/progress";
import { spell } from "../space/readings";
import { Chart } from "../space/Voyage";
import { Happening } from "./Happening";
import { Logbook } from "./Logbook";
import { askPlace } from "./state";

type Props = {
  readonly world: World; readonly wonders: readonly Wonder[]; readonly go: (t: Target, heart?: boolean) => void; readonly target: Target | null; readonly tab: string; readonly onTab: (tab: string) => void;
  readonly onJourney: (journey: Journey, at: number) => void; readonly setTime: (days: number) => void;
};
const TABS = [["wonders", "Wonders"], ["journeys", "Journeys"], ["now", "Happening now"], ["logbook", "Logbook"]] as const;

export function Atlas(p: Props) {
  useEffect(askPlace, []);
  return (
    <>
      <h2>Atlas</h2>
      <Tabs.Root value={p.tab} onValueChange={p.onTab}>
        <Tabs.List className="guide__tabs atlas__tabs" aria-label="Atlas">{TABS.map(([id, name]) => <Tabs.Trigger key={id} value={id}>{name}</Tabs.Trigger>)}</Tabs.List>
        <Tabs.Content value="wonders" tabIndex={-1}><Finds {...p} /></Tabs.Content>
        <Tabs.Content value="journeys" tabIndex={-1}><Journeys onJourney={p.onJourney} /></Tabs.Content>
        <Tabs.Content value="now" tabIndex={-1}><Happening world={p.world} go={p.go} setTime={p.setTime} /></Tabs.Content>
        <Tabs.Content value="logbook" tabIndex={-1}><Logbook world={p.world} go={p.go} target={p.target} /></Tabs.Content>
      </Tabs.Root>
    </>
  );
}

/** Marks along the chart, by their distance in light years. The narrowest screens show every second one. */
const MARKS = [["Home", 0], ["The Sun", 1.58e-5], ["Nearest star", 4.2], ["Middle of the Milky Way", 26_000], ["Andromeda", 2.5e6], ["The edge", 4.7e10]] as const;
/** Spreads the dots over the height so that neighbours do not touch: each stands 0.618 of it further on than the last. */
const height = (i: number): number => 12 + 72 * ((i * 0.618) % 1);

/** How many wonders still to find a chapter shows at first. */
const RIDDLES = 8;

function Finds({ world, wonders, go }: Props) {
  const { found, farLy } = useProgress();
  const [whole, setWhole] = useState<ReadonlySet<string>>(new Set());
  if (wonders.length === 0) return <p>Fetching the stories…</p>;
  const has = new Set(found);
  const seat = new Map(wonders.map((x, i) => [x.name, [100 * outward(x.ly), height(i)] as const]));
  const colour = (x: Wonder): string => css(auraOf(x.target, world.universe, x.heart));
  const mine = found.flatMap((n) => seat.get(n) ?? []);
  const line = Array.from({ length: mine.length / 2 }, (_, i) => `${mine[2 * i]},${mine[2 * i + 1]}`).join(" ");
  const count = wonders.filter((x) => has.has(x.name)).length;
  const open = CHAPTERS.find((c) => wonders.some((x) => x.chapter === c.id && !has.has(x.name)))?.id;
  return (
    <>
      <p className="atlas__lead">{count === 0 ? "This chart is dark. Everything you find lights up on it, and a line joins your finds into a constellation of your own." : <><strong>{count} of {wonders.length} found.</strong>{farLy > 0.1 ? ` The farthest you have been from home is ${formatLy(Number(farLy.toPrecision(2)))} light years.` : ""}</>}</p>
      <div className="finds" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points={line} /></svg>
        {wonders.map((x) => { const [left, top] = seat.get(x.name)!; return <i key={x.name} data-lit={has.has(x.name)} title={has.has(x.name) ? x.name : undefined} style={{ left: `${left}%`, top: `${top}%`, "--aura": colour(x) } as React.CSSProperties} />; })}
        {MARKS.map(([name, ly]) => <span key={name} style={{ left: `${100 * outward(ly)}%` }}>{name}</span>)}
      </div>
      {CHAPTERS.map((c) => {
        const list = wonders.filter((x) => x.chapter === c.id);
        const got = list.filter((x) => has.has(x.name)).length;
        // why: a hundred riddles at once are a wall. The great black holes and the nearest few to find come first, and the rest for who asks.
        const next = new Set(list.filter((x) => !has.has(x.name)).sort((a, b) => Number(b.heart) - Number(a.heart)).slice(0, RIDDLES));
        const shown = whole.has(c.id) ? list : list.filter((x) => has.has(x.name) || next.has(x));
        return (
          <details key={c.id} name="chapter" className="chapter" open={c.id === open}>
            <summary><strong>{c.name}</strong><span>{c.line}</span><em>{got} of {list.length}</em></summary>
            <ul>
              {shown.map((x) => (
                <li key={x.name} data-found={has.has(x.name)} style={{ "--aura": colour(x) } as React.CSSProperties}>
                  <button type="button" onClick={() => go(x.target, x.heart)}>
                    {has.has(x.name) ? <><strong>{x.name}</strong><span>{x.chapter === "worlds" ? `light takes ${spell(x.ly)}` : `${formatLy(Number(x.ly.toPrecision(2)))} light years`}</span></>
                      : <><q>{x.riddle}</q><span>Show me <Icon name="go" /></span></>}
                  </button>
                </li>
              ))}
            </ul>
            {list.length - got > RIDDLES ? <button type="button" className="chapter__more" aria-expanded={whole.has(c.id)} onClick={() => setWhole(whole.has(c.id) ? new Set([...whole].filter((x) => x !== c.id)) : new Set([...whole, c.id]))}>{whole.has(c.id) ? "Show fewer" : `Show ${list.length - shown.length} more to find`}</button> : null}
          </details>
        );
      })}
    </>
  );
}

function Journeys({ onJourney }: { onJourney: Props["onJourney"] }) {
  const { trips } = useProgress();
  return (
    <ul className="journeys">
      {JOURNEYS.map((j) => {
        const seen = trips[j.id] ?? 0;
        const whole = seen > j.stops.length;
        const part = seen > 0 && !whole;
        return (
          <li key={j.id}>
            <button type="button" onClick={() => onJourney(j, part ? seen - 1 : -1)}>
              <Chart journey={j} done={Math.min(seen, j.stops.length)} />
              <strong>{j.name}</strong>
              <span>{j.line}</span>
              <em>{whole ? "Finished. Go again" : part ? `Go on from stop ${seen} of ${j.stops.length}` : `${j.stops.length} stops`}</em>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
