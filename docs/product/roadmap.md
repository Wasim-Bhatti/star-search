# Star Search roadmap

The order of work. A plan's own "Resume here" says exactly where it stopped. What is waiting for Wasim's review is in [`../learning/LEARNING_MAP.md`](../learning/LEARNING_MAP.md).

## Where we are

On `main` since 2026-12-26: what the map shows is now checked against other people's measurements ([`../quality/accuracy.md`](../quality/accuracy.md)). The map runs on the real catalogues from the nearest star to the oldest light; search, filters, links and downloads work; every star TESS has watched is measured; "Find stars like this" gives real matches. 3D is the front page, and the flat map is at `/map`. **Thirteen CORE changes (C1 to C13, 487 lines) await Wasim's review.** They went to `main` before it, at his request.

To carry on from another computer: check out `phase-2` and follow the README. The site's data is in the repository, so the map runs at once; only new measurements need the downloads (README, "Remake the data"). The first job is to try the new front page on a real computer and a real phone. Not started: drawing round a group of stars, comparing stars side by side, `f8` and `f9`.

The plan from here on is [`../plans/active/platform.md`](../plans/active/platform.md).

## Now

| Order | Plan | What | State |
|---|---|---|---|
| 1 | Wasim's review | CORE C1 to C13: [`../learning/LEARNING_MAP.md`](../learning/LEARNING_MAP.md) | waiting for him |
| 2 | [`../quality/release-checklist.md`](../quality/release-checklist.md), "Putting a version in front of people" | A public beta address, once Wasim has chosen the address and said go | next |
| 3 | [`../quality/release-checklist.md`](../quality/release-checklist.md) | The preview on real phones, Safari and Firefox, and with a screen reader | next |
| 4 | [`f8-keyboard-and-screen-readers`](../plans/active/f8-keyboard-and-screen-readers.md) | A list view of the stars for screen readers | not started. Arrow keys and Enter work |
| 5 | [`f9-motion-limits`](../plans/active/f9-motion-limits.md) | Motion limits beyond "reduce motion" | not started |

## Next

| What | Why |
|---|---|
| The engine for other people's data, second step: colour and size from a column, several tables, saved views | [`specs/space.md`](specs/space.md), "Your own tables" |
| The 3D view, third part: how sure each direction is when seen from elsewhere (`directionError` is written and tested), motion through time, pairs of stars, pulsating stars at their real beat, a black hole at the centre, spacecraft | [`specs/space.md`](specs/space.md), "Not built yet" |
| A review by an astronomer outside the project | The one check we cannot do ourselves |
| A seventh number for the fingerprint, colour or true brightness | A stretched pair, a spotted star and a magnetic star make the same plain wave; light alone cannot part them |
| More than one sector a star | Periods over 13 days, and surer ones under it |
| [`f1b-f5b-how-the-dots-were-made`](../plans/active/f1b-f5b-how-the-dots-were-made.md) | Small follow-ups to the data adapter and the light curve |
| R1, release checks | Credits, accessibility, speed, every figure's source. Wasim approves |

## Later

After v0.1, on Wasim's word.

- Tools for agents, local first, then hosted ([`../architecture/agent-access.md`](../architecture/agent-access.md)).
- The "In our sky", "Size" and "Motion" arrangements.
- A two-dimensional "light map" of fingerprints (CORE).
- More stars between 100 and 10,000 light years (Gaia); Gaia DR4 light curves; ZTF and Kepler curves.
- A "what am I looking at?" line beside every plot; a guided tour of star types.

## Done

Each was verified by the orchestrator before its commit.

| What | Commit |
|---|---|
| The guide: a story, your sky, neighbours and papers on every card; tonight's list; a logbook with missions, a field guide and a game | 2026-12-25 |
| The 3D view as the front page: worlds that match photographs, free steering and hyperdrive, picking, a look inside 18 worlds, the Sun and other stars, the Hubble Ultra Deep Field in 3D, photographs of real galaxies, visitors' own tables | 2026-12-24 |
| The 3D view, first version: everything in its true place, any star as the centre, the sky from there, star surfaces, 17 worlds, half a million galaxies, the oldest light, three journeys, Explore and Science | 2026-12-24 |
| Accuracy: 72 stars added that were missing, realistic errors for every distance, a margin on every width and brightness, SDSS joined to DESI, modern globular distances, checks against outside measurements, a public page of the results | 2026-12-24 |
| The full star list straight from Gaia and Hipparcos (17,765 stars), widths and true brightness, known planets; the Milky Way, galaxies, cosmic web and quasars; search, filter, links and download; the charts in the app; C4, C5 and C6 run over 15,583 stars, checked against published periods and types | 2026-12-23 |
| Base catalogue of 11,756 stars with distance, position, brightness, temperature, motion and variable-star labels; TESS coverage (10,685 have a light curve); map files for the browser | 2026-12-14 |
| CORE C1 and C2: the rolling median, simple and fast. **Awaiting Wasim's review** | 2026-12-14 |
| The front end's frame, data adapter and map | `d5a8030` and earlier |
| Portraits and light curves | `d1abb58`, `d5a8030` |
| Picking and the star panel | `916154d` |
| Credits and the two text pages | `5d6bbec` |
| Portraits use a whole-number hash; big stars draw larger | `8e8b63b` |
| CORE C3: drift removal, with its walkthrough. **Awaiting Wasim's review** | `ce835cd` |
| The arrangement bar and the two charts, "Colour and brightness" and "How light changes", built and tested on a test page; not yet in the real app | see `git log` |
