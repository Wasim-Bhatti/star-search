// Study tier: PLUMBING
//
// Checks the rule-finder on small pages, then on the real built pages when `dist/` exists.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findProblems } from "./html-rules.mjs";

describe("findProblems", () => {
  it("accepts a page with external scripts and styles from the same site", () => {
    const html = `<link rel="stylesheet" href="/a.css"><script type="module" src="/a.js"></script><p>Hi</p>`;
    expect(findProblems(html)).toEqual([]);
  });
  it("finds inline script, style, handlers and other sites", () => {
    expect(findProblems("<script>alert(1)</script>")).toHaveLength(1);
    expect(findProblems("<style>a{}</style>")).toHaveLength(1);
    expect(findProblems('<p style="color:red">x</p>')).toHaveLength(1);
    expect(findProblems('<button onclick="go()">x</button>')).toHaveLength(1);
    expect(findProblems('<a href="javascript:go()">x</a>')).toHaveLength(1);
    expect(findProblems('<script src="https://cdn.example/x.js"></script>')).toHaveLength(1);
    expect(findProblems('<link rel="stylesheet" href="//fonts.example/x.css">')).toHaveLength(1);
  });
  it("lets a plain link to another site be (a link is not a request)", () => {
    expect(findProblems('<a href="https://example.org">source</a>')).toEqual([]);
  });
});

describe("built pages", () => {
  const pages = ["index.html", "how-it-works/index.html", "about-the-data/index.html", "how-accurate/index.html"];
  const built = existsSync(new URL("../dist/index.html", import.meta.url));
  it.runIf(built).each(pages)("%s has no inline script or style and loads nothing from another site", (page) => {
    const html = readFileSync(new URL(`../dist/${page}`, import.meta.url), "utf8");
    expect(findProblems(html)).toEqual([]);
  });
});
