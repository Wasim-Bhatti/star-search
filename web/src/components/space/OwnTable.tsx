// Study tier: SUPPORTING
//
// "Open your own table": choose or drop a file, check what we think its columns mean, see it in space.
//
// Approach and trade-offs:
//   The guess is shown as ordinary lists that can be changed, and the picture follows at once.
//   The reading code is fetched only when a file is opened, so visitors who never do pay nothing.
//   The file stays in this browser tab: nothing is sent, and nothing is kept.
import { useEffect, useRef, useState } from "react";
import type { DistanceUnit, Meaning, Placed, Role, Table } from "../../lib/open/table";
import type { Universe } from "../../lib/space/engine";
import { PillButton } from "../frame";

const WORDS: Record<Role, string> = {
  ra: "Right ascension", dec: "Declination", l: "Galactic longitude", b: "Galactic latitude", parallax: "Parallax (thousandths of a second of arc)",
  parallaxError: "Error of the parallax", distance: "Distance", redshift: "Redshift", name: "Name",
};
export type Opened = { readonly file: string; readonly table: Table; readonly meaning: Meaning; readonly unit: DistanceUnit; readonly placed: Placed | null };

export function OwnTable({ universe, dropped, onOpened }: { universe: Universe | null; dropped: File | null; onOpened: (o: Opened | null) => void }) {
  const [opened, setOpened] = useState<Opened | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const show = async (o: Opened) => {
    if (universe === null) return;
    const { placeRows, TableError } = await import("../../lib/open/table");
    try {
      const placed = placeRows(o.table, o.meaning, o.unit);
      const names = o.meaning.name === undefined ? undefined : o.table.columns[o.meaning.name];
      universe.setOwn({ at: placed.at, reach: placed.reach, name: (i) => (names?.text?.[placed.row[i]] ?? names?.numbers?.[placed.row[i]]?.toString() ?? `Row ${placed.row[i] + 1}`) });
      setProblem(null);
      setOpened({ ...o, placed });
      onOpened({ ...o, placed });
    } catch (e) {
      if (!(e instanceof TableError)) throw e;
      setProblem(e.message);
      setOpened({ ...o, placed: null });
    }
  };
  const open = async (file: File) => {
    setBusy(true);
    setProblem(null);
    const { guess, openTable, TableError, unitOf } = await import("../../lib/open/table");
    try {
      const table = await openTable(file);
      const meaning = guess(table);
      await show({ file: file.name, table, meaning, unit: unitOf(meaning.distance === undefined ? undefined : table.columns[meaning.distance]), placed: null });
    } catch (e) {
      if (!(e instanceof TableError)) throw e;
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => { if (dropped !== null) void open(dropped); }, [dropped]);

  const change = (role: Role, value: string) => {
    if (opened === null) return;
    const meaning = { ...opened.meaning };
    if (value === "") delete meaning[role];
    else meaning[role] = Number(value);
    void show({ ...opened, meaning });
  };
  return (
    <div className="own">
      <h2>Open your own table</h2>
      <p>FITS, VOTable, CSV or TSV, with places on the sky and, if you have them, distances. The file stays on your device: nothing is sent anywhere.</p>
      <input ref={input} type="file" accept=".fits,.fit,.vot,.xml,.csv,.tsv,.txt" className="own__file" aria-label="Choose a table"
        onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f !== undefined) void open(f); }} />
      {busy ? <p role="status">Reading…</p> : null}
      {problem !== null ? <p role="alert" className="own__problem">{problem}</p> : null}
      {opened !== null ? (
        <>
          {opened.placed !== null ? (
            <p role="status">{opened.placed.row.length.toLocaleString("en-GB")} of {opened.table.rows.toLocaleString("en-GB")} rows are in the picture, in orange.{opened.placed.leftOut > 0 ? ` ${opened.placed.leftOut.toLocaleString("en-GB")} are left out, because they have no usable place or distance.` : ""} {opened.placed.how}</p>
          ) : null}
          <details>
            <summary>What the columns mean</summary>
            {(Object.keys(WORDS) as Role[]).map((role) => (
              <label key={role}>{WORDS[role]}
                <select value={opened.meaning[role]?.toString() ?? ""} onChange={(e) => change(role, e.currentTarget.value)}>
                  <option value="">None</option>
                  {opened.table.columns.map((c, i) => <option key={i} value={i}>{c.name}{c.unit !== "" ? ` (${c.unit})` : ""}</option>)}
                </select>
              </label>
            ))}
            {opened.meaning.distance !== undefined ? (
              <label>Unit of the distance
                <select value={opened.unit} onChange={(e) => void show({ ...opened, unit: e.currentTarget.value as DistanceUnit })}>
                  {["pc", "kpc", "Mpc", "ly"].map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </label>
            ) : null}
          </details>
          <PillButton onClick={() => { universe?.setOwn(null); setOpened(null); setProblem(null); onOpened(null); if (input.current !== null) input.current.value = ""; }}>Take it away</PillButton>
        </>
      ) : null}
    </div>
  );
}
