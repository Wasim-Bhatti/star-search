// Study tier: PLUMBING
//
// A view as a link: the chosen star, the arrangement and the filter, after the "#" of the address, where
// it is never sent to a server. What comes back is read as untrusted text: only known names, only
// plain numbers in range, and anything else is ignored.
import type { ArrangementId } from "../arrange";
import { RANGES, SWITCHES, type Limits } from "./filter";

export type View = {
  /** Our own star number (`star_id`), or null. */
  readonly star: number | null;
  readonly arrangement: ArrangementId;
  readonly limits: Limits;
};

const NUMBER = /^\d{1,12}(\.\d{1,6})?$/;
const numberOf = (s: string | undefined): number | undefined => (s !== undefined && NUMBER.test(s) ? Number(s) : undefined);

export function toHash(v: View): string {
  const q = new URLSearchParams();
  if (v.star !== null) q.set("star", String(v.star));
  if (v.arrangement !== "around") q.set("view", v.arrangement);
  for (const id of RANGES) {
    const l = v.limits[id];
    if (l?.from !== undefined || l?.to !== undefined) q.set(id, `${l.from ?? ""}~${l.to ?? ""}`);
  }
  for (const id of SWITCHES) if (v.limits[id] === true) q.set(id, "1");
  const s = q.toString();
  return s === "" ? "" : `#${s}`;
}

export function fromHash(hash: string): View {
  const q = new URLSearchParams(hash.slice(0, 1000).replace(/^#/, ""));
  const limits: Record<string, unknown> = {};
  for (const id of RANGES) {
    const [a, b] = (q.get(id) ?? "").split("~");
    const from = numberOf(a);
    const to = numberOf(b);
    if (from !== undefined || to !== undefined) limits[id] = { ...(from !== undefined ? { from } : {}), ...(to !== undefined ? { to } : {}) };
  }
  for (const id of SWITCHES) if (q.get(id) === "1") limits[id] = true;
  const star = numberOf(q.get("star") ?? undefined);
  const view = q.get("view");
  return { star: star !== undefined && Number.isInteger(star) ? star : null, arrangement: view === "colour" || view === "light" ? view : "around", limits: limits as Limits };
}
