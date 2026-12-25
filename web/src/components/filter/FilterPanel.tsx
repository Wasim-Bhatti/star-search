// Study tier: PLUMBING
//
// "Which stars...?": limits on the measured numbers, how many stars fit, a download of them with their
// sources, and a link to the view. The app holds the limits, because the map shows the answer and
// it stays on when a star's own panel replaces this one.
import { useEffect, useRef, useState } from "react";
import { isEmpty, type Answer, type Limits, type RangeId, type SwitchId } from "../../lib/filter";
import { PillButton, RoundButton, Icon } from "../frame";
import "./filter.css";

type Range = { id: RangeId; label: string; unit: string; hint: string };
const RANGES: readonly Range[] = [
  { id: "distance", label: "Distance", unit: "light years", hint: "The nearest star is 4.2." },
  { id: "temperature", label: "Temperature", unit: "kelvin", hint: "The Sun is 5,772." },
  { id: "width", label: "Width", unit: "times the Sun", hint: "" },
  { id: "power", label: "True brightness", unit: "times the Sun", hint: "" },
  { id: "period", label: "Its light repeats every", unit: "days", hint: "Measured by us, up to 13 days." },
  { id: "change", label: "Its light changes by", unit: "per cent", hint: "" },
];
const SWITCHES: readonly { id: SwitchId; label: string }[] = [
  { id: "planets", label: "Has known planets" },
  { id: "eye", label: "Can be seen by eye" },
  { id: "variable", label: "On the list of changing stars" },
  { id: "sure", label: "We are sure how far it is" },
];
export const QUICK: readonly { label: string; limits: Limits }[] = [
  { label: "Like the Sun", limits: { temperature: { from: 5500, to: 6000 }, width: { from: 0.9, to: 1.1 } } },
  { label: "Nearby with planets", limits: { distance: { to: 50 }, planets: true } },
  { label: "Giants", limits: { width: { from: 20 } } },
  { label: "Fast beats", limits: { period: { to: 0.2 }, change: { from: 0.5 } } },
];

/** The question in words, for the download and the chip on the map. */
export function inWords(l: Limits): string {
  const parts = RANGES.flatMap(({ id, label, unit }) => {
    const { from, to } = l[id] ?? {};
    const n = (x: number) => x.toLocaleString("en-GB");
    if (from === undefined && to === undefined) return [];
    return [`${label.toLowerCase()} ${from === undefined ? `up to ${n(to!)}` : to === undefined ? `from ${n(from)}` : `${n(from)} to ${n(to)}`} ${unit}`];
  });
  return [...parts, ...SWITCHES.filter((s) => l[s.id] === true).map((s) => s.label.toLowerCase())].join("; ");
}

type Props = {
  limits: Limits;
  answer: Answer | null;
  /** What went wrong, in words, or "". */
  problem: string;
  onLimits: (l: Limits) => void;
  onDownload: () => void;
  onClose: () => void;
};

export function FilterPanel({ limits, answer, problem, onLimits, onDownload, onClose }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [copied, setCopied] = useState("");
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  useEffect(() => setCopied(""), [limits]);

  const setEnd = (id: RangeId, end: "from" | "to", text: string) => {
    const v = text.trim() === "" ? undefined : Number(text);
    if (v !== undefined && !(v >= 0 && v < 1e12)) return;
    const { [id]: old, ...rest } = limits;
    const next = { ...old, [end]: v };
    onLimits((next.from === undefined && next.to === undefined ? rest : { ...rest, [id]: next }) as Limits);
  };
  const flip = (id: SwitchId) => {
    const { [id]: on, ...rest } = limits;
    onLimits((on === true ? rest : { ...rest, [id]: true }) as Limits);
  };
  const copyLink = () =>
    navigator.clipboard.writeText(location.href).then(
      () => setCopied("Copied. The link opens this same view."),
      () => setCopied("Your browser would not let us copy. The address at the top of the page is the link."),
    );

  const none = isEmpty(limits);
  return (
    <aside className="panel filter" aria-labelledby="filter-title" onKeyDown={(e) => e.key === "Escape" && (e.preventDefault(), onClose())}>
      <span className="panel__grip" aria-hidden="true" />
      <div className="panel__head">
        <h2 id="filter-title" className="panel__title" tabIndex={-1} ref={heading}>
          Which stars?
        </h2>
        <RoundButton label="Close" onClick={onClose}>
          <Icon name="close" />
        </RoundButton>
      </div>
      <div className="panel__body filter__body">
        <p className="filter__count" role="status">
          {problem !== "" ? problem : answer === null ? "Loading the numbers." : none ? `All ${answer.count.toLocaleString("en-GB")} stars. Set a limit to see which fit.` : answer.count === 1 ? "1 star fits." : `${answer.count.toLocaleString("en-GB")} stars fit.`}
          {answer !== null && !none && answer.unknown > 0 ? <span className="filter__unknown"> {answer.unknown.toLocaleString("en-GB")} more are left out because our sources do not have what you ask about.</span> : null}
        </p>
        <div className="filter__quick" role="group" aria-label="Try one of these">
          {QUICK.map((q) => (
            <button type="button" className="filter__chip" key={q.label} onClick={() => onLimits(q.limits)}>
              {q.label}
            </button>
          ))}
        </div>
        {RANGES.map(({ id, label, unit, hint }) => (
          <fieldset className="filter__range" key={id}>
            <legend>
              {label}, <span className="filter__unit">{unit}</span>
            </legend>
            {(["from", "to"] as const).map((end) => (
              <label key={end}>
                <span>{end}</span>
                <input type="number" min="0" step="any" inputMode="decimal" name={`${id}-${end}`} value={limits[id]?.[end] ?? ""} onInput={(e) => setEnd(id, end, e.currentTarget.value)} />
              </label>
            ))}
            {hint !== "" ? <p className="filter__hint">{hint}</p> : null}
          </fieldset>
        ))}
        <div className="filter__switches">
          {SWITCHES.map(({ id, label }) => (
            <label key={id}>
              <input type="checkbox" name={id} checked={limits[id] === true} onChange={() => flip(id)} />
              <span>{label}</span>
            </label>
          ))}
        </div>
        <div className="filter__actions">
          <PillButton onClick={onDownload} aria-disabled={answer === null || answer.count === 0}>
            Download these stars
          </PillButton>
          <PillButton onClick={() => void copyLink()}>Copy a link</PillButton>
          <PillButton onClick={() => onLimits({})} aria-disabled={none}>
            Clear
          </PillButton>
        </div>
        <p className="filter__hint" role="status">
          {copied === "" ? "The download is a CSV file. A spreadsheet opens it, and it says where each number came from." : copied}
        </p>
      </div>
    </aside>
  );
}
