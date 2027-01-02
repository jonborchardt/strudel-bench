# CLAUDE.md — limner

Guidance for working inside `limner/`. The outer `../CLAUDE.md` covers the Strudel harness that consumes it; this file
covers the package. `README.md` is written for someone who installed limner from npm and is the better place to learn
what it does — read it first if you have not.

limner draws **one person**: parameters in, an op list out, SVG or canvas from the ops. It also invents people and owns
anatomy. It knows nothing about music, frames, scenes or multiple figures.

## The one rule that is not negotiable

**limner never imports from outside itself.** Not `../web/`, not `../lib/`, not `../scripts/`, not `../test/`. The host
imports limner; the reverse is the boundary, and it is what makes the package a package. `test/pages.test.mjs` in the
parent repo enforces the outside half (nothing out there may reach past limner's entries); inside, a path starting
`../../` is the mistake. If you need something the host has, copy it in and say so in a comment — `rng.mjs` is the
precedent, and the four duplicated lines are cheaper than the dependency.

## What is where

| file | what it is |
|---|---|
| `portrait.mjs` | the figure. One 154 KB file that imports only the duplicate-name guard from `theme.mjs`: every part, the drawing, `portraitOps`, `toSvg`, `drawOn`, the registries, `definePart` and `tag`/`parts`. |
| `people.mjs` | who a person is. The generators (`characterFrom`, `identityFrom`), `dress`, families, the editorial costumes, expressions, `ANATOMY`, `buildOf`. Its tables are base's; each function reads them from the resolved theme it is handed, and from these when handed none. |
| `theme.mjs` | the theme layer, shared with limner-spatial: layering, `extends`, `deny` last, the duplicate-name guard, the generic checks. Imports nothing and knows no key of limner's. **This copy is the source**; see Themes below. |
| `casts/<name>.mjs` | one people: pools as tag queries (data, run when used), a `build`, archetypes, a signature merged over every member. |
| `parts/<name>.mjs` | drawable parts, each registered **by name** and **tagged** through one `definePart` call. `parts/pen.mjs` is not a pack: the drawing helpers the packs share. |
| `registry.mjs` | `CASTS`, `PACKS`, `CAST_MODULES`, and `COSTUMES`: the base theme's, the editorial ones and then every cast's `*_COSTUMES` export. A cast file declares its table and never writes a shared one; `dress` in `index.mjs` is the one that knows them all with no theme given. Importing it registers every part. |
| `stances.mjs` | named single-body stances. One body only — see below. |
| `schema.mjs` | the editor's spec: every parameter with the control that fits it, the presets, the hash codec. Not an entry: it is in `files`, so it ships and a path import finds it, but it is out of `exports`, so `limner/schema.mjs` is refused and its shape is not a promise. |
| `rng.mjs` | the seeded generators, copied verbatim from the host. Do not touch. |
| `index.mjs` | the published barrel, every name written out, plus limner's description of a theme's keys, `resolveTheme`, `limner(theme)` and the `person`/`archetype` sugar (the base binding's). |
| `primitives.mjs` | the second entry: drawing primitives a host may reuse for its own scenery. |
| `brand/` | the brand kit: `BRAND.md` (the rules) and the masters; the `-black`/`-white` copies are generated and checked by `test/brand.test.mjs` (`UPDATE_BRAND=1`), never edited. |

## Determinism is the contract

Everything here is reproducible from a seed, and three fixtures say so. **Never regenerate a golden to make a test
pass.** A moved golden means the drawing or a generator changed; find out why, and regenerate only when the change was
the point (`UPDATE_GOLDEN=1 node --test test/`, then read the diff and confirm only the faces you expected moved).

- `test/fixtures/cast-golden.json` — what the generators invent, for fixed seeds.
- `test/fixtures/portrait-ops-golden.json` — what the figure draws, for four portraits.
- `../test/fixtures/layout-golden.json` — the host's, but it pins every stance through `layoutOf`.

Two traps around this:

**`characterFrom(cast, s, …)` and `identityFrom(cast, s, …)` take a caller-owned state object, not a seed.** `s` holds
the generator's cursor and the call consumes draws from it. That is deliberate: a whole scene of people comes out of one
stream, which is what makes a crowd reproducible *together*. "Tidying" either into `(cast, seed, …)` changes every face
in every golden at once. `person()`/`archetype()` in `index.mjs` are the sugar for a caller with no stream; nothing
inside this package uses them.

**`rng.mjs` is a verbatim copy** of the host's `seed`/`rand` (mulberry32, state in an object) and `prng`/`pick` (an LCG).
`../test/limner-rng.test.mjs` compares the streams bit for bit across the boundary. Improving the arithmetic moves
every golden and the diff will tell you only that every face changed.

## A character is not an identity

- **A character** (`characterFrom`, `person`) is already drawable parameters. `renderPortrait(character)`.
- **An identity** (`identityFrom`, `archetype`) is `{ id, name, base, home }` — a person *plus the wardrobe they own* —
  and `dress(identity, styling)` turns it into parameters for one occasion.

Calling `dress` on a character throws on `home.costume`, which is the first mistake everyone makes, including whoever
writes the next sheet. A crowd is characters; a recurring cast is identities, which is what keeps one face recognisable
across outfits.

## A stance is one body

`stances.mjs` holds the head's tilt and lean, the turn off the torso, a dropped shoulder and the hands it puts up — the
keys `dress(idn, { pose })` already takes. It does **not** hold where a body is in a frame: `dx`, `dy`, `k`, and
reaching an arm around a neighbour are *blocking*, facts about a composition rather than a body, and they belong to
whatever is composing the shot. Two entries still carry a blocking field (`swaggerLean.dx`, `graveReach.dy`) because
they did before the split; they are the two to clean up if blocking ever becomes a table of its own.

Which stances a shot *spreads* across every figure rather than placing once was a `SPREAD_STANCES` list here and is
not any more, for the same reason: it says how a composition uses a stance, not how a body stands. The host keeps its
own list (strudel-bench has one in `web/visual/tableau.mjs`, beside `layoutOf`).

If you find yourself wanting a second figure in here, the answer is that the host calls limner twice and places the two
boxes.

## Parts are reached by tag, never by iterating a registry

`tag(kind, name, ...tags)` says what a part is (`everyday`, `era:80s`) and who may wear it (`only:undead`). Every
generator picks through `parts(kind, { any, all, not })`, and a part tagged `only:<x>` comes back only when the query
names `only:<x>`. A cast's `pools` are those queries, as data: `{ kind, any, all, not }`, a list of names, or a list
of both, and `poolOf(cast, key)` runs them when a generator reads the pool, so a part registered later is found. Never
call `parts()` for a pool when a cast's file loads. `poolOf` gives `undefined` for a pool the cast lacks, which the
generator tells from an empty one (`accessories`). A pool's order is the golden: a pick indexes it. **Sharing is a
tag; quarantine is a pool.** Ten casts share one wardrobe this way without a zombie's rot reaching an editorial face,
and `parts/fantasy.mjs` (tagged `era:fantasy`, no `only:`) is the proof — six casts reach it, and `humans` is dressed
out of it alone, with no pack of its own.

Iterating `REGISTRIES[kind]` or a `*_STYLES` list to pick a part breaks the quarantine silently. Don't.

**A pack registers each part through `definePart(kind, name, { draw, tags, ...side-table values })`**: the drawing, its
tags and its side tables (a hat's `crownY`, a neckline, a jacket's `edge`, the four hair tables) in one call, and a name
its kind already has throws. [THEMES.md](THEMES.md) has each kind's `draw` and keys; `parts/dwarf.mjs` is the worked
example. The order of the calls is the order `parts()` returns, so it decides who a seed invents: do not reorder them.
**A file under `parts/` never writes a registry, a registered part's properties, a side table or `PART_TAGS` itself, and
never calls `tag`** (reading them is fine): `test/packs.test.mjs` scans every file there and fails, naming file and line.
What rides on a drawing (`fit`, `lift`, `arms`, a top's `sleeve`) stays on the value given as `draw`.

**Anatomy is never a part.** A pack may only register things that are *worn* or *drawn on*. A nose is not a part, so a
dragonborn's muzzle is a portrait dial (`nose.muzzle`) that the cast pins, exactly as the elf ear is (`ears.pointed`).
`ANATOMY` is the published table — a stature relative to a human (`height`, human = 1) and the figure in **head
heights** (`totalHeight`, `shoulderWidth`, `torsoLength`, `armLength`, `legLength`, `handSize`, `footLength`), each a
range — and `buildOf(race)` solves it against this drawing's own human, which stands about 4.6 heads rather than the
canonical 7.5. The ranges are the slack: it walks one parameter across all of them at once and bisects on
`feetY`/`headBox` until the figure stands at the race's own stature, and the human row solves to all 1s. No cast writes
its own build. `buildOf(race, theme)` reads the row from a resolved theme's `anatomy` (always against base's human), and a
cast inside a theme names its row (`build: 'ratfolk'`), solved when a person is made.

## Coordinates

One sheet, in its own units; the host scales. The head is 204 tall, every chin lands on `CHIN_Y` (327.2) and every pair
of feet on `FEET_Y` (1078). `renderPortrait` is the bust (`viewBox="0 0 400 480"`), `renderFigure` the whole standing
body (`-90 -200 580 1284`, shifted so the feet land on the floor, wide enough for the broadest build). `eyeY(p)`, `mouthY(p)`, `feetY(p)` and `headBox(p)`
read where a given figure's features actually landed, which is what a host frames on — never assume the defaults.

## Ops, not SVG

`portraitOps(params)` is the one computation and returns a flat list of `{ k, … }` ops (`path`, `ellipse`, `rect`,
`line`, `clip`/`unclip`, `push`/`pop`, and `layer`/`unlayer` when `figure.opacity` is under 1: the figure faded as one
group, the hologram's). `toSvg` prints them; `drawOn` paints them.

Write a part's paths in absolute `M`/`L`/`C`/`Q`/`Z` only. `fit`, `mapXY` and the body's width read a path's numbers as
x,y pairs, so an arc (`A rx ry rot flags x y`) or a relative command is mangled under them: an arc became a long stray
line to the corner of the sheet. `tracePath` (the canvas side) does not draw arcs at all. A default figure is ~343 ops. Add a
new op kind and both renderers need the case, plus the `--sweep` sheet to look at.

## Two things that will bite a bundler

**Parts register by import side effect**, so `package.json` must **not** declare `sideEffects: false` — a bundler would
strip `import './parts/undead.mjs'` and the registries would come up empty, which shows up as a missing hat rather than
an error. It is deliberately absent; leave it absent.

**`index.mjs` names every export**, 112 of them, and `test/exports.test.mjs` pins the list, so exporting something from
`portrait.mjs` or `people.mjs` for another internal module does not publish it: tuning constants (`EAR_TURN`,
`HAT_PUFF_MAX`, `BEARD_PULL`) stay internal. Every exported name is a promise once this is on npm. A new public name
goes into both lists on purpose; a sheet or a host that needs one that is not there fails at import (in a worker,
silently), so search the importers before withdrawing one.

## Themes

[THEMES.md](THEMES.md) is the theme contract: the shape of a theme object and the nine rules the theme layer keeps. Its
opening says what is built (`resolveTheme`, `limner(theme)` with `check`, pools as queries with a people's `add` and
`deny`, a theme's own `parts`); a change builds to that file. A theme's parts are registered by `resolveTheme` and
marked in `THEME_PARTS` (`portrait.mjs`), so the plain `parts()` and every other theme's pools never return one: base's
goldens do not move when a test resolves a theme. It is not the editor's "theme", which is a cast's menus (`CAST_MENUS`, `CAST_NAMES` in
`schema.mjs`; the state key and the saved hashes still say `theme`).

**`limner/theme.mjs` is the source and `limner-spatial/theme.mjs` is a copy that is never edited.** Change the limner
file, run `node limner/scripts/sync-theme.mjs` (it copies the one over the other), and commit both;
`test/theme-sync.test.mjs` fails when the two differ by a byte. The script and the test read the two package folders
and nothing else, because both packages are to move to a repository of their own. `theme.mjs` must stay free of
imports and of anything about 2D (`test/theme.test.mjs` reads its source): what limner's keys are and how each merges
is the description in `index.mjs`, which reads the keys a people may have off the shipped casts.

## Verifying a change

Nobody can review a face from a description. Render it.

    npm test                                     # from here: the whole suite, both goldens
    node scripts/portrait.mjs "<hash|url|{json}>" # one face -> renders/portrait.svg
    node scripts/portrait.mjs <hash> --out x.png  # a png, through playwright-core's chromium (the newest headless shell under ms-playwright, found by `chromePath` in scripts/harden/sheet.mjs; CHROME overrides)
    node scripts/portrait.mjs <hash> --photo p.png --crop "95 105 210 220"
    node scripts/portrait.mjs <hash> --sweep "facialHair.density=0.2,0.6" --sweep "eyes.squint=0,.5"

A `--sweep` prints each cell's own hash, so the one that looks right is a link straight back into the editor. The
sheets, served by the parent repo's dev server, are the other half: `parts.html?pack=<name>` (one pack by kind, with tags), `casts.html?cast=<name>` (archetypes and a crowd of sixteen),
`faces.html` (everything), and `../limner.html` (the explorer: its **editor** tab is every parameter, its **poses** tab every stance on one body, and `#editor/<hash>` *is* the face).

`scripts/` and `test/` are not published (`files` excludes them), so they may use the parent's dev dependencies —
`scripts/portrait.mjs` reaches for `playwright-core` for the png path. The published library itself has **no
dependencies**, and that is worth keeping.

## The hardening loop

`scripts/harden.mjs` (`npm run harden -- next|crop|lint|record|todos|verify|close|merge|attempt|related|snap|stats` from the parent) is the loop that
finds faults nobody rendered: a sheet of cast × stance × expression cells (cell 1 always the same calibration face),
geometric lints in `scripts/harden/lint.mjs` ranking cells for eyes, a ledger `scripts/harden/todos.json` that merges
findings by category plus parts and ranks by severity × seen, `coverage.json` counting what has been rendered, and
`verify <id>` re-rendering an entry's evidence then-and-now, `related <id>` rendering other combinations that draw the same parts, one per cast (the regression check), `snap <id> before|after` rendering an entry's evidence from the current code into `sheets/fixes/`, the before taken once before any edit (`verify` then uses it as its then side), `attempt` counting repair tries (three parks an entry), `stats` the defects per sheet by severity with fresh cells told apart. The rubric is `scripts/harden/rubric.md`; the procedure is
the parent's `.claude/skills/limner-harden/SKILL.md`. A closed geometric fault leaves a lint and a test behind. The sheet
pngs (`scripts/harden/sheets/`, gitignored) are `verify`'s then side and live only in the checkout that rendered them; a fresh one shows the now side alone, and `next` numbers past the sheets `todos.json` names. Nothing
under `scripts/` ships.

## When the host's expectations matter

limner is consumed by a Strudel live-coding harness in the parent repo, which uses it from Node, from a browser page and
**inside a module Worker**. A worker cannot be handed an import map, so the host reaches limner by path through one shim
(`../web/visual/limner.mjs`) rather than by the bare specifier. Nothing here needs to care, except: do not add a bare
import of anything, and keep every internal import relative.
