// resolveTheme and limner(theme): THEMES.md's layering on limner's own keys, and the API bound to a resolved theme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as plain from '../index.mjs';
import { readdirSync, readFileSync } from 'node:fs';
import { limner, resolveTheme, CASTS, CAST_MODULES, COSTUMES, COSTUME_FAMILIES, ANATOMY, FAMILIES, EXPRESSIONS, WARDROBE, buildOf, person, archetype, dress, portraitOps, parts } from '../index.mjs';

const SEEDS = [1, 2, 3, 7, 19, 42];
const ratfolk = { ...CASTS.dwarves, name: 'ratfolk', clothes: ['#123456'] };

test('a resolved theme is frozen, and its people are base\'s own casts', () => {
  const t = resolveTheme({ name: 't' });
  assert.equal(t.name, 't');
  assert.ok(Object.isFrozen(t) && Object.isFrozen(t.people) && Object.isFrozen(t.costumes) && Object.isFrozen(t.anatomy));
  assert.deepEqual(Object.keys(t.people), Object.keys(CASTS));
  for (const name of Object.keys(CASTS)) assert.equal(t.people[name], CASTS[name], `${name} is the cast itself`);
  assert.ok(!Object.isFrozen(CASTS) && !Object.isFrozen(CASTS.dwarves) && !Object.isFrozen(COSTUMES), 'what limner ships is carried, not frozen');
  assert.deepEqual(Object.keys(t.costumes), Object.keys(COSTUMES));
  assert.equal(resolveTheme().name, 'base');
});

test('extends: each in order, then the theme, key by key', () => {
  const a = { name: 'a', ranges: { 'nose.width': [1, 2], 'nose.length': [1, 2] }, people: { dwarves: { contrast: 1, asym: 1 }, ratfolk } };
  const b = { name: 'b', ranges: { 'nose.width': [3, 4] }, people: { dwarves: { contrast: 2 } } };
  const t = resolveTheme({ name: 't', extends: [a, b], ranges: { 'nose.length': [5, 6] }, people: { dwarves: { ranges: { 'ears.size': [0, 1] } } } });
  assert.deepEqual(t.ranges, { ...resolveTheme().ranges, 'nose.width': [3, 4], 'nose.length': [5, 6] }, 'b over a, the theme over both');
  assert.deepEqual([t.people.dwarves.contrast, t.people.dwarves.asym, t.people.dwarves.ranges], [2, 1, { 'ears.size': [0, 1] }]);
  assert.equal(t.people.dwarves.pools, CASTS.dwarves.pools, 'what no layer names is base\'s');
  assert.equal(t.people.ratfolk, ratfolk);
  assert.ok(Object.isFrozen(t.people.dwarves) && Object.isFrozen(t.ranges) && !Object.isFrozen(CASTS.dwarves));
  assert.equal(resolveTheme({ name: 't', extends: [b, a] }).people.dwarves.contrast, 1, 'the order of extends decides');
  const deep = resolveTheme({ name: 't', extends: [{ name: 'mid', extends: [a], people: { dwarves: { asym: 3 } } }] });
  assert.deepEqual([deep.people.dwarves.contrast, deep.people.dwarves.asym], [1, 3], 'an extended theme\'s own extends come first');
  const twice = resolveTheme({ name: 't', extends: [{ name: 'x', extends: [a] }, { name: 'y', extends: [a] }], people: { dwarves: { add: { tops: ['q'] } } } });
  assert.deepEqual(twice.people.dwarves.add.tops, ['q']);
});

test('deny is by kind, add by pool key, and a denied name never survives in add, whichever layer comes first', () => {
  const adds = { name: 'adds', people: { dwarves: { add: { tops: ['x', 'y'], beards: ['z'] } } } }, denies = { name: 'denies', people: { dwarves: { deny: { top: ['x'], hat: ['leatherCap'], facialHair: ['z'] } } } };
  for (const ext of [[adds, denies], [denies, adds]]) {
    const d = resolveTheme({ name: 't', extends: ext }).people.dwarves;
    assert.deepEqual(d.add, { tops: ['y'], beards: [] });
    assert.deepEqual(d.deny, { top: ['x'], hat: ['leatherCap'], facialHair: ['z'] }, 'the denial is carried, a kind with no pool (hat) included');
  }
});

test('an unknown key or a malformed value throws, naming the theme and the key', () => {
  const bad = (theme, re) => assert.throws(() => resolveTheme({ name: 'mine', ...theme }), re);
  bad({ colour: 'red' }, /theme "mine": colour /);
  bad({ extends: { name: 'a' } }, /theme "mine": extends must be a list/);
  bad({ extends: ['fantasy'] }, /theme "mine": extends must be a list/);
  const loop = { name: 'loop' }; loop.extends = [{ name: 'mid', extends: [loop] }];
  assert.throws(() => resolveTheme(loop), /theme "loop": extends reaches the theme itself/);
  assert.throws(() => resolveTheme({ name: 'mine', extends: [{ name: 'below', odds: { beard: 'often' } }] }), /theme "below": odds\.beard must be a number/, 'the theme that holds the fault is the one named');
  for (const r of [[60, 14], ['a', 'b'], [1], 5, [1, 2, 3]]) { bad({ ranges: { 'nose.width': r } }, /theme "mine": ranges\.nose\.width must be \[min, max\]/); bad({ people: { dwarves: { ranges: { 'nose.width': r } } } }, /theme "mine": people\.dwarves\.ranges\.nose\.width must be \[min, max\]/); }
  bad({ odds: { beard: '0.6' } }, /theme "mine": odds\.beard must be a number/);
  for (const k of ['people', 'parts', 'costumes', 'anatomy', 'ranges', 'odds']) bad({ [k]: [] }, new RegExp(`theme "mine": ${k} must be a plain object`));
  bad({ people: { dwarves: 'short' } }, /theme "mine": people\.dwarves must be a plain object/);
  bad({ people: { dwarves: { beardy: true } } }, /theme "mine": people\.dwarves\.beardy /);
  bad({ people: { dwarves: { deny: ['leatherCap'] } } }, /theme "mine": people\.dwarves\.deny must be a plain object/);
  bad({ people: { dwarves: { deny: { hat: 'leatherCap' } } } }, /theme "mine": people\.dwarves\.deny\.hat must be a list of names/);
  bad({ people: { dwarves: { add: { tops: [1] } } } }, /theme "mine": people\.dwarves\.add\.tops must be a list of names/);
  bad({ people: { dwarves: { deny: { tops: ['x'] } } } }, /theme "mine": people\.dwarves\.deny\.tops is not a kind of part/);
  bad({ people: { dwarves: { add: { top: ['x'] } } } }, /theme "mine": people\.dwarves\.add\.top is not a pool key/);
  for (const k of ['families', 'pools', 'archetypes', 'archetypeNames']) bad({ people: { ratfolk: { ...ratfolk, [k]: undefined } } }, new RegExp(`theme "mine": people\\.ratfolk is new and has no "${k}"`));
  // a people's pools are replaced whole, so a partial or malformed one stops here and not inside a generator
  const { hair, ...noHair } = CASTS.dwarves.pools;
  bad({ people: { dwarves: { pools: noHair } } }, /theme "mine": people\.dwarves\.pools has no "hair"/);
  bad({ people: { dwarves: { pools: { ...CASTS.dwarves.pools, tops: 'tunic' } } } }, /theme "mine": people\.dwarves\.pools has a "tops" that is not a query/);
  bad({ people: { dwarves: { pools: { ...CASTS.dwarves.pools, tops: { kind: 'shirt', any: ['everyday'] } } } } }, /pools has a "tops" that is not a query/);
  bad({ people: { dwarves: { pools: { ...CASTS.dwarves.pools, shoes: [] } } } }, /pools has "shoes", which is not a pool key/);
  assert.throws(() => resolveTheme({ ranges: {} }), /name must be a string/);
  assert.throws(() => resolveTheme('fantasy'), /must be a plain object/);
});

test('limner(theme) is exactly person, archetype, dress, portraitOps, casts, parts, check, and a people a theme adds is its alone', () => {
  const mine = limner({ name: 'mine', people: { ratfolk } });
  assert.deepEqual(Object.keys(mine).sort(), ['archetype', 'casts', 'check', 'dress', 'parts', 'person', 'portraitOps']);
  assert.ok(!('default' in plain), 'no default export');
  const rat = mine.person({ cast: 'ratfolk', seed: 5 });
  assert.equal(rat.top.color, '#123456', 'drawn from the new cast: its one colour of cloth');
  assert.ok(mine.casts.ratfolk === ratfolk && !('ratfolk' in CASTS) && !('ratfolk' in limner().casts));
  assert.deepEqual(person({ cast: 'ratfolk', seed: 5 }), person({ cast: 'editorial', seed: 5 }), 'the plain person does not know the name: the editorial cast, as for any unknown one');
  assert.notDeepEqual(rat, person({ cast: 'ratfolk', seed: 5 }));
  assert.equal(mine.archetype({ cast: 'ratfolk', seed: 2 }).name, ratfolk.archetypeNames[0]);
});

test('the base binding is the plain exports', () => {
  const base = limner();
  assert.deepEqual(Object.keys(base.casts), Object.keys(CASTS));
  for (const cast of Object.keys(CASTS)) for (const seed of SEEDS) {
    const p = person({ cast, seed, role: 'climax', energy: 0.8 }), a = archetype({ cast, seed, name: CASTS[cast].archetypeNames[seed % CASTS[cast].archetypeNames.length], id: seed });
    assert.deepEqual(base.person({ cast, seed, role: 'climax', energy: 0.8 }), p, `${cast} ${seed}: person`);
    assert.deepEqual(base.archetype({ cast, seed, name: a.name, id: seed }), a, `${cast} ${seed}: archetype`);
    if (seed > 2) continue; // the drawing is the slow half
    assert.deepEqual(base.dress(a, { expression: 'grin' }), dress(a, { expression: 'grin' }));
    assert.deepEqual(base.portraitOps(p), portraitOps(p));
    assert.deepEqual(base.portraitOps(base.dress(a)), portraitOps(dress(a)));
  }
  for (const [kind, q] of [['top', { all: ['everyday'] }], ['hat', { any: ['only:dwarf'] }], ['hair', { any: ['era:80s', 'everyday'], not: ['overEars'] }], ['jacket', undefined]]) assert.deepEqual(base.parts(kind, q), parts(kind, q));
});

test('two bound instances used alternately give the people each gives alone', () => {
  const themeA = { name: 'a', people: { ratfolk } }, themeB = { name: 'b', people: { dwarves: { skins: ['#010203'], add: { tops: ['x'] } }, elves: { ...CASTS.orcs, name: 'elves' } } };
  const calls = SEEDS.flatMap((seed) => ['ratfolk', 'dwarves', 'elves', 'editorial'].map((cast) => ({ cast, seed })));
  const alone = (theme) => { const L = limner(theme); return calls.map((c) => [L.person(c), L.archetype(c)]); };
  const aAlone = alone(themeA), bAlone = alone(themeB);
  const A = limner(themeA), B = limner(themeB), a = [], b = [];
  for (const c of calls) { a.push([A.person(c)]); b.push([B.person(c), B.archetype(c)]); a.at(-1).push(A.archetype(c)); }
  assert.deepEqual(a, aAlone); assert.deepEqual(b, bAlone);
  assert.equal(b[1][0].skin, '#010203', 'b\'s dwarves wear b\'s skin');
  assert.notDeepEqual(a[1], b[1], 'and the two themes do differ');
});

// --- the five tables: costumes, anatomy, families, expressions and wardrobe come from the resolved theme ---
const clean = (ops) => ops.length > 0 && !JSON.stringify(ops).includes('NaN') && !JSON.stringify(ops).includes('null,null');
const RAT_ROW = { height: 0.7, totalHeight: [5, 6.2], shoulderWidth: [1.9, 2.4], torsoLength: [2, 2.5], armLength: [2.2, 2.9], legLength: [2.2, 3], handSize: [0.7, 0.85], footLength: [1, 1.2] };
const STILT_ROW = { ...ANATOMY.human, height: 0.7, legLength: [1, 1.1], torsoLength: [1, 1.1] }; // seven heads tall on legs of one: it cannot stand at its own height
const RAT_FACE = { faces: ['narrow'], brows: ['thin'], eyes: ['round'], noses: ['long'], noseW: [14, 16], noseL: [44, 48], mouthW: [30, 34], full: [0.1, 0.2], mouths: ['thin'] };
const ratRags = (v) => ({ top: { style: 'tunic', color: v ? '#221100' : '#332211' }, jacket: { style: 'none' } });
// a whole people of its own (not spread from a shipped cast, so it carries no limits), built by the name of a row
const ratCast = {
  name: 'ratfolk', families: { ratFace: RAT_FACE }, pools: CASTS.editorial.pools,
  archetypes: { sneak: { family: 'ratFace', hair: 'buzz', costume: 'ratRags' } }, archetypeNames: ['sneak'],
  costumes: ['ratRags'], build: 'ratfolk', contrast: 1.2, asym: 1,
};
const ratTheme = { name: 'rats', costumes: { ratRags }, families: { ratFace: RAT_FACE }, anatomy: { ratfolk: RAT_ROW }, people: { ratfolk: ratCast } };
const ratFaced = (p) => p.eyes.style === 'round' && p.eyes.browStyle === 'thin' && p.nose.style === 'long'
  && p.mouth.style === 'thin' && p.nose.length >= 44 && p.nose.length <= 48;

test('a theme adds a costume, a family and an anatomy row, and a person is generated and drawn from them', () => {
  const T = resolveTheme(ratTheme), L = limner(ratTheme), solved = buildOf('ratfolk', T);
  assert.ok(solved.legs < 0.7 && solved.head < 1, `the row is solved: ${JSON.stringify(solved)}`);
  assert.ok(!('ratfolk' in ANATOMY) && !('ratRags' in COSTUMES) && !('ratFace' in FAMILIES), 'and base has none of it');
  for (const seed of SEEDS) {
    const p = L.person({ cast: 'ratfolk', seed }), a = L.archetype({ cast: 'ratfolk', seed }), d = L.dress(a);
    assert.deepEqual(p.build, solved, `${seed}: a random one stands on the row`);
    assert.ok(ratFaced(p), `${seed}: a random one has the new family's face`);
    assert.deepEqual(a.base.build, solved);
    assert.ok(ratFaced(a.base), `${seed}: the archetype too`);
    assert.deepEqual(d.build, solved, 'dressed, the same build');
    assert.deepEqual(d.pants, a.base.pants, 'the costume names no pants: the person keeps their own');
    assert.deepEqual([d.top.style, d.top.color, a.home.costume], ['tunic', '#332211', 'ratRags'], 'in the new costume, not plainTee');
    assert.equal(L.dress(a, { variant: 1 }).top.color, '#221100');
    assert.ok(clean(L.portraitOps(p)) && clean(L.portraitOps(d)), `${seed}: both draw`);
    assert.equal(dress(a).top.color, '#6e7278', 'the plain dress does not know the costume: plainTee');
  }
});

test('buildOf takes the theme\'s row, names one that is missing or cannot stand, and a cast on such a row yields nobody', () => {
  const people = { stilts: { ...ratCast, name: 'stilts', build: 'stilt' }, lost: { ...ratCast, name: 'lost', build: 'nowhere' } };
  const T = resolveTheme({ name: 't', anatomy: { ratfolk: RAT_ROW, stilt: STILT_ROW }, people, families: { ratFace: RAT_FACE } });
  assert.deepEqual(buildOf('dwarf', T), buildOf('dwarf'), 'a base row through a theme is the base row');
  assert.throws(() => buildOf('stilt', T), /buildOf\(stilt\): the table does not reach its own height/);
  assert.throws(() => buildOf('nowhere', T), /buildOf\(nowhere\): no such anatomy row in theme "t"$/);
  assert.throws(() => buildOf('ratfolk'), /buildOf\(ratfolk\): no such anatomy row in theme "base"$/, 'base has no such row');
  const L = limner({ name: 't', anatomy: { stilt: STILT_ROW }, families: { ratFace: RAT_FACE }, people });
  for (const make of [L.person, L.archetype]) {
    assert.throws(() => make({ cast: 'stilts' }), /buildOf\(stilt\)/);
    assert.throws(() => make({ cast: 'lost' }), /buildOf\(nowhere\): no such anatomy row in theme "t", which the cast "lost" names as its build/);
  }
  const overridden = resolveTheme({ name: 't', anatomy: { dwarf: RAT_ROW } });
  assert.deepEqual(overridden.people.dwarves.build, CASTS.dwarves.build, 'a shipped cast keeps its solved numbers when its row is overridden');
});

test('a shipped people given a row by name: its limits still clamp the build, and stating limits that admit the row gives the row', () => {
  const anatomy = { ratfolk: RAT_ROW }, solved = buildOf('ratfolk', resolveTheme({ name: 't', anatomy }));
  // limits replace the people's whole map: no build band left
  const free = limner({ name: 'free', anatomy, people: { orcs: { build: 'ratfolk', limits: { 'ears.pointed': [0.2, 0.6] } } } });
  const held = limner({ name: 'held', anatomy, people: { orcs: { build: 'ratfolk' } } });
  const band = CASTS.orcs.limits;
  assert.ok(solved.legs < band['build.legs'][0] && solved.shoulders < band['build.shoulders'][0], 'the row is outside the orcs\' shipped band');
  const clamped = { ...solved, legs: band['build.legs'][0], shoulders: band['build.shoulders'][0], trunk: band['build.trunk'][0] };
  for (const seed of SEEDS) {
    assert.deepEqual(free.person({ cast: 'orcs', seed }).build, solved);
    assert.deepEqual(free.archetype({ cast: 'orcs', seed }).base.build, solved);
    assert.deepEqual(held.person({ cast: 'orcs', seed }).build, clamped, 'the shipped band clamps the row');
    assert.deepEqual(held.archetype({ cast: 'orcs', seed }).base.build, clamped, 'the shipped band clamps the row');
    assert.deepEqual(person({ cast: 'orcs', seed }).build, CASTS.orcs.build);
  }
});

test('an expression and a wardrobe given by a theme are obeyed', () => {
  const expressions = {
    gawp: { eyes: { openness: 1.2, browLift: 6 }, mouth: { smile: 0.5, open: 0.3 } },
    deadpan: { eyes: { openness: 1 }, mouth: { smile: 0.2 } },
  };
  const L = limner({ name: 't', expressions, wardrobe: { none: ['cowboy'] } });
  const a = archetype({ cast: 'editorial', seed: 3, name: 'plainContrast' });
  const g = L.dress(a, { expression: 'gawp' });
  assert.deepEqual([g.mouth.smile, g.mouth.open, g.eyes.browLift - a.base.eyes.browLift], [0.5, 0.3, 6]);
  assert.equal(L.dress(a).mouth.smile, 0.2, 'a replaced deadpan is the default face');
  assert.equal(L.dress(a, { expression: 'grin' }).mouth.smile, dress(a, { expression: 'grin' }).mouth.smile, 'what the theme leaves is base\'s');
  assert.equal(dress(a, { expression: 'gawp' }).mouth.smile, -0.05, 'the plain dress does not know it: deadpan');
  for (const seed of SEEDS) {
    for (const cast of ['editorial', 'undead']) {
      assert.equal(L.person({ cast, seed }).hat.style, 'cowboy', `${cast}: wears the theme's hats`);
      assert.notEqual(person({ cast, seed }).hat.style, 'cowboy');
    }
    const climax = { cast: 'editorial', seed, role: 'climax' };
    assert.deepEqual(L.person(climax), person(climax), 'a role the theme leaves is base\'s');
    assert.deepEqual(L.person({ cast: 'dwarves', seed }), person({ cast: 'dwarves', seed }), 'a cast\'s own wardrobe wins');
  }
});

test('an overridden costume or family reaches the shipped casts through the bound instance only, and two instances do not leak', () => {
  const grab = () => SEEDS.map((seed) => [
    person({ cast: 'dwarves', seed }), person({ cast: 'punks', seed }),
    dress(archetype({ cast: 'editorial', seed, name: 'plainContrast' })),
    dress(archetype({ cast: 'dwarves', seed }), { costume: 'noSuchCostume' }),
  ]);
  const before = grab();
  const tee = (color) => () => ({ top: { style: 'crewTshirt', color }, jacket: { style: 'none' } });
  const studded = () => ({ top: { style: 'rippedBandTee', color: '#abcdef' }, jacket: { style: 'none' }, pants: { style: 'trousers', color: '#abcdef' } });
  const themeA = { name: 'a', costumes: { plainTee: tee('#aa0000'), studded }, families: { heavyBrow: RAT_FACE } };
  const themeB = { name: 'b', costumes: { plainTee: tee('#0000bb') } };
  const A = limner(themeA), B = limner(themeB);
  const plainC = (L, seed) => L.dress(L.archetype({ cast: 'editorial', seed, name: 'plainContrast' })).top.color;
  let rats = 0, studs = 0;
  for (const seed of [...SEEDS, 5, 10, 12, 20]) {
    assert.equal(plainC(A, seed), '#aa0000');
    assert.equal(plainC(B, seed), '#0000bb');
    assert.equal(plainC(A, seed), '#aa0000', 'alternately: each its own');
    assert.equal(A.dress(A.archetype({ cast: 'dwarves', seed }), { costume: 'noSuchCostume' }).top.color, '#aa0000', 'the fallback is the theme\'s plainTee');
    const d = A.person({ cast: 'dwarves', seed }), dB = B.person({ cast: 'dwarves', seed }), plainD = person({ cast: 'dwarves', seed });
    assert.deepEqual(dB, plainD, 'b did not touch the families');
    if (ratFaced(d)) { rats++; assert.ok(!ratFaced(plainD)); }
    else assert.deepEqual(d, plainD, 'a dwarf of another family is who they were');
    const k = A.person({ cast: 'punks', seed }), plainK = person({ cast: 'punks', seed });
    if (k.top.color === '#abcdef') {
      studs++;
      assert.equal(plainK.jacket.style, 'studdedLeather', 'it was the studded outfit');
      assert.equal(k.jacket.style, 'none');
    } else assert.deepEqual(k.top, plainK.top);
    assert.deepEqual(B.person({ cast: 'punks', seed }), plainK);
  }
  assert.ok(rats > 0, 'heavyBrow, replaced, reached some dwarves');
  assert.ok(studs > 0, 'studded, replaced, reached some generated punks');
  assert.deepEqual(grab(), before, 'the plain exports give what they gave before');
});

test('a replaced costume that leaves garments out: a generated punk keeps the ones they had, and draws', () => {
  // top only: no jacket, no pants (shipped costumes leave garments out too)
  const L = limner({ name: 'a', costumes: { studded: () => ({ top: { style: 'crewTshirt', color: '#abcdef' } }) } });
  const whole = limner({ name: 'w', costumes: { studded: () => ({ top: { style: 'crewTshirt', color: '#abcdef' }, jacket: { style: 'none' }, pants: { style: 'trousers', color: '#123456' } }) } });
  let studs = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const k = L.person({ cast: 'punks', seed }), plainK = person({ cast: 'punks', seed });
    if (k.top.color !== '#abcdef') { assert.deepEqual(k, plainK, `${seed}: another outfit is untouched`); continue; }
    studs++;
    const w = whole.person({ cast: 'punks', seed });
    assert.ok(k.jacket?.style && k.pants?.style, `${seed}: a jacket and pants are still there`);
    assert.notDeepEqual([k.jacket, k.pants], [w.jacket, w.pants], `${seed}: and they are not the costume's, which gave none`);
    assert.ok(clean(L.portraitOps(k)), `${seed}: draws`);
    const a = L.archetype({ cast: 'punks', seed, name: 'spikes' }), d = L.dress(a); // an archetype in the replaced costume
    assert.equal(d.top.color, '#abcdef');
    assert.deepEqual([d.jacket, d.pants], [a.base.jacket ?? { style: 'none' }, a.base.pants], `${seed}: dressed in it, the rest is their own (no jacket is dress's default)`);
    assert.ok(clean(L.portraitOps(d)), `${seed}: and draws`);
  }
  assert.ok(studs > 0, 'the top-only studded reached some generated punks');
});

test('a malformed costume, anatomy row, family, expression or wardrobe role throws, naming the theme and the key', () => {
  const bad = (theme, re) => assert.throws(() => resolveTheme({ name: 'mine', ...theme }), re);
  bad({ costumes: { rags: { top: {} } } }, /theme "mine": costumes\.rags must be a function/);
  bad({ anatomy: { rat: { ...RAT_ROW, height: 'short' } } }, /theme "mine": anatomy\.rat must be a row with a numeric height/);
  bad({ anatomy: { rat: { ...RAT_ROW, legLength: 3 } } }, /theme "mine": anatomy\.rat has a "legLength" that is not \[min, max\]/);
  const { footLength, ...noFeet } = RAT_ROW;
  bad({ anatomy: { rat: noFeet } }, /theme "mine": anatomy\.rat has a "footLength" that is not \[min, max\]/);
  bad({ families: { ratFace: ['narrow'] } }, /theme "mine": families\.ratFace must be a plain object/);
  bad({ expressions: { gawp: { eyes: {}, mouth: { smile: 0.5 } } } }, /theme "mine": expressions\.gawp must have eyes\.openness and mouth\.smile as numbers/);
  bad({ expressions: { gawp: null } }, /theme "mine": expressions\.gawp must have/);
  bad({ wardrobe: { climax: 'cowboy' } }, /theme "mine": wardrobe\.climax must be a list of names/);
  bad({ wardrobe: { climax: [1] } }, /theme "mine": wardrobe\.climax must be a list of names/);
  for (const k of ['families', 'expressions', 'wardrobe']) bad({ [k]: [] }, new RegExp(`theme "mine": ${k} must be a plain object`));
});

test('base\'s costumes are complete: every costume a shipped cast or archetype names is there, and no cast writes the table', () => {
  const T = resolveTheme();
  assert.deepEqual(Object.keys(T.costumes), Object.keys(COSTUMES)); assert.equal(Object.keys(COSTUMES).length, 136);
  for (const c of Object.keys(COSTUMES)) assert.equal(T.costumes[c], COSTUMES[c], c);
  assert.deepEqual(Object.keys(COSTUMES).slice(0, COSTUME_FAMILIES.length), COSTUME_FAMILIES, 'the editorial ones first, in their order');
  for (const [name, cast] of Object.entries(CASTS)) for (const c of [...cast.costumes, ...Object.values(cast.archetypes).map((a) => a.costume).filter(Boolean)]) assert.equal(typeof T.costumes[c], 'function', `${name}: ${c}`);
  // a name two casts use is the later cast's, as it was when each wrote the one table at import
  for (const [c, cast, table] of [['aerobics', 'synthwave', 'SYNTHWAVE_COSTUMES'], ['flightCrew', 'aliens', 'ALIEN_COSTUMES'], ['plated', 'robots', 'ROBOT_COSTUMES']]) assert.equal(COSTUMES[c], CAST_MODULES[cast][table][c], `${c} is ${cast}'s`);
  assert.deepEqual([T.families, T.anatomy, T.wardrobe, T.expressions], [FAMILIES, ANATOMY, WARDROBE, EXPRESSIONS], 'and the other four tables are base\'s');
  assert.ok(!('wardrobe' in CASTS.editorial) && !('wardrobe' in CASTS.undead), 'the two casts that wore the default carry none, so a theme\'s reaches them');
  for (const f of readdirSync(new URL('../casts/', import.meta.url))) assert.ok(!/Object\.assign\(\s*COSTUMES|\bCOSTUMES\s*[[.][^;\n]*[^=!]=[^=]/.test(readFileSync(new URL(`../casts/${f}`, import.meta.url), 'utf8')), `casts/${f} writes COSTUMES`);
});
