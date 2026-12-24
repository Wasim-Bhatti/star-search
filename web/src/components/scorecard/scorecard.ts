// Study tier: PLUMBING
//
// Reads `scorecard.json`, the results of checking the shipped files against other people's
// measurements (`src/starsearch/truth/score.py` writes it). Like every file from the network it
// is checked at the door, and shown only as text.
import { DataError } from "../../lib/data";

export type Check = {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
  readonly against: string;
  /** True when the measurements were not used to build the map, so the check can show we are right. */
  readonly independent: boolean;
  /** Good by our own standard. False is shown as such: a check can hold steady and still not be good. */
  readonly good: boolean;
  readonly note: string;
};
export type Scorecard = { readonly built: string; readonly checks: readonly Check[] };

const FILE = "scorecard.json";
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

export function parseScorecard(json: unknown): Scorecard {
  const text = (v: unknown, what: string, max: number, empty = false): string => {
    if (typeof v !== "string" || v.length > max || (v === "" && !empty)) throw new DataError(FILE, "type", `${what} must be text`);
    return v;
  };
  const flag = (v: unknown, what: string): boolean => {
    if (typeof v !== "boolean") throw new DataError(FILE, "type", `${what} must be true or false`);
    return v;
  };
  if (!isRecord(json) || json.format !== "star-search-scorecard" || json.version !== 1) throw new DataError(FILE, "format", "not a version 1 scorecard");
  if (!Array.isArray(json.checks) || json.checks.length < 1 || json.checks.length > 60) throw new DataError(FILE, "length", "1 to 60 checks are expected");
  return {
    built: text(json.data_built, "the date", 10),
    checks: json.checks.map((c: unknown) => {
      if (!isRecord(c)) throw new DataError(FILE, "type", "a check is not an object");
      return {
        id: text(c.id, "a check's id", 40),
        question: text(c.question, "a question", 200),
        answer: text(c.answer, "an answer", 400),
        against: text(c.against, "a source", 200),
        independent: flag(c.independent, "independent"),
        good: flag(c.good, "good"),
        note: text(c.note, "a note", 400, true),
      };
    }),
  };
}
