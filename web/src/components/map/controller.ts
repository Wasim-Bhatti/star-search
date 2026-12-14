// Study tier: PLUMBING
//
// Runs the map: builds its elements, picks WebGL2 or the Canvas 2D still frame, listens to
// the wheel, touch and size changes, and draws a frame when something has changed (the loop
// stops when the view is at rest). Per frame it does this and no more: move the camera,
// choose labels from the few named stars, set a handful of uniforms, one draw call, and
// update the words that changed. No star is visited by JavaScript; positions are in buffers
// and the camera is two numbers.
import type { Catalogue } from "../../lib/data";
import { DIST_ROUGH, DIST_UNKNOWN, LY_PER_PC } from "../../lib/data";
import {
  Camera, StarRenderer, StillFrame, buildStarBuffers, createPlacement, formatLy, labelCap, placeLabels, placeOnScreen,
  rankLabelRows, type FrameState, type Rect, type Viewport,
} from "../../lib/render";
import { MAX_LABEL_RECTS } from "../../lib/render/shaders";
import { LABEL_H_PX } from "./metrics";
import type { MapHandle } from "./controls";
import { buildMap, type MapParts } from "./dom";
import { Overlay, type LabelSource } from "./overlay";
import { WORDS, describeMap } from "./words";

const sixty = (x: number): string => formatLy(Number(x.toPrecision(2)));

export type StartedMap = MapHandle & { readonly renderer: "webgl" | "canvas2d" | "none" };

/** Starts the map inside `host` (an empty element that has a size). */
export function startMap(host: HTMLElement, stars: Catalogue): StartedMap {
  const parts: MapParts = buildMap(host);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const buffers = buildStarBuffers(stars);
  const counts = { sure: 0, rough: 0, unknown: 0 };
  for (let i = 0; i < stars.rows; i++) {
    const c = stars.derived.distClass[i];
    if (c === DIST_UNKNOWN) counts.unknown++;
    else if (c === DIST_ROUGH) counts.rough++;
    else counts.sure++;
  }

  // WebGL2 if it will start; otherwise the Canvas 2D still frame, which has no glide.
  let canvas = document.createElement("canvas");
  canvas.className = "map__canvas-el";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Map of the stars around the Sun, at their real distances, with the centre of the Milky Way at the top.");
  canvas.setAttribute("aria-describedby", parts.description.id);
  let gl: StarRenderer | null = null;
  let still: StillFrame | null = null;
  try {
    gl = new StarRenderer(canvas, buffers);
  } catch {
    // A canvas that tried for WebGL and failed in the middle may be locked: use a fresh one.
    canvas = canvas.cloneNode(false) as HTMLCanvasElement;
    try {
      still = new StillFrame(canvas, stars);
    } catch {
      still = null;
    }
  }
  const kind: StartedMap["renderer"] = gl !== null ? "webgl" : still !== null ? "canvas2d" : "none";
  parts.canvasHost.append(canvas);
  host.dataset.renderer = kind;
  if (kind === "none") {
    const p = document.createElement("p");
    p.className = "map__message";
    p.setAttribute("role", "alert");
    p.textContent = WORDS.noDrawing;
    host.append(p);
  }

  const camera = new Camera({ width: Math.max(1, host.clientWidth), height: Math.max(1, host.clientHeight) }, undefined, reduced || still !== null);
  const overlay = new Overlay(parts, counts, describeMap);
  const placement = createPlacement(MAX_LABEL_RECTS);
  const labelRects = new Float32Array(MAX_LABEL_RECTS * 4);
  const frame: FrameState = {
    width: 1, height: 1, cx: 0, cy: 0, pxPerLy: 1, outerRingPx: 1, blend: 0, labelRects, labelCount: 0,
  };
  const SCALE_BAR_BLOCK_PX = 150;
const blocked: Rect[] = [];
  let ranked: Int32Array = new Int32Array(0);
  let proper: readonly string[] = [];
  let chosen = -1;
  let labelCapNow = labelCap(camera.viewport.width);
  const keptRows = new Int32Array(MAX_LABEL_RECTS + 1);
  const prevRows = new Int32Array(MAX_LABEL_RECTS + 1);
  let prevCount = -1;
  const keptSet = still !== null ? new Set<number>() : null;
  let rangesLoaded = false;
  let blend = 0;
  let raf = 0;
  let last = 0;
  let dirty = true;
  let alive = true;

  // ---- label text and sizes -------------------------------------------------------------
  const subCache: (string | undefined)[] = new Array<string | undefined>(stars.rows);
  const widthCache = new Float32Array(stars.rows);
  const measure = document.createElement("canvas").getContext("2d");
  let nameFont = "";
  let subFont = "";
  const readFonts = () => {
    const n = getComputedStyle(parts.labels[0].name);
    const s = getComputedStyle(parts.labels[0].sub);
    nameFont = `${n.fontWeight} ${n.fontSize} ${n.fontFamily}`;
    subFont = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    widthCache.fill(0);
  };
  const dist = stars.derived.distLy;
  const cls = stars.derived.distClass;
  const subText = (row: number): string => {
    const cached = subCache[row];
    if (cached !== undefined) return cached;
    let t: string;
    if (cls[row] === DIST_UNKNOWN) t = "distance unknown";
    else if (cls[row] === DIST_ROUGH && rangesLoaded) {
      const lo = stars.column("dist_lo_pc")[row] * LY_PER_PC;
      const hi = stars.column("dist_hi_pc")[row] * LY_PER_PC;
      t = lo > 0 && hi > 0 ? `${sixty(lo)} to ${sixty(hi)} light years` : `about ${sixty(dist[row])} light years`;
    } else t = cls[row] === DIST_ROUGH ? `about ${sixty(dist[row])} light years` : `${sixty(dist[row])} light years`;
    subCache[row] = t;
    return t;
  };
  const labelSource: LabelSource = {
    name: (row) => proper[row],
    sub: subText,
    isRough: (row) => cls[row] === DIST_ROUGH,
    dirX: (row) => stars.derived.dirX[row],
    dirY: (row) => stars.derived.dirY[row],
    range(row, out) {
      if (!rangesLoaded) return false;
      const lo = stars.column("dist_lo_pc")[row] * LY_PER_PC;
      const hi = stars.column("dist_hi_pc")[row] * LY_PER_PC;
      if (!(lo > 0 && hi > lo)) return false;
      out.lo = lo;
      out.hi = hi;
      return true;
    },
  };
  const size = (row: number, out: { w: number; h: number }): void => {
    let w = widthCache[row];
    if (w === 0) {
      if (measure !== null && nameFont !== "") {
        measure.font = nameFont;
        const a = measure.measureText(proper[row]).width;
        measure.font = subFont;
        const b = measure.measureText(subText(row)).width;
        w = Math.ceil(Math.max(a, b)) + 4;
      } else w = Math.ceil(Math.max(proper[row].length * 8.5, subText(row).length * 6.5)) + 4;
      widthCache[row] = w;
    }
    out.w = w;
    out.h = LABEL_H_PX;
  };

  // ---- elements a label must keep clear of ----------------------------------------------
  const blockedElements = (): Element[] => {
    const stage = host.closest(".stage");
    const els: Element[] = [...parts.keepClear];
    if (stage !== null) els.push(...stage.querySelectorAll(".topbar, .bottombar__start > *, .bottombar__end > *"));
    return els;
  };
  const measureBlocked = () => {
    const origin = host.getBoundingClientRect();
    const els = blockedElements();
    blocked.length = 0;
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (el === parts.scaleBar) {
        // The bar changes length with every step of the zoom: keep clear of the longest it can be, so this need not be measured again.
        const w = Math.max(r.width, SCALE_BAR_BLOCK_PX);
        const x = origin.width < 900 ? r.left + r.width / 2 - w / 2 : r.right - w;
        blocked.push({ x: x - origin.left, y: r.top - origin.top, w, h: r.height });
      } else blocked.push({ x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height });
    }
  };

  // ---- drawing --------------------------------------------------------------------------
  const project = (row: number, out: { x: number; y: number }) => placeOnScreen(stars.derived, row, camera.layout, camera.pxPerLy, out);

  const render = () => {
    const l = camera.layout;
    const vp = camera.viewport;
    placeLabels(placement, ranked, chosen, labelCapNow, project, size, vp, blocked);
    // Which stars carry a label: the card is told only when the set changes.
    let same = placement.count === prevCount;
    for (let i = 0; i < placement.count; i++) {
      keptRows[i] = placement.rows[i];
      if (same && prevRows[i] !== placement.rows[i]) same = false;
    }
    if (!same) {
      for (let i = 0; i < placement.count; i++) prevRows[i] = placement.rows[i];
      prevCount = placement.count;
      gl?.setKept(keptRows, placement.count);
      if (keptSet !== null) {
        keptSet.clear();
        for (let i = 0; i < placement.count; i++) keptSet.add(placement.rows[i]);
      }
    }
    for (let i = 0; i < placement.count; i++) {
      labelRects[4 * i] = placement.x[i];
      labelRects[4 * i + 1] = placement.y[i];
      labelRects[4 * i + 2] = placement.x[i] + placement.w[i];
      labelRects[4 * i + 3] = placement.y[i] + placement.h[i];
    }
    frame.width = vp.width;
    frame.height = vp.height;
    frame.cx = l.cx;
    frame.cy = l.cy;
    frame.pxPerLy = camera.pxPerLy;
    frame.outerRingPx = l.outerRingPx;
    frame.blend = blend;
    frame.labelCount = placement.count;
    if (gl !== null) gl.draw(frame);
    else still?.draw(l, camera.pxPerLy, keptSet);
    if (overlay.update(camera, placement, ranked.length > 0 ? labelSource : null)) {
      // The Earth's label or the dust note came or went: labels must now keep clear of the other one.
      measureBlocked();
      dirty = true;
    }
  };

  const tick = (now: number) => {
    raf = 0;
    if (!alive) return;
    const dt = last === 0 ? 16.7 : Math.min(now - last, 100);
    last = now;
    const moved = camera.step(dt);
    if (moved || dirty) {
      dirty = false;
      render();
    }
    if (camera.reachLy !== camera.targetReachLy || dirty) schedule();
    else {
      last = 0;
      // At rest: say where we are, for tests and for anyone inspecting the page.
      host.dataset.reachLy = String(camera.reachLy);
      host.dataset.pxPerLy = String(camera.pxPerLy);
      host.dataset.labels = String(placement.count);
      host.dataset.state = "ready";
    }
  };
  const schedule = () => {
    if (raf === 0 && alive && !(gl?.isLost ?? false)) raf = requestAnimationFrame(tick);
  };
  const touch = () => {
    dirty = true;
    schedule();
  };

  // ---- size ----------------------------------------------------------------------------
  const resize = (width: number, height: number) => {
    const vp: Viewport = { width: Math.max(1, width), height: Math.max(1, height) };
    camera.setViewport(vp);
    labelCapNow = labelCap(vp.width);
    gl?.resize(vp.width, vp.height, devicePixelRatio);
    still?.resize(vp.width, vp.height, devicePixelRatio);
    overlay.setLayout(camera.layout, vp.width, vp.height);
    readFonts();
    measureBlocked();
    touch();
  };
  const observer = new ResizeObserver((entries) => {
    const r = entries[entries.length - 1].contentRect;
    resize(r.width, r.height);
  });
  observer.observe(host);
  // A control that grows, shrinks or arrives later (the scale bar changes length, the bottom bar fills in) moves
  // what labels must keep clear of. This only schedules a frame, so it cannot loop inside the observer.
  const controlsObserver = new ResizeObserver(() => {
    measureBlocked();
    touch();
  });
  for (const el of blockedElements()) if (el !== parts.scaleBar) controlsObserver.observe(el);
  resize(host.clientWidth, host.clientHeight);
  void document.fonts?.ready.then(() => {
    if (!alive) return;
    readFonts();
    measureBlocked();
    touch();
  });

  // ---- context loss ---------------------------------------------------------------------
  if (gl !== null) {
    gl.onLost = () => {
      host.dataset.context = "lost";
      if (raf !== 0) cancelAnimationFrame(raf);
      raf = 0;
    };
    gl.onRestored = () => {
      host.dataset.context = "ok";
      gl?.resize(camera.viewport.width, camera.viewport.height, devicePixelRatio);
      prevCount = -1; // the card forgot which stars were kept; tell it again
      touch();
    };
    host.dataset.context = "ok";
  }

  // ---- input: wheel and pinch ------------------------------------------------------------
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const lines = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const f = Math.exp(Math.max(-300, Math.min(300, e.deltaY * lines)) * 0.0015);
    camera.zoomBy(f);
    schedule();
  };
  host.addEventListener("wheel", onWheel, { passive: false });
  const pointers = new Map<number, { x: number; y: number }>();
  let pinchGap = 0;
  const gap = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const onDown = (e: PointerEvent) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) pinchGap = gap();
  };
  const onMove = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId);
    if (p === undefined) return;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size === 2 && pinchGap > 0) {
      const g = gap();
      if (g > 0) {
        camera.zoomBy(pinchGap / g); // fingers apart: nearer
        pinchGap = g;
        schedule();
      }
    }
  };
  const onUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    pinchGap = 0;
  };
  host.addEventListener("pointerdown", onDown);
  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerup", onUp);
  host.addEventListener("pointercancel", onUp);
  parts.travel.addEventListener("click", () => {
    camera.travelOutward();
    schedule();
  });

  // ---- more data, after the first frame: names, then the range of hollow stars -----------
  void stars.text().then(
    (t) => {
      if (!alive) return;
      proper = t.proper;
      ranked = rankLabelRows(t.proper, stars.column("mag"));
      touch();
    },
    () => undefined, // no names: the map still works without labels
  );
  void stars.loadColumns(["dist_lo_pc", "dist_hi_pc"]).then(
    () => {
      if (!alive) return;
      rangesLoaded = true;
      subCache.fill(undefined);
      widthCache.fill(0);
      touch();
    },
    () => undefined,
  );

  schedule();

  return {
    renderer: kind,
    camera,
    zoomBy(f) {
      camera.zoomBy(f);
      schedule();
    },
    travelOutward() {
      camera.travelOutward();
      schedule();
    },
    setChosen(row) {
      chosen = row;
      touch();
    },
    screenPosition: project,
    setTargetPositions(positions) {
      gl?.setTargetPositions(positions);
    },
    setBlend(b) {
      blend = b;
      touch();
    },
    destroy() {
      alive = false;
      if (raf !== 0) cancelAnimationFrame(raf);
      observer.disconnect();
      controlsObserver.disconnect();
      host.removeEventListener("wheel", onWheel);
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
      gl?.dispose();
      host.textContent = "";
    },
  };
}
