# Walkthrough: a family of stars from three numbers (`web/src/lib/space/models/population.ts`, C12)

**The question.** A catalogue says of a star cluster: this wide, this old, this far. We have no list of its stars. How do we draw some that look right, and look the same on every visit?

**First idea, and why it fails.** Throw dots into a ball at random. They fill it evenly, and it looks like a cloud of flies. Real clusters are crowded in the middle and have no edge. And what colours should they have?

**The tool.** `Math.random()` gives any number from 0 to 1 with the same chance. We want numbers that follow a law, such as "half of the stars lie within *a*". Ask it the other way round. Do not ask "how likely is this radius?" Ask "within which radius do 30% of the stars lie?" Then draw an even number, call it that share, and take the radius. Shares are always spread evenly, whatever the law, because a third of the stars lie in the first third of the stars. This is *inverse transform sampling*, and it wastes nothing.

**Places.** Plummer's law says the share inside a radius *r* is

> u = r³ / (r² + a²)^(3/2)

Turn it round. Raise both sides to the power −2/3: u^(−2/3) = (r² + a²) / r² = 1 + a²/r². So

> r = a / √(u^(−2/3) − 1)

Try it with a = 10 light years. u = 0.5 gives 0.5^(−2/3) = 1.587, so r = 10 / √0.587 = 13 light years. Half the stars lie within 13 light years in space. On the sky you also see those in front and behind, and there half lie within exactly *a* = 10. That is the number catalogues list, so it goes in unchanged.

*Added 2026-12-27.* Where the core of a ball of old stars was measured too, King's law takes Plummer's place (`king.ts`), and a flattened ball is pressed along its short way. To keep the area that was measured, the other two ways grow by 1 / √(1 − flatness).

Also added that day: a star just past the end of its giant stage is not gone in an old cluster. It burns helium in its heart for a while, at about 50 Suns, and may be blue (`helium.ts`, asked for by `family` when the cluster's `blueness` is known). And the drawing now counts only the light that eyes see: a giant of 3,800 kelvin sends two thirds of its light as warmth.

**Directions.** Choosing two angles evenly crowds the poles. Archimedes found that slices of a ball with the same thickness have the same area. So take the height evenly from −1 to 1 and turn by any angle.

**Weights.** Kroupa counted newborn stars: for each one of 10 Suns there are about 20 of 1 Sun and many more small ones. That law is two power laws that meet at half a Sun. Same trick, with a question first: does this share fall in the lighter piece or the heavier one?

**Age does the rest.** Heavy stars burn far too fast: a star of M Suns lasts about 10 billion / M^2.5 years.

| Age | Heaviest still burning hydrogen | Its colour |
|---|---|---|
| 100 million years (Pleiades) | 6.3 Suns | blue-white |
| 12 billion years (Omega Centauri) | 0.93 Suns | yellowish |

Stars just above that line are giants, bright and orange. Stars well above it are gone, so `lifeOf` says null and the next is drawn. Nobody typed "young is blue": it comes out.

**The same every time.** `series(seed)` is a list of random-looking numbers that depends only on where it starts. The start comes from the cluster's own row, so the Beehive always has the same stars.

**What is not true about it.** No drawn star is a real star, and the card says so. Real clusters sort themselves, heavy stars sinking to the middle; ours do not. Dead stars and pairs are left out. The colours come from two simple power laws and may be off by a few hundred degrees.

**How it is checked.** `population.test.ts` uses the laws forwards: draw anything, keep it with a chance in proportion to the law, throw the rest away. That is slow and nobody can doubt it. 40,000 stars each way must give the same shares.

**Try it yourself.**
1. Put u = 0.25 into the formula with a = 1. Then check: what share does the law give for the radius you got?
2. In `family`, choose the height with `Math.cos(Math.PI * next())` instead. Which test notices? If none does, write one.
3. At what age does the turn-off reach the Sun's mass? What will our own sky lose then?
