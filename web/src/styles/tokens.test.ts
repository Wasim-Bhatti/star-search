// Study tier: PLUMBING
//
// Checks the design tokens against the values in docs/design (MAP_CONCEPT.md and
// BUILD_NOTES.md), so a stray edit to tokens.css is caught.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseTokens } from "../../scripts/contrast.mjs";

const tokens = parseTokens(readFileSync(new URL("./tokens.css", import.meta.url), "utf8"));

// BLACKBODY in docs/design/concept/source/build-concept-v2.mjs
const RAMP: [number, [number, number, number]][] = [
  [3000, [255, 180, 107]], [3500, [255, 195, 138]], [4000, [255, 206, 166]], [4500, [255, 218, 187]],
  [5000, [255, 228, 206]], [5500, [255, 237, 222]], [6000, [255, 243, 239]], [6500, [255, 249, 253]],
  [7000, [245, 243, 255]], [8000, [227, 232, 255]], [10000, [204, 219, 255]], [13000, [188, 208, 255]],
  [20000, [168, 197, 255]],
];

describe("tokens", () => {
  it("has the named colours", () => {
    expect(tokens["--ground"]).toBe("#11110f");
    expect(tokens["--text"]).toBe("#edebe6");
    expect(tokens["--muted"]).toBe("#a9a59d");
    expect(tokens["--faint"]).toBe("#807c75");
    expect(tokens["--line"]).toBe("#3a3935");
    expect(tokens["--accent"]).toBe("#e3c58a");
    expect(tokens["--sky"]).toBe("#0c0c0b");
    expect(tokens["--veil"]).toBe("rgba(17, 17, 15, 0.88)");
    expect(tokens["--selected"]).toBe("#2a2925");
  });

  it("has all 13 steps of the star ramp, matching the concept's blackbody table", () => {
    for (const [k, [r, g, b]] of RAMP) {
      const hex = "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
      expect(tokens[`--star-${k}`]).toBe(hex);
    }
    expect(Object.keys(tokens).filter((k) => k.startsWith("--star-"))).toHaveLength(13);
  });

  it("keeps touch targets at 44 px", () => {
    expect(tokens["--tap"]).toBe("2.75rem");
  });
});
