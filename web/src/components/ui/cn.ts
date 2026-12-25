// Study tier: PLUMBING
//
// Joins class names and leaves out what is false: `cn("a", on && "b")`.
export const cn = (...parts: readonly (string | false | null | undefined)[]): string => parts.filter(Boolean).join(" ");
