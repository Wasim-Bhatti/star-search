# What makes one famous quasar unlike another

Read 2026-12-27. The numbers stand by hand in [`quasars.ts`](../../../web/src/lib/space/models/quasars.ts), under the names that [famous-quasars.md](famous-quasars.md) gives.

| What | From |
|---|---|
| Speed and angle of ten beams | Homan and others 2021, ApJ 923, 67 (VizieR `J/ApJ/923/67`) |
| Which way those beams lie on the sky | Lister and others 2021, ApJ 923, 30 (VizieR `J/ApJ/923/30`) |
| The long jet of 3C 273 | Meyer and others 2016, ApJ 818, 195: 23 seconds of arc, 3.8 to 7.2 degrees from our line of sight |
| The long jet of 3C 279 | Cheung 2002, ApJ 581, L15: 5 seconds of arc, at most 8 degrees |
| The long jet of PKS 0637-752 | Schwartz and others 2000, ApJ 540, L69: 12 seconds of arc, at most about 6 degrees |
| The jet of Messier 87 | Marshall and others 2002, ApJ 564, 683: 20 seconds of arc. Walker and others 2018, ApJ 855, 128: 17 degrees |
| Places and brightness of the pictures of six quasars, and of the galaxy in front | The CASTLES survey, Harvard, in near infrared light (F814W) |
| The middles of Markarian 421 and 501, apart from their galaxies | Hyvönen and others 2007, A&A 476, 723, table 3 |
| Light and dust of Markarian 231 | Leighly and others 2014, ApJ 788, 123 |

## Rules

- **A beam grows faint as the eye leaves it.** Its brightness goes with the Doppler factor to the power 2.8. It never falls under a hundredth, for what else shines there.
- **A jet's true length comes from its angle.** Where a paper gives only the largest angle we take that, so the true jet may be longer.
- **The several pictures show only on the line from home.** From elsewhere the galaxy in front would bend the light another way.
- **The colour of the glare follows the weight of the hole** by the law of a thin disc (`discKelvin` in `recipe.ts`). Where most of the light is the beam it is paler. Where nobody has weighed the hole it is 500 million Suns.

## How sure

- **The Doppler factors come out as in the paper.** For ten beams our formula gives the third number of its table from the first two, to within 2.5%.
- **The Cloverleaf's galaxy in front** is drawn with a guessed brightness. It was measured only in another colour.
- **Markarian 231** is not very red. Three quarters of its light are lost, but its own light is blue, so it ends up pale yellow.
- **Blazars change** within days. We show one steady light.
- **What is ours:** how wide the jets are, their knots, and their colour.

## Not used

The monthly brightness of Markarian 421 and 501 by Nilsson and others 2018 (A&A 620, A185): the archive in Strasbourg did not hand the files to a program on 2026-12-27.
