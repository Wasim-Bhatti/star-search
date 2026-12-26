// Study tier: PLUMBING
//
// Hands work to a second thread (growing.worker.ts) and gives a promise for each piece. Everything is copied on the way, which
// takes a tenth of a millisecond for a cube of stars.
import type { Jobs, Kind } from "./growing.worker";

export class Helper {
  private readonly worker = new Worker(new URL("./growing.worker.ts", import.meta.url), { type: "module" });
  private readonly waiting = new Map<number, { readonly done: (result: never) => void; readonly fail: (e: Error) => void }>();
  private next = 0;

  constructor() {
    this.worker.onmessage = ({ data: { id, result, failed } }: MessageEvent<{ id: number; result: never; failed?: string }>) => {
      const w = this.waiting.get(id);
      this.waiting.delete(id);
      if (failed === undefined) w?.done(result);
      else w?.fail(new Error(failed));
    };
    this.worker.onerror = (e) => {
      for (const w of this.waiting.values()) w.fail(new Error(`the helper failed: ${e.message}`));
      this.waiting.clear();
    };
  }
  ask<K extends Kind>(kind: K, job: Jobs[K]["job"]): Promise<Jobs[K]["result"]> {
    const id = this.next++;
    return new Promise((done, fail) => {
      this.waiting.set(id, { done, fail });
      this.worker.postMessage({ id, kind, job });
    });
  }
}
