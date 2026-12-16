# Design principles

The same in every one of Wasim's products. The master copy is `docs/standards/design-principles.md` in the `claude-eo` repository. A product's own tokens, typefaces and components are in its own design pages.

Wasim, 2026-12-16: "we don't want every single site looking exactly the same. We just need to follow fundamental design principles." These are the principles. The look is each product's own.

## Principles

- **Type with a reason.** At most two typefaces on a page: one for reading, one for the interface. Newsreader and Satoshi are the default pair (wasimb.com, Findelic, Star Search, Delic). A product may choose its own: Engrum and Stillframe use Atkinson Hyperlegible Next for the interface.
- **Quiet surfaces.** Structure comes from type, spacing and hairlines. No card grids, drop shadows, glass, gradients or glow for their own sake. Outlines and pills are for controls.
- **One accent, used sparingly,** to mean "chosen" or "act here". Each product has its own.
- **One measure.** Reading text sits in a narrow column (about 45rem). Data can run wider.
- **Honest numbers.** Every figure says where it came from and when. Anything illustrative is labelled illustrative. Anything written by a model is labelled as written by a model.
- **Motion is meaning.** Things move only to show a change of state, and never when the visitor prefers reduced motion.
- **Fast is part of the design.** A page that stutters is not finished. Decoration that costs frames is removed or rebuilt until it is cheap. Speed is never bought by flattening the design.
- **One hand, different rooms.** Each product has a character of its own: its palette, a characteristic drawing, its voice. A visitor moving between them should feel the same care, not the same template.

## Words

- Plain English a twelve-year-old can read. British spelling. No em dashes.
- No marketing language and no superlatives.
- None of the tells of machine-made pages: no badge or small label above a title, no three-card feature rows, no accent colour on random words, no "seamless", "unlock", "elevate", "effortless".

## Accessibility floor

WCAG 2.2 AA contrast, visible focus, full keyboard paths, touch targets of at least 44 px, no information by colour alone, `prefers-reduced-motion` respected.

## The default palette

For a product with no palette of its own: ground `#11110f`, text `#edebe6`, muted `#a9a59d`, faint `#807c75`, hairline `#3a3935`, accent `#e3c58a`. Raised surfaces are the ground with 5% text mixed in.
