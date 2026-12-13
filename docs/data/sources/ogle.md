# OGLE (Optical Gravitational Lensing Experiment)

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

A Polish survey from Las Campanas, Chile, running since 1992. Its Collection of Variable
Stars (OCVS) is one of the largest sets of classified variables with light curves, but
almost all of it lies toward the Galactic bulge, the Galactic disk and the Magellanic
Clouds: crowded southern fields, not the stars a visitor knows.

## Facts

| Item | Value | Source |
| --- | --- | --- |
| Run by | University of Warsaw Astronomical Observatory | [Iwanek 2025, *Universe* 11, 304](https://arxiv.org/pdf/2509.08894) (published 2025-09-08), read 2026-12-13 |
| What it holds | OCVS: 1,137,090 variable stars with I and V light curves and classifications | same (Table 1) |
| Newer | A paper titled "The OGLE Collection of Variable Stars. Over 1.3 Million Human-Verified Eclipsing and Ellipsoidal Binaries in the Milky Way" (arXiv 2611.25024, November 2026) suggests the total is now higher | Title only, from a search result on 2026-12-13; content not read |
| Sky coverage | Galactic bulge, Galactic disk, LMC, SMC, Magellanic Bridge; OGLE-IV covers "more than 3600 deg²" | [Iwanek 2025](https://arxiv.org/pdf/2509.08894), 2026-12-13 |
| Time coverage | Since 1992; some catalogues use more than two decades of photometry | same |
| Bands | Johnson V and Kron-Cousins I | same |
| Access | Web and directories: https://ogle.astrouw.edu.pl and https://www.astrouw.edu.pl/ogle/ogle4/OCVS/ | same |
| Account | None stated | Not confirmed |
| Rate limits | None stated | Not confirmed |
| Licence and citation | No OCVS-wide licence stated; each catalogue asks for its paper to be cited | Licence: not stated in the source read. Citation rule: not confirmed |

## Example query (not run)

```bash
curl -O https://www.astrouw.edu.pl/ogle/ogle4/OCVS/
```

(The directory listing; individual catalogues and light-curve archives sit below it.
Paths not confirmed.)

## Identifiers and cross-matching

OGLE names such as `OGLE-BLG-RRLYR-01234`. Match by position. OCVS is also in VizieR
per catalogue (not confirmed).

## Pitfalls

- Crowded fields and faint stars: very little overlap with TESS 2-minute targets.
- Each class is a separate catalogue with its own paper and format.

## Role in Star Search

Leave out for now. A possible later source of labelled training examples for rare
classes, if the engine ever learns classes rather than finding twins.
