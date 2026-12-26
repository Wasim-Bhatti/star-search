// Study tier: PLUMBING
//
// The row of two or three numbers on a card, each under a small drawing to scale and over a word on how
// sure it is. What they are is decided in `readings.ts`.
import type { Reading, Sure } from "./readings";

const SIGN: Record<Sure, string> = { measured: "●", "worked out": "◐", "measured roughly": "◐", guessed: "○" };
const [WIDE, TALL, MOST] = [72, 40, 19];

function Drawn({ draw }: { draw: Reading["draw"] }) {
  if (draw.kind === "line") return (
    <svg viewBox={`0 0 ${WIDE} ${TALL}`} aria-hidden="true" data-heat={draw.heat}>
      {draw.heat ? <defs><linearGradient id="heat"><stop offset="0" stopColor="#5d6b8a" /><stop offset="0.32" stopColor="#8a8079" /><stop offset="0.62" stopColor="#ffb46b" /><stop offset="0.76" stopColor="#ffedde" /><stop offset="1" stopColor="#a8c5ff" /></linearGradient></defs> : null}
      <path className="reads__line" d={`M2 30.01H${WIDE - 2}V30`} stroke={draw.heat ? "url(#heat)" : undefined} />
      {[0, 0.25, 0.5, 0.75, 1].map((x) => <path key={x} className="reads__tick" d={`M${2 + x * (WIDE - 4)} 27v6`} />)}
      <circle className="reads__it" cx={2 + draw.at * (WIDE - 4)} cy="30" r="4" />
    </svg>
  );
  // Both to one scale, side by side on one ground; the smaller is never less than a speck, or it could not be seen.
  const scale = MOST / Math.max(draw.it, draw.than);
  const [it, than] = [Math.max(0.7, draw.it * scale), Math.max(0.7, draw.than * scale)];
  const left = (WIDE - 2 * (it + than) - 5) / 2;
  return (
    <svg viewBox={`0 0 ${WIDE} ${TALL}`} aria-hidden="true">
      <circle className="reads__it" cx={left + it} cy={TALL - 1 - it} r={it} />
      <circle className="reads__known" cx={left + 2 * it + 5 + than} cy={TALL - 1 - than} r={than} />
    </svg>
  );
}

export function Readings({ list }: { list: readonly Reading[] }) {
  if (list.length === 0) return null;
  return (
    <dl className="reads">
      {list.map((r) => (
        <div key={r.name}>
          <Drawn draw={r.draw} />
          <dt>{r.name}</dt>
          <dd>{r.value}<span><i aria-hidden="true">{SIGN[r.sure]}</i> {r.sure}</span></dd>
        </div>
      ))}
    </dl>
  );
}
