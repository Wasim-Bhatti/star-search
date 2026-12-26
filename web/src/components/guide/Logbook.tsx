// Study tier: SUPPORTING
//
// The logbook: missions, the field guide of kinds, and the "Which one?" game.
//
// Approach and trade-offs:
//   Three tabs in one panel, so that the row of buttons at the bottom stays short. A mission's hint is
//   folded away: opening it is a choice, and nobody is told the answer who wanted to look for it. In
//   the game both numbers and who measured them come with every answer, right or wrong, since the
//   number is what is worth taking home.
import { useEffect, useMemo, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import type { Target } from "../../lib/space/engine";
import { writeStarColour } from "../../lib/data/derive";
import { linkOf, REFS, type RefId } from "../../lib/guide/cite";
import { findOne, KINDS } from "../../lib/guide/kinds";
import { MISSIONS, type Mission } from "../../lib/guide/missions";
import { nextQuestion, type Question } from "../../lib/guide/quiz";
import type { World } from "../../lib/guide/subject";
import { Icon, PillButton } from "../frame";
import { PANEL_COLUMNS } from "../panel";
import { forgetProgress } from "../space/progress";
import { change, now, useGuide } from "./state";

type Props = { readonly world: World; readonly go: (t: Target) => void; readonly target: Target | null };
export function Logbook(p: Props) {
  const { logbook } = useGuide();
  const [sure, setSure] = useState(false);
  return (
    <>
      <Tabs.Root defaultValue="missions">
        <Tabs.List className="guide__tabs" aria-label="Logbook">
          <Tabs.Trigger value="missions">Missions</Tabs.Trigger>
          <Tabs.Trigger value="kinds">Field guide</Tabs.Trigger>
          <Tabs.Trigger value="quiz">Which one?</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="missions">
          <p>{logbook.missions.size} of {MISSIONS.length} done. It does not matter how you get there.</p>
          <ul className="guide__missions">{MISSIONS.map((m) => <MissionLine key={m.id} mission={m} done={logbook.missions.has(m.id)} />)}</ul>
        </Tabs.Content>
        <Tabs.Content value="kinds"><Kinds {...p} /></Tabs.Content>
        <Tabs.Content value="quiz"><WhichOne {...p} /></Tabs.Content>
      </Tabs.Root>
      <p className="guide__small">Your finds, journeys and missions are kept in this browser only. {sure ? (
        <>Empty it for good? <button type="button" className="guide__plain" onClick={() => { change({ logbook: { missions: new Set(), kinds: new Set(), best: 0 } }); forgetProgress(); setSure(false); }}>Empty it</button> <button type="button" className="guide__plain" autoFocus onClick={() => setSure(false)}>Keep it</button></>
      ) : <button type="button" className="guide__plain" onClick={() => setSure(true)}>Start again</button>}</p>
    </>
  );
}

export function RefLinks({ refs, page }: { refs: readonly RefId[]; page?: Mission["page"] }) {
  const links = [...refs.map((id) => ({ name: `${REFS[id].authors.split(/[,&]/)[0]} ${REFS[id].year}`, url: linkOf(REFS[id]) })), ...(page === undefined ? [] : [page])];
  if (links.length === 0) return null;
  return <p className="guide__small">Source: {links.map((l, i) => <span key={l.url}>{i > 0 ? "; " : ""}<a href={l.url} target="_blank" rel="noopener noreferrer">{l.name}</a></span>)}</p>;
}

function MissionLine({ mission: m, done }: { mission: Mission; done: boolean }) {
  return (
    <li data-done={done}>
      <strong>{m.name}</strong>
      {done ? <span className="guide__done">Done</span> : null}
      <p>{done ? m.learnt : m.ask}</p>
      {done ? <RefLinks refs={m.refs} page={m.page} /> : <details><summary>Hint</summary><p>{m.hint}</p></details>}
    </li>
  );
}

function Kinds({ world, go, target }: Props) {
  const { logbook } = useGuide();
  const groups = [...new Set(KINDS.map((k) => k.group))];
  return (
    <>
      <p>You have been to {logbook.kinds.size} of {KINDS.length} kinds.</p>
      {groups.map((g) => (
        <section key={g} aria-label={g}>
          <h3 className="guide__head">{g}</h3>
          <ul className="guide__missions">
            {KINDS.filter((k) => k.group === g).map((k) => (
              <li key={k.id} data-done={logbook.kinds.has(k.id)}>
                <strong>{k.name}</strong>{logbook.kinds.has(k.id) ? <span className="guide__done">Seen</span> : null}
                <p>{k.what}{k.id === "galaxy heart" ? " Fly to the galaxy, then press \"Go to its black hole\"." : ""}</p>
                <PillButton className="guide__show" aria-label={`Show me: ${k.name}`} onClick={() => { const one = findOne(k.id, world, target, Math.random()); if (one !== null) go(one.target); }}>Show me</PillButton>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function WhichOne(p: Props) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    p.world.stars.loadColumns(PANEL_COLUMNS).then(() => { if (live) setReady(true); }, (e: unknown) => console.warn(e));
    return () => { live = false; };
  }, [p.world]);
  return ready ? <Game {...p} /> : <p>Fetching the measurements…</p>;
}

/** The two side by side, drawn to one scale. A star has the colour its warmth gives it; a planet's colour nobody knows, so it is grey. */
function Disc({ size, kelvin }: { size: number; kelvin?: number }) {
  const rgb = new Uint8Array([150, 150, 150, 255]);
  if (kelvin !== undefined && kelvin > 0) writeStarColour(rgb, 0, kelvin);
  return <svg className="guide__disc" viewBox="-50 -50 100 100" aria-hidden="true"><circle r={Math.max(0.8, 50 * size)} fill={`rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})`} /></svg>;
}

function Game({ world, go }: Props) {
  const { logbook } = useGuide();
  const [question, setQuestion] = useState<Question | null>(() => nextQuestion(world, Math.random));
  const [chosen, setChosen] = useState<number | null>(null);
  const [run, setRun] = useState(0);
  const right = question !== null && chosen === question.answer;
  const winner = useMemo(() => (question === null ? null : question.pair[question.answer]), [question]);
  if (question === null || winner === null) return <p>There is nothing to compare: the measurements have not loaded.</p>;
  const choose = (i: number): void => {
    if (chosen !== null) return;
    setChosen(i);
    const next = i === question.answer ? run + 1 : 0;
    setRun(next);
    const { logbook: l } = now();
    if (next > l.best) change({ logbook: { ...l, best: next } });
  };
  return (
    <div className="guide__quiz">
      <h3>{question.topic.ask}</h3>
      <div className="guide__pair" role="group" aria-label={question.topic.ask}>
        {question.pair.map((s, i) => (
          <button key={s.name} type="button" aria-pressed={chosen === i} data-answer={chosen === null ? undefined : i === question.answer ? "right" : "other"} aria-disabled={chosen !== null} onClick={() => choose(i)}>
            {chosen !== null && question.topic.width === true ? <Disc size={s.value / winner.value} kelvin={s.kelvin} /> : null}
            <strong>{s.name}</strong>
            {chosen === null ? null : <span>{question.topic.show(s.value)}</span>}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {chosen === null ? <p>Both are known well enough to tell.</p> : (
          <>
            <p><strong>{right ? "Right." : `No, it is ${winner.name}.`}</strong> {question.topic.why}</p>
            <RefLinks refs={[...new Set(question.pair.flatMap((s) => s.refs))]} />
          </>
        )}
      </div>
      {chosen === null ? null : (
        <div className="space__acts">
          <PillButton className="pill--go" onClick={() => { setQuestion(nextQuestion(world, Math.random, question)); setChosen(null); }}>Next one</PillButton>
          <PillButton onClick={() => go(winner.target)}>Fly to {winner.name} <Icon name="go" /></PillButton>
        </div>
      )}
      <p className="guide__small">{run} in a row. Your best is {logbook.best}.</p>
    </div>
  );
}
