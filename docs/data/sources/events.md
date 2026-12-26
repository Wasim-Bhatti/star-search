# Eclipses and meteor showers

What the Atlas shows under "Happening now". The tables are in `web/src/lib/guide/events.ts`.

Read 2026-12-26.

| Item | Value | Source |
|---|---|---|
| Eclipses of the Sun, 2027 to 2030 | day, time of the middle, kind, where it can be seen | Fred Espenak's predictions, as listed by Wikipedia ("List of solar eclipses in the 21st century"). NASA's own page did not answer on that day |
| Eclipses of the Moon, 2027 to 2030 | the same | [NASA's eclipse site](https://eclipse.gsfc.nasa.gov/lunar.html), predictions by Fred Espenak |
| Nine meteor showers | the Sun's longitude at the peak, the point they seem to come from, the number an hour under a perfect sky | [International Meteor Organization, 2026 calendar](https://www.imo.net/files/meteor-shower/cal2026.pdf) |
| What each shower is made of | a comet or an asteroid | Wikipedia, "List of meteor showers" |
| Terms | NASA's predictions may be used with a credit to Fred Espenak, NASA's GSFC. The numbers from the calendar are facts, credited on the page | |

## How the days are worked out

A shower comes when the Earth crosses the same trail of dust, which is at the same place on its orbit each year. So the calendar gives an angle, and `whenSunAt` finds the moment at which the Sun stands there. This is right for later years too, to within some hours, while a list of dates would be off by up to a day.

The Moon's light comes from the same sums as the Moon in the picture. How high the shower's point climbs comes from the reader's place, which stays in the browser.

## Limits

- The number an hour is for a dark sky with the point overhead. From a town one sees far fewer, and the page says "in a perfect sky".
- Penumbral eclipses of the Moon are left out: hardly anybody notices one.
- The table of eclipses ends in 2030. After that the list shows only meteor showers until somebody adds the next years.
- X-ray flares of black holes are not here. [MAXI](http://maxi.riken.jp) publishes daily brightness for free, but a page cannot fetch it from the reader's browser, so it needs a small job that runs each day.
