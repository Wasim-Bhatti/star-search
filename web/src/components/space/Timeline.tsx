// Study tier: SUPPORTING
//
// The clock of the Solar System: what day it is, how fast time runs, and the way back to now.
//
// Approach and trade-offs:
//   One slider sets the speed, still in the middle, back to the left and on to the right. Speeds
//   grow by steps a person can name (an hour a second, a day, a week), because an even scale would
//   put everything useful into its first pixel. The day itself is an ordinary date field, so any
//   day from 1900 to 2050 can be typed.
//   Times are in UTC, as astronomers write them, and say so.
import { useEffect, useState } from "react";
import { FIRST_DAY, LAST_DAY, type Report, type Universe } from "../../lib/space/engine";
import { Icon, PillButton, RoundButton } from "../frame";
import { Slider } from "../ui/slider";

const STEPS: readonly (readonly [days: number, words: string])[] = [[1 / 1440, "a minute"], [1 / 24, "an hour"], [0.25, "6 hours"], [1, "a day"], [7, "a week"], [30, "a month"], [365.25, "a year"]];
const rateAt = (step: number): number => (step === 0 ? 0 : Math.sign(step) * STEPS[Math.abs(step) - 1][0]);
const stepOf = (rate: number): number => (rate === 0 ? 0 : Math.sign(rate) * (1 + STEPS.findIndex(([d]) => Math.abs(d - Math.abs(rate)) < 1e-9)));
export function speedWords(step: number): string {
  return step === 0 ? "Time stands still" : `${step < 0 ? "Back " : ""}${STEPS[Math.abs(step) - 1][1]} every second`;
}
export const dateOf = (days: number): Date => new Date((days + 10_957.5) * 86_400_000);
const daysOf = (d: Date): number => d.getTime() / 86_400_000 - 10_957.5;

export function Timeline({ universe, clock }: { universe: Universe; clock: Report["clock"] }) {
  // why kept here too: the engine answers a frame later, and keys pressed quickly would count from the old step.
  const [step, setStep] = useState(() => stepOf(clock.rate));
  useEffect(() => { if (clock.rate === 0) setStep(0); }, [clock.rate]);
  const when = dateOf(clock.days);
  const day = when.toISOString().slice(0, 10);
  const set = (s: number) => {
    setStep(s);
    universe.setTime(universe.days, rateAt(s));
  };
  return (
    <div role="group" aria-label="Time" className="flex items-center gap-1 rounded-full border border-line bg-veil py-0.5 pr-1.5 pl-0.5 text-sm text-muted">
      <RoundButton label={step === 0 ? "Let time run" : "Stop time"} onClick={() => set(step === 0 ? 3 : 0)} className="border-0 bg-transparent"><Icon name={step === 0 ? "play" : "pause"} /></RoundButton>
      <Slider label="Speed of time" value={step} min={-STEPS.length} max={STEPS.length} words={speedWords(step)} onChange={set} className="w-28 sm:w-40" />
      <label className="ml-2 flex items-center gap-2 tabular-nums">
        <span className="sr-only">Day</span>
        <input type="date" value={day} min={dateOf(FIRST_DAY).toISOString().slice(0, 10)} max={dateOf(LAST_DAY).toISOString().slice(0, 10)}
          className="h-11 w-32 cursor-pointer border-0 bg-transparent font-sans text-sm text-text"
          onChange={(e) => { const d = new Date(`${e.currentTarget.value}T12:00:00Z`); if (!Number.isNaN(d.getTime())) universe.setTime(daysOf(d), 0); }} />
        <span className="hidden sm:inline">{Math.abs(clock.rate) < 1 ? `${when.toISOString().slice(11, 16)} UTC` : speedWords(step).replace(" every second", " a second")}</span>
      </label>
      <PillButton aria-pressed={clock.live} disabled={clock.live} onClick={() => universe.setNow()} className="border-0 bg-transparent">Now</PillButton>
    </div>
  );
}
