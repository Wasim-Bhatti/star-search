// Study tier: PLUMBING
//
// Prints what was on the page when a browser test failed. On GitHub nothing but the log is kept, and "element not found" does not
// say what stood there instead. It also lists when the page stood still for over a second: a machine without a graphics card
// can take seconds for one picture, and then nothing else gets its turn.
import { test } from "@playwright/test";

export function sayWhatWasThere(): void {
  test.beforeEach(({ page }) => page.addInitScript(() => {
    const stops: string[] = [];
    Object.assign(window, { stops });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => e.duration > 1000 && stops.push(`${(e.startTime / 1000).toFixed(1)} s for ${(e.duration / 1000).toFixed(1)} s`))).observe({ type: "longtask", buffered: true });
  }));
  test.afterEach(async ({ page }, info) => {
    if (info.status === info.expectedStatus) return;
    const shown = await page.locator("body").innerText({ timeout: 5000 }).catch((e: unknown) => `the page gave no answer: ${String(e)}`);
    const stops = await page.evaluate(() => `${(window as unknown as { stops: string[] }).stops.join(", ") || "never"}; now ${(performance.now() / 1000).toFixed(1)} s`).catch(() => "not known");
    console.log(`At the end of "${info.title}" the page was ${page.url()}. It stood still at: ${stops}. It showed:\n${shown.slice(0, 1500)}`);
  });
}
