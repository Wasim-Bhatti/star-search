# The guide: articles, nicknames, borders and places

Read and fetched 2026-12-25, and all of it again on 2026-12-27: 6,402 things have an entry and 6,116 of them a quotation, some 570 more than before, most of them for galaxies that had been missing from our map. Built by `python -m starsearch.mapdata.guide` into `web/public/data/guide/`.

## What is in it

| File | Holds | From | Licence |
|---|---|---|---|
| `articles/0.json` to `63.json` | For each thing: the first sentences of its article word for word, the number of the exact version they stand in, who found it and when, how bright it looks | English Wikipedia (words), Wikidata (which article, who and when), [OpenNGC](https://github.com/mattiaverga/OpenNGC) (brightness) | Words and brightness CC BY-SA 4.0, Wikidata CC0 |
| `names.json` | Nicknames and other names, so that search finds "Sombrero Galaxy", and in how many languages there is an article | OpenNGC, Wikipedia's titles, Wikidata | CC BY-SA 4.0 |
| `papers.json` | The papers behind the numbers: authors, year, title, journal and link. Written by hand from Crossref's and arXiv's records | Crossref, arXiv | Facts, no licence needed |
| `borders.json` | The 357 lines between the 88 constellations | Roman 1987, VizieR VI/42 | Free to use with credit |
| `zones.json` | The place of the city that names each time zone | The IANA time zone database, `zone.tab` and `tzdata.zi` as they come with Linux | Public domain |

A card asks for one of the 64 files, the one its key falls in, so a visitor fetches about 10 kB and not a whole encyclopedia.

## How a thing finds its article

By catalogue number, never by place in the sky: Hipparcos for stars (`P528` with `P972` = Q537199), NGC (`P3208`) and PGC (`P4095`) for galaxies and clusters. Planets go by name with everything but letters and digits taken out (`P5653`), because each catalogue spells them its own way. The small galaxies near us go by a list written by hand (`DWARFS`), because Wikidata seldom has a number for them and a name misleads: "Carina II" is a car. Nebulae go by their NGC number, and the rest by a list (`CLOUDS`) in which each article was read first: "HB3" is a supernova remnant to us and a light bulb to Wikipedia. The black holes that feed on a star go by a list too (`FEEDERS`): 16 of the 20 have an article. The things in `facts.json` keep the page chosen there by hand.

Clusters and nebulae are matched by their numbers too, and only then get the name people say ("Messier 2" for NGC 7089). The number then stands among the other names, so both are found.

Matching by place would find more, and would also give one star the story of another beside it.

## What went wrong on the way, and the rule that came of it

| Seen | Rule |
|---|---|
| Wikidata gives Sirius's number to "Sirius A", a page that leads elsewhere | Our own list of pages wins over the number |
| Some addresses lead on to a list ("List of NGC objects") or to the star a planet belongs to | A quotation is kept only if the page is about the same Wikidata item |
| The first line of an article can end in the middle of a sentence, or hold empty brackets where a sound clip stood | Such sentences and brackets are left out. Nothing else is changed |
| The brightness listed for a nebula is mostly that of the stars inside it, so it promises too much | Only the shell of a dying star keeps it. For the rest the card says how hard they are to see, in words |
| Four or more finders are usually a survey's team | Who found it is said only up to three names |
| Wikidata has 1964 for the Andromeda Galaxy, a slip for 964 | Things in the lists NGC, IC and Messier get no year after 1908, when the last of them was printed. Andromeda has an entry by hand (`FINDERS`) with its source in `found_source`: al-Sufi was the first we know of to write it down, in a book of about 964 ([Hafez 2010](https://researchonline.jcu.edu.au/28854/)) |

## Asking politely

- Wikidata's query service refuses a program that calls itself a browser (403). A plain name works.
- Wikipedia lets a program without an account ask a few questions a minute, twenty articles each, then answers 429 with the seconds to wait. `fetch` waits that long. The whole list takes over an hour. Each page is kept, so a run that is cut short goes on where it stopped.

## Limits

- An article can be wrong, and it can disagree with the numbers above it on the card. The card marks it as a quotation, and the numbers with a source of their own are under "Sources".
- Nobody has read all the quotations. `tests/test_guide.py` checks their form, and that famous things have their own article.
- Most things on the map have no article. The card says so.
- What the number of languages measures is fame. It sorts the search and nothing else.

## The papers behind the numbers

`web/src/lib/guide/cite.ts` holds the reference for each source a number can have. Each DOI was looked up on 2026-12-25, at Crossref or on the paper's arXiv page, and names the paper it is said to be. A new source gets its line there in the same commit, or a test fails.
