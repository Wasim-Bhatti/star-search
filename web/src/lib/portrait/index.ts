// Study tier: PLUMBING
//
// The portrait generator's public face (F4). Other packages import from here:
//
//   import { portrait, portraitStar, portraitWords, PORTRAIT_COLUMNS } from "../../lib/portrait";
//   await stars.loadColumns(PORTRAIT_COLUMNS);                  // five small columns
//   const star = portraitStar(stars, row, name);                // figures, missing ones null
//   const { text, colour, form } = portrait(star, { cols: 21, rows: 11 });
//   const { alt, caption } = portraitWords(star, { cols: 21, rows: 11 });
//
// The drawing (`portrait.ts`), the words (`words.ts`) and the catalogue bridge (`figures.ts`)
// are separate files so that the rule can be read, and changed, alone. The component that
// puts them on the page is in `components/portrait/`.
export { DEFAULT_COLS, DEFAULT_ROWS, GLYPHS, MAX_GRID, colourOf, discRows, grain, LARGEST_SUNS, MIN_DISC_ROWS, portrait, resolveGrid, SMALLEST_SUNS, type Drawing, type Figures, type Form, type Grid } from "./portrait";
export { PORTRAIT_COLUMNS, portraitStar } from "./figures";
export { plainNumber, portraitWords, type PortraitStar, type Words } from "./words";
