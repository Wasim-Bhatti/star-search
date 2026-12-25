// Study tier: PLUMBING
//
// "Stars like this one" in a star's panel: the button, then the ten stars whose light changes most
// like this one's, closest first, each with how often and how much it changes, so a visitor can see
// why it is there. Taking one opens it.
import { useEffect, useState } from "react";
import type { Catalogue, Folds, LightFeatures, Source, TextColumns } from "../../lib/data";
import { formatLy } from "../../lib/render";
import { PillButton, Tag } from "../frame";
import { SmallFold, byHowMuch, every } from "../lightcurve";
import { starsLike, type Alike } from "./data";
import "./matches.css";

type Props = {
  stars: Catalogue;
  source: Source;
  row: number;
  text: TextColumns;
  features: LightFeatures | null;
  folds: Folds | null;
  /** The matches on show, or null; the app holds them, because the map draws them too. */
  alike: Alike | null;
  onAlike: (alike: Alike | null) => void;
  onChoose: (row: number) => void;
  /** Shows the stars in "How light changes". */
  onCompare: () => void;
};

export function MatchSection({ stars, source, row, text, features, folds, alike, onAlike, onChoose, onCompare }: Props) {
  const [state, setState] = useState<"idle" | "loading" | "none" | "failed">("idle");
  useEffect(() => setState("idle"), [row]);

  const change = (r: number): string => {
    const f = features?.byTic.get(stars.column("tic_id")[r]);
    return f === undefined || f.periodD === null || f.amplitude === null ? "" : `every ${every(f.periodD)}, by ${byHowMuch(f.amplitude)}`;
  };
  const find = () => {
    setState("loading");
    starsLike(stars, source, row).then(
      (found) => {
        setState(found === null ? "none" : "idle");
        if (found !== null) onAlike(found);
      },
      () => setState("failed"),
    );
  };

  if (alike === null || alike.row !== row) {
    const words = {
      idle: "Compares how often, how much and in what shape its light changes with every other star we have measured.",
      loading: "Looking.",
      none: "Its light did not repeat clearly while the TESS telescope watched, so there is nothing to compare.",
      failed: "The list could not be loaded just now.",
    }[state];
    return (
      <div className="star-panel__like">
        <PillButton onClick={find} aria-disabled={state === "loading" || state === "none"}>
          Find stars like this
        </PillButton>
        <p className="star-panel__quiet" role="status">
          {words}
        </p>
      </div>
    );
  }
  const own = change(row);
  return (
    <section className="star-panel__section alike" aria-label="Stars like this one">
      <h3 className="star-panel__heading">
        Stars like this one {alike.illustrative ? <Tag>Illustrative</Tag> : null}
      </h3>
      <p className="star-panel__quiet" role="status">
        {own === "" ? "" : `This star changes ${own}. `}Closest first.
      </p>
      <ol className="alike__list">
        {alike.rows.map((r) => {
          const ly = stars.derived.distLy[r];
          const shape = folds?.get(stars.column("tic_id")[r]);
          return (
            <li key={r}>
              <button type="button" className="alike__star" onClick={() => onChoose(r)}>
                <span className="alike__name">{text.proper[r] || text.name[r]}</span>
                <span className="alike__far">{ly === ly ? `${formatLy(Number(ly.toPrecision(2)))} light years` : "distance unknown"}</span>
                <span className="alike__change">{change(r)}</span>
                {shape !== undefined ? <SmallFold shape={shape} /> : null}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="star-panel__quiet">Two stars can change in the same way for different reasons. This is a place to start looking, not an answer.</p>
      <div className="alike__actions">
        <PillButton onClick={onCompare}>See them in How light changes</PillButton>
        <PillButton onClick={() => onAlike(null)}>Hide them</PillButton>
      </div>
    </section>
  );
}
