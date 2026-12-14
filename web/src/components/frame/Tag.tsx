// Study tier: PLUMBING
//
// The small outlined pill that labels something, such as "Illustrative".
import type { ComponentChildren } from "preact";

export function Tag({ children }: { children: ComponentChildren }) {
  return <span class="tag">{children}</span>;
}
