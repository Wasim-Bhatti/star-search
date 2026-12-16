# Star Search roadmap

The order of work. A plan's own "Resume here" says exactly where it stopped. What is waiting for Wasim's review is in [`../learning/LEARNING_MAP.md`](../learning/LEARNING_MAP.md).

## Where we are

On `phase-2`: the base catalogue of 11,756 stars is built and packed for the browser; the front end draws the map, picks a star, shows its panel, portrait and light curve, and has its credits and text pages, **all on 50 sample stars with illustrative periods and matches.** Three CORE changes (the rolling median and drift removal, 64 lines) are written and awaiting Wasim's review. The rest of the matching engine (period search, fingerprint, similarity) is not yet written.

**What paces the release is the CORE chain C4 to C6 and how fast Wasim reviews it.** Everything else runs beside it.

```text
C3 drift ─► C4 period ─► C5 fingerprint ─► C6 similarity ─► D5 matches ─► release
D2 light curves for 10,685 stars, D4b sizes, the front end (in parallel) ────┘
```

## Now

| Order | Plan | What | State |
|---|---|---|---|
| 1 | C4, to be written | Period search (CORE). The period range must be chosen together with C3's window: a two-day window bends or removes variation with periods of about 1 to 8 days | not started; a decision for Wasim first |
| 2 | [`d4b-radius-and-luminosity`](../plans/active/d4b-radius-and-luminosity.md) | Radius and luminosity from Gaia where the TIC has none (Algol, Betelgeuse, Arcturus and others) | not started |
| 3 | [`f1b-f5b-how-the-dots-were-made`](../plans/active/f1b-f5b-how-the-dots-were-made.md) | Small follow-ups to the data adapter and the light curve | not started |
| 4 | [`d2a-more-fixture-curves`](../plans/active/d2a-more-fixture-curves.md) | More real light curves in the sample set | not started |
| 5 | [`f6b-mount-arrangements`](../plans/active/f6b-mount-arrangements.md) | Show the arrangement bar and the two charts in the real app: the map's positions follow the chart, stars with no place fade, the bar is mounted | not started. The bar and charts themselves are built and tested (F6) |
| 6 | [`f8-keyboard-and-screen-readers`](../plans/active/f8-keyboard-and-screen-readers.md), [`f9-motion-limits`](../plans/active/f9-motion-limits.md) | Full keyboard paths, a list view for screen readers, motion limits | not started |

## Next

| Plan | What |
|---|---|
| C5, C6 (CORE), to be written | Fingerprint; ten nearest by fingerprint |
| D2, to be written | Light curves for the 10,685 covered stars: about 21 GB to read from the public bucket, on a machine with the bandwidth, not the shared workspace |
| D5, to be written | Matches and "How light changes" positions, worked out ahead for v0.1 |
| [`f7-stars-like-this`](../plans/active/f7-stars-like-this.md) | The matches shown with threads around us. Needs D5 for real data |
| R1, to be written | Release checks: credits, accessibility, speed, every figure's source. Wasim approves |

## Later

After v0.1, on Wasim's word.

- Tools for agents, local first, then hosted ([`../architecture/agent-access.md`](../architecture/agent-access.md)).
- The "In our sky", "Size" and "Motion" arrangements.
- A two-dimensional "light map" of fingerprints (CORE).
- Deeper zoom data (AT-HYG to magnitude 11, then Gaia); Gaia DR4 light curves; ZTF and Kepler curves.
- A "what am I looking at?" line beside every plot; a guided tour of star types; a light curve folded on its period.
- Export a list of twins or oddities for a star.

## Done

Each was verified by the orchestrator before its commit.

| What | Commit |
|---|---|
| Base catalogue of 11,756 stars with distance, position, brightness, temperature, motion and variable-star labels; TESS coverage (10,685 have a light curve); map files for the browser | 2026-12-14 |
| CORE C1 and C2: the rolling median, simple and fast. **Awaiting Wasim's review** | 2026-12-14 |
| The front end's frame, data adapter and map | `d5a8030` and earlier |
| Portraits and light curves | `d1abb58`, `d5a8030` |
| Picking and the star panel | `916154d` |
| Credits and the two text pages | `5d6bbec` |
| Portraits use a whole-number hash; big stars draw larger | `8e8b63b` |
| CORE C3: drift removal, with its walkthrough. **Awaiting Wasim's review** | `ce835cd` |
| The arrangement bar and the two charts, "Colour and brightness" and "How light changes", built and tested on a test page; not yet in the real app | see `git log` |
