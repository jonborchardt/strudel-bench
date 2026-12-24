# Brand

strudel-bench's visual identity, v1.0: sound above a live-coding prompt. The mark combines a
continuous waveform with a terminal chevron and cursor. It represents the core loop of the
workbench: write music as code, hear it immediately, refine the arrangement and watch the
sound drive a visual world.

strudel-bench is an open-source browser workbench for writing songs using a small language
on top of Strudel, playing them, mixing, visualizing and exporting them. The identity should
feel like a precise, friendly developer tool for making music, with the tactile character
of professional audio software where the user operates the machine. It is neither a music
streaming service nor a purely conventional code editor.

## Visual languages

The workbench deliberately uses three complementary visual languages. Preserve the
distinction rather than forcing every surface into a single visual treatment.

| Surface | Visual direction |
| --- | --- |
| Website | Clean, restrained, conventional web UI. Navigation, song selection, examples, listening, documentation and ordinary web controls prioritize legibility and usability. |
| Machine | Transport, mixer, arrangement, axes and other audio controls feel like an instrument: dark panels, compact controls, tactile sliders, readable meters and functional illuminated indicators. |
| Stage | The song's visual performance is expressive and independent of the application's chrome. Worlds may be cinematic, abstract, colorful or realistic, guided by the music rather than the brand palette. |

The monochrome identity belongs to all three without requiring them to resemble one
another. The logo is a stable signpost, not a template for the appearance of the mixer
or stage. The current workbench at [strudel-bench](https://jonborchardt.github.io/strudel-bench/#arc.strudel/intro)
illustrates the website/machine distinction.

## Assets

The canonical SVGs are in `web/brand/`; keep this directory as the single source of truth.
They are served at the same path they have in the repository: `server.mjs` serves `web/`
at `web/` under the application's root, and `scripts/pages.mjs` copies `web/` whole into the
GitHub Pages build, so `web/brand/<file>` is the URL relative to any page, locally and under
the project subpath. There is no build step in between.

Files are named `strudel-bench-<lockup>[-light|-dark].svg`. The unsuffixed versions use
`currentColor` for inline use. The light and dark versions are exact copies of the approved
geometry with the color fixed for use as external images, including in documentation and
browser tabs. Do not independently redraw, typeset or modify one variant.

| Lockup | Use | Minimum width |
| --- | --- | ---: |
| `horizontal` | Application header, project documentation, repository README and credits | 192 px |
| `favicon` | Browser tabs, compact navigation and standalone identity mark | 16 px |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="web/brand/strudel-bench-horizontal-dark.svg">
  <img alt="strudel-bench" src="web/brand/strudel-bench-horizontal-light.svg" width="288">
</picture>

The horizontal lockup uses a `0 0 480 120` viewBox. The favicon uses a `0 0 32 32`
viewBox and the same mark geometry. The wordmark is Space Grotesk Bold converted to
outlines; there is no font dependency.

## Rules

- Color: black (`#000000`) on light surfaces and white (`#FFFFFF`) on dark surfaces.
  No gradients, shadows, glows, additional colors or background rectangles **in the
  brand assets**. All assets have transparent backgrounds. This restriction does not
  apply to the UI: color, gradients, shadows, lighting and textures may be used where
  they support audio controls or the stage's visual performance.
- Use the matching light/dark asset for external SVG images. Inline SVGs can inherit
  the correct foreground color through `currentColor`.
- Clear space: at least one quarter of the mark's width beyond the visible logo on all
  sides. Do not squeeze the mark into a button or place it against text or controls.
- Keep the original proportions and viewBox; do not stretch, crop, rotate or animate
  the logo. Use the standalone mark below the horizontal lockup's minimum width.
- The waveform is shared with strudel-pack. Preserve its exact geometry, including
  its round caps, and keep the coding prompt's angular ends distinct.
- The wordmark is lowercase, with its hyphen: `strudel-bench`. It is vector geometry;
  never substitute live text for the logo. Use `strudel-bench` as its accessible name
  when the image itself provides the label. Decorative duplicates should have empty alt text.
- Supporting UI text should remain neutral and readable, using the application's
  existing sans-serif and code-editor monospace stacks. Do not introduce Space Grotesk
  as a UI font dependency just because it is used in the logo.

## In the workbench

- Use the horizontal logo in the application header and repository documentation.
  Use the standalone mark where horizontal space is limited, and as the browser favicon.
- Keep branding compact so the song editor, transport, mix controls and visualizer have
  the space they need. The identity is a stable anchor, not part of the audio-reactive
  visual world.
- Do not overlay the logo on every visualizer frame or include it in a song or video
  export by default. A separately requested credit or branded title card is appropriate.
- Choose the logo color for its immediate surface, not the page as a whole. For example,
  the dark navigation header uses the white logo even when the surrounding website is
  light. The application has no theme switching and its header is always dark (`#1c1c1c`),
  so the header always carries the white lockup. Documentation and browser tab favicons
  follow `prefers-color-scheme`.
- Do not flatten or recolor the machine just to match the website or the monochrome logo.
  Preserve the audio-console treatment and use color and illumination to communicate
  control state, selection, metering and musical information.
- Centralize logo selection and sizing in the shared application shell or its existing
  styling/configuration layer. Avoid per-view copies and hand-tuned variations.
- The asset URLs are not served with immutable caching: `server.mjs` sends no cache
  headers, and GitHub Pages applies its own short default. A revised identity can
  therefore keep the filenames; if immutable caching is ever added, use new filenames
  and update the references together.

For the browser tab, every page links both favicon variants, relative to the
application's root (which also holds under the GitHub Pages project subpath):

```html
<link rel="icon" type="image/svg+xml" href="web/brand/strudel-bench-favicon-light.svg">
<link rel="icon" type="image/svg+xml" href="web/brand/strudel-bench-favicon-dark.svg" media="(prefers-color-scheme: dark)">
```

Use the fixed-color variants in external image tags because an external SVG cannot
inherit the surrounding HTML foreground color.

## Where it is used

- The application header: `nav()` in `web/boot.mjs` returns the white horizontal lockup
  (`web/brand/strudel-bench-horizontal-dark.svg`) as one image named `strudel-bench`,
  linking home. Its size, the 192 px minimum, is the one `.top .brand img` rule in
  `web/strudel.css`. Every page that calls `nav()` gets it, `listen.html` through
  `web/listen/page.mjs`; no page carries its own copy.
- Browser tabs: `index.html`, `examples.html`, `about.html`, `legal.html`, `listen.html`,
  `404.html`, `samples.html` and `catalog.html` link the two favicon variants above.
- `README.md` opens with the `picture` element shown under Assets.
- `about.html` shows the black lockup (`web/brand/strudel-bench-horizontal-light.svg`,
  288 px) at the top of its card, as a decorative duplicate with empty alt text.
- `web/og.png`, the social preview image, carries the white lockup on the header's dark
  colour. It is a rendered bitmap with no generator in the repository; re-render it when
  the identity changes.
- `limner.html`, `portrait.html` and `limner/` keep their own identity and do not link
  these assets. The stage worlds, the video title card and the exports carry no logo.

## Relationship to strudel-pack

The shared waveform identifies the Strudel tooling family. The terminal prompt is
unique to strudel-bench, representing writing and running songs, while strudel-pack's
crate represents the catalog of reusable audio material. Keep these distinct marks
rather than substituting one product's icon for the other.
