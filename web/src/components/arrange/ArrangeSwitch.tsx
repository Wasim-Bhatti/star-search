// Study tier: PLUMBING
//
// The arrangement bar for the bottom bar's left slot: Around us, Colour and brightness, a
// divider, and How light changes with its own small mark. Where there is less room (below 900
// px, or below 1200 px while a panel is open) the bar folds into one "Arranged: Around us"
// button that opens a sheet with one line for each arrangement and a note that more will come.
// Both are always in the page; the style sheet decides which one shows, so no script measures
// the screen. The buttons say which arrangement is on with `aria-pressed`. The whole thing is
// a named region, so screen-reader users can jump to it and the page has no content outside a landmark.
import { useEffect, useRef, useState } from "react";
import { ARRANGEMENTS, nameOf, type ArrangementId } from "../../lib/arrange";
import { Sheet } from "../frame";
import type { Arranger } from "./arranger";
import { useArrangeState } from "./useArranger";
import { BAR, SHEET } from "./words";
import "./arrange.css";

/** The mark that sits before "How light changes": a rise and fall. */
function WaveMark() {
  return (
    <svg className="icon arrange__mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M2 12h4l2.5-6 4 12 2.5-6H22" />
    </svg>
  );
}
function Chevron() {
  return (
    <svg className="icon arrange__chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M7 10l5 5 5-5" />
    </svg>
  );
}

export function ArrangeSwitch({ arranger }: { arranger: Arranger }) {
  const state = useArrangeState(arranger);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) root.current?.querySelector<HTMLElement>(".arrange__fold")?.focus();
  };
  const pick = (id: ArrangementId) => {
    arranger.choose(id);
    close(true);
  };

  // The sheet opens with the arrangement on show focused; a press outside it, or Escape, closes it.
  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('.arrange__option[aria-pressed="true"]')?.focus();
    const away = (e: PointerEvent) => {
      if (!(e.target instanceof Node) || root.current?.contains(e.target) !== true) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const button = (id: ArrangementId, extra = "") => (
    <button type="button" className={`pill arrange__pill${extra}`} aria-pressed={state.selected === id} onClick={() => arranger.choose(id)}>
      {id === "light" ? <WaveMark /> : null}
      {nameOf(id)}
    </button>
  );

  return (
    <section className="arrange" ref={root} data-phase={state.phase} aria-label={BAR.group}>
      {state.error !== null ? (
        <p className="arrange__error" role="alert">
          {state.error}
        </p>
      ) : null}
      <div className="arrange__bar" aria-busy={state.phase === "loading"}>
        {button("around")}
        {button("colour")}
        <span className="arrange__rule" aria-hidden="true" />
        {button("light")}
      </div>
      <button
        type="button"
        className="pill arrange__fold"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${BAR.folded}: ${nameOf(state.selected)}. ${BAR.openSheet}`}
        onClick={() => setOpen(!open)}
      >
        <span className="arrange__word" aria-hidden="true">{BAR.folded}: </span>
        <span aria-hidden="true">{nameOf(state.selected)}</span>
        <Chevron />
      </button>
      <Sheet open={open} title={SHEET.title} onClose={() => close(true)}>
        <ul className="arrange__list">
          {ARRANGEMENTS.map((a) => (
            <li key={a.id} className={a.id === "light" ? "arrange__item arrange__item--after-rule" : "arrange__item"}>
              <button type="button" className="arrange__option" aria-pressed={state.selected === a.id} onClick={() => pick(a.id)}>
                <span className="arrange__option-name">
                  {a.id === "light" ? <WaveMark /> : null}
                  {a.name}
                </span>
                <span className="arrange__option-line">{a.line}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="arrange__more">{SHEET.more}</p>
      </Sheet>
    </section>
  );
}
