# Themes

A theme says who the people of a project are: its kinds, its colours, its clothes and its chances. This file is the
whole contract of themes in limner-spatial. What is not shipped yet is at the end.

    import { limnerSpatial, personOf } from 'limner-spatial';
    const mine = limnerSpatial({
      name: 'myGame',
      people: { ratfolk: { build: { legs: [0.6, 0.7] }, head: { muzzle: [0.6, 1] }, ears: { size: [1.3, 1.6] }, skin: ['#8a7560'] } },
      odds: { glasses: 0.5 },
    });
    personOf(mine.folk(7, 'ratfolk'));

## The shape

A theme is a plain object. Only `name` is required.

| key | what it is | a later layer |
|---|---|---|
| `name` | a string, which the messages use | replaces |
| `extends` | a list of theme objects to build on | |
| `people` | the kinds, by name | adds a kind, or changes one key by key |
| `skin` | skin colours, for every kind without its own | replaces the list |
| `hairColors` | hair colours, likewise | replaces the list |
| `irises` | eye colours, likewise | replaces the list |
| `grays` | the hair colours that only come with years; may be empty | replaces the list |
| `gray` | the one colour hair, brows and beard fade to in `aged` | replaces |
| `looks` | `[main, under, trim, legs]`, four colours of clothing that go together | replaces the list |
| `everyday` | garments for a kind that names no `wear` | replaces the list |
| `heads` | cuts of hair for a free spirit (the chance `free`) whose kind names no `hairs` | replaces the list |
| `common` | `{ feminine, masculine }`, each `{ hair, not, wear }`: the cuts and garments common for the body, and the ones that are not; `not` may be empty | key by key, each list replaced |
| `hers` | what a feminine body has against a masculine one, as factors: `{ build: { hips: 1.05 } }`. Groups: `build`, `head`, `brows`, `nose`, `mouth`, `eyes`, `ears`. The other way round divides. A factor works on a setting the person already has written, and `folk` writes only the ones it draws: one for `ears.width`, say, changes only people whose kind names that range | key by key |
| `least`, `most` | where `asBody` stops, by setting name without its group: `{ hips: 34 }`. Without one, 0 and 99, so a setting that goes below 0 needs its `least` | key by key |
| `odds` | the generator's chances, by name | key by key |
| `ranges` | hard limits for everybody, by setting: `{ 'nose.length': [0.35, 2.5] }` (see Ranges) | key by key |
| `parts` | hair, beards, hats, props, pendants and outfits of its own, by kind and name: `{ hat: { crown: { solids } } }` (see Parts of its own) | name by name |

Every colour is written `#rrggbb`, and two are the same colour only if they are written the same. A list may hold a
name or a colour twice, which makes it twice as likely. No list may be empty but `grays` and `not`.

## Layers

`resolveTheme(theme)` lays one over the other, lowest first: base, each theme in `extends` in order, the theme itself.
An extended theme's own `extends` come before it. A theme reached twice is one layer, where it first stood. A theme
that reaches itself throws. Base is always underneath and is everything limner-spatial ships. The result is frozen and
has no `extends`; your own objects are not frozen or changed.

What a call is given (`kind`, `body`, `years`), and what you change on the settings after, comes on top of all of it.

## A kind

Every key is optional. What a kind leaves out is the ordinary human range.

| key | what it is |
|---|---|
| `about` | a sentence for people |
| `build`, `head`, `eyes`, `nose`, `ears`, `mouth` | ranges, `[min, max]`, for any number a person has in that group (`person.mjs` lists them), except `build.bust`, `head.lines`, `eyes.lash` and `ears.hoops`, which the body and the chances settle. `eyes.white` is a colour |
| `skin`, `hairColors`, `irises` | colours of its own, which win over the theme's |
| `hairs` | cuts of hair; those not common for the body are left out, except for a free spirit |
| `wear` | garments, likewise |
| `hats` | everybody of the kind wears one of these (`none` is one) |
| `beards` | the chance of a beard, 0 to 1; `human`'s when left out, which is 0.4 in base |
| `beard` | the range of its length |
| `brows` | how thick, one number |
| `lips`, `blush` | a colour; left out, worked out from the skin and the body |
| `ranges` | hard limits for this kind, which win over the theme's (see Ranges) |
| `deny` | names this kind is never given: `{ wear, hairs, hats, beards, glasses, props }`, each a list (see Denials) |

Under a name a lower layer has, a kind is changed key by key, and so are its six groups: `{ elf: { nose: { width: [1,
1.2] } } }` leaves the rest of the nose, and of the elf, as it was. Lists and ranges are replaced whole.

**A range is where somebody starts.** All of a person's `build` is placed in its ranges by one number, so width goes
together. Age, body and build then change it. A human strays from it in everything about the face (each face is made to
differ from the next), so `people.human.nose.width` moves the middle and is no hard limit; in any other kind the
measures the kind names do not stray.

**Some things belong to a kind by its name**, in code, and no theme can give them to another:

- `human`: the fuller variation of a face, strong or soft builds, patterns, neckwear, cut beards, bearings, and no gray
  hair before 38. A young human whose hair came out as one of `grays` gets another colour from the same list (the
  kind's `hairColors`, else the theme's), and keeps it when the list has nothing else.
- `orc`: its stance.
- `elf`, `goblin`, `ghoul`, `visitor`: never a boxy head.
- `orc`, `goblin`, `ghoul`, `visitor`: never glasses, lid paint or stubble, and no hat but their kind's.

A kind you add gets none of these. `skin` is only a colour: an added kind with a skin of its own can wear glasses.

A kind's name is not a number. If it is also the name of one of the written out `PEOPLE`, `params` takes the kind.

`everyday` is special in base: it stands for "whatever is common for the body" and is never picked from. Once a theme
gives its own, `human` and every kind that names no `wear` pick from that, as from a `wear` of their own: what is in
`common.<body>.not` is left out, except for a free spirit, and when nothing is left `common.<body>.wear` is used.

## Ranges

A kind's `nose: { length: [1, 1.2] }` is where somebody starts. `ranges` is where nobody may end up: a hard limit, keyed
by the setting's path as `schema.mjs` has it, `'nose.length': [min, max]`. It takes the place of the range in
`schema.mjs`, wider or narrower. For one path the order is: `people.<kind>.ranges`, then the theme's `ranges`, then the
schema's.

Any number of a person can be named, but not `pose.*`, `view.*` or `paint.*`, not `age` or `seed` (they are the
call's), and not `build.bust`, `head.lines`, `eyes.lash` or `ears.hoops`.

On a path a theme names, and only there:

- the cut that `aged` and the build make at the schema's range gives way to the theme's, so a wider range lets age and
  build carry somebody past the schema. Widening does not move where anybody starts: for long noses on everybody, give
  the kinds a `nose.length` as well. A human nose still stops short of the mouth;
- what the bound `folk`, `asBody` and `aged` return is inside the range;
- where `folk` writes no value and the default every person has lies outside, it writes the nearest end, so
  `personOf(folk(...))` is inside too. A default that is auto (a hat's own height, say) stays auto.

On a path no theme names nothing is cut that was not before.

A person's settings do not say their kind, so the bound `asBody(settings, body, kind)` and `aged(settings, years,
kind)` take it as a last argument. Left out, everybody's ranges hold: an elf aged without `'elf'` is brought inside
the theme's `ranges`, not the elf's own.

## Denials

`people.<kind>.deny` takes names away from what that kind can be given, whichever list they would have come from: the
kind's own, the theme's `heads`, `everyday` and `common`, a lower layer's, and the lists in code (the hats, glasses
and cut beards a chance brings). It is applied last, at the pick, and the lists of every layer are united, so nothing a
later layer adds gets past it.

| key | the setting | |
|---|---|---|
| `wear` | `outfit.style` | |
| `hairs` | `hair.style` | `none` may be denied: a bald head is a cut like any |
| `hats` | `hat.style` | |
| `beards` | `beard.style` | |
| `glasses` | `glasses.style` | |
| `props` | `prop.style` | `folk` gives nobody a prop, so today only `check` reads it |

`none` may not be denied in `hats`, `beards`, `glasses` or `props`: there it is the chance not coming. For always a
hat or a beard, use the kind's `hats` or `beards`, or the chance.

When everything is denied: no hat, no glasses, no beard. Hair and clothes go on to the next list (the kind's own, then
the theme's `heads` for a free spirit or what is common for the body, then what is common for the body), and when that
is empty too `folk` throws, naming the theme, the kind and the key: `people.gnome.deny.wear`.

## Parts of its own

`parts: { <kind>: { <name>: { solids, ... } } }`. The kind is one `definePart` takes (`hair`, `beard`, `hat`, `prop`,
`pendant`, `outfit`) and the entry is what `definePart` takes (README.md, "of your own"): a function called `solids`
and the flags of its kind, `white` or `hangs`, say.

    export default {
      name: 'myGame',
      parts: { hat: { crown: { solids: ({ hh, C, bone }) => ({ line: 10 * hh, parts: [ /* ... */ ] }) } } },
      people: { human: { hats: ['myGame/crown'] } },
    };

**Namespaces.** When a theme is resolved (`resolveTheme`, `limnerSpatial`), its parts are registered under its own
name: `myGame`'s `hat.crown` is the hat `'myGame/crown'`, listed in `HATS` from then on, worn by that name, and
nameable in the theme's own `hats`, `wear`, `hairs` and `deny`. Each layer's parts go under that layer's name: with
`extends: [fantasy]`, fantasy's are `fantasy/...`, so both may have a `crown`. In the resolved theme's `parts` a later
layer's entry stands where a lower one had the same kind and name; both stay registered.

Resolving the same theme again, or two themes that extend the same one, registers nothing twice. Registration is all or
nothing: a theme that throws, for whatever reason, has registered none of its parts. Parts are never taken away again.

**On workers.** A worker has its own copy of the package and knows a part only once it has imported the module that
holds it. So a theme that adds parts, itself or through `extends`, is given to `createBench({ theme })`, and to a
host's studio, as a module: the absolute URL (a string or a `URL`) of a module whose default export is the theme
object, as above. Every worker imports it and resolves it before its first cut, and the calling thread has it resolved
before it takes anybody apart. `loadTheme(url)` is that step alone, for a worker of your own.

    const bench = createBench({ theme: new URL('./my-theme.mjs', import.meta.url) });
    await bench.cut({ hat: { style: 'myGame/crown' } });

- A worker cannot be handed an import map: the theme module, and everything it imports, must import by path or URL,
  never by a bare name such as `'limner-spatial'`. It need not import limner-spatial at all: whoever loads it resolves
  it with their own copy.
- Import the module under one URL only. The same file under two (a query string, say) is two sets of part objects, and
  the second is refused as a name that is taken.
- A theme that is only data, with no `parts` anywhere in it, may be passed as the object. The workers are told nothing
  of it, since cutting takes a person's settings and no theme.
- The URL is code, which runs with the page's rights: take it from your own code, not from a visitor.

**A mesh cache.** A host that keeps meshes (this repository's studio keeps them in IndexedDB) must key a themed mesh by
the theme as well as the person: the studio adds the theme's name and a digest of the text of the theme's module and of
every module it statically imports, followed all the way down, so a changed helper cuts again. An import worked out at
run time (`import(name)`) and data a theme fetches are not seen: put what shapes a part in a module that is imported
statically. If a source cannot be read, the studio cuts without its cache.

## The check

`check(settings, kind)` on a bound instance says what a person's settings break in that theme, as a list of findings,
empty when nothing is wrong. It takes some settings or a whole person, changes nothing and cuts nothing.

- `{ check: 'range', path, value, min, max }`: a number outside its range (the theme's where it names one, else the
  schema's; `age` against the schema's). `seed` and auto values are skipped.
- `{ check: 'denied', path, name }`: a name the kind is denied. Without `kind` nothing is denied, and only the
  theme's `ranges` hold.
- `{ check: 'unknown', path, name }`: a garment, cut, hat, beard, glasses or prop nobody has defined.

`folk` breaks nothing a theme names. It can still leave a number a hair outside the schema where no theme names the
path (one base human's chin, for one), and `check` reports that: nobody is moved for it.

## Chances

Each is a number from 0 (never) to 1 (always). How what comes is then shared out (which pattern, which hat, which
age) is not a chance and not in a theme. Chances marked *human* are only ever drawn for that kind.

| name | base | what comes |
|---|---|---|
| `feminine` | 0.5 | a feminine body, when the call names none |
| `free` | 0.125 | a free spirit: hair and clothes without asking what is common for the body |
| `hat` | 0.16 | a hat, in a kind without `hats` |
| `glasses` | 0.18 | glasses |
| `boxy` | 0.55 | a boxy head; never on a feminine body |
| `lines` | 0.3 | lines on the forehead; the same |
| `lidPaint` | 0.4 | painted lids, on a feminine body |
| `hoopsFeminine`, `hoopsMasculine` | 0.35, 0.06 | earrings |
| `wave` | 0.5 | a wave in the hair |
| `stray`, `fringe`, `lock`, `curl` | 0.4, 0.4, 0.3, 0.2 | loose hairs, a fringe, one lock over the forehead, curls |
| `hollow`, `folds` | 0.3, 0.4 | hollow cheeks (a lean build has some without it), folds beside the nose |
| `hood`, `nosePoint` | 0.3, 0.35 | hooded eyes, a pointed nose |
| `cleft`, `underchin` | 0.12, 0.7 | *human*: a cleft chin; a second chin, on a heavy build |
| `almond`, `lashCurl` | 0.6, 0.6 | *human*: almond eyes, curled lashes |
| `thinCheeks`, `beardPoint` | 0.5, 0.3 | a beard thin on the cheeks, or pointed |
| `cutBeard` | 0.55 | *human*: a full beard cut to a goatee, a moustache, a curtain or sideburns |
| `frecklesPale`, `frecklesDark` | 0.13, 0.03 | freckles, on a pale skin and on any other |
| `ruddy`, `wart`, `scar` | 0.14, 0.05, 0.05 | red cheeks, a wart, a scar |
| `weather`, `weatherOld` | 0.05, 0.3 | weathered skin, up to 40 and after |
| `veinsOld` | 0.2 | veins, after 55 |
| `mottle`, `mottleOld` | 0.02, 0.2 | spots, up to 65 and after |
| `loose` | 0.3 | clothes cut loose |
| `pattern`, `neckwear` | 0.22, 0.1 | *human*: a patterned cloth; a scarf or a kerchief |
| `shoe` | 0.4 | shoes and not boots |
| `bentOld` | 0.6 | *human*: frail or hunched, after 66 |

A kind's beard is not here: it is the kind's `beards`.

## Bound to a theme

`limnerSpatial(theme)` resolves a theme once and returns `{ folk, asBody, aged, params, settle, check, crowdOf, kinds }`,
each as the plain export of that name but for this theme's people (`params` is the one in `schema.mjs`, `settle` the one
in `translate.mjs`, `crowdOf` the one in `crowds.mjs`, `kinds` is the theme's people, resolved: base's are `KINDS`).
`check` has no plain export. The bound `settle(entry)` keeps what the words about the whole of somebody come to
(`plain`) inside the theme's `ranges`; what a phrase asks for by name is not changed, and `check` says if it is outside. A crowd is editor states,
`{ who, seed, ov }`, which say nothing of a theme: make people of them with the bound `params`. Cutting, posing and drawing take a person's settings and need no theme.

With no theme it is what the plain exports are: those are bound to base. There is no current theme to switch, so two
can be used on one page.

**Determinism.** The same theme, seed, kind, body and years always give the same person. A theme that adds a kind or
changes one moves nobody of another kind, except that `people.human.beards` is also the chance of every kind that names no
`beards`. A kind's place among the kinds is part of its seed, so adding one before
yours, in `extends` too, recasts yours. A list of another length, or a range or a chance that was not there, recasts
whoever it is about.

## What throws

`resolveTheme` and `limnerSpatial` throw on a theme without a `name`, an unknown key at any depth, a range that is not
two numbers in order, a `ranges` path that may not be named, a `deny` key there is not, `none` denied where it may not
be, a colour that is not `#rrggbb`, a look that is not four colours, an empty list, a chance outside
0 to 1, a factor in `hers` that is not above 0, a kind of part there is not (`parts.shoe`), a part without a function
called `solids`, and a part whose name another part object already has (two themes of one name, or one module loaded
under two URLs). The message names the theme and the key:
`theme "myGame": people.elf.nose.widht is not a key a theme has there`. `createBench` throws when it is given a theme
object that adds parts (pass the module's URL) or a URL that is not absolute; a module that cannot be loaded, has no
default export or holds a bad theme makes `cut` reject, naming the URL. `folk` throws on a kind the theme does not have, and so do `asBody`, `aged` and `check` given one; `folk` also throws
when `deny` leaves a kind no hair or no clothes.

## Not shipped yet

- Names added to a list (`add`). The names in `hairs`, `wear`, `hats`, `heads`, `everyday`, `common` and `deny` are not
  checked when a theme is resolved: `check` finds an unknown one on a person.
- Crowds of a theme's own, and the editor and its links (a `?theme=` there, a `--theme` for the scripts).

These keys (`add`, `crowds`) throw as unknown today and are not silently ignored. `anatomy` and `costumes` are not keys here and will not
be: a kind's anatomy is its `build`.
