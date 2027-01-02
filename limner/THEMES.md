# Themes

**This is the contract, and only part of it is shipped code.** limner is to be usable by other projects, each with one
theme of its own that can change anything that is configuration. A change that disagrees with this file changes this
file first.

Shipped: `theme.mjs` (rule 9), `resolveTheme(theme)`, `limner(theme)` with `person`, `archetype`, `dress`,
`portraitOps`, `casts` and `parts`, pools as queries resolved when used, and `definePart` (the last section). A
resolved theme is checked whole, and a bound instance obeys its `people`: the casts it has.

Not shipped yet: `check` on the bound instance; `ranges` and `odds` obeyed by the generators; `deny` and `add` applied
to the pools a generator picks from; a theme's `parts` registered; costumes and anatomy read from the theme. Until
then those keys are resolved, checked and carried, and change nobody.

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
8. limner-spatial takes the same shape with the same layering and `extends`; there `people` are kinds, and its palettes
   and body tables are theme keys of its own, described in the THEMES.md it ships. It has no `anatomy` and no `costumes`,
   and refuses the shared keys it does not obey yet (`ranges`, `deny`, `add`, `parts`).
9. The theme layer is one file, `theme.mjs`, byte-identical in limner and limner-spatial: layering, `extends`, `deny`, the
   duplicate-name guard and the checks `check` runs. It knows nothing of 2D or 3D; each package tells it which keys it
   has. `limner/theme.mjs` is the source, a script copies it, and a test fails when the two differ. The packages still
   import nothing from each other.

## Resolving (shipped)

`resolveTheme(theme)` layers the base theme, each theme in `extends` in order (an extended theme's own `extends`
first; a theme reached twice is one layer, where it first stood), then the theme, and returns it frozen, without
`extends`. What the resolver builds is frozen; a cast, a costume or a drawing it only carries is the object it was
given. The base theme is everything limner ships. A theme needs a `name`. An unknown key or a malformed value throws,
naming the theme and the key: `theme "myGame": people.dwarves.deny.tops is not a kind of part`.

A people under a new name is a whole cast (`families`, `pools`, `archetypes`, `archetypeNames` at the least). Under
a name a lower layer has, it is merged over that one key by key: `ranges` as a map, each `add` list after the lower
layers', each `deny` list united with theirs, every other key replaced, `pools` included, so a `pools` given there
is a whole one.

**`deny` is keyed by the kind of part, `add` by the pool.** A denied name is gone from the pool's `add` list in the
resolved theme, whichever layer added it, and stays in `deny`:

| `deny` key (a kind) | `add` and `pools` key |
|---|---|
| `top` | `tops` |
| `jacket` | `jackets` |
| `facialHair` | `beards` |
| `hair` | `hair` |
| `glasses` | `glasses` |
| `details` | `details` |
| `graphics` | `graphics` |
| `accessories` | `accessories` |

Any other kind (`hat`, `makeup`, ...) has no pool: it is carried in `deny` and removes from no `add` list.

**A pool** is one of three forms, and `poolOf(cast, key)` gives the names it holds now:

    tops: { kind: 'top', any: ['only:dwarf'], all: [], not: [] }     // a query, what parts(kind, query) takes
    jackets: ['noirTrench', 'blazer']                               // names; a name twice is picked twice as often
    hair: [{ kind: 'hair', any: ['era:80s'] }, 'pixie', 'crewCut']  // both, flattened in this order

A query is run when a generator reads the pool, never when the cast's file loads. A cast has every pool but
`accessories`, which may be absent: the generator then picks from its own earrings and headphones, while an empty
list means none.

## definePart (shipped)

It lives in `portrait.mjs`, for the packs in `parts/`. It is not exported from `limner`, so a project that installed
the package cannot import it until a theme's `parts` are registered.

    definePart(kind, name, { draw, tags, ...side-table values })

    definePart('hat', 'hornlessHelm', { tags: ['only:dwarf'], crownY: 128, draw: (p) => [path(...), ...] });

One call writes the part into its kind's registry, adds its `tags` (a list, optional) and writes every side table the
kind has. `kind` is a key of `REGISTRIES`, the same word `parts(kind, ...)` takes. `parts/dwarf.mjs` is the worked
example; `parts/undead.mjs` shows a whole table of drawings registered in a loop.

`draw` is the registry's value as it is, never wrapped. Whatever rides on the value itself (`fit`, `mask`, `lift`,
`arms`, a top's `sleeve`) stays on it, not in a key of its own:

| kind | `draw` |
|---|---|
| `top`, `jacket`, `hat`, `facialHair`, `legs`, `graphics` | a function of the parameters, returning ops |
| `glasses` | a function of the frame's colour |
| `teeth` | a function of the mouth's opening: `(d, cx, w, ty, th)` |
| `hair` | a function of the parameters, or `{ back, front }`, two of them |
| `makeup` | `{ fit, skin }` or `{ fit, face }` |
| `marks` | `{ fit, over }`, `{ fit, body }` or another slot of the figure |
| `props` | `{ lift, front }` or `{ back }` |
| `accessories` | `{ at, ops }` |
| `details` | `{ fit, ops }` |

The side-table keys, all optional. A key left out writes nothing:

| kind | key | what it says | table |
|---|---|---|---|
| `hat` | `crownY` (a number) | the height the hair is cut at under the hat | `HAT_CROWN` |
| `top` | `neckline` (a path) | the opening the neck shows through | `NECKLINES` |
| `jacket` | `neckline` (a path) | the same, when the jacket closes over the top | `NECKLINES` |
| `jacket` | `edge` (two paths) | the inner edges of a jacket that hangs open, which shadow the shirt | `JACKET_EDGE` |
| `hair` | `underHat: true` | adds it to the list a random hat picks hair from | `HAT_HAIR` |
| `hair` | `long: true` | it hangs past the jaw, so a long oval head is not given it | `LONG_HAIR` |
| `hair` | `texture: 'curls'` or `'none'` | its grain; left out, combed strands | `HAIR_TEXTURE` |
| `hair` | `onSkin: true` | only a shadow on the scalp, clipped to the head's outline | `ON_SKIN` |

Every other kind has none. Tops and jackets share `NECKLINES`, so a top and a jacket of the same name share one
neckline. A `neckline` that would change what a top or jacket already registered under that name draws with is refused,
also when that one has no neckline at all (the same path is fine). Give the two different names.

It throws, and writes nothing, when the name is already registered for that kind (a built-in part counts; the same name
under another kind does not), and on an unknown kind or key, a missing `draw`, `tags` that are not a list, or a `texture`
other than `'curls'` or `'none'`. `parts()` returns names in the order they were registered, so the order of the calls
decides who a seed invents.
