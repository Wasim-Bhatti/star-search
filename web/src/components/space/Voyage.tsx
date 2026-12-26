// Study tier: SUPPORTING
//
// A journey while you are on it: its title, its stops one by one, and its end. The rest of the page
// steps back until it is over.
//
// Approach and trade-offs:
//   A story and a control panel cannot both have your attention, so on a journey there is only the
//   picture, one thought in large letters and the way on. The sentences come up one after another, at
//   about the speed one reads them, and all at once where motion is not wanted; a screen reader gets
//   them whole. The stops are the stars of a small constellation that is drawn as you go: it says
//   how far there is to go without a number, and at the end it is a thing you made, which the
//   Atlas keeps. The title and the end are steps of their own, because a story needs both.
import { useEffect, useRef } from "react";
import { Icon, PillButton, RoundButton } from "../frame";
import { css } from "./aura";
import type { Journey } from "./journeys";

/** The stops as a constellation: lit up to `done`, with a line between each two that are lit. */
export function Chart({ journey, done, at }: { journey: Journey; done: number; at?: number }) {
  const { shape } = journey;
  return (
    <svg className="chart" viewBox="-4 -4 108 48" aria-hidden="true" style={{ "--aura": css(journey.aura) } as React.CSSProperties}>
      {shape.slice(1).map(([x, y], i) => <path key={i} data-lit={i + 1 < done} d={`M${shape[i][0]} ${shape[i][1]}L${x} ${y}`} pathLength={1} />)}
      {shape.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === at ? 2.6 : i < done ? 1.9 : 1.1} data-lit={i < done} data-here={i === at} />)}
    </svg>
  );
}

/** `at`: -1 for the title, then the stops from 0, and one past the last for the end. */
type Props = { readonly journey: Journey; readonly at: number; readonly flying: boolean; readonly onStep: (at: number) => void; readonly sound: boolean; readonly onSound: () => void; readonly onLeave: () => void; readonly onOthers: () => void };
export function Voyage({ journey, at, flying, sound, onSound, onStep, onLeave, onOthers }: Props) {
  const { stops } = journey;
  const next = useRef<HTMLButtonElement>(null);
  const over = at >= stops.length;
  // The way on is ready under the Enter key and the space bar at each step.
  useEffect(() => { next.current?.focus({ preventScroll: true }); }, [at === -1, over]);
  const words = (at < 0 ? journey.line : over ? journey.end : stops[at].say).split(/(?<=[.?!]) /);
  return (
    <section className="voyage" aria-label={journey.name} data-part={at < 0 ? "title" : over ? "end" : "stop"} style={{ "--aura": css(journey.aura) } as React.CSSProperties}>
      <div className="voyage__top">
        <RoundButton label="Sound" aria-pressed={sound} onClick={onSound}><Icon name={sound ? "sound" : "mute"} /></RoundButton>
        <RoundButton label="Leave this journey" onClick={onLeave}><Icon name="close" /></RoundButton>
      </div>
      <Chart journey={journey} done={at < 0 ? 0 : Math.min(at + 1, stops.length)} at={at} />
      {at < 0 || over ? <h2>{journey.name}</h2> : null}
      <div aria-live="polite"><p className="voyage__say" key={at}>{words.map((w, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{w} </span>)}</p></div>
      <div className="voyage__acts">
        {at > 0 && !over ? <RoundButton label="Back" onClick={() => onStep(at - 1)}><Icon name="back" /></RoundButton> : null}
        {at < 0 || over ? null : <p className="voyage__count">{flying ? "On the way to stop" : "Stop"} {at + 1} of {stops.length}</p>}
        {over ? (
          <>
            <button ref={next} type="button" className="pill pill--go" onClick={onLeave}>Explore from here</button>
            <PillButton onClick={onOthers}>Another journey</PillButton>
          </>
        ) : <button ref={next} type="button" className="pill pill--go" onClick={() => onStep(at + 1)}>{at < 0 ? "Set off" : at + 1 === stops.length ? "Finish" : "Next"} <Icon name="go" /></button>}
      </div>
    </section>
  );
}
