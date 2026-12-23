// Study tier: PLUMBING
//
// The picking layer: listens on the map's box for a click, a tap, the mouse and the keys, asks the
// picker (`lib/pick`) which star is there, and tells the app. It also draws three small things
// over the map: a card that follows the mouse on wide screens (the star's name and distance), a
// ring round the star that is chosen, and a ring that the arrow keys move from star to star. The
// rings are placed with the map's own `screenPosition`, so they sit exactly on the dots, and
// follow the zoom: a short loop runs only while something is changing and stops when the
// rings have not moved for a few frames.
//
// Keyboard path (the minimum F3 owes; F8 builds the full set): Tab reaches the map; the arrow keys
// move to the nearest star in that direction (the first press starts at the star nearest the
// middle); Enter or Space opens the star in the panel; Escape closes the panel.
//
// Plain words, for the change summary: this file turns clicks, taps and keys on the map into
// "this star was chosen", and draws the hover card and the two rings. Positions are set through
// the style object (never a style attribute), which the site's security policy allows.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { RefObject } from "preact";
import type { Catalogue, Source } from "../../lib/data";
import { Picker } from "../../lib/pick";
import type { MapControls } from "../map";
import type { DeepHit } from "../map/controller";
import { loadPanelData, type PanelData } from "./data";
import { describeStar, figureInput } from "./figures";

export type PickLayerProps = {
  stars: Catalogue;
  source: Source;
  controls: MapControls;
  /** The chosen row, or -1. */
  chosen: number;
  onChoose: (row: number) => void;
  /** A click that met no star but did meet a cluster or a galaxy. */
  onChooseDeep: (hit: DeepHit) => void;
  /** The layer gives the app the map's box here, so the panel can send focus back to it. */
  anchor: RefObject<HTMLElement | null>;
};

const WIDE = "(min-width: 900px)";
const STILL_FRAMES = 12;
const HOVER_GAP_PX = 16;

export function PickLayer({ stars, source, controls, chosen, onChoose, onChooseDeep, anchor }: PickLayerProps) {
  const root = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const cardName = useRef<HTMLElement>(null);
  const cardKind = useRef<HTMLElement>(null);
  const chosenRing = useRef<HTMLSpanElement>(null);
  const cursorRing = useRef<HTMLSpanElement>(null);
  const [data, setData] = useState<PanelData | null>(null);
  const [cursor, setCursor] = useState(-1);
  const picker = useMemo(() => new Picker(controls, stars.rows), [controls, stars]);

  const rehover = useRef<() => void>(() => undefined);
  // Newest values for the listeners, which are attached once.
  const live = useRef({ chosen, cursor, data, onChoose, onChooseDeep });
  live.current = { chosen, cursor, data, onChoose, onChooseDeep };

  // The panel's extra files are fetched when the visitor first shows interest in the map, so a visit that never touches it costs nothing.
  useEffect(() => {
    const box = root.current?.parentElement;
    if (box === null || box === undefined) return;
    let alive = true;
    const fetchNow = () => {
      loadPanelData(stars, source).then((d) => alive && setData(d), () => undefined);
    };
    const events = ["pointerover", "pointerdown", "focusin", "keydown"] as const;
    for (const name of events) box.addEventListener(name, fetchNow, { once: true, passive: true });
    return () => {
      alive = false;
      for (const name of events) box.removeEventListener(name, fetchNow);
    };
  }, [stars, source]);

  // The card is asked again when the names arrive, in case the mouse was already over a star.
  useEffect(() => rehover.current(), [data]);

  // The star the map keeps labelled.
  useEffect(() => {
    controls.handle?.setChosen(chosen);
    return () => controls.handle?.setChosen(-1);
  }, [controls, chosen, stars]);

  // A choice leaves the keyboard's ring on the star, so closing the panel returns to it.
  useEffect(() => {
    if (chosen >= 0) setCursor(chosen);
  }, [chosen]);

  // ---- rings: placed from the map's own positions, followed while the view is changing ------
  const place = (el: HTMLElement | null, row: number): string => {
    const handle = controls.handle;
    const box = root.current;
    if (el === null || box === null) return "";
    if (row < 0 || handle === null || row >= stars.rows) {
      el.hidden = true;
      return "";
    }
    const p = { x: 0, y: 0 };
    handle.screenPosition(row, p);
    const inside = p.x >= -20 && p.y >= -20 && p.x <= box.clientWidth + 20 && p.y <= box.clientHeight + 20;
    el.hidden = !inside;
    if (inside) el.style.transform = `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px)`;
    return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
  };
  const loop = useRef({ running: false, still: 0, last: "" });
  const frame = () => {
    const l = loop.current;
    const key = place(chosenRing.current, live.current.chosen) + "|" + place(cursorRing.current, live.current.cursor);
    l.still = key === l.last ? l.still + 1 : 0;
    l.last = key;
    if (l.still < STILL_FRAMES) requestAnimationFrame(frame);
    else l.running = false;
  };
  const kick = () => {
    const l = loop.current;
    l.still = 0;
    if (!l.running) {
      l.running = true;
      requestAnimationFrame(frame);
    }
  };
  useEffect(kick, [chosen, cursor, stars]);

  // ---- listeners on the map's box -------------------------------------------------------------
  useEffect(() => {
    const box = root.current?.parentElement;
    if (box === null || box === undefined) return;
    anchor.current = box;
    box.classList.add("pick-host");
    box.tabIndex = 0;
    box.setAttribute("aria-label", "The map. Use the arrow keys to move from star to star, and Enter to open one.");

    const local = (e: { clientX: number; clientY: number }) => {
      const r = box.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest("button, a, input, summary") != null) return;
      const { x, y } = local(e);
      const row = picker.at(x, y);
      if (row >= 0) return live.current.onChoose(row);
      const hit = controls.handle?.pickDeep(x, y) ?? null;
      if (hit !== null) live.current.onChooseDeep(hit);
    };

    // The hover card: at most one question per frame, mouse only, wide screens only.
    let pending: { x: number; y: number } | null = null;
    let shownRow = -1;
    let queued = false;
    const hideCard = () => {
      pending = null;
      shownRow = -1;
      if (card.current !== null) card.current.hidden = true;
      box.style.cursor = "";
    };
    const hoverFrame = () => {
      queued = false;
      const at = pending;
      pending = null;
      const el = card.current;
      if (at === null || el === null) return;
      const row = picker.at(at.x, at.y);
      box.style.cursor = row >= 0 ? "pointer" : "";
      const d = live.current.data;
      if (row < 0 || d === null) {
        el.hidden = true;
        shownRow = -1;
        return;
      }
      if (row !== shownRow) {
        shownRow = row;
        const s = describeStar(figureInput(stars, row, d.text, d.features));
        if (cardName.current !== null) cardName.current.textContent = s.name;
        if (cardKind.current !== null) cardKind.current.textContent = s.kind;
      }
      el.hidden = false;
      const p = { x: 0, y: 0 };
      controls.handle?.screenPosition(row, p);
      const w = el.offsetWidth;
      const left = p.x + HOVER_GAP_PX + w > box.clientWidth ? p.x - HOVER_GAP_PX - w : p.x + HOVER_GAP_PX;
      el.style.transform = `translate(${Math.max(4, left).toFixed(1)}px, ${Math.max(4, p.y - 20).toFixed(1)}px)`;
    };
    let lastAt: { x: number; y: number } | null = null;
    rehover.current = () => {
      if (lastAt === null || queued) return;
      pending = lastAt;
      queued = true;
      requestAnimationFrame(hoverFrame);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !matchMedia(WIDE).matches) return;
      pending = local(e);
      lastAt = pending;
      if (!queued) {
        queued = true;
        requestAnimationFrame(hoverFrame);
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.target !== box || e.altKey || e.ctrlKey || e.metaKey) return;
      const arrows: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
      const arrow = arrows[e.key];
      if (arrow !== undefined) {
        e.preventDefault();
        const from = live.current.cursor >= 0 ? live.current.cursor : live.current.chosen;
        const next = from >= 0 ? picker.move(from, arrow[0], arrow[1]) : picker.first();
        // Starting from nothing, the first press lands on the star nearest the middle; with no star that way, the ring stays.
        if (next >= 0) setCursor(next);
        else if (from >= 0 && live.current.cursor < 0) setCursor(from);
      } else if ((e.key === "Enter" || e.key === " ") && live.current.cursor >= 0) {
        e.preventDefault();
        live.current.onChoose(live.current.cursor);
      } else if (e.key === "Escape" && live.current.chosen >= 0) {
        e.preventDefault();
        live.current.onChoose(-1);
      }
    };

    const resizer = new ResizeObserver(kick);
    resizer.observe(box);
    // Anything the visitor does may change the view (wheel, pinch, the zoom buttons, the keys): look again for a moment.
    const events = ["wheel", "pointerdown", "pointerup", "keydown", "click"] as const;
    for (const name of events) document.addEventListener(name, kick, { capture: true, passive: true });
    box.addEventListener("click", onClick);
    box.addEventListener("pointermove", onMove);
    box.addEventListener("pointerleave", hideCard);
    box.addEventListener("keydown", onKey);
    return () => {
      for (const name of events) document.removeEventListener(name, kick, { capture: true });
      box.removeEventListener("click", onClick);
      box.removeEventListener("pointermove", onMove);
      box.removeEventListener("pointerleave", hideCard);
      box.removeEventListener("keydown", onKey);
      resizer.disconnect();
      box.classList.remove("pick-host");
      box.removeAttribute("tabindex");
      box.removeAttribute("aria-label");
      box.style.cursor = "";
      anchor.current = null;
    };
  }, [picker, stars, controls, anchor]);

  // What a screen reader hears when the ring moves.
  const spoken = useMemo(() => {
    if (cursor < 0 || data === null || cursor >= stars.rows) return "";
    const s = describeStar(figureInput(stars, cursor, data.text, data.features));
    return `${s.name}. ${s.kind}. Press Enter to open it.`;
  }, [cursor, data, stars]);

  return (
    <div class="pick" ref={root} data-loaded={data !== null ? "true" : "false"}>
      <span class="pick__ring pick__ring--chosen" ref={chosenRing} hidden />
      <span class="pick__ring pick__ring--cursor" ref={cursorRing} hidden />
      <div class="hover-card" ref={card} hidden>
        <strong class="hover-card__name" ref={cardName} />
        <span class="hover-card__kind" ref={cardKind} />
      </div>
      <p class="visually-hidden" role="status" aria-live="polite">
        {spoken}
      </p>
    </div>
  );
}
