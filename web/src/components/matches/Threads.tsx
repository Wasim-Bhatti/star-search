// Study tier: PLUMBING
//
// Gold threads on the map from the chosen star to the stars like it. A match outside the screen gets
// a dashed thread to the edge with its distance. The threads follow the map's own positions, so they
// hold through a zoom and through the glide to a chart; the loop stops when nothing has moved for a while.
import { useEffect, useRef } from "react";
import type { Catalogue } from "../../lib/data";
import { threadTo } from "../../lib/matches/threads";
import { formatLy } from "../../lib/render";
import type { MapControls } from "../map";
import type { Alike } from "./data";

const STILL_FRAMES = 12;
/** Room left at the edges, so an end and its label are not under the bars. */
const EDGE = { left: 12, top: 84, right: 12, bottom: 92 };
const NOT_DRAWN = -1e5;

export function Threads({ stars, controls, alike }: { stars: Catalogue; controls: MapControls; alike: Alike | null }) {
  const root = useRef<SVGSVGElement>(null);
  useEffect(() => {
    controls.handle?.setCompany(alike === null ? [] : alike.rows);
    const svg = root.current;
    if (alike === null || svg === null) return;
    const lines = [...svg.querySelectorAll("line")];
    const words = [...svg.querySelectorAll("text")];
    const from = { x: 0, y: 0 };
    const to = { x: 0, y: 0 };
    let raf = 0;
    let still = 0;
    let last = "";
    const frame = () => {
      raf = 0;
      const map = controls.handle;
      if (map === null) return;
      const { width, height } = svg.getBoundingClientRect();
      const box = { left: EDGE.left, top: EDGE.top, right: width - EDGE.right, bottom: height - EDGE.bottom };
      map.screenPosition(alike.row, from);
      let key = `${width},${height},${from.x.toFixed(1)},${from.y.toFixed(1)}`;
      alike.rows.forEach((r, i) => {
        map.screenPosition(r, to);
        key += `,${to.x.toFixed(1)},${to.y.toFixed(1)}`;
        const t = to.x < NOT_DRAWN ? null : threadTo(from, to, box);
        lines[i].toggleAttribute("hidden", t === null);
        words[i].toggleAttribute("hidden", t === null || t.inside);
        if (t === null) return;
        const set = (el: Element, name: string, v: number) => el.setAttribute(name, v.toFixed(1));
        set(lines[i], "x1", from.x);
        set(lines[i], "y1", from.y);
        set(lines[i], "x2", t.end.x);
        set(lines[i], "y2", t.end.y);
        lines[i].classList.toggle("thread--away", !t.inside);
        if (!t.inside) {
          const onRight = t.end.x > width / 2;
          set(words[i], "x", t.end.x + (onRight ? -6 : 6));
          set(words[i], "y", t.end.y + (t.end.y > height / 2 ? -6 : 14));
          words[i].setAttribute("text-anchor", onRight ? "end" : "start");
        }
      });
      still = key === last ? still + 1 : 0;
      last = key;
      if (still < STILL_FRAMES) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      still = 0;
      if (raf === 0) raf = requestAnimationFrame(frame);
    };
    kick();
    const events = ["wheel", "pointerdown", "pointermove", "keydown", "click"] as const;
    for (const e of events) document.addEventListener(e, kick, { capture: true, passive: true });
    const resizer = new ResizeObserver(kick);
    resizer.observe(svg);
    return () => {
      cancelAnimationFrame(raf);
      for (const e of events) document.removeEventListener(e, kick, { capture: true });
      resizer.disconnect();
    };
  }, [alike, controls]);

  if (alike === null) return null;
  return (
    <svg className="threads" ref={root} aria-hidden="true" focusable="false">
      {alike.rows.map((r) => (
        <line className="thread" key={r} {...{ hidden: true }} />
      ))}
      {alike.rows.map((r) => {
        const ly = stars.derived.distLy[r];
        return (
          <text className="thread__far" key={r} {...{ hidden: true }}>
            {ly === ly ? `${formatLy(Number(ly.toPrecision(2)))} ly` : ""}
          </text>
        );
      })}
    </svg>
  );
}
