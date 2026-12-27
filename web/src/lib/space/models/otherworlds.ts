// Study tier: SUPPORTING
//
// What a planet of another star is drawn like, from what is known of it: width, weight, heat, year, and its star.
//
// Approach and trade-offs:
//   Nobody has a picture of these worlds with more than a dot in it. But heat says a lot: which clouds can form, whether
//   rock melts or water freezes, whether the world shines by itself. So the face is worked out from heat first, then from
//   width and weight. The steps between the kinds of giants follow Sudarsky and others 2003 (ApJ 588, 1121): ammonia
//   clouds, water clouds, clear blue air, dark air full of sodium, clouds of rock dust.
//   A planet close to its star always shows it the same side (tides hold it). Then there is an endless day and an endless
//   night, and the hot place lies a little downwind of noon. For a few planets telescopes measured both sides, how far
//   the hot place lies off, or how much light comes back. Those numbers are in SEEN, each with its paper, and win over rules.
//   The rest (belts, storms, craters, coasts) is dice, thrown from the planet's name, so it is the same on every visit.
import type { Planet } from "../../data";
import type { RefId } from "../../guide/cite";
import type { Vec3 } from "../frame";
import { PLAIN_STYLE, STORMS, type Air, type WorldStyle } from "../gl/bodies";
import { chance, widthOf } from "../worlds";

export type Seen = {
  /** The heat of its day and its night side as its glow shows it, in kelvin. A night too cold to be seen is 0. */
  readonly day?: number; readonly night?: number;
  /** For a young world seen by its own glow: how hot it is, where our list has only what its star's light would do. */
  readonly own?: number;
  /** How far the hottest place lies east of noon, in degrees. */
  readonly shift?: number;
  /** Of the visible light that falls on it, how much it sends back when full, against a white disc of its size. */
  readonly albedo?: number;
  /** Looks that a paper describes. */
  readonly look?: "blue" | "white west" | "bare" | "magenta";
  /** What the card says of it, and the papers it stands in, by their names in guide/cite.ts. */
  readonly words: string; readonly by: readonly RefId[];
};
const sides = (day: number, night: number): string => `Its glow was measured on both sides: about ${Math.round((day - 273) / 50) * 50} °C by day and ${Math.round((night - 273) / 50) * 50} °C by night.`;
const both = (day: number, night: number, shift: number, albedo?: number): Seen => ({ day, night, shift, ...(albedo === undefined ? {} : { albedo }), words: sides(day, night), by: albedo === undefined ? ["heatBothSides"] : ["heatBothSides", "darkGiants"] });
/** What telescopes found on single planets. */
export const SEEN: Readonly<Record<string, Seen>> = {
  "HD 189733 b": { day: 1192, night: 928, shift: 35.8, look: "blue", words: "Hubble found that it sends back blue light and swallows green: it would look deep blue.", by: ["blueWorld", "heatBothSides"] },
  "WASP-43 b": { day: 1524, night: 863, shift: 12, albedo: 0.13, words: `${sides(1524, 863)} Clouds seem to cover the night.`, by: ["wasp43", "heatBothSides", "darkGiants"] },
  "HD 209458 b": both(1499, 972, 40.9, 0.096),
  "WASP-19 b": both(2357, 1180, 12.9, 0.17),
  "HAT-P-7 b": both(2682, 1010, -4.1, 0.09),
  "WASP-18 b": both(3050, 980, -3.6, 0),
  "WASP-103 b": both(3154, 1440, 1),
  "WASP-12 b": both(2854, 1340, 19.1, 0.13),
  "WASP-33 b": both(3209, 1500, 19.8, 0),
  "KELT-9 b": both(4566, 2556, 18.7),
  "WASP-121 b": { day: 2765, night: 1122, shift: 3, albedo: 0.26, words: "The Webb telescope measured both sides: about 2,500 °C by day and 850 °C by night, cool enough there for clouds of minerals.", by: ["wasp121", "darkGiants"] },
  "WASP-189 b": { albedo: 0.2, words: "It sends back about a fifth of the light that falls on it.", by: ["darkGiants"] },
  "TrES-2 b": { albedo: 0.01, words: "It is one of the darkest planets known: it sends back about a hundredth of the light that falls on it. Coal sends back more.", by: ["darkGiants"] },
  "Kepler-7 b": { albedo: 0.35, look: "white west", words: "Bright clouds lie on one half of its day side, the western one. It was the first planet of another star with a map of its clouds.", by: ["kepler7"] },
  "LTT 9779 b": { day: 2260, night: 1200, shift: 0, albedo: 0.5, look: "white west", words: "The Webb telescope found white clouds on the western half of its day side, which send back about 80% of the light.", by: ["mirrorWorld"] },
  "GJ 1214 b": { day: 553, night: 437, shift: 0, words: "Half of the light that falls on it comes back, so a thick, bright layer of cloud or haze must lie over it.", by: ["gj1214"] },
  "55 Cnc e": { day: 2700, night: 1380, shift: 41, albedo: 0.4, words: "The first map of its heat had its hottest place far east of noon. Later looks found its day side cooler, and changing within days.", by: ["cancriMap", "cancriWebb", "cancriChanges"] },
  "K2-141 b": { day: 2049, night: 0, shift: 0, albedo: 0.29, words: "Its day side is about 1,800 °C hot, enough to melt rock. No glow was seen from its night side.", by: ["k2141", "shinyLava"] },
  "LHS 3844 b": { day: 1040, night: 0, shift: 0, look: "bare", words: "It is bare rock without thick air: its day side is about 770 °C hot and its night side gives no glow at all.", by: ["lhs3844"] },
  "GJ 367 b": { day: 1728, night: 0, shift: 0, look: "bare", words: "Its day side was measured at about 1,450 °C, as hot as bare rock without any air would be.", by: ["gj367", "hotRocks"] },
  "GJ 1132 b": { day: 709, night: 0, shift: 0, look: "bare", words: "Its day side was measured at about 440 °C, as hot as bare rock with hardly any air would be.", by: ["gj1132", "hotRocks"] },
  "TRAPPIST-1 b": { day: 490, night: 0, shift: 0, look: "bare", words: "Its day side was measured at about 220 °C, which fits bare, dark rock with little or no air.", by: ["trappist1b", "hotRocks"] },
  "HIP 99770 b": { own: 1350, words: "Its own glow shows that it is still about 1,100 °C hot, although its star hardly warms it.", by: ["hip99770"] },
  "AB Aur b": { own: 2200, words: "It seems to be a planet that is only now being born, inside the disc of gas round its star, and glows at about 1,900 °C. Some of that light may be starlight from the disc.", by: ["abAur"] },
  "WASP-17 b": { words: "The Webb telescope found clouds of tiny quartz crystals high in its air.", by: ["quartz"] },
};

/** Two worlds that crumble (docs/data/sources/planet-faces.md): how long their tail of dust is and how far their star is, in half their own widths. The first
 * flies ahead of its planet, with a weaker one behind; the second, below zero, trails. */
const TAILS: Readonly<Record<string, readonly [number, number]>> = { "K2-22 b": [29, 290], "Kepler-1520 b": [-94, 430] };

/** The weight in Earths that a planet of this width usually has, where nobody weighed it (Chen & Kipping 2017, turned round). */
const usualWeight = (r: number): number => (r < 1.23 ? (r / 1.008) ** 3.58 : r < 14.3 ? (r / 0.808) ** 1.7 : 300);
/** Whether tides have had time to stop its days: near its star, and nearer still where the star is heavy. A rule of thumb. */
export const facesItsStar = (periodD: number | null, starKelvin: number): boolean => periodD !== null && periodD < (starKelvin < 4000 ? 45 : starKelvin < 5200 ? 25 : 12);

const air = (colour: Vec3, strength: number, height: number): Air => ({ depth: [colour[0] * strength * 0.24, colour[1] * strength * 0.24, colour[2] * strength * 0.24], height, colour: [1, 1, 1], lobe: 0 });
const mixed = (a: Vec3, b: Vec3, k: number): Vec3 => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as unknown as Vec3;
const dimmed = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
type Three = readonly [Vec3, Vec3, Vec3];
/** One of a few sets of colours, or something between two of them. */
function among(sets: readonly Three[], dice: number): Three {
  const at = dice * (sets.length - 1), i = Math.min(sets.length - 2, Math.floor(at));
  return sets[i].map((c, k) => mixed(c, sets[i + 1][k], at - i)) as unknown as Three;
}
/** Storms: some in every belt, the big ones rare. */
function storms(name: string, most: number, size: number): Float32Array {
  const out = new Float32Array(STORMS * 4);
  const n = Math.min(STORMS, Math.floor(chance(name, 40) * (most + 1)));
  for (let i = 0; i < n; i++) {
    const z = (chance(name, 50 + i) - 0.5) * 1.3, turn = chance(name, 60 + i) * 2 * Math.PI, flat = Math.sqrt(1 - z * z);
    out.set([flat * Math.cos(turn), flat * Math.sin(turn), z, size * (i === 0 ? 1 : 0.3 + 0.35 * chance(name, 70 + i))], i * 4);
  }
  return out;
}

export type Impression = { readonly style: WorldStyle; readonly words: string; readonly seen: Seen | null };
type Known = Pick<Planet, "name" | "radiusEarth" | "massEarth"> & Partial<Pick<Planet, "periodD" | "method" | "warmSeen">>;

/** An artist's impression of a planet nobody has seen. `usual` is its heat by the list or by its star's light, and `starKelvin` the heat of its star. */
export function impression(p: Known, usual: number, starKelvin = 5500): Impression {
  const { name } = p;
  const seen = SEEN[name] ?? null, warmth = seen?.own ?? usual;
  const wide = widthOf(p), weight = p.massEarth ?? usualWeight(wide);
  const dice = (salt: number): number => chance(name, salt);
  // Seen by its own glow: young, far out, and as hot on every side.
  const own = p.warmSeen === true || p.method === "Imaging";
  const locked = !own && facesItsStar(p.periodD ?? null, starKelvin);
  // Wider than 1.8 Earths most worlds keep a deep mantle of gas. A denser one than the Earth has none.
  const solid = wide <= 1.8 || (wide < 2.1 && p.massEarth !== null && p.massEarth / wide ** 3 > 1);
  const heat = ((): readonly [number, number] => {
    if (own) return [warmth, warmth];
    if (!locked) return solid ? [warmth + 48, warmth - 25] : [warmth, warmth];
    // Rock without air: the star alone decides, by the square root of two under it. The day as a whole looks a tenth cooler than that place.
    if (solid) return [seen?.day !== undefined ? seen.day * 1.1 : warmth * Math.SQRT2, seen?.night ?? (warmth < 330 ? warmth * 0.75 : 0)];
    // Giants: the hotter, the less of the heat the winds carry round. Nights stay near 1,100 K until even they give way.
    const day = seen?.day ?? warmth * (1 + 0.25 * Math.min(1, Math.max(0, (warmth - 1200) / 1200)));
    return [day * 1.06, seen?.night ?? Math.max(Math.min(1100, 0.8 * warmth), 0.58 * warmth)];
  })();
  // Air stands higher over a light, hot world: gas constant, heat, and pull (9.81 m/s2 on the Earth), over the world's own radius.
  const light = solid ? 0.029 : 0.0023;
  const height = Math.min(0.045, Math.max(0.0035, (8.314 * warmth) / (light * 9.81 * (weight / wide ** 2)) / (wide * 6.371e6)));
  const base: WorldStyle = {
    ...PLAIN_STYLE, seed: dice(2) * 40, gain: 1.4, heat: [heat[0], heat[1], own ? 0 : starKelvin, warmth],
    tail: TAILS[name] ?? null, shift: locked ? ((seen?.shift ?? (solid ? 0 : 18)) * Math.PI) / 180 : null,
  };
  const made = (words: string, style: Partial<WorldStyle>): Impression => ({ words, seen, style: { ...base, ...style } });
  const tinted = (look: Partial<WorldStyle>, [colourA, colourB, colourC]: Three): Partial<WorldStyle> => ({ ...look, colourA, colourB, colourC });
  // What comes back from it, where that was measured: the colours are made to fit, no darker than an eye could still see.
  const shade = seen?.albedo === undefined ? 1 : Math.min(1.8, Math.max(0.16, (seen.albedo / 0.12) ** 0.7));
  const shaded = (t: Three): Three => t.map((c) => dimmed(c, shade)) as unknown as Three;

  // Denser than any planet: Bailes and others 2011 (Science 333, 1717).
  if (name === "PSR J1719-1438 b") return made("the heart of a star that a pulsar ate, probably carbon pressed into crystal", tinted({ look: "ice", limb: 0.35 }, [[0.10, 0.13, 0.17], [0.42, 0.50, 0.58], [0.03, 0.04, 0.06]]));
  if (wide > 6) {
    const giant: Partial<WorldStyle> = { look: "gas", limb: 1.4, storms: storms(name, 5, 0.10 + 0.12 * dice(4)), bands: locked ? 2.2 + 1.6 * dice(3) : 6 + 6 * dice(3), stir: 0.7 + 0.6 * dice(5) };
    if (own) {
      const young: Three = warmth > 700 ? [[0.012, 0.007, 0.006], [0.05, 0.026, 0.018], [0.09, 0.05, 0.03]] : [[0.10, 0.03, 0.06], [0.30, 0.09, 0.17], [0.42, 0.18, 0.26]];
      return made(warmth > 700 ? "a young giant that still glows from its birth" : "a young giant, dark magenta by its own faint glow", tinted({ ...giant, bands: 5 + 5 * dice(3), air: air([1, 0.45, 0.25], 0.25, height) }, young));
    }
    if (warmth > 2200) return made("a giant so hot that it shines like a small star", tinted({ ...giant, veil: 0.35, storms: null }, shaded([[0.04, 0.03, 0.03], [0.09, 0.07, 0.06], [0.12, 0.10, 0.09]])));
    if (warmth > 1400) return made("a giant so hot that its night side glows", tinted({ ...giant, veil: seen?.look === "white west" ? 1 : seen?.albedo !== undefined && seen.albedo < 0.05 ? 0 : 0.25 + 0.4 * dice(6), air: air([0.5, 0.6, 1], 0.2, height) },
      shaded(among([[[0.05, 0.035, 0.035], [0.15, 0.10, 0.09], [0.24, 0.15, 0.10]], [[0.03, 0.035, 0.06], [0.10, 0.11, 0.16], [0.20, 0.17, 0.15]], [[0.06, 0.035, 0.05], [0.17, 0.10, 0.12], [0.26, 0.18, 0.16]]], dice(1)))));
    if (warmth > 850 || seen?.look === "blue") return made("a hot giant, dark blue where its air is clear", tinted({ ...giant, veil: 0.12, air: air([0.2, 0.45, 1], 0.55, height) },
      seen?.look === "blue" ? [[0.012, 0.05, 0.24], [0.05, 0.17, 0.60], [0.30, 0.44, 0.78]] : among([[[0.035, 0.07, 0.19], [0.13, 0.23, 0.48], [0.44, 0.48, 0.58]], [[0.055, 0.05, 0.16], [0.21, 0.20, 0.43], [0.52, 0.42, 0.46]], [[0.03, 0.10, 0.17], [0.13, 0.31, 0.43], [0.48, 0.55, 0.53]]], dice(1))));
    if (warmth > 350) return made("a warm giant with clear, blue air and few clouds", tinted({ ...giant, air: air([0.3, 0.6, 1], 0.45, height) },
      among([[[0.07, 0.17, 0.34], [0.20, 0.36, 0.56], [0.62, 0.68, 0.74]], [[0.08, 0.22, 0.30], [0.26, 0.46, 0.52], [0.66, 0.70, 0.64]], [[0.13, 0.15, 0.32], [0.33, 0.36, 0.55], [0.72, 0.66, 0.66]]], dice(1))));
    if (warmth > 170) return made("a giant with white clouds of water", tinted({ ...giant, air: air([0.5, 0.75, 1], 0.25, height) },
      among([[[0.34, 0.42, 0.52], [0.80, 0.83, 0.86], [0.93, 0.93, 0.92]], [[0.48, 0.42, 0.34], [0.82, 0.78, 0.70], [0.93, 0.91, 0.86]], [[0.30, 0.44, 0.48], [0.74, 0.82, 0.82], [0.92, 0.93, 0.91]]], dice(1))));
    return made(weight < 200 ? "a cold giant like Saturn" : "a cold giant like Jupiter", tinted({ ...giant, rings: dice(8) > (weight < 200 ? 0.5 : 0.85), stir: weight < 200 ? 0.5 : 1.1 },
      weight < 200 ? among([[[0.52, 0.42, 0.26], [0.80, 0.70, 0.50], [0.88, 0.82, 0.68]], [[0.46, 0.38, 0.30], [0.76, 0.68, 0.54], [0.80, 0.80, 0.74]]], dice(1))
        : among([[[0.34, 0.19, 0.10], [0.80, 0.70, 0.54], [0.62, 0.26, 0.14]], [[0.28, 0.20, 0.15], [0.72, 0.66, 0.56], [0.88, 0.82, 0.70]], [[0.40, 0.24, 0.09], [0.84, 0.70, 0.44], [0.55, 0.34, 0.22]]], dice(1))));
  }
  if (!solid) {
    const deep: Partial<WorldStyle> = { look: "mist", limb: 1.36, bands: 1.6 + 2.6 * dice(3), storms: storms(name, 3, 0.10 + 0.10 * dice(4)), stir: 0.35 + 0.5 * dice(5) };
    if (seen?.look === "white west") return made("a small giant wrapped in clouds that shine like a mirror", tinted({ ...deep, veil: 1, air: air([0.6, 0.7, 1], 0.2, height) }, [[0.16, 0.12, 0.12], [0.30, 0.24, 0.22], [0.55, 0.50, 0.46]]));
    const words = "between Earth and Neptune in size, probably with deep air";
    if (warmth > 1000) return made(words, tinted({ ...deep, veil: 0.5, air: air([0.6, 0.6, 1], 0.25, height) }, among([[[0.06, 0.05, 0.06], [0.17, 0.13, 0.13], [0.34, 0.27, 0.24]], [[0.05, 0.06, 0.09], [0.13, 0.15, 0.20], [0.30, 0.30, 0.33]]], dice(1))));
    // Below about 950 K methane lasts, and starlight makes a smog of it (Gao and others 2020, Nature Astronomy 4, 951). Colder than some 400 K we draw less of it: a guess.
    if (warmth > 400) return made(`${words}, and smog`, tinted({ ...deep, stir: 0.3 + 0.35 * dice(5), air: air([0.8, 0.7, 0.7], 0.3, height) },
      seen === null ? among([[[0.40, 0.24, 0.13], [0.62, 0.42, 0.25], [0.78, 0.62, 0.44]], [[0.30, 0.22, 0.24], [0.50, 0.39, 0.40], [0.70, 0.60, 0.58]], [[0.40, 0.34, 0.20], [0.62, 0.55, 0.36], [0.80, 0.74, 0.58]], [[0.22, 0.30, 0.33], [0.40, 0.50, 0.52], [0.68, 0.72, 0.70]]], dice(1)) : [[0.52, 0.47, 0.38], [0.74, 0.70, 0.60], [0.90, 0.88, 0.82]]));
    if (warmth > 200) return made(words, tinted({ ...deep, stir: 0.75, air: air([0.4, 0.7, 1], 0.5, height) }, among([[[0.10, 0.26, 0.42], [0.26, 0.46, 0.62], [0.88, 0.90, 0.91]], [[0.08, 0.30, 0.36], [0.24, 0.52, 0.56], [0.86, 0.90, 0.88]], [[0.16, 0.24, 0.44], [0.36, 0.45, 0.66], [0.90, 0.88, 0.90]]], dice(1))));
    return made(words, tinted({ ...deep, air: air([0.35, 0.7, 1], 0.4, height) }, among([[[0.14, 0.36, 0.52], [0.28, 0.54, 0.68], [0.80, 0.88, 0.92]], [[0.34, 0.54, 0.58], [0.50, 0.68, 0.70], [0.82, 0.88, 0.88]]], dice(1))));
  }
  if (heat[0] > 1450) return made("a rocky world hot enough to melt", tinted({ look: "lava", limb: 0.7 }, among([[[0.07, 0.07, 0.07], [0.25, 0.20, 0.19], [0.43, 0.30, 0.22]], [[0.11, 0.07, 0.05], [0.33, 0.21, 0.15], [0.50, 0.43, 0.38]], [[0.09, 0.09, 0.10], [0.25, 0.25, 0.28], [0.40, 0.38, 0.33]]], dice(1))));
  if (warmth > 320) {
    const bare = seen?.look === "bare" || weight < 1 || warmth > 700;
    return made(bare ? "a hot, dry, rocky world" : "a hot, dry, rocky world. Whether it has air is unknown", tinted({ look: "rock", limb: bare ? 0.85 : 0.5, stir: bare ? 1 : 0.7, air: bare ? null : air([1, 0.75, 0.55], 0.10, height) },
      seen?.look === "bare" ? [[0.11, 0.10, 0.10], [0.35, 0.31, 0.29], [0.07, 0.06, 0.07]]
        : among([[[0.270, 0.135, 0.074], [0.621, 0.392, 0.230], [0.162, 0.088, 0.061]], [[0.149, 0.135, 0.128], [0.446, 0.405, 0.365], [0.088, 0.081, 0.081]], [[0.351, 0.257, 0.135], [0.702, 0.567, 0.365], [0.203, 0.135, 0.095]], [[0.176, 0.115, 0.108], [0.486, 0.338, 0.297], [0.108, 0.081, 0.088]]], dice(1))));
  }
  if (warmth > 190) return made(locked ? "a rocky world with an endless day on one side. Water might be liquid there. The sea is a guess" : "a rocky world where water might be liquid. The seas are a guess",
    // 30 kelvin more than bare ground would have: what the Earth's own air adds, and no more than a guess for another.
    tinted({ look: "sea", limb: 0.1, storms: storms(name, 5, 0.22), air: air([0.24, 0.48, 1], 0.6, Math.min(height, 0.006)), heat: locked ? [warmth * 1.12 + 33, warmth * 0.8 + 20, starKelvin, warmth] : [warmth + 52, warmth - 8, starKelvin, warmth] },
      among([[[0.008, 0.030, 0.075], [0.10, 0.10, 0.045], [0.30, 0.21, 0.11]], [[0.006, 0.040, 0.070], [0.16, 0.09, 0.06], [0.34, 0.20, 0.12]], [[0.010, 0.026, 0.062], [0.13, 0.12, 0.10], [0.27, 0.24, 0.20]]], dice(1))));
  return made("a frozen world", tinted({ look: "ice", limb: 0.35, stir: 0.8 }, among([[[0.44, 0.52, 0.60], [0.80, 0.86, 0.90], [0.36, 0.20, 0.12]], [[0.50, 0.50, 0.48], [0.86, 0.85, 0.82], [0.42, 0.28, 0.20]], [[0.34, 0.46, 0.56], [0.70, 0.82, 0.90], [0.22, 0.32, 0.42]]], dice(1))));
}
