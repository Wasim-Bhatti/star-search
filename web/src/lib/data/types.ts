// Study tier: PLUMBING
//
// Shared types for the data adapter (F1): the error every refused file raises, the three
// distance-class codes, and the shapes the other packages receive. Other packages import
// these and never redefine them (`docs/architecture/front-end.md`).

/** The three distance classes (Wasim, 2026-12-13), as the fixed codes the adapter uses. */
export const DIST_SURE = 0;
export const DIST_ROUGH = 1;
export const DIST_UNKNOWN = 2;
export type DistClassCode = typeof DIST_SURE | typeof DIST_ROUGH | typeof DIST_UNKNOWN;
/** Labels as the files write them, indexed by the fixed code above. */
export const DIST_LABELS = ["sure", "rough", "unknown"] as const;

/**
 * A file that failed a check at the boundary. `file` and `rule` say which file and which
 * rule, for the console and the tests. `plain` is the sentence a visitor may read.
 */
export class DataError extends Error {
  readonly file: string;
  readonly rule: string;
  readonly plain: string;

  constructor(file: string, rule: string, detail: string) {
    super(`${file}: ${detail} (rule: ${rule})`);
    this.name = "DataError";
    this.file = file;
    this.rule = rule;
    this.plain =
      "The star files did not pass their safety checks, so the map is not drawing any stars. " +
      "Please try again later.";
  }
}

/** The sentence to show a visitor when loading failed, for any kind of failure. */
export function plainMessage(error: unknown): string {
  return error instanceof DataError
    ? error.plain
    : "The star files could not be loaded. Please check your connection and try again.";
}
