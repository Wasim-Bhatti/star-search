// Study tier: PLUMBING
//
// A 12,000-star catalogue for the speed test and the crowded pictures, with a light-curve file
// to match. It tiles the 50 real fixture stars in the real file format (`../F2/synthetic.ts`),
// then gives every star with a light curve its own TESS Input Catalog number and a period and an
// amplitude made by a fixed formula, so thousands of stars land on "How light changes". Those
// periods and amplitudes are SYNTHETIC and are used inside the test only; a visitor never loads
// this. Every number is a fixed function of the row, so a run can be repeated.
import { makeTiled } from "../F2/synthetic";

export function makeTiledWithLight(rows: number): Map<string, Buffer | string> {
  const files = makeTiled(rows);
  const tic = Buffer.from(files.get("stars/tic_id.bin") as Buffer);
  const has = files.get("stars/has_light_curve.bin") as Buffer;
  const stars: Record<string, { period_d: number | null; amplitude: number; sector: number }> = {};
  // A repeatable spread: period from 1.5 hours to 40 days, amplitude from 0.02% to 60%, as a low-discrepancy sequence.
  const frac = (k: number, a: number) => (k * a) % 1;
  for (let i = 0; i < rows; i++) {
    if (has[i] !== 1) continue;
    const id = 1_000_000 + i;
    tic.writeDoubleLE(id, i * 8);
    const period = Math.exp(Math.log(0.06) + frac(i + 1, 0.6180339887) * (Math.log(40) - Math.log(0.06)));
    const amplitude = Math.exp(Math.log(0.0002) + frac(i + 1, 0.7548776662) * (Math.log(0.6) - Math.log(0.0002)));
    stars[String(id)] = { period_d: i % 9 === 0 ? null : period, amplitude, sector: 1 + (i % 50) };
  }
  files.set("stars/tic_id.bin", tic);
  files.set(
    "light_features.json",
    JSON.stringify({
      method_version: "fixture-illustrative: SYNTHETIC numbers made for the F6 speed test",
      period_source: "synthetic",
      amplitude_definition: "synthetic",
      stars,
    }),
  );
  return files;
}
