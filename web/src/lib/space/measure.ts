// Study tier: SUPPORTING
//
// The measuring page: add "#measure" to the address, press once, and get plain text that says how fast this computer
// draws eleven well-known places, which part of the work takes the time, and how many millions of stars its card could draw
// (millions.ts). Nothing is sent anywhere.
//
// Approach and trade-offs:
//   Our own test machine has no graphics card, so only a visitor's can say what a card takes. At each place we fly in, turn
//   for two seconds and move the mouse for two seconds, by the same events that a hand makes, and note the time from one
//   picture to the next. An average would hide what one feels, so the text gives the middle one, the slowest in twenty and
//   the slowest of all.
//   A card works later than the page and beside it, so the clock of the page cannot time it. The browser has a clock on the
//   card, but it can time one stretch of work at once. So each picture times one part, and the parts take turns.
//   Some browsers have switched that clock off; the text then says so and gives the rest.
import type { Target, Universe } from "./engine";

const STOPS: readonly { readonly name: string; readonly to: Target; /** Light years to stand off, if not the usual. */ readonly dist?: number }[] = [
  { name: "The Earth", to: { kind: "body", name: "Earth" } },
  { name: "Saturn", to: { kind: "body", name: "Saturn" } },
  { name: "The nearest stars", to: { kind: "scene", id: "neighbours" } },
  { name: "Stars from 3,000 light years", to: { kind: "scene", id: "neighbours" }, dist: 3000 },
  { name: "Centre of the Milky Way", to: { kind: "mark", index: 0 } },
  { name: "The Milky Way", to: { kind: "scene", id: "galaxy" } },
  { name: "Andromeda", to: { kind: "mark", index: 10 } },
  { name: "Our nearest galaxies", to: { kind: "scene", id: "group" } },
  { name: "Virgo Cluster", to: { kind: "mark", index: 16 }, dist: 2.5e6 },
  { name: "Coma Cluster", to: { kind: "mark", index: 19 }, dist: 5e6 },
  { name: "The cosmic web", to: { kind: "scene", id: "web" } },
];
const HOLD_MS = 2000;
const FLIGHT_MS = 9000;

/** The value below which this share of the list lies. */
export function share(list: readonly number[], part: number): number {
  const sorted = [...list].sort((a, b) => a - b);
  return sorted.length === 0 ? NaN : sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))];
}
const ms = (x: number): string => (Number.isNaN(x) ? "?" : x.toFixed(1));
/** One line for a list of times: the middle, the slowest in twenty, the slowest in a hundred, the slowest. */
export const spread = (list: readonly number[]): string => [0.5, 0.95, 0.99, 1].map((p) => ms(share(list, p))).join(" / ");

const EXTENSION = "EXT_disjoint_timer_query_webgl2";
type Clock = { readonly TIME_ELAPSED_EXT: number; readonly GPU_DISJOINT_EXT: number };

/** Notes what each part of a picture costs, on the page's side and on the card. */
export class Stopwatch {
  readonly page = new Map<string, number[]>();
  readonly card = new Map<string, number[]>();
  readonly whole: number[] = [];
  readonly hasClock: boolean;
  private readonly gl: WebGL2RenderingContext;
  private readonly clock: Clock | null;
  private readonly waiting: { readonly stage: string; readonly query: WebGLQuery }[] = [];
  private stages: string[] = [];
  private turn = 0;
  private now: { readonly stage: string; readonly since: number; readonly query: WebGLQuery | null } | null = null;
  private began = 0;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.clock = gl.getExtension(EXTENSION) as Clock | null;
    this.hasClock = this.clock !== null;
  }
  /** The engine calls this as each part of a picture begins, and with null at its end. */
  readonly mark = (stage: string | null): void => {
    const at = performance.now();
    if (this.now === null) {
      this.began = at;
      this.collect();
    } else {
      add(this.page, this.now.stage, at - this.now.since);
      if (this.now.query !== null) {
        this.gl.endQuery(this.clock!.TIME_ELAPSED_EXT);
        this.waiting.push({ stage: this.now.stage, query: this.now.query });
      }
    }
    if (stage === null) {
      this.whole.push(at - this.began);
      this.now = null;
      this.turn++;
      return;
    }
    if (!this.stages.includes(stage)) this.stages.push(stage);
    const mine = this.clock !== null && this.waiting.length < 8 && this.stages[this.turn % this.stages.length] === stage;
    const query = mine ? this.gl.createQuery() : null;
    if (query !== null) this.gl.beginQuery(this.clock!.TIME_ELAPSED_EXT, query);
    this.now = { stage, since: at, query };
  };
  private collect(): void {
    const { gl, clock, waiting } = this;
    if (clock === null) return;
    const upset = gl.getParameter(clock.GPU_DISJOINT_EXT) as boolean; // the card was interrupted, and its times mean nothing
    while (waiting.length > 0 && (gl.getQueryParameter(waiting[0].query, gl.QUERY_RESULT_AVAILABLE) as boolean)) {
      const { stage, query } = waiting.shift()!;
      if (!upset) add(this.card, stage, (gl.getQueryParameter(query, gl.QUERY_RESULT) as number) / 1e6);
      gl.deleteQuery(query);
    }
  }
  clear(): void {
    for (const list of [this.page, this.card]) list.clear();
    this.whole.length = 0;
  }
}
const add = (to: Map<string, number[]>, name: string, x: number): void => void (to.get(name)?.push(x) ?? to.set(name, [x]));

/** Counts the calls to the card and the bytes sent to it, by standing in front of the functions that do it. */
export function count(gl: WebGL2RenderingContext): { calls: number; bytes: number; readonly stop: () => void } {
  const seen = { calls: 0, bytes: 0, stop: () => names.forEach((name) => delete (gl as unknown as Record<string, unknown>)[name]) };
  const names = ["drawArrays", "drawElements", "drawArraysInstanced", "bufferData", "bufferSubData", "texSubImage2D", "texSubImage3D"] as const;
  for (const name of names) {
    const real = gl[name] as (...args: unknown[]) => void;
    Object.defineProperty(gl, name, {
      configurable: true,
      value: (...args: unknown[]) => {
        if (name.startsWith("draw")) seen.calls++;
        // A block of dust is cut from one long list, of which only its own box goes to the card, one byte for each place in it.
        const box = name === "texSubImage3D" ? Number(args[5]) * Number(args[6]) * Number(args[7]) : Infinity;
        for (const a of args) if (ArrayBuffer.isView(a)) seen.bytes += Math.min(a.byteLength, box);
        real.apply(gl, args);
      },
    });
  }
  return seen;
}

/** Calls `each` before every picture of the browser until the time is up or `done` says so, and gives the times between them. */
function during(most: number, each: (i: number) => void, done: () => boolean = () => false): Promise<number[]> {
  return new Promise((end) => {
    const gaps: number[] = [];
    let [first, last, i] = [0, 0, 0];
    const next = (now: number): void => {
      if (last > 0) gaps.push(now - last);
      else first = now;
      last = now;
      if (now - first > most || (i > 5 && done())) return end(gaps);
      each(i++);
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  });
}

async function run(u: Universe, canvas: HTMLCanvasElement, say: (text: string) => void): Promise<string> {
  const { gl } = u;
  const watch = new Stopwatch(gl);
  const seen = count(gl);
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const lines = [
    "Star Search, measured",
    `Card: ${info === null ? "not told" : String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))}`,
    `Browser: ${navigator.userAgent}`,
    `Window: ${canvas.clientWidth} x ${canvas.clientHeight}, ${devicePixelRatio} pixels a point`,
    `Clock on the card: ${watch.hasClock ? "yes" : "no, this browser keeps it off"}`,
    "Times in milliseconds: the middle one / slowest in 20 / slowest in 100 / slowest.",
  ];
  const parts = (from: ReadonlyMap<string, readonly number[]>): string => [...from].map(([stage, list]) => `${stage} ${ms(share(list, 0.5))}/${ms(share(list, 0.95))}`).join(", ");
  const key = (name: string): void => void canvas.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
  u.onStage = watch.mark;
  try {
    for (const [i, { name, to, dist }] of STOPS.entries()) {
      say(`${i + 1} of ${STOPS.length}: ${name}. Please leave the mouse alone.`);
      watch.clear();
      u.go(to);
      const flight = await during(FLIGHT_MS, () => undefined, () => !u.flying);
      const flown = spread(watch.whole);
      if (dist !== undefined) u.jump(to, { dist });
      await during(1200, () => undefined);
      watch.clear();
      [seen.calls, seen.bytes] = [0, 0];
      const turning = await during(HOLD_MS, () => key("ArrowLeft"));
      const [pictures, whole, page, card] = [Math.max(1, watch.whole.length), spread(watch.whole), parts(watch.page), parts(watch.card)];
      const [calls, bytes] = [seen.calls / pictures, seen.bytes / pictures];
      await during(400, () => undefined);
      watch.clear();
      const [w, h] = [canvas.clientWidth, canvas.clientHeight];
      const box = canvas.getBoundingClientRect();
      const mouse = await during(HOLD_MS, (k) => canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: box.left + w * (0.5 + 0.3 * Math.cos(k / 19)), clientY: box.top + h * (0.5 + 0.3 * Math.sin(k / 13)), pointerType: "mouse", pointerId: 1, bubbles: true })));
      lines.push("", `${name}`,
        `  flying in, between pictures: ${spread(flight)}; work of the page: ${flown}`,
        `  turning, between pictures: ${spread(turning)}; work of the page: ${whole}`,
        `  mouse moving, between pictures: ${spread(mouse)}; whole pictures drawn: ${watch.whole.length}; things looked at: ${u.looked}`,
        `  page by part (middle/slowest in 20): ${page}`,
        ...(watch.hasClock ? [`  card by part (middle/slowest in 20): ${card || "no answer"}`] : []),
        `  for each picture: ${Math.round(calls)} calls, ${Math.round(bytes / 1024)} kB sent, sharpness ${Math.round(100 * u.sharp)}%`);
    }
    say("Last: what the wait between pictures is made of.");
    lines.push(...await sheets(u, canvas, () => key("ArrowLeft")));
    // At a place where our own picture stands still, so that it takes nothing from the card meanwhile.
    u.jump({ kind: "scene", id: "neighbours" }, { dist: 3000 });
    await during(2500, () => undefined);
    lines.push(...await (await import("./millions")).tryMillions(canvas, say, during, spread));
  } finally {
    u.onStage = null;
    seen.stop();
  }
  return lines.join("\n");
}

/** The page lays up to three sheets over each other: the picture, the worlds drawn by WebGPU, and the names. A browser has to
 *  put them together for every refresh, also when none has changed. So we take sheets away and look what the wait does. */
async function sheets(u: Universe, canvas: HTMLCanvasElement, turn: () => void): Promise<string[]> {
  const all = [...(canvas.parentElement?.querySelectorAll("canvas") ?? [])];
  const [worlds, names] = [all.filter((c) => c.className.includes("over")), all.filter((c) => c.className.includes("names"))];
  const without = async (gone: readonly HTMLCanvasElement[], each: () => void): Promise<string> => {
    for (const c of gone) c.style.display = "none";
    await during(300, each);
    const gaps = await during(1000, each);
    for (const c of gone) c.style.removeProperty("display");
    return spread(gaps);
  };
  const nothing = (): void => undefined;
  u.go({ kind: "body", name: "Saturn" });
  await during(FLIGHT_MS, nothing, () => !u.flying);
  await during(1500, nothing);
  return [
    "", "Where the time between pictures goes, at Saturn",
    `  nothing moves: ${await without([], nothing)}`,
    `  nothing moves, no sheet at all: ${await without(all, nothing)}`,
    `  turning: ${await without([], turn)}`,
    `  turning, without the sheet of worlds: ${await without(worlds, turn)}`,
    `  turning, without the sheet of names: ${await without(names, turn)}`,
    `  turning, the picture alone: ${await without([...worlds, ...names], turn)}`,
    `  turning, drawn but not shown: ${await without(all, turn)}`,
  ];
}

/** Puts the panel on the page. */
export function offerMeasuring(u: Universe, canvas: HTMLCanvasElement): void {
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, text = ""): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), { className: name, textContent: text });
  const panel = make("section", "measure");
  panel.setAttribute("aria-label", "Measure this computer");
  const said = make("p", "", "This visits eleven places, then draws up to 50 million made-up stars. It takes about three minutes and shows how fast your computer draws them. Nothing is sent.");
  said.setAttribute("role", "status");
  const start = Object.assign(make("button", "pill pill--go", "Measure"), { type: "button" });
  const result = Object.assign(make("textarea", ""), { readOnly: true, hidden: true, rows: 12 });
  result.setAttribute("aria-label", "The result");
  const copy = Object.assign(make("button", "pill", "Copy"), { type: "button", hidden: true });
  start.onclick = async () => {
    start.hidden = result.hidden = copy.hidden = true;
    result.value = await run(u, canvas, (text) => (said.textContent = text)).catch((e: unknown) => `It stopped: ${String(e)}`);
    said.textContent = "Done. Copy the text and paste it wherever you like.";
    start.hidden = result.hidden = copy.hidden = false;
    start.textContent = "Measure again";
  };
  copy.onclick = () => {
    result.select();
    navigator.clipboard.writeText(result.value).then(() => (copy.textContent = "Copied"), () => (said.textContent = "The browser did not let us copy. The text is selected: press Ctrl and C."));
  };
  panel.append(said, start, result, copy);
  document.body.append(panel);
}
