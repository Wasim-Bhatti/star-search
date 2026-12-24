// Study tier: SUPPORTING
//
// Opens a table the visitor already has (CSV, TSV, VOTable or FITS), works out which columns say
// where things are, and turns each row into a place in space. All of it happens in the browser:
// the file is never sent anywhere.
//
// Approach and trade-offs:
//   Astronomers' tables name the same thing in many ways (RA, RAJ2000, _RAJ2000, ra_deg), so we
//   guess from the name and unit, show the guess, and let it be changed. Distances come in four
//   kinds. A parallax turns into a distance by 1 / parallax, which is only fair when its error is
//   small; where the table gives the error, rows worse than one part in five are left out, and
//   rows with none or a negative one always are. A redshift becomes the distance today, with the
//   same numbers for the universe as our own data (Planck 2018), by adding up the way in small
//   steps. With no distance at all, things are put on a ball round the Sun, and that is said.
//   How many rows were left out, and why, is always told.
import { fromSky } from "../space/worlds";
import { place, type Vec3 } from "../space/frame";
import { readFits, TableError } from "./fits";

export type Column = { readonly name: string; readonly unit: string; readonly numbers?: Float64Array; readonly text?: readonly string[] };
export type Table = { readonly rows: number; readonly columns: readonly Column[] };
export const ROLES = ["ra", "dec", "l", "b", "parallax", "parallaxError", "distance", "redshift", "name"] as const;
export type Role = (typeof ROLES)[number];
export type Meaning = Partial<Record<Role, number>>;
export type DistanceUnit = "pc" | "kpc" | "Mpc" | "ly";
export type Placed = { readonly at: Float32Array; readonly row: Uint32Array; readonly leftOut: number; readonly how: string; readonly reach: number };
export { TableError };

const MOST_BYTES = 300e6;
const MOST_ROWS = 2_000_000;
/** Light years in each unit of distance. */
const LY: Record<DistanceUnit, number> = { pc: 3.261563777, kpc: 3261.563777, Mpc: 3.261563777e6, ly: 1 };
export const SHELL_LY = 1000;

export async function openTable(file: File): Promise<Table> {
  if (file.size > MOST_BYTES) throw new TableError("This file is bigger than 300 MB, which is more than a page should hold.");
  const buffer = await file.arrayBuffer();
  const head = new TextDecoder("latin1").decode(buffer.slice(0, 600));
  const first = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  if (first[0] === 0x1f && first[1] === 0x8b) throw new TableError("This file is zipped. Unpack it first.");
  const table = head.startsWith("SIMPLE  =") ? readFits(buffer) : /<VOTABLE|<\?xml/i.test(head) ? readVoTable(new TextDecoder().decode(buffer)) : readText(new TextDecoder().decode(buffer));
  if (table.rows === 0) throw new TableError("The table has no rows.");
  if (table.rows > MOST_ROWS) throw new TableError("This table has more than two million rows. Cut it down first.");
  return table;
}

const asColumn = (name: string, unit: string, cells: readonly string[]): Column => {
  const numbers = new Float64Array(cells.length);
  let words = 0;
  cells.forEach((c, i) => {
    const t = c.trim();
    numbers[i] = t === "" || /^(null|nan|--?|n\/a)$/i.test(t) ? NaN : Number(t);
    if (numbers[i] !== numbers[i] && t !== "" && !/^(null|nan|--?|n\/a)$/i.test(t)) words++;
  });
  return words > cells.length * 0.02 ? { name, unit, text: cells } : { name, unit, numbers };
};

/** Comma, tab, semicolon or bar between the cells, names in the first line, "#" for remarks. */
export function readText(text: string): Table {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "" && !l.startsWith("#"));
  if (lines.length < 2) throw new TableError("This does not look like a table: it needs a line of names and then rows.");
  const between = [",", "\t", ";", "|"].reduce((a, b) => (lines[0].split(b).length > lines[0].split(a).length ? b : a));
  const cells = (line: string): string[] => {
    if (!line.includes('"')) return line.split(between);
    const out: string[] = [];
    let cell = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"' && quoted && line[i + 1] === '"') { cell += '"'; i++; }
      else if (line[i] === '"') quoted = !quoted;
      else if (line[i] === between && !quoted) { out.push(cell); cell = ""; }
      else cell += line[i];
    }
    return [...out, cell];
  };
  const names = cells(lines[0]).map((n) => n.trim());
  if (names.length < 2) throw new TableError("This does not look like a table: we found only one column.");
  let body = lines.slice(1).map(cells);
  // VizieR writes a line of units and a line of dashes under the names.
  const dashes = body.findIndex((r) => r.every((c) => /^-+$/.test(c.trim())));
  const units = dashes === 1 ? body[0].map((u) => u.trim()) : [];
  if (dashes >= 0 && dashes < 3) body = body.slice(dashes + 1);
  return { rows: body.length, columns: names.map((name, i) => asColumn(name || `column ${i + 1}`, units[i] ?? "", body.map((r) => r[i] ?? ""))) };
}

export function readVoTable(text: string): Table {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length > 0) throw new TableError("This VOTable is not well-formed XML.");
  const table = doc.getElementsByTagNameNS("*", "TABLE")[0];
  if (table === undefined) throw new TableError("There is no table in this VOTable.");
  const fields = [...table.children].filter((f) => f.localName === "FIELD");
  const rows = [...table.getElementsByTagNameNS("*", "TR")];
  if (rows.length === 0) throw new TableError("The rows of this VOTable are packed as binary. Save it as TABLEDATA, CSV or FITS and try again.");
  const cells = rows.map((r) => [...r.children].map((d) => d.textContent ?? ""));
  return { rows: rows.length, columns: fields.map((f, i) => asColumn(f.getAttribute("name") ?? `column ${i + 1}`, f.getAttribute("unit") ?? "", cells.map((r) => r[i] ?? ""))) };
}

const NAMES: Record<Role, RegExp> = {
  ra: /^_?(ra|alpha|raj2000|ra_?(icrs|deg|j2000)|right_?ascension)$/i,
  dec: /^_?(de|dec|delta|dej2000|decj2000|de_?c?_?(icrs|deg|j2000)|declination)$/i,
  l: /^_?(l|glon|gal_?l(on)?|glon_?deg)$/i,
  b: /^_?(b|glat|gal_?b|gal_?lat|glat_?deg)$/i,
  parallax: /^(plx|parallax|parallax_mas)$/i,
  parallaxError: /^(e_plx|parallax_error|plx_err(or)?|parallax_err)$/i,
  distance: /^(d|dist(ance)?(_?(pc|kpc|mpc|ly))?|rgeo|r_med_geo|r_est|rpgeo|dist50|dmpc|dkpc)$/i,
  redshift: /^(z|redshift|z_?(spec|best|cmb|helio|phot)?|zsp|zph)$/i,
  name: /^(name|main_?id|id|source_id|designation|object|hip|hd|star|gaia(dr3)?)$/i,
};
export function guess(t: Table): Meaning {
  const out: Meaning = {};
  for (const role of ROLES) {
    const i = t.columns.findIndex((c) => NAMES[role].test(c.name.trim()) && (role === "name" || c.numbers !== undefined));
    if (i >= 0) out[role] = i;
  }
  return out;
}
export function unitOf(c: Column | undefined): DistanceUnit {
  const said = `${c?.unit ?? ""} ${c?.name ?? ""}`;
  return /mpc/i.test(said) ? "Mpc" : /kpc/i.test(said) ? "kpc" : /\b(ly|lyr|light)/i.test(said) || /_ly$/i.test(said) ? "ly" : "pc";
}

/** Distance today in light years for a redshift, in a flat universe (Planck 2018): c / H summed over the way. */
export function redshiftToLy(z: number): number {
  const [H0, matter, light] = [67.66, 0.30966, 9.13e-5];
  const n = 64;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    // Even steps in the logarithm of (1 + z), and Simpson's weights 1 4 2 4 ... 4 1.
    const a = (1 + z) ** (i / n);
    sum += (i === 0 || i === n ? 1 : i % 2 === 1 ? 4 : 2) * (a / Math.sqrt(matter * a ** 3 + light * a ** 4 + 1 - matter - light));
  }
  return ((299_792.458 / H0) * (Math.log(1 + z) / (3 * n)) * sum) * LY.Mpc;
}

/** Every row that can be placed, in light years from the Sun, in the 3D view's axes. */
export function placeRows(t: Table, m: Meaning, unit: DistanceUnit): Placed {
  const col = (r: Role): Float64Array | undefined => (m[r] === undefined ? undefined : t.columns[m[r]].numbers);
  const [ra, dec, l, b, plx, bad, dist, z] = (["ra", "dec", "l", "b", "parallax", "parallaxError", "distance", "redshift"] as const).map(col);
  const sky = ra !== undefined && dec !== undefined ? "icrs" : l !== undefined && b !== undefined ? "galactic" : null;
  if (sky === null) throw new TableError("We need two columns that say where each thing is on the sky: right ascension and declination, or galactic longitude and latitude.");
  const how = dist !== undefined ? `Distances are the table's own, in ${unit}.`
    : z !== undefined ? "Distances are worked out from redshift: how far away each is today, for the universe the Planck spacecraft measured."
      : plx !== undefined ? `Distances are 1 / parallax.${bad !== undefined ? " Rows whose error is more than a fifth of the parallax are left out." : " The table gives no errors, so some may be far off."}`
        : `The table gives no distances, so everything is put on a ball ${SHELL_LY.toLocaleString("en-GB")} light years round the Sun.`;
  const ly = (i: number): number =>
    dist !== undefined ? dist[i] * LY[unit] : z !== undefined ? (z[i] > 0 && z[i] < 1100 ? redshiftToLy(z[i]) : NaN)
      : plx !== undefined ? (plx[i] > 0 && !(bad !== undefined && !(bad[i] / plx[i] <= 0.2)) ? (1000 / plx[i]) * LY.pc : NaN) : SHELL_LY;
  const at: number[] = [];
  const row: number[] = [];
  const far: number[] = [];
  for (let i = 0; i < t.rows; i++) {
    const d = ly(i);
    const [x, y] = sky === "icrs" ? [ra![i], dec![i]] : [l![i], b![i]];
    if (!(d > 0) || !(x >= -360 && x <= 360) || !(y >= -90 && y <= 90)) continue;
    const p: Vec3 = sky === "icrs" ? (fromSky(x, y).map((c) => c * d) as unknown as Vec3) : place(x, y, d);
    at.push(...p);
    row.push(i);
    far.push(d);
  }
  if (row.length === 0) throw new TableError("No row of this table has both a place on the sky and a distance we can use.");
  far.sort((p, q) => p - q);
  return { at: new Float32Array(at), row: new Uint32Array(row), leftOut: t.rows - row.length, how, reach: far[Math.floor(far.length * 0.6)] };
}
