// Study tier: PLUMBING
//
// The playhead's clock. The gold line sweeps along the curve in step with the star's pulse on
// the map, so both must read one time. A `Clock` is the shared interface: F9 will provide the
// shared clock (and stop it under `prefers-reduced-motion`); until then `localClock` stands
// behind the same interface. The playhead's place is a pure function of the clock's seconds.

/** Seconds on the shared clock. The map's pulse and the playhead both call `now()`. */
export interface Clock {
  now(): number;
}

/** A clock of our own, for use until F9's shared clock exists. */
export const localClock: Clock = { now: () => performance.now() / 1000 };

/**
 * How far along the curve the playhead is, from 0 (first measurement) up to but not
 * including 1 (it then starts again), after `seconds` on the clock when one sweep takes
 * `sweepSeconds`. A time that is not a number gives 0.
 * @throws RangeError if `sweepSeconds` is not a positive, finite number.
 */
export function playheadFraction(seconds: number, sweepSeconds: number): number {
  if (!(sweepSeconds > 0) || !Number.isFinite(sweepSeconds)) throw new RangeError(`a sweep must take a positive number of seconds, not ${String(sweepSeconds)}`);
  if (!Number.isFinite(seconds)) return 0;
  return (((seconds % sweepSeconds) + sweepSeconds) % sweepSeconds) / sweepSeconds;
}
