# Focus

Decided by Wasim on 2026-12-13, after the first checkpoint. His words are in
`/home/claude/swarm/WASIM_DIRECTION_2026-12-13.md` (outside this repository); the parts
that bind Star Search are quoted here. This replaces the options in
`docs/plan/FOCUS_OPTIONS.md`, which is kept as history.

## Who it is for

"Amateur astronomers / students at first, with the potential of it becoming an actual
tool used for astronomy research, to uncover different trends, patterns, etc, not seen
before."

So the first visitor knows what a star catalogue is, or is learning: an amateur
astronomer checking a variable star, or a student meeting light curves for the first
time. The product must be correct enough that a researcher would trust what it shows,
and say where every number comes from.

## What it is

**One map.** "One map with UI components that open over it, almost like an interstellar
map of sorts, but incredibly user friendly and simple enough to hold and show complex
information about stars."

- **Earth at the centre.** "The center to be the earth ... and then moving outwards from
  there ... Almost like an infinite zoom towards the further out stars."
- **Filters** on "brightness, color, movement, calculated size, distance, everything we
  possibly get from our datasets".
- **Panels over the map** for one star, its light, and stars like it.
- **Stars matched by how their light changes**, the engine this project started with,
  surfaced in the map as "stars like this one".
- Possible later: "A.I generated ascii representations of those stars based on their
  data (color, etc.)".

**AI-native.** "Agents really sophisticated and cleverly thought through access to data,
concepts, outcomes, results, loops." Agents get the same data the map shows, through
tools whose every result can be reproduced, and can record findings for a person to
check. Design: `docs/architecture/AGENT_ACCESS.md`.

## What this settles from the Phase 1 questions

| Phase 1 question (`FOCUS_OPTIONS.md`) | Answer |
| --- | --- |
| Who is the one visitor? | Amateur astronomers and students, aiming at research use |
| How do engine and map join? | Closest to Option A ("the map is the search box"), but Earth-centred and zooming by distance, with filters, and with agent access as a first-class way in |
| Do you want to hand-write CORE code? | No: "Agents write all the code", and the study-tier rules stand |
| Is AWS practice a goal? | Not answered. The plan keeps static files on S3 as the cheapest host and adds no AWS service without Wasim's approval |
| Is February 2027 still the target? | Not answered |
| Ever commercial? | Not answered. Gaia's non-commercial licence keeps this open question important |

## What the data allows, briefly

The full answer is `docs/data/MAP_DATA.md`. In short: the Earth-centred, zoomable map is
well supported for about 2.5 million stars (AT-HYG v4.0) and for research queries over
2 billion (Gaia DR4). "The brightest being the closest" is not how real stars are: the
map should place by distance and filter by brightness. Distances need visible
uncertainty, and only stars with a light curve can show how their light changes.

## Not the focus now

A business; real-time alerts; hosting copies of the archives; making our own sky images;
a 3D look for its own sake.
