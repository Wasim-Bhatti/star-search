// Study tier: PLUMBING
//
// A slider in the manner of shadcn/ui: Radix does the behaviour (keys, touch, screen readers) and
// Tailwind the looks. The file is ours to change, which is the point of shadcn/ui: it is copied in
// and not installed.
import { Slider as Radix } from "radix-ui";
import { cn } from "./cn";

type Props = { label: string; value: number; min: number; max: number; words: string; onChange: (v: number) => void; className?: string };

export function Slider({ label, value, min, max, words, onChange, className }: Props) {
  return (
    <Radix.Root className={cn("relative flex h-11 touch-none items-center select-none", className)} value={[value]} min={min} max={max} step={1} onValueChange={([v]) => onChange(v)}>
      <Radix.Track className="relative h-0.5 grow rounded-full bg-line">
        <span className="absolute top-1/2 left-1/2 h-2 w-px -translate-y-1/2 bg-faint" />
      </Radix.Track>
      <Radix.Thumb aria-label={label} aria-valuetext={words}
        className="block size-5 cursor-grab rounded-full border border-accent bg-ground outline-offset-2 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-accent active:cursor-grabbing" />
    </Radix.Root>
  );
}
