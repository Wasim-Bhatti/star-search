// Study tier: PLUMBING
//
// The words and lines of the two charts, drawn over the map: the axes, their labels and titles,
// the Sun, the shaded "too slow" band, the names of groups of stars, the + marks for estimated
// temperatures, and the counts. The stars themselves are drawn by the map; this only sits over
// them. It is placed inside the map's own box (the `main` element), and sets
// `data-arrangement` on the stage so the style sheet can fade away the Around-us furniture (the
// rings, ladder, scale bar and the star names, which are placed for Around us and would sit in
// the wrong places on a chart).
//
// Until the map's own picking follows the blend (a change owed to F2, see the plan's hand-offs),
// a click on a chart would choose the star that is at that spot in Around us. A transparent sheet
// over the chart takes the click and the mouse movement so nothing wrong is chosen.
import { useEffect, useRef } from "preact/hooks";
import { nameOf } from "../../lib/arrange";
import type { Arranger, ChartView } from "./arranger";
import { useArrangeState } from "./useArranger";
import { AXIS_TITLES, LOADING, SLOW_BAND, SUN, colourNotes, lightNotes } from "./words";
import "./chart.css";

function drawMarks(canvas: HTMLCanvasElement, view: ChartView, show: boolean): void {
  const dpr = Math.min(Math.max(devicePixelRatio, 1), 2);
  const w = Math.round(view.size.width * dpr);
  const h = Math.round(view.size.height * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx === null) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, view.size.width, view.size.height);
  if (!show || view.marks.length === 0) return;
  ctx.strokeStyle = getComputedStyle(canvas).color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  // A small + up and to the right of the dot, so the dot itself stays visible.
  for (let i = 0; i < view.marks.length; i += 2) {
    const x = view.marks[i] + 6;
    const y = view.marks[i + 1] - 6;
    ctx.moveTo(x - 2.5, y);
    ctx.lineTo(x + 2.5, y);
    ctx.moveTo(x, y - 2.5);
    ctx.lineTo(x, y + 2.5);
  }
  ctx.stroke();
}

const px = (n: number): string => `${n.toFixed(1)}px`;

export function ArrangeChart({ arranger }: { arranger: Arranger }) {
  const state = useArrangeState(arranger);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lastView = useRef<ChartView | null>(null);
  if (state.view !== null) lastView.current = state.view;
  const view = state.view ?? lastView.current;
  const on = state.view !== null;
  const settled = state.phase === "idle" && state.shown === state.selected;

  // The stage knows which arrangement is wanted, so the style sheet can set the furniture.
  useEffect(() => {
    const stage = root.current?.closest<HTMLElement>(".stage");
    if (stage === null || stage === undefined) return;
    stage.dataset.arrangement = state.selected;
    return () => {
      delete stage.dataset.arrangement;
    };
  }, [state.selected]);

  // The map's box changes size: the chart is laid out again.
  useEffect(() => {
    const box = root.current?.parentElement;
    if (box === null || box === undefined) return;
    const observer = new ResizeObserver(() => arranger.resized());
    observer.observe(box);
    return () => observer.disconnect();
  }, [arranger]);

  useEffect(() => {
    if (canvas.current !== null && view !== null) drawMarks(canvas.current, view, on && settled);
  }, [view, on, settled]);

  const stop = (e: Event) => e.stopPropagation();

  // Said once the stars have landed, and only then: a screen reader hears where it is, not every frame.
  const said = <p class="visually-hidden" role="status">{settled ? `Arranged: ${nameOf(state.shown)}.` : ""}</p>;
  if (view === null) {
    return (
      <div class="chart" ref={root} data-on="false">
        {said}
      </div>
    );
  }
  const { plot, axes, kind } = view;
  const titles = AXIS_TITLES[kind];
  const notes = kind === "colour" ? colourNotes(view.counts as Parameters<typeof colourNotes>[0], view.estimated) : lightNotes(view.counts as Parameters<typeof lightNotes>[0]);
  const [headline, ...rest] = notes;
  const plotRight = plot.left + plot.width;
  const plotBottom = plot.top + plot.height;
  const loading = state.phase === "loading";

  return (
    <div class="chart" ref={root} data-on={on ? "true" : "false"} data-kind={kind} data-moving={settled ? "false" : "true"}>
      <div class="chart__shield" onClick={stop} onPointerMove={stop} onPointerDown={stop} aria-hidden="true" />
      <svg class="chart__svg" aria-hidden="true" focusable="false" key={`svg-${kind}`}>
        {axes.slowFrom !== null ? <rect class="chart__slow" x={axes.slowFrom} y={plot.top} width={plotRight - axes.slowFrom} height={plot.height} /> : null}
        {axes.across.map((t) => <line class="chart__grid" key={`gx-${t.label}`} x1={t.at} x2={t.at} y1={plot.top} y2={plotBottom} />)}
        {axes.up.map((t) => <line class="chart__grid" key={`gy-${t.label}`} x1={plot.left} x2={plotRight} y1={t.at} y2={t.at} />)}
        <path class="chart__axis" d={`M${plot.left} ${plot.top}V${plotBottom}H${plotRight}`} />
        {axes.sun !== null ? <circle class="chart__sun" cx={axes.sun.x} cy={axes.sun.y} r="7" /> : null}
      </svg>
      <canvas class="chart__marks" ref={canvas} aria-hidden="true" />
      <div class="chart__words" aria-hidden="true" key={`words-${kind}`}>
        {axes.across.map((t) => <span class="chart__tick chart__tick--x" key={t.label} style={{ left: px(t.at), top: px(plotBottom + 12) }}>{t.label}</span>)}
        {axes.up.map((t) => <span class="chart__tick chart__tick--y" key={t.label} style={{ top: px(t.at), right: px(view.size.width - plot.left + 8) }}>{t.label}</span>)}
        <span class="chart__title chart__title--x" style={{ left: px(plot.left + plot.width / 2), top: px(plotBottom + 34) }}>{titles.across}</span>
        <span class="chart__title chart__title--y" style={{ left: px(Math.max(2, plot.left - 58)), top: px(plot.top + plot.height / 2) }}>{titles.up}</span>
        {axes.sun !== null ? <span class="chart__label chart__label--sun" style={{ left: px(axes.sun.x + 12), top: px(axes.sun.y) }}>{SUN}</span> : null}
        {axes.slowFrom !== null ? <span class="chart__slow-label" style={{ left: px(axes.slowFrom + 3), top: px(plot.top + 6), height: px(plot.height - 12) }}>{SLOW_BAND}</span> : null}
        {view.regions.map((r) => <span class="chart__label" key={r.name} style={{ left: px(plot.left + r.x), top: px(plot.top + r.y) }}>{r.name}</span>)}
      </div>
      <div class="chart__notes" aria-live="polite">
        <p class="chart__count">
          <span class="chart__headline">{loading ? LOADING : headline}</span> {loading ? null : rest[0]}
        </p>
        <details class="chart__how">
          <summary>How to read this chart</summary>
          <p class="chart__how-body">{rest.slice(1).join(" ")}</p>
        </details>
      </div>
      {said}
    </div>
  );
}
