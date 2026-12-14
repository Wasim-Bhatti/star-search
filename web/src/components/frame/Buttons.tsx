// Study tier: PLUMBING
//
// Pill and round buttons. A pill carries words; a round button carries one icon and must
// always be given a label for people who cannot see it.
import type { ButtonHTMLAttributes, ComponentChildren } from "preact";

type PillProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ComponentChildren;
};

export function PillButton({ children, class: cls, ...rest }: PillProps) {
  return (
    <button type="button" {...rest} class={cls ? `pill ${cls}` : "pill"}>
      {children}
    </button>
  );
}

type RoundProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  children: ComponentChildren;
};

export function RoundButton({ label, children, class: cls, ...rest }: RoundProps) {
  return (
    <button type="button" aria-label={label} {...rest} class={cls ? `round ${cls}` : "round"}>
      {children}
    </button>
  );
}
