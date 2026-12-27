// Study tier: SUPPORTING
//
// Knows when the pictures that we handed to the graphics card are really done, so that the engine hands over no more than
// the card can take, and knows what one costs.
//
// Approach and trade-offs:
//   Drawing only puts work on a list; the card does it later. Browsers used to hold the page up when that list grew long.
//   Chrome 160 on a machine without a graphics card does not (found on 2026-12-27): the page believed that it drew 60
//   pictures a second, while some seconds of them lay waiting, and then it answered nothing for up to seven seconds.
//   A fence is a mark on that list, and one can ask whether the card has passed it. Asking never waits.
//   A quick card works on one picture while the page prepares the next, and its answer comes some refreshes late. To wait
//   for each would cost it pictures. So any number may be under way as long as the oldest is young, and only where the work
//   on one takes long is there just one.
//   How long a picture was under way is not what it cost: it may have waited behind another. Its own time begins when the
//   one before it was done.
const SLOW_MS = 50;
/** So far may the picture lag behind the hand on a card that is a little too slow for its screen. */
const LAG_MS = 72; // four refreshes of an ordinary screen and a little
/** A fence that is still shut after this long belongs to a card that was lost or a driver that forgot it. */
const FORGOTTEN_MS = 10_000;

type Sent = { readonly fence: WebGLSync; readonly at: number; /** Refreshes since then. */ turns: number; /** How long until the page could go on. */ first: number };

export class Queue {
  /** What a picture takes, in milliseconds: until the page could go on, or where that says too little, until it was done. */
  cost = 0;
  private readonly gl: WebGL2RenderingContext;
  private readonly sent: Sent[] = [];
  /** When the last one was done. */
  private done = 0;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
  }
  /** Marks the end of a picture that was begun at `at`. */
  add(at: number): void {
    const { gl, sent } = this, fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (fence === null) return; // the card is lost
    gl.flush(); // without it the mark may never leave the page
    sent.push({ fence, at, turns: 0, first: 0 });
    if (sent.length === 1) requestAnimationFrame(this.look);
  }
  /** Whether the card can take another picture. */
  get free(): boolean {
    return this.sent.length === 0 || (this.cost <= SLOW_MS && performance.now() - this.sent[0].at < LAG_MS);
  }
  /** Asks at each refresh, as long as something is under way. */
  private readonly look = (): void => {
    const { gl, sent } = this, now = performance.now();
    for (const s of sent) if (++s.turns === 1) s.first = now - s.at;
    while (sent.length > 0) {
      const [{ fence, at, turns, first }] = sent, took = now - Math.max(at, this.done);
      const shut = now - at < FORGOTTEN_MS && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED;
      // One that is done within two refreshes says only that the card is quick enough, and not how quick.
      this.cost = shut ? (turns > 2 ? Math.max(this.cost, took) : this.cost) : turns > 2 ? took : first;
      if (shut) break;
      gl.deleteSync(fence);
      this.done = now;
      sent.shift();
    }
    if (sent.length > 0) requestAnimationFrame(this.look);
  };
}
