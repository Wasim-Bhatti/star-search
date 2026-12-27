# Release checklist

What to try on real devices, and what must be true before v0.1 is public. Every automated check so far ran in headless Chromium on a machine with no real graphics card. Tick each with a dated line.

Wasim has used the 3D view in Firefox on Windows since 2026-12-24 and measured it on 2026-12-26. No other device in the list below has been tried with this version.

## For Wasim

On the Vercel preview (behind Wasim's Vercel login):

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
- [ ] "How it works", "About the data" and "How accurate is it?" open and read true.
- [ ] With "reduce motion" on, nothing moves.
- [ ] With VoiceOver, the map and its controls are named.
- [ ] In the browser's network panel, the response carries the headers in `web/vercel.json`.
- [ ] CORE C1 to C14 reviewed, and the "reviewed by Wasim" column filled by Wasim.
- [x] Wasim approves the merge to `main`. 2026-12-26: "I want you to merge the PRs and push it to main."

### The 3D view, for the beta

- [ ] `#measure` on the PC, in Firefox and once in Chrome or Edge, and on the phone. The page copies its result as text.
- [ ] "Next wonder" twenty times in a row: every one arrives whole, and nothing blinks or jumps.
- [ ] Algol, Beta Lyrae and one more pair: both stars stay whole from every side.
- [ ] Andromeda: zoom in until there are stars, choose one, fly to it, and come back out.
- [ ] The Carina Nebula and the Ring Nebula, once round each.
- [ ] A place inside another galaxy, from the list on its card: the Tarantula Nebula in the Large Magellanic Cloud.

## Putting a version in front of people

What went wrong on 2026-12-23: the work was pushed and called done, but the main address still said "not found", because Vercel makes a *preview* for every branch and the main address only shows a *production* release, and none had ever been made. A push is not finished until step 3 passes.

1. Every check in [`testing.md`](testing.md) passes.
2. With Wasim's word, push `phase-2`. Vercel builds it at the branch address, which only people signed in to Wasim's Vercel can open.
3. Check the address itself, not the build log: `node web/scripts/smoke.mjs https://<branch address> --commit $(git rev-parse HEAD)`. It must say the version just pushed, draw the map, find Algol, load the outer universe and report no error. The branch address needs a "Protection Bypass for Automation" secret, made by Wasim in the project's settings and given as `VERCEL_BYPASS`; without it, open `/version.json` and the map while signed in.
4. **Decide the address (Wasim).** Read from the project's settings on 2026-12-24: login protection is on for "all except custom domains". [Vercel's documentation](https://vercel.com/docs/deployment-protection), read on 2026-12-26, says that this setting leaves production domains open, so `star-search-ochre.vercel.app` will probably be public from the first production release on. A domain of their own is a choice, not a need.
5. **Release (Wasim's word needed):** in Vercel, open the checked deployment and choose "Promote to Production". Promoting a preview makes a **new build** from the same commit, so the build that goes live is not the one step 3 looked at. A push to `main` releases nothing: `git.deploymentEnabled` in `web/vercel.json` turns that off, because Wasim chose on 2026-12-26 to update `main` and keep the site private. Without that line every push to `main` would be a production release.
6. Run step 3 against the public address, in a browser that is not signed in to Vercel. `--commit` must match.
7. To go back: "Instant Rollback" to the last good production release, then step 6 again. The first release has nothing to go back to.

Steps 4 to 7 have never been tried here.

## For agents

- [ ] Real stars in place of the samples, and the "Illustrative" tag removed only when every figure shown is real.
- [ ] Every figure on the page names its source; every source's credit and licence is on the credits page and in `NOTICE.txt`.
- [ ] Every check in [`testing.md`](testing.md) passes, and `docs/learning/LEARNING_MAP.md` shows no unreviewed CORE code under anything public.
- [ ] No public page names a client or contract Wasim has not cleared.
