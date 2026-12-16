# Release checklist

What to try on real devices, and what must be true before v0.1 is public. Every automated check so far ran in headless Chromium on a machine with no real graphics card. Nothing below has been tried. Tick each with a dated line.

## For Wasim

On the Vercel preview (behind his Vercel login):

- [ ] Safari on an iPhone: the map draws; pinch and drag; the bottom sheet; text size; no sideways scroll.
- [ ] Chrome on a mid-range Android phone: the same, and smooth zooming.
- [ ] Safari on a Mac: the map draws; Satoshi and Newsreader load.
- [ ] Firefox on a computer: the map draws; portraits look the same as in Chrome.
- [ ] A phone left asleep, then woken: the map comes back.
- [ ] The arrival view shows the nearest stars; the ladder reads 12, 120, 1,200 and 10,000 light years.
- [ ] Zooming out step by step, names stay readable and never overlap.
- [ ] Choosing a star opens its panel, with its portrait and, where it has one, its light curve.
- [ ] Arcturus and Betelgeuse draw larger than Algol.
- [ ] The "Illustrative" tag is visible while the page runs on sample data.
- [ ] "How it works" and "About the data" open and read true.
- [ ] With "reduce motion" on, nothing moves.
- [ ] With VoiceOver, the map and its controls are named.
- [ ] In the browser's network panel, the response carries the headers in `web/vercel.json`.
- [ ] CORE C1 to C6 reviewed, and the "reviewed by Wasim" column filled by him.
- [ ] He approves the merge to `main`.

## For agents

- [ ] Real stars in place of the samples, and the "Illustrative" tag removed only when every figure shown is real.
- [ ] Every figure on the page names its source; every source's credit and licence is on the credits page and in `NOTICE.txt`.
- [ ] Every check in [`testing.md`](testing.md) passes, and `docs/learning/LEARNING_MAP.md` shows no unreviewed CORE code under anything public.
- [ ] No public page names a client or contract Wasim has not cleared.
