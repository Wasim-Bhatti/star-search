// Study tier: SUPPORTING
//
// Where the Milky Way's spiral arms run, as a small picture the 3D model looks up.
//
// Approach and trade-offs:
//   The seven stretches of arm below were traced by radio telescopes from the parallax of some
//   200 clouds where big stars are being born (Reid et al. 2019, ApJ 885, 131, Table 2). Each is
//   a curve whose distance from the centre grows by the same factor for every degree you go
//   round, with one place where the winding changes. They were measured only on our side of the
//   galaxy: gas behind the centre is too far for the method. To draw a whole galaxy we carry each
//   arm on past its measured end at 12 degrees, about the average winding, and draw that part at a
//   lower strength. Two of the arms, Perseus and Scutum-Centaurus, hold most of the stars; in the others
//   there is mostly gas (Churchwell et al. 2009, PASP 121, 213), so those are drawn weaker. So the near side is measurement and the far side is a guess in the same
//   style. The picture is polar (angle across, distance up), so one row is one circle, and the
//   shader reads it once per step instead of working out seven curves.
export type Arm = { readonly name: string; readonly range: readonly [number, number]; readonly kink: number; readonly kpc: number; readonly before: number; readonly after: number; readonly width: number };
export const ARMS: readonly Arm[] = [
  { name: "3-kpc", range: [15, 18], kink: 15, kpc: 3.52, before: -4.2, after: -4.2, width: 0.18 },
  { name: "Norma", range: [5, 54], kink: 18, kpc: 4.46, before: -1.0, after: 19.5, width: 0.14 },
  { name: "Scutum-Centaurus", range: [0, 104], kink: 23, kpc: 4.91, before: 14.1, after: 12.1, width: 0.23 },
  { name: "Sagittarius-Carina", range: [2, 97], kink: 24, kpc: 6.04, before: 17.1, after: 1.0, width: 0.27 },
  { name: "Local", range: [-8, 34], kink: 9, kpc: 8.26, before: 11.4, after: 11.4, width: 0.31 },
  { name: "Perseus", range: [-23, 115], kink: 40, kpc: 8.87, before: 10.3, after: 8.7, width: 0.35 },
  { name: "Outer", range: [-16, 71], kink: 18, kpc: 12.24, before: 3.0, after: 9.4, width: 0.65 },
];
export const KLY_PER_KPC = 3.26156;
/** The winding used where no arm has been measured, in degrees: about the mean of the measured stretches. */
export const GUESSED_PITCH = 12;
const RAD = Math.PI / 180;

/** Distance from the centre in kiloparsecs at `beta` degrees round (0 towards the Sun, growing the way the galaxy turns). */
export function armRadius(arm: Arm, beta: number): number {
  const along = (from: number, to: number, pitch: number, r: number) => r * Math.exp(-(to - from) * RAD * Math.tan(pitch * RAD));
  const inside = Math.max(arm.range[0], Math.min(arm.range[1], beta));
  const measured = along(arm.kink, inside, inside <= arm.kink ? arm.before : arm.after, arm.kpc);
  return inside === beta ? measured : along(inside, beta, GUESSED_PITCH, measured);
}

export const ARM_MAP = { angles: 512, radii: 256, edgeKly: 60 } as const;

const MAIN: ReadonlySet<string> = new Set(["Perseus", "Scutum-Centaurus"]);
/** Red: young stars in the arms. Green: dust, on each arm's inner side. Blue: how much of it was measured. */
export function armMap(): Uint8Array {
  const { angles, radii, edgeKly } = ARM_MAP;
  const out = new Float32Array(angles * radii * 3);
  for (const arm of ARMS) {
    const short = arm.name === "Local" || arm.name === "3-kpc";
    for (let a = 0; a < angles; a++) {
      // Texture angle: 0 towards the Sun, growing against the galaxy's turning, as in the shader.
      const base = -((a + 0.5) / angles) * 360;
      for (let wind = -2; wind <= 3; wind++) {
        const beta = base + 360 * wind;
        if (short && (beta < arm.range[0] - 12 || beta > arm.range[1] + 12)) continue;
        const kpc = armRadius(arm, beta);
        if (kpc < 2.9 || kpc > 19) continue;
        const known = beta >= arm.range[0] && beta <= arm.range[1];
        // An arm fades as it winds on: a real one does not go round for ever.
        const beyond = Math.max(arm.range[0] - beta, beta - arm.range[1], 0);
        const strength = (known ? 1 : 0.85 * Math.exp(-Math.max(0, beyond - (MAIN.has(arm.name) ? 200 : 90)) / 45)) * (short ? 0.6 : MAIN.has(arm.name) ? 1 : 0.55);
        if (strength < 0.03) continue;
        // Reid et al. find arms widen outward by about 36 parsecs for each kiloparsec.
        const width = (arm.width + (known ? 0 : 0.036 * Math.max(0, kpc - arm.kpc))) * 1.25;
        const middle = (kpc * KLY_PER_KPC) / edgeKly;
        const wide = (width * KLY_PER_KPC) / edgeKly;
        const reach = Math.ceil(wide * 3.5 * radii);
        for (let r = Math.max(0, Math.floor(middle * radii) - reach); r <= Math.min(radii - 1, Math.floor(middle * radii) + reach); r++) {
          const off = ((r + 0.5) / radii - middle) / wide;
          const i = (r * angles + a) * 3;
          out[i] = Math.max(out[i], strength * Math.exp(-0.5 * off * off));
          const inner = (off + 1.0) / 0.45;
          out[i + 1] = Math.max(out[i + 1], strength * Math.exp(-0.5 * inner * inner));
          if (known) out[i + 2] = Math.max(out[i + 2], Math.exp(-0.5 * off * off));
        }
      }
    }
  }
  const bytes = new Uint8Array(angles * radii * 4);
  for (let i = 0; i < angles * radii; i++) {
    for (let k = 0; k < 3; k++) bytes[4 * i + k] = Math.round(Math.min(1, out[3 * i + k]) * 255);
    bytes[4 * i + 3] = 255;
  }
  return bytes;
}
