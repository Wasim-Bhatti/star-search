// Study tier: PLUMBING
//
// Pill and round buttons. A pill carries words; a round button carries one icon and must
// always be given a label for people who cannot see it.
import type { ButtonHTMLAttributes, ReactNode } from "react";

type PillProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
};

export function PillButton({ children, className: cls, ...rest }: PillProps) {
  return (
    <button type="button" {...rest} className={cls ? `pill ${cls}` : "pill"}>
      {children}
    </button>
  );
}

type RoundProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  children: ReactNode;
};

export function RoundButton({ label, children, className: cls, ...rest }: RoundProps) {
  return (
    <button type="button" aria-label={label} {...rest} className={cls ? `round ${cls}` : "round"}>
      {children}
    </button>
  );
}
