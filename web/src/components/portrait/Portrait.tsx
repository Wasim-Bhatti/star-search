// Study tier: SUPPORTING
//
// The portrait on the page: the drawing in a `<pre>`, in one colour, with a text alternative,
// and a short caption under it that says "Drawn by rule" and names any figure that is
// missing or rough. It draws nothing itself: `lib/portrait` decides every character, the
// colour and the words.
//
// Approach and trade-offs:
//   The picture is text, not an image, so it is exactly what the rule produced, it can be
//   selected and copied, it scales with the visitor's text size (sizes are in `rem`: 14, 12
//   and 10 px at the usual setting, by the design), and it needs no image file. The cost is
//   that a screen reader would read 11 lines of dots and plus signs, so the `<pre>` is
//   marked `role="img"` with the text alternative as its name, and the lines are hidden from
//   it. The caption is visible, so a sighted visitor can read what is missing without
//   a screen reader, and it repeats part of what the alternative says, on purpose. The
//   colour and the grid's size reach the style sheet as custom properties set through the
//   browser's style object, which the site's security policy allows (an inline `style="..."`
//   attribute it does not). The box is always cols characters wide and rows lines tall, so
//   the picture does not change size from star to star. Nothing moves: there is no animation and no transition, so there is nothing for
//   `prefers-reduced-motion` to switch off. The design's dimming with the star's light curve
//   belongs to F9 and is not built here. Default grid: 21 by 11, the panel's.
import { useMemo } from "react";
import { portrait, portraitWords, type PortraitStar } from "../../lib/portrait";
import "./portrait.css";

/** The grid of the star panel (`build-notes.md`, F4). */
export const PANEL_COLS = 21;
export const PANEL_ROWS = 11;

export type PortraitProps = PortraitStar & {
  /** Characters across (default 21). */
  cols?: number;
  /** Lines down (default 11). */
  rows?: number;
};

export function Portrait({ cols = PANEL_COLS, rows = PANEL_ROWS, ...star }: PortraitProps) {
  const { name, teff, radius, luminosity, id, tempEstimated } = star;
  const drawing = useMemo(() => portrait({ teff, radius, luminosity, id }, { cols, rows }), [teff, radius, luminosity, id, cols, rows]);
  const words = useMemo(
    () => portraitWords({ name, teff, radius, luminosity, id, tempEstimated }, { cols, rows }),
    [name, teff, radius, luminosity, id, tempEstimated, cols, rows],
  );
  // The colour, and the grid's size so that the box is always cols x rows characters, even when the
  // drawing's last lines are empty (a browser does not show a final empty line of a <pre>).
  const style = { "--portrait-colour": drawing.colour, "--portrait-cols": String(cols), "--portrait-rows": String(rows) } as import("react").CSSProperties;
  return (
    <figure className="portrait" data-form={drawing.form}>
      <pre className="portrait__art" role="img" aria-label={words.alt} style={style}>
        {drawing.text}
      </pre>
      <figcaption className="portrait__caption">{words.caption}</figcaption>
    </figure>
  );
}
