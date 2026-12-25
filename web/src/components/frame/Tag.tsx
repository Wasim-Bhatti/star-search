// Study tier: PLUMBING
//
// The small outlined pill that labels something, such as "Illustrative".
import type { ReactNode } from "react";

export function Tag({ children }: { children: ReactNode }) {
  return <span className="tag">{children}</span>;
}
