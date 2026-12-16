# Design principles

The same in every one of Wasim's products. The master copy is `docs/standards/design-principles.md` in the `claude-eo` repository. A product's own tokens and components are in its `docs/design/design-system.md`.

## The family look

- **Two typefaces.** Newsreader (serif) for headings, names and anything read as a sentence. Satoshi (sans) for interface text, labels and numbers. Wasim has confirmed Satoshi for commercial use.
- **Dark, warm, quiet.** Ground `#11110f`, text `#edebe6`, muted `#a9a59d`, faint `#807c75`, hairline `#3a3935`, one accent `#e3c58a` used sparingly to mean "chosen" or "act here". Raised surfaces are the ground with 5% text mixed in, not a different colour.
- **No boxes for their own sake.** Structure comes from type, spacing and hairlines. No card grids, drop shadows, glass, gradients, glow or rounded-rectangle dashboards. Pills and hairline outlines are for controls only.
- **One measure.** Reading text sits in a narrow column (about 45rem). Data can run wider.
- **Honest numbers.** Every figure says where it came from and when. Anything illustrative is labelled illustrative. Anything written by a model is labelled as written by a model.
- **Motion is meaning.** Things move only to show a change of state, and never when the visitor prefers reduced motion.
- **Fast is part of the design.** A page that stutters is not finished. Decoration that costs frames is removed or rebuilt until it is cheap.

## One hand, different rooms

Each product keeps the family look and gets one thing of its own: a single secondary colour, a characteristic drawing, and its own voice. A visitor moving from wasimb.com to any product should feel the same person made it.

## Words

- Plain English a twelve-year-old can read. British spelling. No em dashes.
- No marketing language and no superlatives.
- None of the tells of machine-made pages: no badge or small label above a title, no three-card feature rows, no accent colour on random words, no "seamless", "unlock", "elevate", "effortless".

## Accessibility floor

WCAG 2.2 AA contrast on the dark ground, visible focus, full keyboard paths, touch targets of at least 44 px, no information by colour alone, `prefers-reduced-motion` respected.
