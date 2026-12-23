// Study tier: PLUMBING
//
// The two shaders that draw every star in one call. They are strings here, not <script>
// tags, because the site's security policy forbids inline scripts. The numbers in them come
// from `lod.ts` and `marks.ts`, so the rules are written once.
//
// Vertex shader, once per corner of each star's little square (four corners, one square per
// star, all stars in one draw call): it finds where the star goes (the camera is two numbers
// in uniforms, not a matrix), decides dust or not, how big the mark is, and how bright.
// Fragment shader, once per pixel of that square: it draws a filled dot, a hollow ring or a
// dot, plus the soft glow, with a one-pixel soft edge.
import { DUST_DOT_RADIUS_PX, DUST_OPACITY, DUST_RADIUS_PX } from "./lod";
import {
  GLOW_MIN_RADIUS_PX, GLOW_RADIUS_FACTOR, GLOW_STRENGTH, HOLLOW_STROKE_PX, LABEL_DIM, ROUGH_MIN_RADIUS_PX,
  UNKNOWN_MAX_RADIUS_PX, UNKNOWN_MIN_RADIUS_PX, CHART_OPACITY, UNKNOWN_OPACITY,
} from "./marks";

/** A target farther than this from the centre means "no place on this chart" (`lib/arrange` sends such stars there). */
export const NO_PLACE_PX = 50_000;

/** The most labels the shader can dim stars under: the wide-screen cap. */
export const MAX_LABEL_RECTS = 24;

/** A number written so GLSL reads it as a float ("2" would be an integer). */
const f = (x: number): string => (Number.isInteger(x) ? `${x}.0` : String(x));

export const VERTEX_SOURCE = `#version 300 es
precision highp float;

in vec2 aPos;       // light years (y down), or a unit direction for a star of unknown distance
in vec2 aTarget;    // the position in the next arrangement, in pixels from the centre
in vec4 aColour;    // red, green, blue, alpha, each 0 to 1
in float aSize;     // dot radius in CSS pixels
in uint aInfo;      // bits 0-1: distance class, bit 2: glow, bit 3: labelled or chosen, bit 4: filtered out

uniform vec2 uViewport;   // the map's size in CSS pixels
uniform vec2 uCentre;     // the Earth's place, in CSS pixels from the top left
uniform float uPxPerLy;   // the camera: pixels per light year
uniform float uRingPx;    // radius of the outer "direction only" ring, in pixels
uniform float uBlend;     // 0 = Around us, 1 = the next arrangement (driven by F6)
uniform float uFade;      // 1 near home, 0 once every star has shrunk into the middle
uniform float uQuiet;     // under 1 while a few stars are compared and the rest step back
uniform float uCrowd;     // how bright a star's dot is in the crowded middle, up to 1
uniform vec4 uLabel[${MAX_LABEL_RECTS}];   // label rectangles: left, top, right, bottom
uniform int uLabelCount;

out vec2 vLocal;    // pixels from the star's centre
out vec4 vColour;
out vec4 vShape;    // x: mark radius, y: 1 if hollow, z: glow radius, w: opacity

void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  uint cls = aInfo & 3u;
  bool unknown = cls == 2u;
  bool rough = cls == 1u;
  bool glow = (aInfo & 4u) != 0u;
  bool kept = (aInfo & 8u) != 0u;
  bool out_ = (aInfo & 16u) != 0u && !kept; // a filter is on and this star does not fit

  // Where the star is, in pixels from the centre. An unknown distance has no depth: it goes
  // on the outer ring, in its direction, and the zoom does not touch it.
  vec2 offset = unknown ? aPos * uRingPx : aPos * uPxPerLy;
  offset = mix(offset, aTarget, uBlend);
  float away = length(offset);
  vec2 centre = uCentre + offset;

  float radius = aSize;
  float opacity = 1.0;
  float hollow = 0.0;
  float glowRadius = 0.0;
  if (!kept && !unknown && away < ${f(DUST_RADIUS_PX)} && uBlend == 0.0) {
    radius = ${f(DUST_DOT_RADIUS_PX)};
    opacity = ${f(DUST_OPACITY)};
  } else if (unknown) {
    radius = clamp(radius, ${f(UNKNOWN_MIN_RADIUS_PX)}, ${f(UNKNOWN_MAX_RADIUS_PX)});
    opacity = ${f(UNKNOWN_OPACITY)};
  } else {
    if (rough) {
      radius = max(radius, ${f(ROUGH_MIN_RADIUS_PX)});
      hollow = 1.0;
    }
    if (glow) glowRadius = max(${f(GLOW_MIN_RADIUS_PX)}, radius * ${f(GLOW_RADIUS_FACTOR)});
  }

  // A star with no place on the chart fades out as the others glide to theirs.
  bool homeless = abs(aTarget.x) > ${f(NO_PLACE_PX)};
  if (homeless) {
    centre = uCentre + (unknown ? aPos * uRingPx : aPos * uPxPerLy);
    opacity *= 1.0 - uBlend;
  }
  // Dots add their light. Where thousands share a few pixels (the middle of a wide view, the
  // main band of a chart) each gives a little up, or the crowd burns white and its colours are lost.
  // Stars out on their own, hollow ones and the ones with a name stay as they are.
  float room = smoothstep(0.0, 1.1, away / uRingPx);
  float home = kept || rough || unknown ? 1.0 : mix(uCrowd, max(sqrt(uCrowd), 0.55), room);
  float chart = kept || rough ? 1.0 : ${f(CHART_OPACITY)};
  opacity *= mix(kept ? 1.0 : uFade * home, chart, uBlend);
  if (!kept) opacity *= uQuiet;
  if (out_) {
    opacity *= 0.09;
    glowRadius = 0.0;
  }
  glowRadius = kept ? glowRadius : glowRadius * (1.0 - uBlend);

  // A star under a label is dimmed so the name can be read.
  if (!kept) {
    for (int i = 0; i < ${MAX_LABEL_RECTS}; i++) {
      if (i >= uLabelCount) break;
      vec4 r = uLabel[i];
      if (centre.x >= r.x && centre.x <= r.z && centre.y >= r.y && centre.y <= r.w) {
        opacity *= ${f(LABEL_DIM)};
        break;
      }
    }
  }

  float reach = max(radius, glowRadius) + 1.5;       // room for the soft edge
  vec2 px = centre + corner * reach;
  gl_Position = vec4(px.x / uViewport.x * 2.0 - 1.0, 1.0 - px.y / uViewport.y * 2.0, 0.0, 1.0);
  vLocal = corner * reach;
  vColour = aColour;
  vShape = vec4(radius, hollow, glowRadius, opacity);
}
`;

export const FRAGMENT_SOURCE = `#version 300 es
precision highp float;

in vec2 vLocal;
in vec4 vColour;
in vec4 vShape;

uniform float uAa;   // one device pixel, in CSS pixels: the width of the soft edge

out vec4 outColour;

void main() {
  float radius = vShape.x;
  float d = length(vLocal);
  float edge = max(uAa, 0.0001);
  float shape;
  if (vShape.y > 0.5) {
    // Hollow: a ring whose line is ${f(HOLLOW_STROKE_PX)} px thick, centred on the radius.
    shape = 1.0 - smoothstep(${f(HOLLOW_STROKE_PX)} * 0.5 - edge * 0.5, ${f(HOLLOW_STROKE_PX)} * 0.5 + edge * 0.5, abs(d - radius));
  } else {
    shape = 1.0 - smoothstep(radius - edge * 0.5, radius + edge * 0.5, d);
  }
  float glow = 0.0;
  if (vShape.z > 0.0) {
    float t = 1.0 - clamp(d / vShape.z, 0.0, 1.0);
    glow = ${f(GLOW_STRENGTH)} * t * t;
  }
  float a = clamp(shape + glow * (1.0 - shape), 0.0, 1.0) * vShape.w * vColour.a;
  if (a <= 0.002) discard;
  outColour = vec4(vColour.rgb, a);   // blended additively: overlapping stars add up
}
`;
