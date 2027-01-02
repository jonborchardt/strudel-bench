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

`limnerSpatial(theme)` resolves a theme once and returns `{ folk, asBody, aged, params, crowdOf, kinds }`, each as the
plain export of that name but for this theme's people (`params` is the one in `schema.mjs`, `crowdOf` the one in
`crowds.mjs`, `kinds` is the theme's people, resolved: base's are `KINDS`). A crowd is editor states,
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
two numbers in order, a colour that is not `#rrggbb`, a look that is not four colours, an empty list, a chance outside
0 to 1 and a factor in `hers` that is not above 0. The message names the theme and the key:
`theme "myGame": people.elf.nose.widht is not a key a theme has there`. `folk` throws on a kind the theme does not have.

## Not shipped yet

- Hard limits for everybody (`ranges`), names taken out of or added to a list (`deny`, `add`), and a check of a finished
  person against the theme. Until then the names in `hairs`, `wear`, `hats`, `heads`, `everyday` and `common` are not
  checked either.
- Hats, props, pendants and outfits in a theme (`parts`). Until then `definePart` adds them, and a theme may name them.
- Crowds of a theme's own, and the editor and its links.

These keys throw as unknown today and are not silently ignored. `anatomy` and `costumes` are not keys here and will not
be: a kind's anatomy is its `build`.
