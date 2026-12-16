// Study tier: SUPPORTING
//
// The words that go with a portrait: a text alternative that says what the picture shows,
// and a one-line caption that says what was missing or rough. Both are built from the same
// figures the picture is drawn from, so they cannot say more, or less, than the picture.
//
// Approach and trade-offs:
//   Every number is the star's own figure, rounded to two or three digits and introduced
//   with "about", because the catalogue's figures (the TESS Input Catalog, 2019) are not
//   exact and writing 12,445 K would claim more than is known. A missing figure is named as
//   missing, and the picture's consequence is named too (grey, an outline, no glow). An
//   estimated temperature is called an estimate (`MAP_DATA.md`). A disc held at the largest
//   or smallest size the picture allows (a star beyond 1,000 Suns, or under 0.1) is called
//   "not to scale", because it is not. The
//   brightness of a star whose width is unknown is given in the words but said not to be
//   shown, since the outline carries no glow. The cost is some words for each case; they
//   are short sentences with everyday words (Wasim, 2026-12-14: "pure and simple even to a
//   12 year old"), with "K" kept as the unit because the rest of the interface uses it, and
//   "true brightness" and "width" as the design names luminosity and radius. The Sun's
//   temperature (5,772 K, rounded to 5,800) is given for comparison.
import { discRows, resolveGrid, type Figures, type Grid } from "./portrait";

/** What the component takes: the figures, the star's name, and whether the temperature is an estimate. */
export type PortraitStar = Figures & { name: string; tempEstimated?: boolean };
export type Words = { alt: string; caption: string };

const known = (x: number | null | undefined): x is number => typeof x === "number" && Number.isFinite(x) && x > 0;

/**
 * A positive number to `significant` figures, in plain digits with commas for thousands:
 * 12445 to 3 figures is "12,400", 0.154 to 2 is "0.15". Never an exponent; below 0.000001
 * it says "under 0.000001".
 */
export function plainNumber(x: number, significant: number): string {
  const exp = Number(x.toExponential(significant - 1).split("e")[1]);
  const rounded = Number(x.toExponential(significant - 1));
  if (rounded < 0.000001) return "under 0.000001";
  const decimals = Math.min(6, Math.max(0, significant - 1 - exp));
  const [whole = "", fraction] = String(Number(rounded.toFixed(decimals))).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

/** The text alternative and the caption for one portrait. `grid` is the picture's size (the disc's limit depends on its height). */
export function portraitWords(star: PortraitStar, grid: Grid = {}): Words {
  const { rows } = resolveGrid(grid);
  const hasT = known(star.teff);
  const hasR = known(star.radius);
  const hasL = known(star.luminosity);
  const estimated = hasT && star.tempEstimated === true;
  const sentences = [`Portrait of ${star.name}, drawn in characters by a fixed rule.`];

  if (hasT) {
    sentences.push(`Its colour comes from its temperature, about ${plainNumber(star.teff as number, 3)} K.`);
    if (estimated) sentences.push("That is an estimate from its type of star.");
    sentences.push("The Sun is about 5,800 K.");
  } else {
    sentences.push("Its temperature is not known, so the portrait is grey.");
  }

  if (hasR) {
    sentences.push(`The disc is about ${plainNumber(star.radius as number, 2)} times as wide as the Sun.`);
    const { limit } = discRows(star.radius as number, rows);
    if (limit === "largest") sentences.push("That is too big to draw to scale here, so the disc is as large as the picture allows.");
    if (limit === "smallest") sentences.push("That is too small to draw to scale here, so the disc is as small as the picture allows.");
    sentences.push(
      hasL
        ? `The soft glow around the disc shows that it gives out about ${plainNumber(star.luminosity as number, 2)} times the Sun's light.`
        : "Its true brightness is not known, so there is no glow.",
    );
  } else {
    sentences.push("Its width is not known, so this is an outline.", "The outline is the same size for every star like this.");
    sentences.push(
      hasL
        ? `Its true brightness is about ${plainNumber(star.luminosity as number, 2)} times the Sun's light. This outline does not show it.`
        : "Its true brightness is not known.",
    );
  }

  const parts: string[] = [];
  if (!hasT) parts.push("Its temperature is not known, so it is grey.");
  else if (estimated) parts.push("Its temperature is an estimate.");
  if (!hasR) parts.push("Its width is not known, so this is an outline.");
  else if (!hasL) parts.push("Its true brightness is not known, so there is no glow.");
  const caption = parts.length === 0 ? "Drawn by rule from its temperature, width and true brightness." : `Drawn by rule. ${parts.join(" ")}`;

  return { alt: sentences.join(" "), caption };
}
