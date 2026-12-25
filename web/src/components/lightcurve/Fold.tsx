// Study tier: PLUMBING
//
// One repeat of a star's light: every repeat in the light curve laid on top of the others, and the
// average drawn. The large form is shown twice over, so the shape can be seen whole wherever it
// starts; the small one sits beside a name in a list, to compare by eye.
import { useEffect, useState } from "react";
import { loadFolds, type Folds, type LightFeatures, type Source } from "../../lib/data";
import "./fold.css";

export function useFolds(source: Source, features: LightFeatures | null): Folds | null {
  const [folds, setFolds] = useState<Folds | null>(null);
  useEffect(() => {
    if (features === null) return;
    let live = true;
    loadFolds(source, features).then((f) => live && setFolds(f), () => undefined); // without it, the rest of the panel stands
    return () => {
      live = false;
    };
  }, [source, features]);
  return folds;
}

/** The points of a line through `shape`, `times` times over, in a box `w` by `h`, beginning `from` steps in. */
export function points(shape: Uint8Array, times: number, w: number, h: number, from = 0): string {
  const n = shape.length * times;
  return Array.from({ length: n + 1 }, (_, i) => `${((i / n) * w).toFixed(1)},${(h - (shape[(i + from) % shape.length] / 255) * h).toFixed(1)}`).join(" ");
}

export function SmallFold({ shape }: { shape: Uint8Array }) {
  return (
    <svg className="fold fold--small" viewBox="-1 -2 58 24" aria-hidden="true">
      <polyline points={points(shape, 1, 56, 20, shape.length / 2 /* the dimmest moment in the middle */)} />
    </svg>
  );
}

export function Fold({ shape, every, by }: { shape: Uint8Array; every: string; by: string }) {
  return (
    <figure className="fold-figure">
      <svg className="fold" viewBox="-2 -4 404 88" role="img" aria-label={`One repeat of its light, shown twice. It repeats every ${every} and changes by ${by}.`}>
        <line className="fold__middle" x1="200" x2="200" y1="-4" y2="84" />
        <polyline points={points(shape, 2, 400, 80)} />
      </svg>
      <figcaption>
        One repeat, shown twice: every {every}, by {by}. This is the average of all the repeats TESS saw.
      </figcaption>
    </figure>
  );
}
