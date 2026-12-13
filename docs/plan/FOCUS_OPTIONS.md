# Focus options: one product, not two half-projects

> **Superseded on 2026-12-13.** Wasim chose a focus after reading this page. The
> decision is in `docs/product/FOCUS.md`. This page is kept unchanged below as the
> record of the options he was offered.

Written 2026-12-13 for Wasim to decide. Star Search is not a flagship candidate in the
wider programme; it is a serious research and personal project. The question here is
narrower: how do the **matching engine** (find stars whose light changes alike) and the
**sky map** (a playful, all-ages sandbox of stars) become one product for one kind of
visitor?

Market claims: none are made. No web searches were used for this page. Statements about
what visitors want are **assumptions**.

## What the two halves have in common

Both are about the same stars, joined by the TESS Input Catalog: every TESS light curve
belongs to a star with a position, a brightness and usually a familiar ID
(`docs/data/SOURCES.md`). The engine produces relationships between stars ("these ten
flicker like this one"); the map is a place to show relationships between stars. The
risk is building them side by side: a research tool nobody sees and a pretty map with
nothing to discover.

## Option A: the map is the search box

**The visitor:** a curious person of any age with no astronomy background, on a laptop
or tablet (assumption).

**The experience:** pick any star on the map. See and hear how its light changes, as a
pulsing glow and a simple animated curve. Press "find its twins" and the ten stars whose
light behaves most alike light up across the sky, often far apart. Tap one to compare.
The surprise is the point: stars in different constellations, at different distances,
that "beat" the same way, and a one-line explanation of why (two stars eclipsing each
other, a star pulsing, a planet passing).

**First public version:** one TESS sector's 2-minute stars (thousands), placed on a sky
map with a bright-star base layer (AT-HYG) and one real-sky HiPS layer; light curves and
twins precomputed by Tools 1 to 3 and served as static files; no live search.

**Kept:** the five-tool plan to Tool 3, the data first set. **Built:** a map that loads
precomputed twins. **Postponed:** Tool 4 (oddity ranking) and live APIs.
**Size:** medium. **Main risk:** the twins must look convincing to a lay visitor; that
depends on the CORE fingerprint and similarity work being good, which is also the work
Wasim most needs to understand.

## Option B: a field guide to how stars change

**The visitor:** the same curious, all-ages visitor, or a school class (assumption).

**The experience:** the map is organised by "families" of light: pulsing stars,
eclipsing pairs, flaring stars, stars with planets. Each family has a sound, a colour
and a short story. The visitor explores examples on the sky. The engine works behind
the scenes, grouping stars into families and picking the clearest examples.

**First public version:** five or six families, a few dozen hand-checked examples each,
from TESS light curves and VSX labels.

**Kept:** data first set, Tools 1 and 2. **Simplified:** Tool 3 becomes an offline
grouping step. **Size:** small to medium. **Main risk:** it becomes a curated
exhibition; the "matches stars by how their light changes" engine is hidden, so it
proves less about the engine and is less of a research project.

## Option C: a research tool with a map view

**The visitor:** an amateur astronomer or student who already knows what a light curve
is (assumption).

**The experience:** enter a TIC ID or click a star; get its light curve, its twins and
oddities, with downloadable data and links to SIMBAD and VSX. The map is a viewer for
the results.

**First public version:** Tools 1 to 3 behind an API, a plain map, a results page.

**Kept:** everything in the five-tool plan. **Size:** medium. **Main risk:** it drops
"for all ages" and becomes the "research prototype taken to a service" that the old
overview describes, with the map as decoration. Two products in one shell.

## Recommendation: Option A

Option A makes the engine's output the thing the visitor plays with, so neither half
can be skipped and neither is decoration. It keeps the research core (fingerprints and
similarity are CORE code Wasim must understand) and gives it an audience that needs no
astronomy. Its first version can be static files on S3, which fits the cost rules
(about $0.10 a month at 20,000 stars; see `docs/data/SOURCES.md`). Option B's families
can return later as a layer inside A: "show me all the eclipsing pairs".

**What changes in the plan under A:** Tool 5 (Explorer) becomes the map and moves up to
follow Tool 3 directly; Tool 4 waits. Under B, Tool 3 shrinks to offline grouping and
the map work starts after Tool 2. Under C, the order stays as it is and the map is last.

## Questions only Wasim can answer

1. **Who is the one visitor?** A curious member of the public of any age (A, B), or an
   amateur astronomer or student (C)?
2. **Is AWS still a goal in itself?** The old plan used Star Search to practise AWS
   (Lambda, Terraform) for interviews and the AWS ML Engineer exam. Option A's first
   version could be static files; keeping Lambda and Terraform is a learning choice,
   not a product need.
3. **Do you want to write any CORE code yourself?** The new rule lets agents write all
   of it. The rolling median was set up as your first hand-written exercise; say whether
   it stays yours.
4. **Is the February 2027 target (Tools 1 to 3 published) still the target**, now that
   the map is part of the first version?
5. **Will Star Search ever be commercial?** If yes, the Gaia non-commercial licence and
   the AT-HYG share-alike licence need another look before the data choices are fixed.
