# Decisions from Wasim

His decisions in force for Star Search, in his words where he gave them. Every direction he has given, in order, is in `docs/product/decisions.md` of the `claude-eo` repository. A decision here outranks any plan.

## What it is

- 2026-12-13. Who it is for: "Amateur astronomers / students at first, with the potential of it becoming an actual tool used for astronomy research, to uncover different trends, patterns, etc, not seen before."
- 2026-12-13. "One map with UI components that open over it, almost like an interstellar map of sorts, but incredibly user friendly and simple enough to hold and show complex information about stars."
- 2026-12-13. "The center to be the earth ... and then moving outwards from there ... Almost like an infinite zoom towards the further out stars."
- 2026-12-13. Filters on "brightness, color, movement, calculated size, distance, everything we possibly get from our datasets".
- 2026-12-13. For agents: "Agents really sophisticated and cleverly thought through access to data, concepts, outcomes, results, loops." Local tools first, hosted later, and only after the first public map.
- 2026-12-13. "yes, it will stay non commerical."
- 2026-12-13. A portrait for each star, drawn in characters by a fixed rule.
- 2026-12-14. The zoom ladder reads 12, 120, 1,200 and 10,000 light years. (Superseded 2026-12-23 by "I want it all": the ladder now runs from 1 light year to 100 billion.)
- 2026-12-23. The scope of the beta, on being offered the stars alone or everything from the stars to the edge of what can be seen: "let's get ambitious. I want it all." So: stars, planets, the Milky Way, galaxies, the cosmic web, the matching engine and the research tools, on one map.
- 2026-12-15. Big stars such as Arcturus and Betelgeuse draw larger than Algol-sized ones. Built in `8e8b63b`.

- 2026-12-24. Accuracy comes first: "This is our #1 goal. Accuracy." The plan offered was accepted: fix what the audit found "and make sure we add really good testing measures and record how we do it in our documentation as we go". So: [`../quality/accuracy.md`](../quality/accuracy.md).
- 2026-12-24. The site will have two ways of looking, **Explore** and **Science**: "Sounds great." Built in the 3D view.
- 2026-12-24. Changing the centre of the map and going back is wanted, "accurate in anyway we can". Built in the 3D view.
- 2026-12-24. "we need it to be 3D ... essentially an incredibly cool game that can run on the browser, but also be used as a learning and proper scientific tool." "This is supposed to be an incredible timeless tool for humans to explore and find out more about our universe." Blender may be used for models "at any point". So: the page `/space`.
- 2026-12-24. The reviewing is his: "leave those parts to me and still keep them coming, if more is required for my learning". He starts when the platform is at a level where it matters more for both sides.
- 2026-12-24. Wasim: "I am an astronomer." He can judge the science. An outside review still needs somebody who did not make it.

- 2026-12-24. On 2D and 3D: "we need to default to 3D as much as possible, as its the most immersive." So: 3D is the front page and the flat map is at `/map`.
- 2026-12-24. On the engine: "we can turn this into an engine that can be re-used with the types of data that astronomers work with daily and are used to. It needs to be convenient, flawless". First step: a visitor's own FITS, VOTable or CSV table opens in the 3D view.
- 2026-12-24. On the worlds: "exactly as good as you can possibly build them ... using reference pictures", and a view inside each, "as accurate as possible".
- 2026-12-24. On steering: "feel comfortably free from jumping from one place to another", with "a cool hyperdrive spaceship effect".
- 2026-12-24. On deep space: "get 90% there. Look at all the types of colors, orientations, spacing". The picture he sent is the Hubble Ultra Deep Field, so the view is made from that picture itself.

- 2026-12-24. On the stack: "I really do agree with the stack in the plan above. We can adapt our work from this point to our stack, and meanwhile, also learn those technologies as we go." So: React replaced Preact, Tailwind and shadcn/ui came in for new parts, and Three.js on WebGPU draws the worlds. The page's limit for JavaScript rose from 150 to 200 kB, with 260 kB more for Three.js after the first picture. The whole plan: [`../plans/active/platform.md`](../plans/active/platform.md).
- 2026-12-24. On steering, after trying it: "it's too loose, the previous one was too strict. I can't even lock in properly and zoom in and out on the same spot". So: one thing is always locked, zooming goes straight at it and back out, and only a click changes it.
- 2026-12-25. On models: "We need to explore writing an incredibly cool procedural model writing algorithm based on the entity's (star, planet, black hole, galaxy, cluster, etc.) specific details that we know of and have observed." So: three models with a few handles each ([`specs/space.md`](specs/space.md), "Models").
- 2026-12-25. On facts: "to make our exploration feel more fun and gamified, while telling actual cool facts", "with citations, sources, etc." So: facts that carry their source and the sentence they rest on.
- 2026-12-25. On data: "We can send in applications for data locked behind stuff, if we need to, but we need all entity data possible. We need to be able to map them out in our engine accurately, this is a must." So: [`../data/sources/next-catalogues.md`](../data/sources/next-catalogues.md), in the order to add them. Only things with a measured distance get a place in 3D.
- 2026-12-26. On the renderer: "we need our 3D rendering algorithm to be immaculate. [...] our priority is for it to be as realistic as possible, but we need a way to signify that the area of the space we're in is a void relative to other places." So: the picture says how crowded it is where you are, and keeps "empty" apart from "nobody has looked".
- 2026-12-26. On the page: "We need clarity, trust worthiness, and each entity with its own unique, accurate, "aura". Like, get rid of the "tonight" as a main button UI. Also, some of the static backgrounds kill the emersion completely. The experience should feel thoughtfully designed [...] easily understood and progressed by someone of anyone 10 years or older." So: one next step, a depth rail, the Atlas, and a colour for each thing that comes from its own measurements ([`specs/space.md`](specs/space.md), "The page").
- 2026-12-26. On data: "We need a lot more data, and a lot more planets that we can portray and zoom into. [...] (Gaia stars and planets)."

## Who writes the code, and his review

- 2026-12-13. Agents write all of the code, including the algorithms. The code he must study is marked.
- 2026-12-14. On CORE code written before he has reviewed it: "Let it be written ahead - but remember, mark the core things I have to review by myself at a later date"
  So: CORE code may be written ahead on `phase-2`. None is merged to `main` until he has reviewed it. Only he fills the "reviewed by Wasim" column.
- 2026-12-26. On what was waiting on `phase-2`, after trying the preview: "I love the preview. I want you to merge the PRs and push it to main."
  So: everything written up to that day goes to `main`, with CORE C1 to C13 in it, before he has reviewed them. They stay in the review queue. He said nothing about later CORE code, so the rule above still holds for that.

## Pace and hosting

- 2026-12-13. "Push deadlines way earlier. We can do much more quicker."
- 2026-12-14. Hosting on Vercel on his Pro plan. The map is a static Vite build of TypeScript and Preact, not Next.js: Next.js's empty frame used 91% of the map's JavaScript budget, Preact's 4%.
- 2026-12-15. The Vercel project's Root Directory is `web` ("go ahead"). Done.

- 2026-12-24. The public address comes after the accuracy fixes, "as long as we know how to get it deployed successfully". So: [`../quality/release-checklist.md`](../quality/release-checklist.md), "Putting a version in front of people".

## Waiting for him

1. Review the CORE changes, C1 to C13: [`../learning/LEARNING_MAP.md`](../learning/LEARNING_MAP.md).
2. Try the preview on his own devices: [`../quality/release-checklist.md`](../quality/release-checklist.md).
