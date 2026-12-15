# What to try on real devices

Written 2026-12-15. Every check so far (636 unit tests, 102 browser tests, the budget,
the contrast) ran in this workspace's Chromium only, on a machine with **no real GPU**
(WebGL there is software). Nothing below has been tried. This is the checklist for
Wasim's own try on the Vercel preview (behind his Vercel login), and for any later
device pass.

## Browsers and devices

| Where | What to look for |
| --- | --- |
| Safari on an iPhone | The map draws; pinch zoom and drag; the bottom sheet; text size; no sideways scroll at the phone's width |
| Chrome on an Android phone (a mid-range one of 2022 to 2023, the design's budget device) | The same, plus smoothness while zooming (the design asks for 60 frames a second) |
| Safari on a Mac | The map draws with WebGL2; fonts (Satoshi, Newsreader) load |
| Firefox on a computer | The map draws; the portraits look identical to Chrome's (the grain uses `Math.sin`, tested on Chrome's engine only; package F4b removes that risk) |
| Any device with a real graphics card | The map's speed with a real GPU (only software WebGL has been measured) |
| A phone left asleep, then woken | The map comes back (WebGL "context lost" is handled in code and tested by forcing it, never on a real phone) |
| A browser without WebGL2 | The still Canvas 2D map appears instead (tested only by switching WebGL off in Chromium) |

## On the page

1. The arrival view shows the nearest stars around Earth; the ladder reads 12, 120,
   1,200 and 10,000 light years (Wasim's numbers, 2026-12-14).
2. Zoom out step by step; names stay readable and never overlap.
3. Rough stars are hollow rings; labelled rough stars show their range line.
4. The "Illustrative" tag is visible (the page runs on the 50-star fixtures).
5. "How it works" and "About the data" open (their words are placeholders until F10).
6. The portraits and the light-curve chart are built but **not on the page yet**: they
   appear with F3 (the star panel).
7. With "reduce motion" switched on in the device's settings, nothing moves.
8. With a screen reader (VoiceOver on iPhone or Mac), the map and controls are named
   (only automated checks have run).

## Not checkable yet

The security headers as Vercel actually sends them (check once in the browser's network
panel: `Content-Security-Policy` and the others in `web/vercel.json`), and whether Vercel
adds HSTS (Strict-Transport-Security) by itself.
