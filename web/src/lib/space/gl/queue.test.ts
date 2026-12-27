// Study tier: SUPPORTING
//
// Plays made-up graphics cards against the queue of pictures, on a clock that we turn by hand.
// Approach and trade-offs: a card here is two numbers, the milliseconds of work for a picture and how much later its answer
// reaches the page. The page asks for a new picture at every refresh, as it does while somebody turns. What counts is how
// many pictures are done in a second, and how old a picture is when it is done.
import { afterEach, describe, expect, it, vi } from "vitest";
import { Queue } from "./queue";

function play({ work, late = 0, hertz, seconds = 5 }: { work: number; late?: number; hertz: number; seconds?: number }): { perSecond: number; oldest: number; cost: number } {
  let now = 0, waiting: FrameRequestCallback[] = [], busyUntil = 0, oldest = 0, count = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => waiting.push(f));
  const gl = {
    TIMEOUT_EXPIRED: 1, CONDITION_SATISFIED: 2, SYNC_GPU_COMMANDS_COMPLETE: 3,
    fenceSync: () => ({ at: now, open: (busyUntil = Math.max(busyUntil, now) + work) + late }),
    clientWaitSync: (f: { open: number }) => (f.open <= now ? 2 : 1),
    deleteSync: (f: { at: number; open: number }) => { oldest = Math.max(oldest, f.open - f.at); count++; },
    flush: () => undefined,
  };
  const queue = new Queue(gl as unknown as WebGL2RenderingContext);
  for (; now < seconds * 1000; now += 1000 / hertz) {
    const calls = waiting;
    waiting = [];
    for (const f of calls) f(now);
    if (queue.free) queue.add(now);
  }
  return { perSecond: count / seconds, oldest, cost: queue.cost };
}

describe("the queue of pictures", () => {
  afterEach(() => void vi.restoreAllMocks());
  it("lets a quick card draw at every refresh, also when its answers come four refreshes late", () => {
    for (const hertz of [60, 144, 165]) for (const late of [0, 1, 4]) expect(play({ work: 3, late: (late * 1000) / hertz, hertz }).perSecond, `${hertz}, ${late}`).toBeGreaterThan(hertz * 0.97);
  });
  it("keeps a card busy that just cannot follow its screen, without falling far behind", () => {
    const { perSecond, oldest } = play({ work: 25, hertz: 60 });
    expect(perSecond).toBeGreaterThan(38);
    expect(oldest).toBeLessThan(150);
  });
  it("gives a slow one a picture at a time, and says what it costs", () => {
    const { perSecond, oldest, cost } = play({ work: 400, hertz: 60, seconds: 20 });
    expect(perSecond).toBeGreaterThan(2.2);
    expect(oldest).toBeLessThan(2000); // the first few, sent before anybody knew
    expect(cost).toBeGreaterThan(395);
    expect(cost).toBeLessThan(440);
  });
});
