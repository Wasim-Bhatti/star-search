// Study tier: CORE
//
// Learning map: how a FITS file is laid out, and how to read numbers out of raw bytes.
//   Row 58 of docs/learning/LEARNING_MAP.md; walkthrough: docs/learning/walkthroughs/2026-12-24-fits.md
//
// What to understand:
//   1. FITS has been astronomy's file format since 1981. A file is a row of parts ("HDUs"), each a
//      header and then its data, both padded to whole blocks of 2,880 bytes: a whole number of
//      words on every computer of the time.
//   2. The header is plain text in lines of exactly 80 characters: KEYWORD = value / comment. It
//      says everything about the bytes after it. Nothing in the data itself says what it is.
//   3. A table is stored row by row, each row the same length, so the value of column c in row r
//      sits at start + r * (row length) + (bytes of the columns before c).
//   4. Numbers have their biggest byte first. Most computers today keep it last, so they must be
//      turned round; `DataView` does it when the "little-endian" argument is left out.
//
// Why it is written this way:
//   The file comes from a stranger, or from a half-finished download. So every size is checked
//   against the bytes that are really there before anything is allocated or read, and a header
//   that promises more than the file holds is an error and not a crash.
//
// Alternatives considered:
//   A library (fitsjs, js-fits) reads images and compressed parts too, but has not been kept up,
//   and would be the biggest part of this page. Tables need these hundred lines.
//
// Check yourself:
//   A row holds one 'E', one 'D' and '8A'. How long is it, and where is the D of row 3 (counting
//   from 0) if the data starts at byte 5760? (20 bytes; 5760 + 3 * 20 + 4 = 5824.)
import type { Column, Table } from "./table";

const BLOCK = 2880;
const CARD = 80;
/** Bytes for one element of each type; X counts bits. */
const SIZE: Record<string, number> = { L: 1, B: 1, I: 2, J: 4, K: 8, A: 1, E: 4, D: 8, C: 8, M: 16, P: 8, Q: 16 };
export class TableError extends Error {}

type Header = Map<string, string | number | boolean>;

function readHeader(bytes: Uint8Array, from: number): { header: Header; next: number } {
  const header: Header = new Map();
  for (let at = from; at + CARD <= bytes.length; at += CARD) {
    const card = String.fromCharCode(...bytes.subarray(at, at + CARD));
    const key = card.slice(0, 8).trim();
    if (key === "END") return { header, next: from + Math.ceil((at + CARD - from) / BLOCK) * BLOCK };
    if (card.slice(8, 10) !== "= ") continue;
    const text = /^\s*'((?:[^']|'')*)'/.exec(card.slice(10));
    const plain = card.slice(10).split("/")[0].trim();
    // Two quotes in a row stand for one, and "1.0D3" is Fortran's way of writing 1000.
    header.set(key, text !== null ? text[1].replace(/''/g, "'").trimEnd() : plain === "T" ? true : plain === "F" ? false : Number(plain.replace(/D/i, "E")));
  }
  throw new TableError("The file ends in the middle of a header.");
}

const whole = (h: Header, key: string, most: number): number => {
  const v = h.get(key) ?? 0;
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > most) throw new TableError(`The header's ${key} makes no sense.`);
  return v;
};

/** Reads the first table in a FITS file. */
export function readFits(buffer: ArrayBuffer): Table {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  for (let at = 0; at < bytes.length; ) {
    const { header: h, next } = readHeader(bytes, at);
    const axes = whole(h, "NAXIS", 999);
    let size = axes === 0 ? 0 : Math.abs(Number(h.get("BITPIX") ?? 8)) / 8;
    for (let i = 1; i <= axes; i++) size *= whole(h, `NAXIS${i}`, 2 ** 40);
    size = (size + whole(h, "PCOUNT", 2 ** 40)) * Math.max(1, whole(h, "GCOUNT", 1));
    if (h.get("XTENSION") !== "BINTABLE") {
      at = next + Math.ceil(size / BLOCK) * BLOCK;
      continue;
    }
    if (h.get("ZTABLE") === true || h.get("ZIMAGE") === true) throw new TableError("This table is compressed. Save it without compression and try again.");
    const [width, rows] = [whole(h, "NAXIS1", 1e6), whole(h, "NAXIS2", 1e8)];
    if (next + width * rows > bytes.length) throw new TableError("The file is shorter than its header says.");
    const columns: Column[] = [];
    let start = next;
    for (let c = 1; c <= whole(h, "TFIELDS", 999); c++) {
      const form = /^(\d*)([LXBIJKAEDCMPQ])/.exec(String(h.get(`TFORM${c}`) ?? "").trim());
      if (form === null) throw new TableError(`Column ${c} has a type we do not know.`);
      const [count, type] = [form[1] === "" ? 1 : Number(form[1]), form[2]];
      const long = type === "X" ? Math.ceil(count / 8) : count * SIZE[type];
      if (start + long > next + width) throw new TableError("The columns are wider than the row.");
      const name = String(h.get(`TTYPE${c}`) ?? `column ${c}`);
      const unit = String(h.get(`TUNIT${c}`) ?? "");
      const [scale, zero, none] = [Number(h.get(`TSCAL${c}`) ?? 1), Number(h.get(`TZERO${c}`) ?? 0), h.get(`TNULL${c}`)];
      const place = start;
      if (type === "A") {
        const values = Array.from({ length: rows }, (_, r) => new TextDecoder("latin1").decode(bytes.subarray(place + r * width, place + r * width + long)).replace(/\0.*$/s, "").trim());
        columns.push({ name, unit, text: values });
      } else if (count === 1 && "BIJKED".includes(type)) {
        const read = (p: number): number => (type === "E" ? view.getFloat32(p) : type === "D" ? view.getFloat64(p) : type === "J" ? view.getInt32(p) : type === "I" ? view.getInt16(p) : type === "K" ? Number(view.getBigInt64(p)) : bytes[p]);
        const values = new Float64Array(rows);
        for (let r = 0; r < rows; r++) {
          const v = read(place + r * width);
          values[r] = v === none ? NaN : v * scale + zero;
        }
        columns.push({ name, unit, numbers: values });
      } // lists inside a cell, flags and complex numbers are not places or names, so they are passed over
      start += long;
    }
    return { rows, columns };
  }
  throw new TableError("There is no table in this file. Pictures in FITS cannot be shown here yet.");
}
