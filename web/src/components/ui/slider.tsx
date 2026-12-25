// Study tier: PLUMBING
//
// A slider in the manner of shadcn/ui: a small file of our own, with Tailwind for the looks. The
// behaviour (keys, touch, screen readers) is the browser's own range input. Radix did that before and
// made every visitor load 11 kB for this one control. For menus and dialogs, where browsers do less,
// Radix is still the plan.
import { cn } from "./cn";

type Props = { label: string; value: number; min: number; max: number; words: string; onChange: (v: number) => void; className?: string };

// Each browser has its own name for the parts, and drops a rule that holds a name it does not know, so all is said twice.
const LOOKS = "cursor-grab appearance-none bg-transparent bg-[linear-gradient(var(--faint),var(--faint)),linear-gradient(var(--line),var(--line))] bg-[length:1px_8px,100%_2px] bg-center bg-no-repeat active:cursor-grabbing focus-visible:outline-none";
const WEBKIT = "[&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-solid [&::-webkit-slider-thumb]:border-accent [&::-webkit-slider-thumb]:bg-ground hover:[&::-webkit-slider-thumb]:bg-accent focus-visible:[&::-webkit-slider-thumb]:outline-2 focus-visible:[&::-webkit-slider-thumb]:outline-offset-2 focus-visible:[&::-webkit-slider-thumb]:outline-accent";
const GECKO = "[&::-moz-range-thumb]:size-[18px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-solid [&::-moz-range-thumb]:border-accent [&::-moz-range-thumb]:bg-ground hover:[&::-moz-range-thumb]:bg-accent focus-visible:[&::-moz-range-thumb]:outline-2 focus-visible:[&::-moz-range-thumb]:outline-offset-2 focus-visible:[&::-moz-range-thumb]:outline-accent";

export function Slider({ label, value, min, max, words, onChange, className }: Props) {
  return (
    <input type="range" aria-label={label} aria-valuetext={words} value={value} min={min} max={max} step={1}
      onChange={(e) => onChange(e.currentTarget.valueAsNumber)} className={cn("m-0 h-11", LOOKS, WEBKIT, GECKO, className)} />
  );
}
