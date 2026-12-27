// Study tier: PLUMBING
//
// The map's files keep one name while their contents change with each rebuild, so a browser had to
// ask the server about every one of them again on each visit. The build now takes a fingerprint of
// each folder under /data/ (vite.config.ts), and this adds it to the address: `/data/space/a.bin?v=1f3c…`.
// vercel.json lets a browser keep such an address for a year without asking, because a changed file
// gets another one. Without a fingerprint (in development and unit tests) the address stays as it is.

declare const __DATA_STAMPS__: Record<string, string> | undefined;

const STAMPS: Record<string, string> = typeof __DATA_STAMPS__ === "undefined" ? {} : __DATA_STAMPS__;

/** The address to ask for: the same one, with its folder's fingerprint where there is one. */
export function stamped(url: string, stamps: Record<string, string> = STAMPS): string {
  const folder = /^\/data\/([a-z]+)\//.exec(url)?.[1];
  // why hasOwn: "constructor" is a word too, and an object answers to it
  return folder && Object.hasOwn(stamps, folder) ? `${url}?v=${stamps[folder]}` : url;
}
