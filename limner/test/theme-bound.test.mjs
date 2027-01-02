// resolveTheme and limner(theme): THEMES.md's layering on limner's own keys, and the API bound to a resolved theme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as plain from '../index.mjs';
import { limner, resolveTheme, CASTS, COSTUMES, person, archetype, dress, portraitOps, parts } from '../index.mjs';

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
  assert.deepEqual([t.ranges['nose.width'], t.ranges['nose.length']], [[3, 4], [5, 6]], 'b over a, the theme over both'); // the two keys it layers: the table now holds base's ranges too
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

test('limner(theme) is exactly person, archetype, dress, portraitOps, casts, parts, and a people a theme adds is its alone', () => {
  const mine = limner({ name: 'mine', people: { ratfolk } });
  assert.deepEqual(Object.keys(mine).sort(), ['archetype', 'casts', 'dress', 'parts', 'person', 'portraitOps']);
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
