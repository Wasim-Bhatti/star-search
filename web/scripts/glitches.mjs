// Study tier: SUPPORTING
//
// The glitch finder. It goes to every wonder as a visitor would, films the arrival, the rest and the way in picture by
// picture, and says where something blinks, pops, goes dark, burns out or shows a straight cut.
//
//   npm run build:look
//   node scripts/glitches.mjs [--only "Algol,Spica"] [--part 1/4] [--out folder] [--list]
//
// Approach and trade-offs:
//   A person sees a blink at once and a test that compares with a stored picture does not, since a universe that moves never
//   gives the same picture twice. So nothing is compared with a stored picture here, only each picture with its neighbours:
//     blink   picture 2 differs from 1 and from 3, but 1 and 3 are alike. Nothing in space does that.
//     pop     on the way in, one step changes far more than the steps before and after it.
//     core    on the way in, the bright middle of the thing grows or shrinks in one step and not in the steps round it. A star
//             can lose its shine at once while its surroundings brighten, and then "pop", which adds light up, sees nothing.
//     broken  a shader wrote something that is no number. The glow of bright things then spreads it, up to a black picture.
//     dark, burnt, cut, washed   judged from one picture alone.
//     twice   the page says it has arrived, and then flies again.
//   The page's clock is ours: each step is a tenth of a second for the page, however long this computer needs to draw it.
//   So a slow machine films the same scene as a fast one, and a find can be repeated.
//   Fine ripples across a galaxy are still for the eye: two ways to measure them could not tell them from dust and arms.
//   The numbers under LIMITS were set by looking at what they caught. They are meant to call a person, not to replace one: the
//   pictures of each find are kept side by side in one sheet.
import { createServer } from "node:http";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const LIMITS = { blink: 6, pop: 9, core: 1.25, dark: 2.5, burnt: 0.3, cut: 0.5, washed: 0.4 };
/** The window, and the piece of it round the thing we look at that is filmed. */
const WINDOW = { width: 960, height: 600 }, WIDE = 480, HIGH = 400;
/** What the page is given for each picture, in milliseconds of its own clock. */
const STEP = 100;

const web = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const option = (name, usual) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : usual);
const out = resolve(option("out", join(web, "glitches")));
const site = resolve(option("site", join(web, "dist-look")));
const only = option("only", "").split(",").map((x) => x.trim()).filter((x) => x !== "");
const [part, parts] = option("part", "1/1").split("/").map(Number);
mkdirSync(out, { recursive: true });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  let full = join(site, path);
  if (full !== site && !full.startsWith(site + sep)) return void res.writeHead(403).end();
  try {
    if (statSync(full).isDirectory()) full = join(full, "index.html");
    res.writeHead(200, { "content-type": TYPES[extname(full)] ?? "application/octet-stream" }).end(readFileSync(full));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const address = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
// why bypassCSP: only so that the words over the picture can be hidden. The site's own rules are tested elsewhere.
const context = await browser.newContext({ viewport: WINDOW, screen: { width: 1600, height: 1000 }, bypassCSP: true });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
// why warnings too: a picture that does not come is only a warning to the page, and a bare grey ball to whoever looks.
page.on("console", (m) => { if (m.type() === "warning" && /did not come|not here|did not load/.test(m.text())) errors.push(m.text()); });
const judge = await (await browser.newContext()).newPage();
await judge.evaluate(prepareJudge);

await page.clock.install();
// why not the bare address: that shows a welcome first, without the card, and then nothing that the card does can go wrong.
await page.goto(`${address}#body-Earth`);
await page.waitForFunction(() => window.universe && window.wonders?.length > 50, null, { timeout: 90_000 });
await page.addStyleTag({ content: ".space > *:not(canvas) { visibility: hidden !important } .space__names { visibility: hidden !important }" });
await page.waitForLoadState("networkidle");
// The list grows while the map loads. Parts that each cut a list of another length once filmed 13 wonders twice and 16 never.
for (let was = -1, same = 0; same < 6; ) {
  const now = await page.evaluate(() => window.wonders.length);
  same = now === was ? same + 1 : 0;
  was = now;
  await new Promise((r) => setTimeout(r, 500));
}
await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1000)));

const wonders = (await page.evaluate(() => window.wonders.map((w) => ({ name: w.name, target: w.target, heart: w.heart })))).sort((a, b) => (a.name < b.name ? -1 : 1))
  .filter((w, i) => (only.length > 0 ? only.includes(w.name) : i % parts === part - 1));
if (process.argv.includes("--list")) {
  console.log(wonders.map((w) => w.name).join("\n"));
  await browser.close();
  process.exit(0);
}
const report = [];
for (const wonder of wonders) {
  const began = Date.now();
  const found = await film(wonder);
  report.push({ name: wonder.name, ...found });
  console.log(`${found.faults.length === 0 ? "ok   " : "LOOK "} ${wonder.name.padEnd(28)} ${found.faults.join(", ") || "-"}  (${((Date.now() - began) / 1000).toFixed(0)} s)  ${JSON.stringify(found.numbers)}`);
}
writeFileSync(join(out, `report-${part}.json`), JSON.stringify(report, null, 1));
await browser.close();
server.close();
if (errors.length > 0) console.log(`Errors on the page: ${[...new Set(errors)].join(" | ")}`);
process.exit(report.some((r) => r.faults.length > 0) || errors.length > 0 ? 1 : 0);

async function step(ms = STEP) {
  await page.clock.fastForward(ms); // each timer fires once at most, so this is one picture
}
async function shot() {
  const [x, y] = await page.evaluate(() => { const u = window.universe; return [(u.width / 2) * (1 + u.shift[0]), (u.height / 2) * (1 - u.shift[1])]; });
  const clip = { x: Math.min(WINDOW.width - WIDE, Math.max(0, Math.round(x - WIDE / 2))), y: Math.min(WINDOW.height - HIGH, Math.max(0, Math.round(y - HIGH / 2))), width: WIDE, height: HIGH };
  return (await page.screenshot({ type: "png", clip })).toString("base64");
}
async function until(ok, most) {
  for (let i = 0; i < most; i++) {
    await step();
    if (await page.evaluate(ok)) return true;
    if (i % 5 === 4) await new Promise((r) => setTimeout(r, 30)); // what comes over the line comes in real time
  }
  return false;
}
async function film({ name, target, heart }) {
  const shots = { rest: [], way: [], turn: [] }, gone = [];
  // The flight, as a visitor makes it. Only the arrival is filmed.
  await page.evaluate((t) => window.universe.go(t), target);
  await until(() => !window.universe.flying, 150);
  await page.waitForLoadState("networkidle");
  // A quasar or a star of another galaxy is named by its number, and has a place only once it was found.
  for (let i = 0; i < 100 && (await page.evaluate(() => window.universe.target.kind)) === "listed"; i++) {
    await step();
    await new Promise((r) => setTimeout(r, 100)); // the number is looked up in real time
  }
  await until(() => !window.universe.flying, 150);
  target = await page.evaluate(() => window.universe.target);
  let again = 0;
  for (let i = 0; i < 8; i++) { // what is still on its way settles; a second flight in this time is a fault only if it comes late
    await step(250);
    await new Promise((r) => setTimeout(r, 40));
  }
  await until(() => !window.universe.flying, 100);
  // A longer look at half a second a step, for what comes and goes slowly. Our double stars once took off, shut their own card by it, landed, and took off again for ever.
  let flew = 0;
  for (let i = 0, was = false; i < 24; i++) {
    await step(500);
    await new Promise((r) => setTimeout(r, 60)); // what a card fetches comes in real time
    const flies = await page.evaluate(() => window.universe.flying);
    if (flies && !was) flew++;
    was = flies;
  }
  if (flew > 1) again += flew;
  await until(() => !window.universe.flying, 100);
  // The way in ends where the first flight does. A trip to a black hole goes on from there.
  const pose = await page.evaluate(() => ({ dist: window.universe.pilot.pose.dist, yaw: window.universe.pilot.pose.yaw }));
  if (heart) {
    await page.evaluate(() => window.universe.toHeart());
    await until(() => !window.universe.flying, 200);
    for (let i = 0; i < 8; i++) await step(250);
  }
  for (let i = 0; i < 12; i++) {
    await step();
    shots.rest.push(await shot());
    if (await page.evaluate(() => window.universe.flying)) again++;
  }
  // The way in, with the camera set by hand so that each step is as long as the last.
  const STEPS = 22;
  for (let i = 0; i <= STEPS; i++) {
    await page.evaluate(([t, dist]) => window.universe.jump(t, { dist }), [target, pose.dist * 12 ** (1 - i / STEPS)]);
    await step(40);
    await step(40);
    // To Andromeda and the Magellanic Clouds the way starts beyond our own galaxy and leads past it. While that lies before the camera it fills the picture, and is no fault.
    const through = await page.evaluate((middle) => {
      const u = window.universe, { eye, ahead } = u.pilot.look(), from = (p) => [middle - p[0], -p[1], -p[2]], to = from(eye);
      return Math.hypot(...from(u.placeOf(u.target))) > 130_000 && Math.hypot(...to) < 500_000 && to[0] * ahead[0] + to[1] * ahead[1] + to[2] * ahead[2] > 0;
    }, 26_996);
    if (await page.evaluate(broken)) gone.push(i + 1);
    if (!through) shots.way.push(await shot());
  }
  for (let i = 0; i < 8; i++) {
    await page.evaluate(([t, dist, yaw]) => window.universe.jump(t, { dist, yaw }), [target, pose.dist, pose.yaw + i * 0.02]);
    await step(40);
    shots.turn.push(await shot());
  }
  const numbers = await judge.evaluate((s) => window.judge(s), shots);
  const faults = [
    ...(gone.length > 0 ? [`broken numbers on the way in, at step ${gone.join(" ")}`] : []),
    ...(again > 0 ? ["flies again after arriving"] : []),
    ...(numbers.blink > LIMITS.blink ? ["blinks at rest"] : []),
    ...(numbers.wayBlink > LIMITS.blink ? ["blinks on the way in"] : []),
    ...(numbers.turnBlink > LIMITS.blink ? ["blinks while turning"] : []),
    ...(numbers.pop > LIMITS.pop ? [`pops on the way in, at step ${numbers.popAt}`] : []),
    ...(numbers.core > LIMITS.core ? [`its bright middle changes at once on the way in, at step ${numbers.coreAt}`] : []),
    ...(numbers.dark < LIMITS.dark ? ["dark"] : []),
    ...(numbers.burnt > LIMITS.burnt ? ["burnt out"] : []),
    ...(numbers.cut > LIMITS.cut ? ["a straight cut"] : []),
    ...(numbers.washed > LIMITS.washed ? ["washed out: light everywhere and nothing in it"] : []),
  ];
  const sheet = await judge.evaluate((s) => window.sheet(s), shots);
  writeFileSync(join(out, `${name.replace(/[^A-Za-z0-9]+/g, "-")}.jpg`), Buffer.from(sheet, "base64"));
  return { faults, numbers };
}

/** Runs in the page: whether the light of the last picture holds anything that is no number. The canvas itself only shows black there. */
function broken() {
  const { gl, finisher: { light } } = window.universe;
  const all = new Float32Array(4 * light.width * light.height);
  gl.bindFramebuffer(gl.FRAMEBUFFER, light.frame);
  gl.readPixels(0, 0, light.width, light.height, gl.RGBA, gl.FLOAT, all);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return all.some((x) => !Number.isFinite(x));
}

/** Runs in a page of its own, where a browser unpacks the pictures for us. */
function prepareJudge() {
  const [W, H] = [120, 100];
  const unpack = async (data) => createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
  const lightOf = (image, w, h) => {
    const c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true });
    c.imageSmoothingQuality = "high";
    c.drawImage(image, 0, 0, w, h);
    const { data } = c.getImageData(0, 0, w, h);
    return Float32Array.from({ length: w * h }, (_, i) => 0.3 * data[4 * i] + 0.59 * data[4 * i + 1] + 0.11 * data[4 * i + 2]);
  };
  /** The most that any of 30 tiles changed, so that a small star that blinks counts as much as a large one. */
  const change = (a, b) => {
    const tiles = new Float32Array(30);
    for (let i = 0; i < W * H; i++) tiles[Math.floor((i % W) / 20) + 6 * Math.floor(i / W / 20)] += Math.abs(a[i] - b[i]) / 400;
    return Math.max(...tiles);
  };
  const blink = (s) => Math.max(0, ...s.slice(2).map((c, i) => Math.min(change(s[i], s[i + 1]), change(s[i + 1], c)) - change(s[i], c)));
  /** How wide the bright middle is, as the root of its area in points of a picture of 198 by 165. A point counts by degrees from 120 to 240, so that a wide glow that grows slowly makes no step. */
  const core = (image) => {
    const [w, h] = [198, 165], a = lightOf(image, w, h);
    return Math.sqrt(a.reduce((sum, light, i) => sum + (Math.abs((i % w) - w / 2) < 30 && Math.abs(Math.floor(i / w) - h / 2) < 30 ? Math.min(1, Math.max(0, (light - 120) / 120)) : 0), 0));
  };
  /** The longest straight edge along a column or a row, as a share of the picture's height or width. */
  const cut = (a, w, h) => {
    let most = 0;
    const run = (n, length, at) => {
      for (let i = 1; i < n - 2; i++) {
        let same = 0;
        for (let j = 0; j < length; j++) {
          const [p, q, r, s] = [at(i - 1, j), at(i, j), at(i + 1, j), at(i + 2, j)];
          same = Math.abs(r - q) > 5 && Math.abs(q - p) < 2 && Math.abs(s - r) < 2 ? same + 1 : 0;
          most = Math.max(most, same / length);
        }
      }
    };
    run(w, h, (x, y) => a[y * w + x]);
    run(h, w, (y, x) => a[y * w + x]);
    return most;
  };
  /** How much of the picture is bright and smooth: tiles with light in them and nothing to see. */
  const washed = (a) => {
    let plain = 0;
    for (let tile = 0; tile < 30; tile++) {
      const mine = a.filter((_, i) => Math.floor((i % W) / 20) + 6 * Math.floor(i / W / 20) === tile);
      const mean = mine.reduce((x, y) => x + y, 0) / mine.length;
      if (mean > 90 && Math.sqrt(mine.reduce((x, y) => x + (y - mean) ** 2, 0) / mine.length) < 9) plain++;
    }
    return plain / 30;
  };
  window.judge = async (shots) => {
    const [rest, way, turn] = await Promise.all([shots.rest, shots.way, shots.turn].map((list) => Promise.all(list.map(unpack))));
    const small = (list) => list.map((x) => lightOf(x, W, H));
    const [r, v, t] = [small(rest), small(way), small(turn)];
    const steps = v.slice(1).map((b, i) => change(v[i], b));
    const pops = steps.map((d, i) => d - 1.5 * Math.max(...[steps[i - 1], steps[i + 1]].filter((x) => x !== undefined)));
    const cores = way.map(core), widths = cores.slice(1).map((b, i) => Math.abs(b - cores[i]));
    // Two steps on either side: a star that comes near grows faster and faster, and that is no fault.
    // The first step is left out: the film's own leap to the start of the way can still shine through in picture 1.
    const jumps = widths.map((d, i) => (i === 0 ? 0 : d - 1.5 * Math.max(...[-2, -1, 1, 2].map((by) => widths[i + by] ?? 0))));
    const last = lightOf(rest[rest.length - 1], rest[0].width, rest[0].height);
    const middle = r[r.length - 1].filter((_, i) => i % W > 30 && i % W < 90 && i / W > 20 && i / W < 80);
    const n = (x) => Number(x.toFixed(2));
    return {
      blink: n(blink(r)), wayBlink: n(blink(v)), turnBlink: n(blink(t)), pop: n(Math.max(...pops)), popAt: pops.indexOf(Math.max(...pops)) + 1, core: n(Math.max(...jumps)), coreAt: jumps.indexOf(Math.max(...jumps)) + 1,
      dark: n(middle.reduce((a, b) => a + b, 0) / middle.length), burnt: n(last.filter((x) => x > 250).length / last.length), cut: n(cut(last, rest[0].width, rest[0].height)), washed: n(washed(r[r.length - 1])),
    };
  };
  window.sheet = async (shots) => {
    const rows = [shots.rest, shots.way.slice(0, 12), shots.way.slice(11), shots.turn];
    const c = new OffscreenCanvas(12 * 200, rows.length * 168);
    const g = c.getContext("2d");
    for (const [y, list] of rows.entries()) for (const [x, data] of list.entries()) g.drawImage(await unpack(data), x * 200, y * 168, 198, 165);
    const bytes = new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality: 0.85 })).arrayBuffer());
    let text = "";
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(text);
  };
}
