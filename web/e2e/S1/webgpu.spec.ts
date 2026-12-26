// Study tier: PLUMBING
//
// The worlds drawn with Three.js on WebGPU, in a browser whose graphics card is made of software:
// it starts by itself, draws the Earth, and nothing is refused by the security policy.
import { expect, test } from "@playwright/test";

test.use({
  contextOptions: { reducedMotion: "reduce" }, viewport: { width: 700, height: 500 }, screen: { width: 1400, height: 900 },
  launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ["--enable-unsafe-webgpu", "--use-webgpu-adapter=swiftshader", "--enable-features=Vulkan", "--use-vulkan=swiftshader", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
});

test("the Earth is drawn with WebGPU: blue and white, dark on its night side", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/#body-Earth");
  await page.waitForLoadState("load");
  test.skip(!(await page.evaluate(async () => "gpu" in navigator && (await navigator.gpu.requestAdapter()) !== null)), "no WebGPU in this browser");
  await expect(page.locator(".space")).toHaveAttribute("data-worlds", "webgpu", { timeout: 60_000 });
  const layer = page.locator("canvas.space__over");
  /** Of the WebGPU canvas alone: how much is covered, and the average colour of what is. */
  const look = () => layer.evaluate(async (c: HTMLCanvasElement) => {
    await new Promise(requestAnimationFrame);
    const small = new OffscreenCanvas(140, 100).getContext("2d")!;
    small.drawImage(c, 0, 0, 140, 100);
    const d = small.getImageData(0, 0, 140, 100).data;
    let [n, r, b, most] = [0, 0, 0, 0];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { n++; r += d[i]; b += d[i + 2]; most = Math.max(most, d[i + 1]); }
    return { covered: n / 14_000, red: r / n, blue: b / n, most };
  });
  await page.getByRole("button", { name: "Close", exact: true }).click(); // without the card the Earth has the whole window
  await page.locator(".space__picture").focus();
  // A WebGPU canvas can be read only in the moment it was drawn, so draw and read until both meet.
  let earth = await look();
  await expect.poll(async () => { await page.keyboard.press("ArrowLeft"); earth = await look(); return earth.covered; }, { timeout: 60_000 }).toBeGreaterThan(0.1);
  expect(earth.covered).toBeLessThan(0.5);
  expect(earth.blue).toBeGreaterThan(earth.red * 1.1);
  expect(earth.most).toBeGreaterThan(200); // clouds in the sun
  expect(errors).toEqual([]);
});

test("a window that says its screen is tiny while it opens still gets the WebGPU worlds", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    let [w, h] = [0, 0];
    Object.defineProperty(window.screen, "width", { get: () => w });
    Object.defineProperty(window.screen, "height", { get: () => h });
    Object.assign(window, { growScreen: () => { [w, h] = [1400, 900]; } });
  });
  await page.goto("/#body-Earth");
  test.skip(!(await page.evaluate(async () => "gpu" in navigator && (await navigator.gpu.requestAdapter()) !== null)), "no WebGPU in this browser");
  await expect(page.getByRole("button", { name: /^Time:/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".space")).toHaveAttribute("data-worlds", "webgl");
  await page.evaluate(() => (window as unknown as { growScreen: () => void }).growScreen());
  await page.setViewportSize({ width: 720, height: 500 });
  await expect(page.locator(".space")).toHaveAttribute("data-worlds", "webgpu", { timeout: 60_000 });
});
