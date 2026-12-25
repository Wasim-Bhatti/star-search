// Study tier: PLUMBING
//
// The page the F4 browser tests draw portraits on. The portrait is not part of the app's
// bundle until F3 puts it in the star panel, so the tests bundle it with Vite's own API
// (`portrait.spec.ts`) and run this entry in a plain page: a title, then each star's name
// with its portrait under it, the way the star panel will show them. Not shipped.
import { createRoot } from "react-dom/client";
import { Portrait } from "../../src/components/portrait";
import { portrait, portraitWords, type PortraitStar } from "../../src/lib/portrait";
import "./harness.css";

export type Card = PortraitStar & { cols?: number; rows?: number; note?: string };

function Cards({ cards }: { cards: Card[] }) {
  return (
    <main className="f4">
      <h1 className="f4__title">Portraits</h1>
      <ul className="f4__list">
        {cards.map(({ note, ...star }) => (
          <li className="f4__card" key={star.name}>
            <h2 className="f4__name">{star.name}</h2>
            {note ? <p className="f4__note">{note}</p> : null}
            <Portrait {...star} />
          </li>
        ))}
      </ul>
    </main>
  );
}

const api = {
  show(cards: Card[]): void {
    createRoot(document.getElementById("root") as HTMLElement).render(<Cards cards={cards} />);
  },
  portrait,
  portraitWords,
  /** Milliseconds per call of `portrait` over `runs` calls, best of five batches, after a warm-up. */
  bench(cols: number, rows: number, runs: number): number {
    const f = { teff: 9000, radius: 3, luminosity: 80, id: 1 };
    for (let i = 0; i < 300; i++) portrait(f, { cols, rows });
    let best = Infinity;
    for (let b = 0; b < 5; b++) {
      const t0 = performance.now();
      for (let i = 0; i < runs; i++) portrait({ ...f, id: i }, { cols, rows });
      best = Math.min(best, (performance.now() - t0) / runs);
    }
    return best;
  },
};
export type F4Api = typeof api;
(window as unknown as { F4: F4Api }).F4 = api;
