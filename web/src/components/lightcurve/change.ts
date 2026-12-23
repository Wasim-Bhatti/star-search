// Study tier: PLUMBING
//
// How often and how much a star's light changes, in words.
const number = (x: number, digits: number): string => String(Number(x.toPrecision(digits)));

export function every(days: number): string {
  if (days >= 1) return `${number(days, 3)} days`;
  return days >= 1 / 12 ? `${number(days * 24, 3)} hours` : `${number(days * 1440, 2)} minutes`;
}
export function byHowMuch(share: number): string {
  return share >= 0.001 ? `${number(share * 100, 2)}%` : `${number(share * 1e6, 2)} parts in a million`;
}
