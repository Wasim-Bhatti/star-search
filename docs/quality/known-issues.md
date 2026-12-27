# Known issues

What is wrong, unfinished or unproven. Each has a plan or a named owner.

## Open

| Issue | Effect | Plan |
|---|---|---|
| CORE C1 to C13 are unreviewed | They are on `main` since 2026-12-26, at Wasim's request, and Wasim has not studied them yet | Wasim's review |
| CORE C14 (`tree.ts`) is unreviewed, and unlike C1 to C13 it is not on `main` | The new way of pointing cannot go to `main` before Wasim's review, unless Wasim says so | Wasim's review |
| 16% of our periods for steady stars differ from the published ones, and nobody has looked at which side is right | The page says so in "About the data" | Look at the 63 by hand |
| Eclipsing pairs with two like dips come out at half their orbit (28% of the pairs we checked). Against TESS's own list of pairs, 67 of 112 match | Said on "How it works"; "How accurate is it?" calls it not good enough yet | More sectors, or the colour of each dip. Changes C4, which is CORE |
| About eight companions of near stars have only an infrared brightness and are not on the map: GJ 10065 B, 11048, 11871 B, 11906 B, 12178 B, 12528 B, 12586, 11006 | Small gaps between 33 and 82 light years | A brightness in visible light from another list |
| Between 82 and 100 light years nobody has listed the stars Gaia failed on | Some are missing and we cannot say which | Gaia DR4's solutions for pairs |
| Nine named stars (Alnilam, Sadr, Arneb, Wezen, Aludra, Meissa, Hatysa, Menkib, Almaaz) went from placed to "direction only" when Hipparcos's errors were made realistic | They sit on the outer ring. This follows the rule Wasim accepted, under 3 times the error | Better distances from their star groups, or Wasim's word on the rule |
| On the **flat map** (the 3D view corrects this), distances in the cosmic web use redshifts as seen from the Sun, not corrected for our own motion (370 km/s against the oldest light) or the galaxies' | Too near by a middling 14% below redshift 0.01, 6% to 0.02, 2.5% to 0.05, under 1% beyond 0.1 (measured 2026-12-24). Clusters also stretch towards us | Move redshifts to the frame of the oldest light; say what cannot be corrected |
| The 3D view was measured on Wasim's PC on 2026-12-26 (Firefox, 2560 x 1355): a picture every 12 to 18 ms in all eleven scenes. What came after has not been measured, and no phone has been | Whether the photographs with depth and the balls of old stars cost speed on a real card is unknown. The page lowers its own sharpness when pictures come late | Wasim's PC and phone: `#measure` in the address |
| From another star, a wrong distance becomes a wrong direction, and the page does not show how wrong | The sky from far away looks surer than it is | Show `directionError` in the Science view |
| In the 3D view a galaxy's near and far edge cannot be told apart, so half of the discs are mirror images of the truth. Known for Andromeda, Triangulum and the Large Magellanic Cloud | Said on each galaxy's card | Dust lanes or measured rotation, for the famous ones first |
| Pairs far apart are drawn as two points, or as one star, and never as a pair circling. Close pairs that hide each other do circle | Alpha Centauri looks like one star close up | Orbits from the Sixth Catalog of Orbits |
| A close pair's shape is one that fits its curve, and not the only one. A third star near it makes our cool star too small (by a third for Algol, where we use published numbers instead) | Said on the strip under the star | Published shapes for more of the famous pairs |
| A curve on the strip has 50 steps, each the mean of a fiftieth of a round, so a short dip looks shallower than it is. Algol shows 34%; the TESS readings go down by about 38%, and the eye sees 70% | Said on the strip ("at least"). TESS sees redder light, a third star adds its own, and Algol may be too bright for its camera; how much each does is not worked out | Finer steps near a dip, in the pipeline |
| 69 nebulae wear a photograph of their own. The Bow Tie Nebula, and every cloud without one, is a model of its kind and not a portrait | Said on its card | A picture of the Bow Tie without its burnt-out middle |
| How deep each photographed cloud is, and what lies on its near and far side, is worked out by a rule from its outline | From the Earth's side it is what a telescope saw; from any other side the depth is ours. Said on its card | Shapes that astronomers worked out from the speed of the gas, for the best known first |
| Which way a cloud without a photograph is turned on the sky is in none of our lists | Long clouds lie at a made-up angle | Pictures for more of them |
| Until 2026-12-24 the page asked for its files without the login cookie, so behind a login (Vercel's protected addresses, Claude's preview) data and pictures were refused | Fixed. `web/e2e/S1/login.spec.ts` puts the whole site behind a login | None |
| The WebGPU worlds have been seen only on a graphics card made of software | Their speed on a real one is unknown | Wasim's PC first |
| WebGPU draws ten worlds and WebGL2 the others | Saturn, Venus, Uranus, Neptune, Titan and the Sun look a little plainer beside them | [`../plans/active/platform.md`](../plans/active/platform.md), "Now" |
| An eclipse's shadow is dimmed evenly in all colours, and city lights do not come on inside it | Small | When somebody needs it |
| Some radii in [`../data/INTERIORS.md`](../data/INTERIORS.md) were written from memory of the papers named | They may be off by a little | A person reads them against the papers before release |
| The newest models (nebulae with depth, places inside galaxies, hot stars with their discs of gas) have been seen only on a graphics card made of software | Their speed on a real one is unknown. They draw fewer pixels while you move | Wasim's PC and phone: `#measure` |
| 252 galaxies wear their own photograph, and what is finer than its pixels is a model. All others are a model of their type | Said on the card | Photographs for more, as surveys allow |
| How dusty a type of galaxy is, and how well a black hole is fed, were set by eye | The look and not a number on a card | Published averages |
| The facts were written and checked by an agent. One test holds the numbers to the quotations, another holds them to the card, and none knows the meaning | A fact could twist its source | Wasim or another person reads them once |
| 40 of the 252 galaxy photographs and 24 of the 69 nebula photographs are free for non-commercial use only (DSS2, and the Northern Sky Narrowband Survey) | None while the site stays non-commercial, as decided | Other photographs, or permission, before anything is sold |
| The 20 feeding black holes are always drawn as in a feast, though most are resting on most days | Said on the card | A daily list of which one is awake, such as MAXI's or Swift's |
| For most of the 26 sleeping black holes near us, nobody can tell the orbit from its mirror image, front to back | Said on the card. For 18 of them the speed of the star was not measured | Speeds, when somebody publishes them |
| Gaia's fourth release makes Gaia BH1 8.7 Suns; its discovery paper said 9.62. BH2 agrees and BH3 is 5% lighter | We show Gaia's newest number for all 26, so that they can be compared | None: a later paper may settle it |
| The quotations from Wikipedia were chosen by a program: the first sentences that fit. Nobody has read them all | Some are dry, and a few give a number that differs from ours. The card marks them as quotations | Read the hundred best known. Or let a cheap language model pick a better sentence, checked word for word against the article; that costs money, so it is Wasim's choice |
| "Tonight" knows nothing of hills, houses, clouds or city lights, and bends no light near the horizon | Said under the list. Times are good to ten minutes | A choice of how dark your sky is |
| The place for "Tonight" is the city that names the time zone, which can be far away in a large country | Times can be off by an hour or so until you change it | None: asking the device for its place would need a permission |
| The files that the site serves come to about 216 MB | Slower first clone; visitors fetch only what they come near | Move them to storage if they grow. That would cost money, so it is Wasim's choice |
| Clouds in the 3D view's Milky Way are invented, and its far side is a guess | Said on its card | None: nobody can see it |
| The dust map ends 9,800 light years from us. Beyond, dust is drawn by a smooth law with the arms in it | Said on the card and in the sources | None: nobody has such a map |
| How crowded with stars a place in the Milky Way is comes from a smooth law, not from a count | The page says "about" | Count Gaia's stars, once the full set is in and its own thinning out is allowed for |
| Firefox on Windows gives the page no clock on the graphics card | `#measure` there says how often a picture came, and not how long the card worked on it | Chrome or Edge gives one |
| Galaxies within a crowd are stretched into streaks that point at us | Said on the card | Would mean guessing their motion. Left as measured |
| Dust between the stars is ignored in "true brightness" and in the widths worked out from it | Far stars come out too faint: 5,206 stars use our own sum, 3,061 of them beyond 326 light years | A map of the dust in three dimensions, or say so in the panel |
| Distance is one over the parallax, with no correction for the bias that brings, nor for Gaia's small zero-point | Matters for the 1,247 "rough" stars | Published distances that allow for it (Bailer-Jones et al. 2021) |
| The star data shipped on 2026-12-24 came from a download cache brought up to date by hand for the last 16 new stars, not from one clean run | The steps are not in the repository, so nobody else can repeat it exactly | One run with an empty cache, and a record of every answer's checksum |
| The pass marks in `score.py` were set after seeing the first scores | They guard against getting worse; they are not targets | Set goals first, as `periods` has |
| Close pairs get one width and one temperature, as if one star | Said in the panel for the pairs VSX lists | Catalogues of the separate stars |
| 2,736 of the 3,854 stars marked "did not move like a single star" are marked from Gaia's RUWE alone | Shown only where the margin is 1% or more | Gaia DR4 |
| The benchmark for temperature and true brightness has no hot stars and few red dwarfs | Said on the page | A benchmark for each |
| A few bright stars (Polaris among them) saturate TESS's camera or change too little, and get no period | Their panel says no steady repeat was found | None yet |
| Vercel's login protection covers everything except custom domains | The main address will not be public even after a release | Wasim: a domain of their own, or protection for previews only |
| Temperatures come from several sources, so the chart shows a faint edge at 3,000 kelvin where one ends and an estimate begins | Marked with + on the chart | One source for the red dwarfs |
| The outline for an unknown width (3.8 rows) is larger than the Sun's disc (2.3 rows) | An unknown star can look bigger than a known one | To be decided with the designer |
| The designer's concept script (`docs/design/concept/source/build-concept-v2.mjs`) still has the old portrait size and grain rules | The boards differ from the built portraits | Designer |
| `slow-reference.mjs` is proposed as SUPPORTING | A tier proposal Wasim has not seen | `docs/learning/LEARNING_MAP.md`, "Tier changes" |
| The address of one of Gaia's stars (`#far-r07-12`) is its place in our file | After the star files are made anew the link shows another star | Put Gaia's own number in the address |
| The WebKit browser check is skipped here | Portraits were compared in WebKit once by hand, not on every run | Install the WebKit this Playwright expects |

## Never run against the real thing

- Safari, and the newest version on any real phone. Firefox and a real graphics card have run it, on Wasim's PC.
- A screen reader used by a person: only automated checks have run.
- Gaia's data server for DR4 light curves (not reachable when tried).
