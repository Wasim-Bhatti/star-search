// Study tier: SUPPORTING
//
// The light of the star we look at, under the picture: its measured curve, a line at the moment that
// the picture shows, and a way to hold it or drag it through.
//
// Approach and trade-offs:
//   The curve and the star are one thing seen twice, so the strip is also the control: drag along it and
//   the stars move to that moment. Under the drawing lies an ordinary range input, so keys and screen
//   readers work with no code of ours. The line follows the engine's clock without React: it moves sixty
//   times a second, and re-rendering for that would be waste.
//   What wakes the star is not here but in life.ts: the strip comes and goes with the card, the star must not.
import { useEffect, useRef } from "react";
import type { Universe } from "../../lib/space/engine";
import { Icon, RoundButton } from "../frame";
import type { Alive } from "./life";
import { lightWords } from "./lightwords";
import "./light.css";

const [WIDE, TALL] = [300, 44];
/** The curve through one repeat, on the same height for every star: the words say how much it is. */
export function curve(light: readonly number[]): string {
  const [low, high] = [Math.min(...light), Math.max(...light)];
  const n = light.length;
  return Array.from({ length: n + 1 }, (_, i) => `${((i / n) * WIDE).toFixed(1)},${(TALL - 3 - ((light[i % n] - low) / (high - low || 1)) * (TALL - 6)).toFixed(1)}`).join(" ");
}

export default function LightStrip({ universe, alive: { life, held, hold } }: { universe: Universe; alive: Alive }) {
  const line = useRef<SVGLineElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let frame = 0;
    const move = () => {
      const at = universe.beat;
      line.current?.setAttribute("transform", `translate(${(at * WIDE).toFixed(1)} 0)`);
      if (input.current !== null) input.current.value = String(Math.round(at * 200));
      frame = requestAnimationFrame(move);
    };
    move();
    return () => cancelAnimationFrame(frame);
  }, [life, universe]);
  const words = lightWords(life);
  return (
    <section className="light" aria-label={life.manner === "round" ? "Its orbit" : "Its light"}>
      <RoundButton label={held ? "Let it run" : "Hold it still"} onClick={() => hold(held ? null : universe.beat)} className="border-0 bg-transparent"><Icon name={held ? "play" : "pause"} /></RoundButton>
      <div className="light__body">
        <p className="light__title">{words.title}</p>
        <div className="light__curve">
          <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" aria-hidden="true">
            <polyline points={curve(life.light)} />
            <line ref={line} y1="0" y2={TALL} />
          </svg>
          <input ref={input} type="range" min="0" max="200" defaultValue="0" aria-label={life.manner === "round" ? "Moment of the round" : "Moment of its light"} onChange={(e) => hold(Math.min(0.999, Number(e.currentTarget.value) / 200))} />
        </div>
        <details>
          <summary>{words.line} <span>What is measured here?</span></summary>
          <p>{words.honest}</p>
        </details>
      </div>
    </section>
  );
}
