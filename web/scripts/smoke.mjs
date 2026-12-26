// Study tier: PLUMBING
//
// Opens a running copy of the site the way a visitor would and checks that it works: the version
// it says it is, the map draws, search finds Algol, and the outer universe loads. A push is not
// finished until this passes on the deployed address (docs/quality/release-checklist.md).
//
//   node scripts/smoke.mjs https://address [--commit <sha>]
//
// Vercel keeps previews private. To look at one, make a "Protection Bypass for Automation" secret in
// the project's settings and put it in the environment as VERCEL_BYPASS. It is sent as a header to
// that address only, and never printed.
import { chromium } from "@playwright/test";

const address = process.argv[2];
const wanted = process.argv.includes("--commit") ? process.argv[process.argv.indexOf("--commit") + 1] : null;
if (!address || !/^https?:\/\//.test(address)) {
  console.error("Usage: node scripts/smoke.mjs <address> [--commit <sha>]");
  process.exit(2);
}
const origin = new URL(address).origin;
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
if (process.env.VERCEL_BYPASS)
  await page.route(`${origin}/**`, (route) => route.continue({ headers: { ...route.request().headers(), "x-vercel-protection-bypass": process.env.VERCEL_BYPASS } }));
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

/** The share of the picture that is not the dark background. */
async function lit(what = "#map") {
  const shot = (await page.locator(what).screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const pen = canvas.getContext("2d");
    pen.drawImage(image, 0, 0);
    const p = pen.getImageData(0, 0, canvas.width, canvas.height).data;
    let bright = 0;
    for (let i = 0; i < p.length; i += 4) if (Math.max(p[i], p[i + 1], p[i + 2]) > 60) bright++;
    return bright / (p.length / 4);
  }, shot);
}

try {
  const reply = await page.goto(origin, { waitUntil: "load", timeout: 60_000 });
  check(reply?.ok() === true && new URL(page.url()).origin === origin, `the page answers at ${origin} (${reply?.status()})`);
  const version = await page.evaluate(() => fetch("/version.json").then((r) => (r.ok ? r.json() : null), () => null));
  check(version !== null, `it says which version it is: ${version?.commit ?? "no version.json"}`);
  if (wanted) check(Boolean(version?.commit?.startsWith(wanted.slice(0, 7))), `that is the version asked for, ${wanted.slice(0, 7)}`);
  await page.locator(".space__where", { hasText: "You are" }).waitFor({ timeout: 90_000 });
  check((await lit(".space__picture")) > 0.0005, "the front page draws the 3D view");
  await page.goto(`${origin}/map`, { waitUntil: "load", timeout: 60_000 });
  await page.locator("#map canvas").first().waitFor({ timeout: 30_000 });
  await page.waitForTimeout(3000);
  check((await lit()) > 0.001, "the map draws stars");

  const box = page.getByRole("combobox").first();
  await box.fill("Algol");
  await page.getByRole("option").first().click();
  await page.getByRole("heading", { name: "Algol" }).first().waitFor({ timeout: 20_000 });
  check(true, "search finds Algol and opens it");
  await page.keyboard.press("Escape");

  const arrived = page.waitForResponse((r) => new URL(r.url()).pathname === "/data/deep/web.bin", { timeout: 60_000 });
  arrived.catch(() => undefined);
  const outward = page.getByRole("button", { name: /travel outward/i });
  for (let i = 0; i < 12 && (await outward.isEnabled().catch(() => false)); i++) {
    await outward.click();
    await page.waitForTimeout(1200);
  }
  check((await arrived).ok(), "the outer universe loads");
  check((await lit()) > 0.01, "and is drawn");
  await page.goto(`${origin}/#body-Saturn`, { waitUntil: "load", timeout: 60_000 });
  await page.getByRole("heading", { name: "Saturn" }).waitFor({ timeout: 40_000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(3000);
  check((await lit(".space__picture")) > 0.02, "the 3D view draws Saturn");
  check(errors.length === 0, `nothing went wrong on the way${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
} catch (e) {
  check(false, `the visit was cut short: ${String(e.message ?? e).split("\n")[0]}`);
} finally {
  await browser.close();
}
console.log(failures.length === 0 ? "The site works." : `${failures.length} thing(s) failed.`);
process.exit(failures.length === 0 ? 0 : 1);
