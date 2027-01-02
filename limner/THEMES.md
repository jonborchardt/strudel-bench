# Themes

**This is the contract.** limner is to be usable by other projects, each with one
theme of its own that can change anything that is configuration. A change that disagrees with this file changes this
file first.

Shipped: `theme.mjs` (rule 9), `resolveTheme(theme)`, `limner(theme)` with `person`, `archetype`, `dress`,
`portraitOps`, `casts`, `parts` and `check`, pools as queries resolved when used, `ranges` and `odds` obeyed by the
generators, `dress` and the editor (the section of that name), the five tables `costumes`, `anatomy`, `families`,
`expressions` and `wardrobe` read by `dress`, `identityFrom`, `characterFrom`, `faceOf` and `buildOf` (the section
of that name), a people's `add` and `deny`, a theme's own `parts` and `check` (the section "Deny, add, parts and
check"), and `definePart` (the last section). A resolved theme is checked whole, and a bound instance obeys all of it.

Not built: the editor's menus stay base's (it never offers a theme's part), and a registered part cannot be taken
back.

A word on the word: the editor (`schema.mjs`, `../limner.html`) still calls its cast menu a "theme" in its state and
its saved hashes, and the host that limner was pulled out of has world themes of its own. Neither is what this file
means by a theme.

## The shape

A theme is a plain object. Functions appear only where something is drawn.

    {
      name: 'myGame',              // also the namespace of every part it adds: 'myGame/crown'
      extends: [fantasy],          // other theme objects to build on; base is always underneath
      ranges: { 'nose.width': [14, 60] },   // a dial's allowed range, for everybody
      odds: { beard: 0.6 },                 // the generators' chances and spreads, by base's names
      parts: { hat: { crown: { draw, tags: ['formal'], crownY: 128 } } },
      costumes: { rags: (variant) => ({ top: { style: 'tunic', color: '#332211' }, jacket: { style: 'none' } }) },
      families: { ratFace: { faces: ['narrow'], eyes: ['round'], noses: ['long'], noseL: [44, 48] } },
      expressions: { gawp: { eyes: { openness: 1.2 }, mouth: { smile: 0.5, open: 0.3 } } },
      wardrobe: { climax: ['cowboy'] },   // role -> hats, for a cast without a wardrobe of its own
      people: {                    // casts
        ratfolk: { ...a whole cast..., families: { ratFace: true }, build: 'ratfolk' },
        dwarves: { ranges: { 'nose.width': [30, 70] }, deny: { hat: ['leatherCap'] }, add: { tops: ['myGame/robe'] } },
      },
      anatomy: { ratfolk: { height: 0.7, totalHeight: [5, 6.2], ...the six other columns, each [min, max] } },
    }

## Rules

1. Layering, lowest to highest: the figure's own dials, the base theme, each `extends` in order, the theme itself, then
   the parameters of one call. A later layer wins key by key.
2. `deny` removes and is applied last, so nothing added earlier gets past it.
3. There is no global current theme. `limner(theme)` resolves a theme once and returns the API bound to it (`person`,
   `archetype`, `dress`, `portraitOps`, `casts`, `parts`, `check`). The plain exports are bound to the base theme. Two
   bound instances can be used on one page.
4. A consumer has one theme. Themes are combined only through `extends`.
5. Parts live in one process-wide registry under namespaced names; registering a name twice throws, except the very
   same part again (the same theme object resolved twice). Policy (people,
   pools, ranges, deny, costumes, odds, anatomy, families, expressions, wardrobe) lives in the resolved theme, and a
   pool is a query resolved when used.
6. A theme cannot add anatomy, meaning a feature of the body: anything worn or drawn on is a part; a muzzle or a tail
   is a dial in the figure, which is a core change. A row of the `anatomy` table is proportions, not a feature, and a
   theme may add one.
7. Determinism is per theme: the same theme and seed always give the same person. A theme has its own goldens; it never
   moves base's.
8. limner-spatial takes the same shape with the same layering and `extends`; there `people` are kinds, and its palettes
   and body tables are theme keys of its own, described in the THEMES.md it ships. It has no `anatomy` and no `costumes`,
   and refuses the shared key it does not obey yet (`add`); its `parts` are registered as `<theme>/<name>`.
9. The theme layer is one file, `theme.mjs`, byte-identical in limner and limner-spatial: layering, `extends`, `deny`, the
   duplicate-name guard and the checks `check` runs. It knows nothing of 2D or 3D; each package tells it which keys it
   has. `limner/theme.mjs` is the source, a script copies it, and a test fails when the two differ. The packages still
   import nothing from each other.

## Resolving (shipped)

`resolveTheme(theme)` layers the base theme, each theme in `extends` in order (an extended theme's own `extends`
first; a theme reached twice is one layer, where it first stood), then the theme, and returns it frozen, without
`extends`. What the resolver builds is frozen; a cast, a costume or a drawing it only carries is the object it was
given. The base theme is everything limner ships. A theme needs a `name`. An unknown key or a malformed value throws,
naming the theme and the key: `theme "myGame": people.dwarves.deny.tops is not a kind of part`. Resolving also
registers the theme's `parts` (the section "Deny, add, parts and check"); a theme that throws registers none.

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

## Deny, add, parts and check (shipped)

**Whose.** A people's `add` and `deny` are those of the cast object a generator is given, found exactly as its
`ranges` are: the resolved people carries them (`resolveTheme(t).people.dwarves`, which the bound `person` and
`archetype` pass), and `dress` reads the cast riding on the identity, so a copied identity is dressed without its
denial. There is no lookup by name.

**`add`.** `poolOf(cast, key, resolvedTheme)` is the pool's names, then `cast.add[key]`, then all of it without
`cast.deny[<the pool's kind>]`. `accessories` is the one pool a cast may lack: an `add.accessories` for such a cast
adds to the generator's own earrings and headphones, and is picked on the same one draw. With nothing added,
`poolOf` of a pool the cast lacks stays `undefined`.

**`deny` is applied last, to everything a person wears.** Beside the pools, the generator takes the denied hats out
of the role's wardrobe list (the cast's, else the theme's) and the denied names out of its built-in accessories; a
list emptied that way gives the default it always gave, on the same draw. Then the finished person is swept: what
`characterFrom` returns (after the signature) and what `dress` returns (after the costume and the shot's hat). The
sweep consumes no draw and does nothing for a cast without `deny`. Where each kind is worn, and what a denied name
there becomes:

| kind | where it is worn | a denied name becomes |
|---|---|---|
| `top`, `jacket`, `hat`, `hair`, `facialHair` | `<kind>.style` | the portrait's default: `crewTshirt`, `none`, `none`, `sidePart`, `none` |
| `legs` | `pants.style` | `trousers` |
| `teeth` | `mouth.teeth` | `even` |
| `glasses` | `glasses.style` | `glasses: null` |
| `graphics` | `top.graphic` | `null` |
| `accessories`, `details`, `makeup`, `marks`, `props` | the list of that name | the name dropped |

A default that is itself denied (`deny: { top: ['crewTshirt'] }`) stays, there being nothing else to give; `check`
reports it.

**A theme's `parts`** are `{ <kind>: { <name>: { draw, tags, ...side-table values } } }`, what `definePart` takes.
`resolveTheme` registers each under the name of the layer that declares it: `myGame/crown` for the theme itself,
`fantasy/robe` for one in an extended theme `fantasy`. Every part of every layer is checked first (the kind, and
all that `definePart` refuses) and only then is the first one written, so a theme that throws, for a part or for
anything else, registers nothing; the message is `theme "myGame": parts.hat.crown ...`.

- **Twice.** A part whose namespaced name is already registered with the very same `draw` value is skipped, so the
  same theme object resolves any number of times. Any other clash is the duplicate-name error. A theme object
  rebuilt on every call with inline `draw` functions has new functions each time and throws on the second resolve:
  build the theme once.
- **Isolation.** A pool's query finds a theme's part only for a theme that declares it, itself or through
  `extends`. Under base, with no theme, or under another theme, no query returns it, and the plain `parts()` never
  does. Named outright (an `add`, a list pool, a wardrobe, a costume) it is worn by whoever names it.
- **Order.** A query under a theme gives the matching parts no theme registered, in the registry's order as ever,
  and then the matching parts the theme declares, in its layer order: each theme in `extends` in order (its own
  `extends` first), then the theme, each layer's `parts.<kind>` as written, a layer reached twice at its first
  place. It never depends on what else was resolved earlier in the process. A resolved theme that declares any carries those
  names as `declared` (`{ <kind>: [names] }`, unlisted; absent otherwise), and the bound `parts(kind, query)` returns the same list.

**`check(params, cast)`** on a bound instance returns what a set of parameters breaks in that theme, as a list that
is empty when nothing is. It draws nothing, throws nothing and changes nothing. `cast` is a name of the theme's
people or a cast object; without one, or with a name the theme lacks, everybody's ranges and no denial.

- `{ check: 'range', path, value, min, max }`: a number outside the range the cast is held to, which is the
  editor's: its own `ranges`, else its numeric `limits` inside everybody's, else everybody's.
- `{ check: 'denied', path, name }`: a part the cast denies, in any slot of the table above (a list's entry is
  `accessories.1`).
- `{ check: 'unknown', path, name }`: a name that kind's registry lacks, or another theme's part. `none` and
  null are not names.

It reports and moves nobody: a shipped archetype's own pin outside base's ranges is reported like any other number.

## Costumes, anatomy, families, expressions and wardrobe (shipped)

Five tables, each a top-level key of the theme, a map by name merged key by key, an entry replaced whole. The base
theme's are `COSTUMES` (every shipped cast's), `ANATOMY`, `FAMILIES`, `EXPRESSIONS` and `WARDROBE`. Each entry is
checked at `resolveTheme`: a costume is a function (of the variant, returning garments); an anatomy row has a
numeric `height` and the seven columns, each `[min, max]`; a family is a plain object; an expression has
`eyes.openness` and `mouth.smile` as numbers; a wardrobe role is a list of hat names.

**How a function gets them.** `dress`, `identityFrom`, `characterFrom`, `faceOf` and `buildOf` take the resolved
theme as their optional last argument, and `limner(theme)` passes its own. Left out, it is base. No cast file
writes a shared table: a shipped cast declares its costumes (its module's `*_COSTUMES`) and the base theme is
assembled from them, in the order of `CAST_MODULES`.

- **Costumes** are read by `dress`: the styling's `costume`, else the identity's home one, else the theme's
  `plainTee`. A cast's `costumes` and an archetype's `costume` are names looked up there. A signature that is a rule
  is handed the theme as its second argument (`base: (s, theme) => ...`), which is how a replaced `studded` reaches
  a generated punk. A costume may leave a garment out (`pants`, `jacket`): the person then keeps the one they had,
  from `dress` and from the punks' rule alike.
- **Families.** A cast's `families` says which names its faces are drawn from (only the keys are read); what a name
  means is the theme's `families`. So replacing `heavyBrow` reaches every cast that names it, and a new people
  names a family the theme adds. A name the theme lacks is drawn as `fineBoned`.
- **Expressions** are read by `dress` (`styling.expression`; an unknown name is the theme's `deadpan`). `exprVals`
  is base's.
- **Wardrobe** is what a cast without a `wardrobe` of its own wears (`editorial` and `undead` have none); a cast's
  own wins. A role the cast or theme lacks is its `none`.
- **Anatomy.** `buildOf(row, resolvedTheme)` solves a row of the theme's table, and throws, naming it, when the row
  is not there or cannot reach its own height. Every row is measured against **base's** `human` row: the drawing
  does not change with a theme, so overriding `human` moves no ruler. A cast's `build` may be the name of a row
  (`build: 'ratfolk'`), solved when a person is made; `'default'` and a written-out build mean
  what they always did. A cast on a row that cannot stand yields nobody: the generator throws.
- **Limits still clamp a build given by name.** A cast's `build` is a pin, and pins are clamped to the cast's
  numeric `limits` and stated `ranges` (the next section). `dwarves`, `orcs`, `halflings`, `gnomes` and
  `dragonborn` have `build.*` limits round their own skeleton, so whoever gives one of them, or a cast spread from
  one, another build restates its `limits` too (a theme's `limits` replaces that people's whole map). Nothing
  throws when a limit moves a row: a cast spread from `dwarves` with the `gnome` build gets legs .55 for .39.
- **Shipped casts keep their solved numbers.** `CASTS.dwarves.build` is the `dwarf` row solved at import, because
  hosts read `CASTS.x.build.legs`; overriding `anatomy.dwarf` moves no dwarf by itself. A theme opts in:

      { name: 'myGame', anatomy: { dwarf: { height: 0.7, ... } },
        people: { dwarves: { build: 'dwarf', limits: { 'ears.pointed': [0, 0.15], 'build.legs': [0.4, 0.8] } } } }

- **`aliens` do not follow a cast-level `build`.** Each kind pins its own skeleton in the signature and in its
  archetype's `set`, so a `build` given to `aliens` changes nobody.
- **Not theme-aware:** `exprVals`, `wearable`, `HOODED`, `METALLIC`, `COSTUME_FAMILIES`, `FAMILY_NAMES`, `LOOKS`,
  the archetypes, and the editor's presets and menus, which are base's.
- Three costume names are used by two shipped casts each (`aerobics`, `flightCrew`, `plated`); the later cast in
  `CAST_MODULES` wins, as it always has.

## Odds and ranges (shipped)

The base theme carries both tables: `resolveTheme().odds` and `.ranges` (`ODDS` and `RANGES` in `people.mjs`).

**`odds`** are the chances and spreads `faceOf` and `characterFrom` draw with, by name, at the values they always
had (`beard: 0.35`, `earSize: [0.85, 0.3]`). A theme replaces an entry, and **its value has the shape of base's
entry of that name**: a finite number where base has a number, a list of two finite numbers where base has a pair. A
name base lacks throws (`odds.baerd is not a key a theme has there`). A number is a chance (`beard`, `jacket`) or the
whole width of a spread centred on nothing (`faceSkew`, `hairline`). A pair is `[low, width]`, not `[low, high]`,
because that is the form the generator's arithmetic has and the same draw must give the same bits; the exceptions
are the six a face's family may override (`noseLength`, `noseWidth`, `eyeDepth`, `browLift`, `mouthWidth`,
`mouthFullness`), which are `[low, high]` as a family writes them, and `smile`, which is `[at energy 0, at energy 1]`.
The comments in the table say which is which. An odd changes what a draw means, never how many there are. A rule
is not a chance: `beard: 1` still gives no beard under long hair. `identityFrom`'s own chances (an archetype's
unpinned beard, a detail) are not in the table.

**`ranges`** are a dial's `[min, max]`, by dotted path: two finite numbers, min first. Base's are the editor's sliders. The rules:

- **Whose.** A people's ranges are the `ranges` of the cast object a generator is given, and nothing else: there is no
  lookup by the cast's `name` or by its key in `people`. A resolved people carries its own
  (`resolveTheme(t).people.<key>`, which the bound `person` and `archetype` pass), so a caller with its own stream
  writes `identityFrom(resolved.people.dwarves, s, name, id, resolved)`. A cast object without `ranges`, such as a
  plain `CASTS.dwarves` passed beside a theme, gets everybody's. The range of a path is the cast's, else the theme's.
  `identityFrom` leaves the cast object on the identity as an unlisted property (`Object.keys` is unchanged) and
  `dress` reads that cast's ranges and limits; a copy of the identity (`{ ...idn }`, `structuredClone`, a worker
  message) loses it and is dressed by everybody's ranges.
- **Stated.** Only a path whose range differs in value from base's is touched, so the base theme's ranges move
  nobody. No draw is consumed.
- **Draws are mapped, pins are clamped.** A number the generator drew is mapped linearly from base's range to the
  stated one and then clamped, so widening `nose.width` widens the noses. A number nobody drew there is only
  clamped: an archetype's `set`, the cast's signature (a constant or a rule), its `build`, the smile. A path base
  has no range for is only clamped. `dress` only clamps (an expression or a pose that pushes a dial past the range).
- **The mouth follows.** Unless the archetype pins `mouth.y`, it moves by what the step above did to `eyes.y` and
  `nose.length` together; then its own range, if stated, clamps it. The mouth is never mapped: nobody draws it, it
  hangs under the nose, so inside its range it keeps its distance from the nose.
- **A dial the person lacks** is written only when the portrait's default for it is a number outside the stated
  range: that default, clamped (`ears.pointed: [0.6, 1]` points every ear). A null default stays absent.
- **The editor.** `groupsFor(state, theme)` and `controlsFor(state, theme)` (`schema.mjs`) take a resolved theme.
  The cast that is on is `theme.people[<the state's theme>]`, the `editorial` people under `none`. A slider's range
  is the first that applies: the range that cast states itself (its own `ranges` has the path, whatever the value,
  base's included); its numeric `limits` inside everybody's range; everybody's range. With no theme the cast is the
  shipped one.
- **A cast's numeric `limits` are enforced.** An entry that is two finite numbers, min first
  (`limits: { 'ears.pointed': [0, 0.15] }`), clamps what `characterFrom`, `identityFrom` and `dress` return, with a
  theme or without one. It clamps and never maps, and consumes no draw. Whose limits: those of the cast object, found as
  its `ranges` are. The order is the editor's: where the people's own `ranges` has the path, that range alone and the
  limit is not applied; else the limit inside everybody's range, and when the two do not overlap the limit is ignored;
  else everybody's range. So a slider always reaches the person the generator made. A theme's `limits` for a people
  replaces that people's whole map: a dial it leaves out has no limit. **A limit that lists names**
  (`'mouth.teeth': ['fangs']`) **stays the editor's**: it narrows a menu, always the shipped cast's, and no generator
  reads it, because choosing a name is a pool's business. `faceOf` alone is given no cast and applies no limits.

## definePart (shipped)

It lives in `portrait.mjs`, for the packs in `parts/`. It is not exported from `limner`: a project that installed
the package brings its parts in its theme's `parts`, which `resolveTheme` registers through it.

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
