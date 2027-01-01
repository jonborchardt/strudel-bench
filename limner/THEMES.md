# Themes

**This is the contract, not a description of shipped code.** limner is to be usable by other projects, each with one
theme of its own that can change anything that is configuration. The theme layer (`theme.mjs`, `limner(theme)`) is not
built yet: nothing below can be imported today. What is written here is what that work builds to, and a change that
disagrees with it changes this file first.

A word on the word: the editor (`schema.mjs`, `../limner.html`) still calls its cast menu a "theme" in its state and
its saved hashes, and the host that limner was pulled out of has world themes of its own. Neither is what this file
means by a theme.

## The shape

A theme is a plain object. Functions appear only where something is drawn.

    {
      name: 'myGame',              // also the namespace of every part it adds: 'myGame/crown'
      extends: [fantasy],          // other theme objects to build on; base is always underneath
      ranges: { 'nose.width': [14, 60] },   // a dial's allowed range, for everybody
      odds: { beard: 0.6 },                 // the generators' chances and spreads, by name
      parts: { hat: { crown: { draw, tags: ['formal'], crownY: 128 } } },
      costumes: { ... },
      people: {                    // casts
        ratfolk: { ...a whole cast... },
        dwarves: { ranges: { 'nose.width': [30, 70] }, deny: { hat: ['leatherCap'] }, add: { tops: ['myGame/robe'] } },
      },
      anatomy: { ratfolk: { height: 0.7, ... } },
    }

## Rules

1. Layering, lowest to highest: the figure's own dials, the base theme, each `extends` in order, the theme itself, then
   the parameters of one call. A later layer wins key by key.
2. `deny` removes and is applied last, so nothing added earlier gets past it.
3. There is no global current theme. `limner(theme)` resolves a theme once and returns the API bound to it (`person`,
   `archetype`, `dress`, `portraitOps`, `casts`, `parts`, `check`). The plain exports are bound to the base theme. Two
   bound instances can be used on one page.
4. A consumer has one theme. Themes are combined only through `extends`.
5. Parts live in one process-wide registry under namespaced names; registering a name twice throws. Policy (people,
   pools, ranges, deny, costumes, odds, anatomy) lives in the resolved theme, and a pool is a query resolved when used.
6. A theme cannot add anatomy. Anything worn or drawn on is a part; a muzzle or a tail is a dial in the figure, which is
   a core change.
7. Determinism is per theme: the same theme and seed always give the same person. A theme has its own goldens; it never
   moves base's.
8. limner-spatial takes the same shape with the same rules; there `people` are kinds and there is no `anatomy` table.
9. The theme layer is one file, `theme.mjs`, byte-identical in limner and limner-spatial: layering, `deny`, the
   duplicate-name guard and the checks `check` runs. It knows nothing of 2D or 3D; each package tells it which keys it
   has. `limner/theme.mjs` is the source, a script copies it, and a test fails when the two differ. The packages still
   import nothing from each other.
