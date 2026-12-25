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
//   Everything the star needs (the curves, the models, the renderer) is fetched when this first shows.
import { useEffect, useRef, useState } from "react";
import type { Catalogue, Source } from "../../lib/data";
import type { Universe } from "../../lib/space/engine";
import type { Life } from "../../lib/space/living";
import { Icon, RoundButton } from "../frame";
import { lightWords } from "./lightwords";
import "./light.css";

const [WIDE, TALL] = [300, 44];
/** The curve through one repeat, on the same height for every star: the words say how much it is. */
export function curve(light: readonly number[]): string {
  const [low, high] = [Math.min(...light), Math.max(...light)];
  const n = light.length;
  return Array.from({ length: n + 1 }, (_, i) => `${((i / n) * WIDE).toFixed(1)},${(TALL - 3 - ((light[i % n] - low) / (high - low || 1)) * (TALL - 6)).toFixed(1)}`).join(" ");
}

export default function LightStrip({ universe, stars, source, row }: { universe: Universe; stars: Catalogue; source: Source; row: number }) {
  const [life, setLife] = useState<Life | null>(null);
  const [held, setHeld] = useState(false);
  const line = useRef<SVGLineElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let live = true;
    setLife(null);
    import("../../lib/space/living")
      .then(({ bringLife }) => bringLife(stars, source, row, universe.starNumbers(row), universe.starPlace(row)))
      .then((found) => {
        if (!live) return;
        setLife(found);
        setHeld(universe.animate(row, found));
      }, (e: unknown) => console.warn("no light curve for this star", e)); // the star stays as it was
    return () => {
      live = false;
      universe.animate(row, null);
    };
  }, [universe, stars, source, row]);
  useEffect(() => {
    if (life === null) return;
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
  if (life === null) return null;
  const words = lightWords(life);
  const hold = (at: number | null) => {
    universe.holdBeat(at);
    setHeld(at !== null);
  };
  return (
    <section className="light" aria-label="Its light">
      <RoundButton label={held ? "Let it run" : "Hold it still"} onClick={() => hold(held ? null : universe.beat)} className="border-0 bg-transparent"><Icon name={held ? "play" : "pause"} /></RoundButton>
      <div className="light__body">
        <p className="light__title">{words.title}</p>
        <div className="light__curve">
          <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" aria-hidden="true">
            <polyline points={curve(life.light)} />
            <line ref={line} y1="0" y2={TALL} />
          </svg>
          <input ref={input} type="range" min="0" max="200" defaultValue="0" aria-label="Moment of its light" onChange={(e) => hold(Math.min(0.999, Number(e.currentTarget.value) / 200))} />
        </div>
        <details>
          <summary>{words.line} <span>What is measured here?</span></summary>
          <p>{words.honest}</p>
        </details>
      </div>
    </section>
  );
}
