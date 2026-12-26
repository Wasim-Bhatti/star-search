// Study tier: PLUMBING
//
// The star panel: what a visitor reads about the star they chose. Top to bottom: its kind and
// distance, its portrait with its name beside it, its light curve (or "No light curve yet"),
// the table of figures with a source on every row, "Find stars like this" (only for a star with
// a light curve), and "Open the raw data" and "Copy as data,
// with sources". All words and rounding come from `figures.ts`; the picture from F4's
// portrait and the chart from F5's. The panel is at the right on wide screens (the map stays
// live beside it) and a bottom sheet on narrow ones, which can be dragged up to full height or
// down to a strip, so the star it describes can always be seen again.
//
// Focus: choosing a star moves focus to its name, and closing the panel (the Close button or
// the Escape key) puts focus back where it was, or on the map if nothing in particular had it.
// On a narrow screen, while the sheet is open, Tab stays inside it.
import { MatchSection, type Alike } from "../matches";
import { PlanetSection } from "./PlanetSection";
import { type ReactNode, type RefObject, useEffect, useId, useMemo, useRef, useState } from "react";
import type { Catalogue, Source } from "../../lib/data";
import { portraitStar } from "../../lib/portrait";
import type { LightCurve } from "../../lib/lightcurve";
import { Fold, LightCurveChart, byHowMuch, every, useFolds } from "../lightcurve";
import { Icon, PillButton, RoundButton, Tag } from "../frame";
import { Portrait } from "../portrait";
import { loadCurveOnce, loadPanelData, type PanelData } from "./data";
import { describeStar, figureInput, rawData, type FigureInput, type FigureRow, type StarSummary } from "./figures";
import "./panel.css";

type Key = import("react").KeyboardEvent;
type Pointer = import("react").PointerEvent;

export type StarPanelProps = {
  stars: Catalogue;
  source: Source;
  /** The chosen star's row, or -1 for none (the panel is then hidden). */
  row: number;
  onClose: () => void;
  /** The stars like this one, while they are shown; the app holds them because the map draws them. */
  alike: Alike | null;
  onAlike: (alike: Alike | null) => void;
  onChoose: (row: number) => void;
  onCompare: () => void;
  /** Where focus goes on close when nothing in particular had it (the map). */
  returnFocus: RefObject<HTMLElement | null>;
  /** More about the star, from whoever shows the panel: it stands under the figures. */
  children?: ReactNode;
};

type Size = "peek" | "half" | "full";
type CurveState =
  | { kind: "none" }
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "failed" }
  | { kind: "ready"; curve: LightCurve };

const NARROW = "(max-width: 899px)";

function useCurve(source: Source, data: PanelData | null, input: FigureInput | null): CurveState {
  const [state, setState] = useState<CurveState>({ kind: "loading" });
  const tic = input?.tic ?? null;
  const wanted = input?.hasLightCurve ?? false;
  useEffect(() => {
    if (input === null) return;
    if (!wanted) return setState({ kind: "none" });
    if (data === null) return setState({ kind: "loading" });
    if (data.curves === null) return setState({ kind: "failed" });
    const entry = tic === null ? undefined : data.curves.byTic.get(tic)?.[0];
    if (entry === undefined) return setState({ kind: "missing" });
    let live = true;
    setState({ kind: "loading" });
    loadCurveOnce(source, entry).then(
      (curve) => live && setState({ kind: "ready", curve }),
      () => live && setState({ kind: "failed" }),
    );
    return () => {
      live = false;
    };
  }, [source, data, tic, wanted, input === null]);
  return state;
}

function LightCurveSection({ name, state }: { name: string; state: CurveState }) {
  if (state.kind === "ready") return <LightCurveChart name={name} curve={state.curve} />;
  if (state.kind === "loading") return <p className="star-panel__quiet">Loading its light curve.</p>;
  if (state.kind === "failed") return <p className="star-panel__quiet">Its light curve could not be loaded just now.</p>;
  return (
    <div className="star-panel__nolc" data-nolc={state.kind}>
      <p className="star-panel__nolc-title">No light curve yet</p>
      <p>
        {state.kind === "missing"
          ? "TESS watched this star, but we could not read its light curve."
          : "We do not have a light curve for this star yet."}
      </p>
    </div>
  );
}

function FigureTableRow({ row }: { row: FigureRow }) {
  return (
    <tr data-figure={row.id} data-status={row.status}>
      <th scope="row" className="figures__label">
        {row.label}
      </th>
      <td className="figures__value">
        <span className="figures__text">{row.value}</span>
        {row.illustrative === true ? <Tag>Illustrative</Tag> : null}
        {row.note !== undefined ? <span className="figures__note">{row.note}</span> : null}
      </td>
      <td className="figures__source" data-source>
        {row.source}
      </td>
    </tr>
  );
}

function numbersLine(i: FigureInput): string {
  const parts: string[] = [];
  if (i.hip !== null) parts.push(`HIP ${String(i.hip)}`);
  if (i.hd !== null) parts.push(`HD ${String(i.hd)}`);
  if (i.tic !== null) parts.push(`TIC ${String(i.tic)}`);
  return parts.join(" · ");
}

export function StarPanel({ stars, source, row, onClose, alike, onAlike, onChoose, onCompare, returnFocus, children }: StarPanelProps) {
  const open = row >= 0;
  const nameId = useId();
  const root = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [data, setData] = useState<PanelData | null>(null);
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState<Size>("half");
  const [copied, setCopied] = useState("");

  // The extra columns are fetched when the visitor first shows interest in the map (`PickLayer`) or, at the latest, when a star is chosen.
  useEffect(() => {
    if (!open) return;
    let live = true;
    loadPanelData(stars, source).then(
      (d) => live && setData(d),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [stars, source, open]);

  const input = useMemo(() => (data !== null && open && row < stars.rows ? figureInput(stars, row, data.text, data.features) : null), [stars, data, row, open]);
  const summary: StarSummary | null = useMemo(() => (input === null ? null : describeStar(input)), [input]);
  const portrait = useMemo(() => (input === null ? null : portraitStar(stars, row, input.name)), [input, stars, row]);
  const raw = useMemo(() => (input === null || summary === null ? null : JSON.stringify(rawData(input, summary), null, 2)), [input, summary]);
  const curve = useCurve(source, data, input);
  const folds = useFolds(source, data?.features ?? null);
  const shape = input?.tic === null || input === null ? undefined : folds?.get(input.tic);
  const change = input?.lightChange ?? null;

  // A new star starts the sheet at half height and clears the last copy message.
  useEffect(() => {
    setSize("half");
    setCopied("");
  }, [row]);

  // Focus: to the name when a star is chosen; back to where it was when the panel closes.
  const origin = useRef<Element | null>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) {
      if (!wasOpen.current) origin.current = document.activeElement;
      wasOpen.current = true;
      heading.current?.focus({ preventScroll: true });
    } else if (wasOpen.current) {
      wasOpen.current = false;
      const was = origin.current;
      origin.current = null;
      const target = was instanceof HTMLElement && was !== document.body && was.isConnected ? was : returnFocus.current;
      target?.focus({ preventScroll: true });
    }
  }, [open, row]);

  const onKeyDown = (e: Key) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !matchMedia(NARROW).matches || root.current === null) return;
    // On a narrow screen the sheet keeps Tab inside itself while it is open.
    const items = [...root.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), summary, [tabIndex="0"], h2[tabindex]')].filter((el) => el.offsetParent !== null);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === root.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // The grip: tap or press to change the height, or drag. Sizes: a strip, half the screen, nearly all of it.
  const drag = useRef<{ startY: number; startH: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);
  const heights = () => ({ peek: 136, half: window.innerHeight * 0.5, full: window.innerHeight * 0.92 });
  const onGripDown = (e: Pointer) => {
    if (root.current === null) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { startY: e.clientY, startH: root.current.getBoundingClientRect().height, moved: false };
  };
  const onGripMove = (e: Pointer) => {
    const d = drag.current;
    const el = root.current;
    if (d === null || el === null) return;
    const dy = d.startY - e.clientY;
    if (Math.abs(dy) > 6) d.moved = true;
    if (!d.moved) return;
    const h = heights();
    el.style.maxHeight = `${String(Math.max(h.peek, Math.min(h.full, d.startH + dy)))}px`;
  };
  const onGripUp = (e: Pointer) => {
    const d = drag.current;
    const el = root.current;
    drag.current = null;
    if (d === null || el === null || !d.moved) return;
    justDragged.current = true;
    const end = Math.max(heights().peek, Math.min(heights().full, d.startH + d.startY - e.clientY));
    const h = heights();
    const nearest = (["peek", "half", "full"] as const).reduce((a, b) => (Math.abs(h[b] - end) < Math.abs(h[a] - end) ? b : a));
    el.style.maxHeight = "";
    setSize(nearest);
  };
  const onGripClick = () => {
    if (justDragged.current) {
      justDragged.current = false;
      return;
    }
    setSize((s) => (s === "half" ? "full" : "half"));
  };
  const onGripKey = (e: Key) => {
    if (e.key === "ArrowUp") setSize((s) => (s === "peek" ? "half" : "full"));
    else if (e.key === "ArrowDown") setSize((s) => (s === "full" ? "half" : "peek"));
    else return;
    e.preventDefault();
  };

  const copy = async () => {
    if (raw === null) return;
    try {
      await navigator.clipboard.writeText(raw);
      setCopied("Copied. It holds every figure with its source.");
    } catch {
      setCopied("Your browser would not let us copy. Open the raw data and copy it from there.");
    }
  };

  const name = summary?.name ?? (failed ? "This star" : "One moment");
  // Closed, the panel is not in the page at all.
  if (!open) return null;
  return (
    <aside ref={root} className="panel star-panel" aria-labelledby={nameId} data-size={size} data-loaded={data !== null ? "true" : "false"} data-state={summary === null ? (failed ? "failed" : "loading") : "ready"} onKeyDown={onKeyDown}>
      <button
        type="button" className="star-panel__grip" aria-label="Change the height of this panel" onPointerDown={onGripDown} onPointerMove={onGripMove}
        onPointerUp={onGripUp} onPointerCancel={onGripUp} onClick={onGripClick} onKeyDown={onGripKey}
      >
        <span className="star-panel__grip-bar" aria-hidden="true" />
      </button>
      <div className="panel__head star-panel__head">
        <p className="star-panel__kind">{summary?.kind ?? (failed ? "The details could not be loaded." : "Loading")}</p>
        <RoundButton label="Close" onClick={onClose}>
          <Icon name="close" />
        </RoundButton>
        <PillButton className="star-panel__see" onClick={() => setSize((s) => (s === "peek" ? "half" : "peek"))} aria-pressed={size === "peek"}>
          {size === "peek" ? "Show the details" : "See the map"}
        </PillButton>
      </div>
      <div className="panel__body star-panel__body">
        <section className="star-panel__who">
          {portrait !== null ? <Portrait {...portrait} /> : <div className="star-panel__portrait-room" aria-hidden="true" />}
          <div className="star-panel__name">
            <h2 id={nameId} className="star-panel__title" tabIndex={-1} ref={heading}>
              {name}
            </h2>
            {input !== null && numbersLine(input) !== "" ? <p className="star-panel__numbers">{numbersLine(input)}</p> : null}
          </div>
        </section>
        {summary !== null && input !== null ? (
          <>
            <section className="star-panel__section" aria-labelledby={`${nameId}-lc`}>
              <h3 id={`${nameId}-lc`} className="star-panel__heading">
                How its light changes
              </h3>
              <LightCurveSection name={summary.name} state={curve} />
              {shape !== undefined && change?.periodD != null && change.amplitude !== null ? (
                <Fold shape={shape} every={every(change.periodD)} by={byHowMuch(change.amplitude)} />
              ) : null}
            </section>
            <PlanetSection stars={stars} source={source} row={row} />
            <section className="star-panel__section" aria-labelledby={`${nameId}-fig`}>
              <h3 id={`${nameId}-fig`} className="star-panel__heading">
                What we know about it
              </h3>
              <table className="figures">
                <caption className="visually-hidden">Figures for {summary.name}, each with its source</caption>
                <thead className="visually-hidden">
                  <tr>
                    <th scope="col">Figure</th>
                    <th scope="col">Value</th>
                    <th scope="col">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.rows.map((r) => (
                    <FigureTableRow key={r.id} row={r} />
                  ))}
                </tbody>
              </table>
              <p className="star-panel__accuracy">
                <a href="/how-accurate">How accurate are these?</a>
              </p>
            </section>
            {children}
            <section className="star-panel__section star-panel__actions" aria-label="What you can do with this star">
              {input.hasLightCurve ? (
                <MatchSection
                  stars={stars} source={source} row={row} text={data!.text} features={data!.features} folds={folds}
                  alike={alike} onAlike={onAlike} onChoose={onChoose} onCompare={onCompare}
                />
              ) : null}
              <details className="star-panel__raw">
                <summary>Open the raw data</summary>
                <div className="star-panel__raw-box" role="region" aria-label={`Raw data for ${summary.name}`} tabIndex={0}>
                  <pre>{raw}</pre>
                </div>
              </details>
              <div className="star-panel__copy">
                <PillButton onClick={() => void copy()}>Copy as data, with sources</PillButton>
                <p className="star-panel__quiet" role="status">
                  {copied}
                </p>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </aside>
  );
}
