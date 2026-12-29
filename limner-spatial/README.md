# limner-spatial

People sculpted in 3D from plain settings. A person is an object (`person.mjs` lists every setting); out come meshes on a jointed skeleton, with expressions, poses, a walk on planted feet, and a WebGL2 renderer.

    import { personOf, sculpt, restOf, poseOf, FACES, createRenderer } from 'limner-spatial';
    const R = createRenderer(canvas), body = R.load(sculpt(personOf({ skin: '#7f9a5a', ears: { point: 1 } }), 2)); // 2 = quick and rough
    const bones = new Float32Array(poseOf(body.rig, { ...restOf(body.person), ...FACES.angry }));
    R.draw({ set: 'curtain', people: [{ body, bones }], cam: { eye: [0, 110, 600], at: [0, 100, 0], fov: 0.4 }, width: 1280, height: 720 });

Units are centimetres, y up, the face along z. Sets: curtain, studio, void, void-red, void-gold, void-white.

- **Cut apart.** `partsOf(person, 'head' | 'hat' | 'body' | 'prop')` lists one share of the solids, `meshPart` + `packMesh` cut each, so a host with workers can split the work and let several people share a body. A `draw` entry's `dress: [{ parts, tint }]` then says what is worn: `tint(name)` gives a part its colour (`[r, g, b, metal?]`) or null to leave it off.
- **Hands.** `reach: [left, right]` in a pose sends a hand somewhere: `{ at: [x, y, z] }` in the room, or `{ on: 'chest', at }` on the body itself.
- **Faces.** `face: faceOf(pose)` in a `draw` entry bends the face: `jaw`, `pucker` (below 0 draws the lips wide), `press`, `upper` (the upper lip), `smile`, `skew` (one corner over the other: with `upper`, a sneer), `brow`, `browTilt`. Without it the face is as sculpted.
- **Paint.** `paint` is a sum of `PAINTS` (contour, liner, clown, plaster, ...), `marks` draws ink on bare skin.
- **Under a slider.** `createBench()` cuts on module workers, big parts in layers: `await bench.cut(person, null, 5)` is ready in about a fifth of a second, `1.4` in a second or two. `sharesOf(person)` says which of head, body and prop changed; when only a colour did, `repaint` is enough.
- **From words.** `TRANSLATE.md` says how to turn a written description into settings: an entry is the text, the settings each phrase asks for, what the settings only come near, what no setting can say, and claims to check. `settle(entry)` (`translate.mjs`) makes it a person, with words about the whole of somebody (`age`, `frame`, `muscle`, `fat`) settled first; `faults(entry)` says what is wrong with one. `verify(entry)` measures the figure against its claims, and `node scripts/verify.mjs answer.json --draw out/` does both and draws it. `node scripts/settings.mjs` prints every setting as a translator needs it.
- **The described people.** `described.mjs` (version 1) and `described-v2.mjs` (version 2) are the same sixteen texts translated twice, `ordinary.mjs` sixteen invented people. All are data over the schema and none is to be tuned by hand: version 1 is pinned by a test, the others are kept as they were answered, failing claims included. `benchmark/<version>/` holds pictures of a version as it was (`node scripts/freeze.mjs <version>`), since the sculptor goes on changing.
- **Bodies.** `body` is `feminine` or `masculine`. It is not sculpted from: `folk(seed, kind, body)` and `asBody(settings, body)` shape the plain numbers for it (build, face, brows, lips, `build.bust`), and `folk` picks hair and clothes that are common for it, except for one person in eight, who wears what they like. Anything can be set by hand after. Every garment is cut round `build.bust`; with one, `bare` and `hides` come with a tank top.
- **Age and build.** `aged(settings, years)` is the same person at 3 to 95: height and proportions for the young; folds, bags, loose skin, thin gray hair and a stoop for the old; 30 changes nothing. `shaped(settings, { frame, muscle, fat })`, each -1 to 1, is the same person built otherwise. Both return plain settings.
- **Uneven, missing, marked.** `uneven` sets the two halves of a face apart, `limbs` leaves an arm, a hand or a leg off or puts a hook or a peg there, `mark` is what a skin has been through (scar, wart, freckles, weather, veins), `teeth` and `hands` have settings of their own, and `prop` puts something in a hand that goes to hold it.
- **Measuring.** `measure(person)` (`limner-spatial/measure.mjs`) reads the finished solids, not the settings: heights and widths in centimetres, faces, and the names of the parts worn.
- **People and stances.** `folk(seed, kind, body, years)` gives the settings of a person of one of the `KINDS` (no body or no years: the seed picks); `stanceOf(name, rig, build)` a way to stand; `idle(pose, t)` life. `wornBy(person)` colours a cut from its own `outfit`.
- **The site.** `limner-spatial.html` at the repository's root is the manual: every setting on a live slider, a gallery of each kind of thing, and a reference written from `schema.mjs`. A new setting gets a line there.
- `node scripts/sheet.mjs body face faces --who warlord --coarse 2`: the people as PNGs to judge (CHROME names the browser). Sculpting runs on worker threads and is kept in `out/` until the settings or the sculptor change.
- `node --test "test/*.test.mjs"`

`head.mjs`, `hair.mjs`, `body.mjs`, `wear.mjs` and `props.mjs` hold the solids, `sculpt.mjs` cuts them into triangles, `rig.mjs` says where the joints are, `pose.mjs` turns numbers into matrices, `gl.mjs` draws. A new hair, hat or outfit is one more branch that lists parts.
