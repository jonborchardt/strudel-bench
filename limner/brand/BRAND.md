# Brand

limner's visual identity, v1.0: a monochrome portrait miniature. An anonymous,
three-quarter head-and-shoulders bust is cut out of an upright oval. A single
hard-edged shadow models the face and neck, putting volume before linework.

A limner was a painter of portraits, particularly miniature portraits. The
identity connects that craft to a small open-source JavaScript library that
draws a person: parameters in, a list of drawing operations out, rendered as
SVG or canvas. The same model can produce a head-and-shoulders portrait
or a full standing figure. A seed and explicit parameter overrides describe a
reproducible person.

It should feel like a confident, slightly old-world maker's mark rather than
an avatar generator or a generic graphics tool. Its restrained silhouette
represents the underlying illustration method, not any one generated person.

## Product

limner is an independent rendering library, not a music visualizer. The
[limner explorer](https://jonborchardt.github.io/strudel-bench/limner.html)
currently lives alongside strudel-bench, but demonstrates limner on its own.

- The editor groups every parameter into base (family, seed, theme), head
  (including hair and facial hair), features (including expression),
  clothing, build, and pose & light. It displays a portrait and a full
  figure side by side.
- The explorer's tabs are Editor, Poses, Peoples, Crowd, Anatomy,
  Expressions, Costumes, Parts and Ops.
- The shareable editor URL has the form `limner.html#editor/<hash>`. The hash
  encodes `{ seed, family, theme, ov }`: the seed, the face family, the theme
  (a limner cast) and the explicit overrides. Each committed edit is a browser
  history entry.
- Every tab ends with copyable code and the underlying parameter model, so a
  developer can reproduce what the explorer draws using `renderPortrait` or
  `renderFigure`.

This combination of classic portrait craft and deterministic, inspectable
software is the foundation of the identity. The logo itself is fixed vector
artwork, not a portrait generated from a seed.

## Assets

The two SVGs are the canonical brand masters. The one authoritative copy of
each is in `limner/brand/`. Documentation, demos and any published site
should reference those masters or mechanically derived copies rather than
maintaining independently edited logos.

The derived copies are `limner-logo-black.svg`, `limner-logo-white.svg`,
`limner-favicon-black.svg` and `limner-favicon-white.svg`, each its master
with `currentColor` replaced by `#000000` or `#FFFFFF`. They are generated
and checked by `limner/test/brand.test.mjs`
(`cd limner && UPDATE_BRAND=1 node --test test/brand.test.mjs` writes them); never edit
them by hand.

| Asset | Use | Minimum width |
| --- | --- | --- |
| `limner-logo.svg` | Documentation, README, demo headers, covers and other horizontal placements | 180 px |
| `limner-favicon.svg` | Browser tabs and other compact, mark-only placements | 16 px |

![limner](./limner-logo.svg)

![limner portrait mark](./limner-favicon.svg)

The horizontal lockup uses a `0 0 360 120` viewBox. Its portrait oval is
80 × 100 units, and the lowercase wordmark is positioned to its right with
its baseline near the lower third of the oval.

The favicon uses a `0 0 32 32` viewBox. It retains the same 4:5 oval, head
contour, pose and shoulder geometry as the horizontal lockup. The bust is
uniformly reduced within the oval to increase clearance at small sizes,
and the internal shadow is omitted to preserve legibility. It is an optical
adaptation of the master mark, not a second design.

## Rules

- **Colour:** black (`#000000`) on light surfaces and white (`#FFFFFF`) on
  dark surfaces. Both master SVGs use `fill="currentColor"` and have
  transparent backgrounds. Do not introduce accent colours.
- **Construction:** solid filled shapes and negative space only. No outline
  strokes, gradients, opacity, filters, glows, background rectangles, raster
  images or decorative effects.
- **Portrait:** anonymous and genderless, without eyes, mouths or other
  drawn facial features. Preserve the oval, pose and hard-edged shadow
  geometry. Do not substitute a generated library portrait for the logo.
- **Wordmark:** always lowercase `limner`. The sturdy, low-contrast serif is
  custom vector path geometry. Never retype, stretch or replace it with a
  live font. No font dependencies are required by the identity.
- **Spacing:** leave clear space around the visible artwork equal to at least
  one quarter of the oval's width (20 units in the horizontal master and
  6 units in the favicon). Existing transparent margins count toward it.
  The rule applies to layout placements. The favicon in a browser tab is
  exempt: its master keeps only 1 unit of margin above and below, and a tab
  cannot add more.
- **Size:** use the full lockup at 180 px wide or larger. Use the simplified
  mark for compact placements, down to 16 px. Preserve the original aspect
  ratio.
- **Consistency:** never redraw the favicon independently of the master.
  Small-size adaptations may increase clearance or remove internal detail,
  but must preserve the underlying silhouette and proportions.
- **Accessibility:** where the logo identifies the library, use `limner`
  as its accessible name. When accompanied by an equivalent visible name,
  it may be treated as decorative.
- **Supporting typography:** use the surrounding project's readable, neutral
  UI or documentation typeface. The wordmark's serif is not a requirement
  for headings or body copy.

## In the explorer and documentation

- Prefer the full lockup in README files, documentation headers and explorer
  navigation where space permits. In the explorer, the mark identifies the
  library; it should not compete with the rendered portrait and figure.
- Treat the explorer as a practical illustration workbench. Preserve the
  current quiet, neutral UI treatment: readable sans-serif labels, clear
  controls, compact tabs, and monospace code examples. The artwork is the
  dominant visual element.
- The neutral UI can use its own semantic control and state colors.
  Portrait and figure backgrounds belong to the rendering parameters, not
  the brand palette. The vivid colors of an example must not become
  permanent brand colors.
- Show actual limner output in documentation and demos rather than generic
  stock avatars. When presenting a reproducible example, link to its editor
  state or include the seed and parameter overrides.
- Use the favicon for browser tabs and other small, square placements.
- Inline SVG inherits the enclosing element's CSS `color`. Set that color
  from the active site theme, rather than from individual components.
- External SVGs used through HTML `<img>`, Markdown images or browser favicon
  links do not inherit the host document's CSS color. Where these placements
  must support dark mode, generate black and white variants by replacing only
  `currentColor` with the appropriate explicit fill. Select the matching
  asset using the application theme or `prefers-color-scheme` as appropriate.
- The geometry of those variants must remain byte-for-byte identical apart
  from the fill value. Keep them generated from the canonical masters.
- If the assets are served with long-lived caching, give a revised design
  a new file name or versioned URL rather than overwriting cached artwork.

## Direction

The brand reflects limner's illustration philosophy: establish the large
shapes and underlying structure first, then describe volume with purposeful
shadow. Avoid paintbrushes, palettes, easels, ornate frames, avatar faces,
decorative flourishes and unnecessary visual detail.

The logo is a fixed identity. The portraits and figures produced by the
library may vary in anatomy, expression, pose, wardrobe, shading, style and
palette without changing the brand mark. The mark should also stand on its
own if limner is used outside strudel-bench; do not borrow the music
workbench's waveform or audio-software visual language.
