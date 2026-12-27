// Study tier: PLUMBING
//
// Prints what was on the page when a browser test failed. On GitHub nothing but the log is kept, and "element not found" does not
// say what stood there instead.
import { test } from "@playwright/test";

export function sayWhatWasThere(): void {
  test.afterEach(async ({ page }, info) => {
    if (info.status === info.expectedStatus) return;
    const shown = await page.locator("body").innerText({ timeout: 5000 }).catch((e: unknown) => `the page gave no answer: ${String(e)}`);
    console.log(`At the end of "${info.title}" the page was ${page.url()} and showed:\n${shown.slice(0, 1500)}`);
  });
}
