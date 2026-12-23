// Study tier: PLUMBING
//
// Builds the map's page elements once: the canvas's home, the rings, the captions, the
// labels, the ladder, the scale bar, the legend and the Travel outward button. Preact draws
// one empty box for the map; everything inside it is made and updated here, so Preact never
// fights with the numbers that change every frame. Elements are made once and reused (a pool
// of 24 labels), never made per frame. Positions are set later through custom properties
// (`--w`, `--t` and a `transform`) so the page's style policy (no inline style attributes) holds.
import { MAX_LABEL_RECTS } from "../../lib/render/shaders";
import { formatLy, LADDER_TICKS, ladderFraction } from "../../lib/render";
import { WORDS } from "./words";

const SVG = "http://www.w3.org/2000/svg";

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function s<K extends keyof SVGElementTagNameMap>(tag: K, cls: string): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG, tag);
  e.setAttribute("class", cls);
  return e;
}
/** Things that appear only when the camera calls for them start switched off. */
function off<T extends Element>(e: T): T {
  e.classList.add("is-off");
  return e;
}

export const MAX_RINGS = 4;

export type LabelParts = { root: HTMLElement; name: HTMLElement; sub: HTMLElement };
export type MapParts = {
  root: HTMLElement;
  canvasHost: HTMLElement;
  description: HTMLElement;
  svg: SVGSVGElement;
  rings: SVGCircleElement[];
  outerRing: SVGCircleElement;
  milkyWay: SVGCircleElement;
  oldestLight: SVGCircleElement;
  dustCircle: SVGCircleElement;
  earth: SVGCircleElement;
  ranges: SVGLineElement[];
  ringLabels: HTMLElement[];
  caption: HTMLElement;
  earthLabel: HTMLElement;
  topNotes: HTMLElement;
  viewLine: HTMLElement;
  viewLineA: HTMLElement;
  viewLineB: HTMLElement;
  outerNote: HTMLElement;
  sceneTitle: HTMLElement;
  sceneText: HTMLElement;
  milkyWayLabel: HTMLElement;
  labels: LabelParts[];
  ladder: HTMLElement;
  ladderDot: HTMLElement;
  ladderReadout: HTMLElement;
  scaleBar: HTMLElement;
  scaleLine: HTMLElement;
  scaleLabel: HTMLElement;
  legend: HTMLElement;
  travel: HTMLButtonElement;
  /** Elements that labels must keep clear of, besides the page's own bars. */
  keepClear: HTMLElement[];
};

export function buildMap(root: HTMLElement): MapParts {
  root.textContent = "";
  root.classList.add("map");

  const canvasHost = h("div", "map__canvas");
  const description = h("p", "visually-hidden");
  description.id = "map-description";

  const svg = s("svg", "map__svg");
  svg.setAttribute("aria-hidden", "true");
  const outerRing = s("circle", "ring ring--outer");
  const rings: SVGCircleElement[] = [];
  for (let i = 0; i < MAX_RINGS; i++) rings.push(off(s("circle", "ring")));
  const dustCircle = off(s("circle", "ring ring--dust"));
  const earth = s("circle", "map__earth");
  earth.setAttribute("r", "4");
  const ranges: SVGLineElement[] = [];
  for (let i = 0; i < MAX_LABEL_RECTS; i++) ranges.push(off(s("line", "range")));
  const milkyWay = off(s("circle", "ring ring--galaxy"));
  const oldestLight = off(s("circle", "ring ring--oldest"));
  svg.append(outerRing, milkyWay, oldestLight, ...rings, dustCircle, ...ranges, earth);

  // Everything that is words, in one aria-hidden layer: the ladder and the scale bar carry
  // their own text and are not hidden.
  const words = h("div", "map__words");
  words.setAttribute("aria-hidden", "true");
  const caption = h("p", "map__caption");
  caption.append(WORDS.caption + " ", h("span", "map__arrow", "↑"));
  const ringLabels: HTMLElement[] = [];
  for (let i = 0; i < MAX_RINGS; i++) ringLabels.push(off(h("span", "ring-label")));
  const earthLabel = h("p", "map__earth-label");
  earthLabel.append(h("span", "map__earth-name", WORDS.earthName), h("span", "", WORDS.earthHere));
  const labels: LabelParts[] = [];
  for (let i = 0; i < MAX_LABEL_RECTS; i++) {
    const name = h("span", "label__name");
    const sub = h("span", "label__sub");
    const l = off(h("div", "label"));
    l.append(name, sub);
    labels.push({ root: l, name, sub });
  }
  const milkyWayLabel = off(h("span", "ring-label ring-label--galaxy", WORDS.milkyWay));
  words.append(caption, milkyWayLabel, ...ringLabels, earthLabel, ...labels.map((l) => l.root));

  // Top left, under the name: the outer ring's note, and on narrow screens the one-line ladder.
  const topNotes = h("div", "map__top-notes");
  const viewLine = h("p", "view-line");
  const viewLineA = h("span", "view-line__a");
  const viewLineB = h("span", "view-line__b");
  viewLine.append(viewLineA, viewLineB);
  const outerNote = h("p", "map__outer-note", WORDS.outerNote);
  const sceneTitle = h("p", "scene__title");
  const sceneText = h("p", "scene__text");
  topNotes.append(sceneTitle, sceneText, viewLine, outerNote);

  const ladder = h("div", "ladder");
  const track = h("div", "ladder__track");
  track.setAttribute("aria-hidden", "true");
  const ticks = h("ol", "ladder__ticks");
  for (const t of LADDER_TICKS) {
    const li = h("li", "", formatLy(t));
    li.style.setProperty("--t", String(ladderFraction(t)));
    ticks.append(li);
  }
  const ladderDot = h("div", "ladder__dot");
  const ladderReadout = h("p", "ladder__readout");
  ladderReadout.append(h("span", "ladder__this", WORDS.ladderThisView), h("span", "ladder__value"));
  const ladderEach = h("p", "ladder__each", WORDS.ladderEach);
  track.append(ticks, ladderDot);
  ladder.append(ladderReadout, track, ladderEach);

  const scaleBar = h("div", "scale-bar");
  const scaleLine = h("div", "scale-bar__line");
  scaleLine.setAttribute("aria-hidden", "true");
  const scaleLabel = h("p", "scale-bar__label");
  scaleBar.append(scaleLine, scaleLabel);

  const legend = h("div", "legend");
  const title = h("h2", "visually-hidden", WORDS.legendTitle);
  const dl = h("dl", "legend__list");
  const row = (term: string, body: Node[]): HTMLElement => {
    const r = h("div", "legend__row");
    const dd = h("dd", "legend__text");
    dd.append(...body);
    r.append(h("dt", "legend__term", term), dd);
    return r;
  };
  const [place, size, edge, centre] = WORDS.legend;
  const marks: Node[] = WORDS.legendMarks.map(([kind, text]) => {
    const line = h("span", "legend__mark-line");
    line.append(h("span", `legend__mark legend__mark--${kind}`), h("span", "", text));
    return line;
  });
  dl.append(row(place[0], [document.createTextNode(place[1])]), row("Distance", marks), row(size[0], [document.createTextNode(size[1])]), row(edge[0], [document.createTextNode(edge[1])]), row(centre[0], [document.createTextNode(centre[1])]));
  legend.append(title, dl);

  const travel = h("button", "travel", WORDS.travel);
  travel.type = "button";

  root.append(canvasHost, description, svg, words, topNotes, ladder, scaleBar, legend, travel);
  return {
    root, canvasHost, description, svg, rings, outerRing, dustCircle, earth, ranges, ringLabels, caption, earthLabel,
    topNotes, viewLine, viewLineA, viewLineB, outerNote, sceneTitle, sceneText, milkyWay, milkyWayLabel, oldestLight, labels, ladder, ladderDot,
    ladderReadout: ladderReadout.querySelector<HTMLElement>(".ladder__value") ?? ladderReadout,
    scaleBar, scaleLine, scaleLabel, legend, travel,
    keepClear: [caption, earthLabel, topNotes, ladder, scaleBar, legend, travel],
  };
}
