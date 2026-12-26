// Study tier: PLUMBING
//
// When somebody stays. On a phone most of the map's megabytes wait for that: many who open a link look for a
// few seconds and leave, and pay for every byte.

/** Kept once somebody touches the page or a key, or has looked for so long. */
export function somebodyStays(ms: number, page: Pick<Window, "addEventListener" | "removeEventListener"> = window): Promise<void> {
  return new Promise((resolve) => {
    const kinds = ["pointerdown", "keydown", "wheel"] as const;
    const stay = (): void => {
      clearTimeout(timer);
      for (const kind of kinds) page.removeEventListener(kind, stay, true);
      resolve();
    };
    const timer = setTimeout(stay, ms);
    for (const kind of kinds) page.addEventListener(kind, stay, { capture: true, passive: true });
  });
}
