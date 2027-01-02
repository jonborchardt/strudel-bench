// theme.mjs alone, on a toy description with none of limner's keys in it: the file is shared with limner-spatial
// (THEMES.md rule 9), so nothing here may lean on what limner calls its keys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { layerThemes, resolveLayers, assertNewName, outOfRange, denied, unknown } from '../theme.mjs';

const TOY = { merge: 'keys', keys: {
  name: { merge: 'replace' },
  dials: { merge: 'map', of: { merge: 'replace', check: (v) => (typeof v === 'number' ? null : 'must be a number') } },
  kinds: { merge: 'map', whole: ['legs'], of: { merge: 'keys',
    keys: { legs: { merge: 'replace' }, colour: { merge: 'replace' }, give: { merge: 'map', of: { merge: 'list' } }, take: { merge: 'map', of: { merge: 'union' } } },
    deny: { from: 'take', to: 'give', via: { shoe: 'shoes', lid: 'lids' } } } },
} };

test('theme.mjs depends on nothing and says nothing of how a person is drawn', () => {
  const src = readFileSync(new URL('../theme.mjs', import.meta.url), 'utf8');
  assert.ok(!/^\s*import\b|\bimport\s*\(/m.test(src), 'no import');
  for (const word of ['portrait', 'svg', 'canvas', 'webgl']) assert.ok(!src.toLowerCase().includes(word), `the word "${word}" is not in it`);
});

test('a later layer wins key by key, and what the layering builds is frozen', () => {
  const cat = { legs: 4, colour: 'grey' };
  const t = layerThemes(TOY, [{ name: 'a', dials: { x: 1, y: 2 }, kinds: { cat } }, { name: 'b', dials: { y: 3 } }, { name: 'c', dials: { z: 4 }, kinds: { cat: { colour: 'black' }, bird: { legs: 2 } } }]);
  assert.deepEqual(t.dials, { x: 1, y: 3, z: 4 });
  assert.deepEqual(t.kinds, { cat: { legs: 4, colour: 'black' }, bird: { legs: 2 } });
  assert.equal(t.name, 'c', 'the name is the top layer\'s');
  assert.ok(Object.isFrozen(t) && Object.isFrozen(t.dials) && Object.isFrozen(t.kinds) && Object.isFrozen(t.kinds.cat));
  assert.ok(!Object.isFrozen(cat), 'a layer\'s own object is not frozen');
  const one = layerThemes(TOY, [{ name: 'a', kinds: { cat } }, { name: 'b' }]);
  assert.equal(one.kinds.cat, cat, 'a value only one layer gives is that layer\'s own object');
});

test('resolveLayers walks extends: base, each extended theme after its own, then the theme; a shared one once, a cycle never', () => {
  const base = { name: 'base', dials: { x: 0, y: 0, z: 0 } }, dials = (t) => resolveLayers(TOY, base, t).dials;
  const a = { name: 'a', dials: { x: 1, y: 1 } }, b = { name: 'b', dials: { x: 2 } };
  assert.deepEqual(dials(undefined), base.dials, 'no theme: base');
  assert.deepEqual([dials({ name: 't', extends: [a, b] }), dials({ name: 't', extends: [b, a] })], [{ x: 2, y: 1, z: 0 }, { x: 1, y: 1, z: 0 }], 'in order');
  assert.deepEqual(dials({ name: 't', extends: [{ name: 'mid', extends: [a], dials: { y: 5 } }], dials: { z: 9 } }), { x: 1, y: 5, z: 9 }, 'an extended theme\'s own first, the theme itself on top');
  assert.equal(dials({ name: 't', extends: [a, b, { name: 'mid', extends: [a] }] }).x, 2, 'a is one layer, where it first stood: under b');
  const t = resolveLayers(TOY, base, { name: 't', extends: [a] }); assert.ok(!('extends' in t) && t.name === 't' && Object.isFrozen(t));
  const loop = { name: 'loop' }; loop.extends = [{ name: 'mid', extends: [loop] }];
  assert.throws(() => resolveLayers(TOY, base, loop), /theme "loop": extends reaches the theme itself/);
  assert.throws(() => resolveLayers(TOY, base, { name: 't', extends: a }), /theme "t": extends must be a list/);
  assert.throws(() => resolveLayers(TOY, base, 'a'), /must be a plain object/);
});

test('deny is applied last: a name any layer added and any layer denied is gone, through the description\'s own mapping of keys', () => {
  const add = { name: 'adds', kinds: { cat: { give: { shoes: ['boot', 'clog'], lids: ['cap'] } } } }, base = { name: 'base', kinds: { cat: { legs: 4 } } };
  const deny = { name: 'denies', kinds: { cat: { take: { shoe: ['boot'], tail: ['bow'] } } } };
  for (const layers of [[base, add, deny], [base, deny, add]]) {
    const cat = layerThemes(TOY, layers).kinds.cat;
    assert.deepEqual(cat.give, { shoes: ['clog'], lids: ['cap'] }, 'denied under `shoe`, removed from `shoes`');
    assert.deepEqual(cat.take, { shoe: ['boot'], tail: ['bow'] }, 'the denial stays, and a key the mapping lacks removes nothing');
  }
  const both = layerThemes(TOY, [base, { name: 'one', kinds: { cat: { give: { shoes: ['boot'] }, take: { shoe: ['boot'] } } } }]).kinds.cat;
  assert.deepEqual(both.give.shoes, [], 'also inside one layer');
  const twice = layerThemes(TOY, [base, add, add, { name: 'd', kinds: { cat: { take: { shoe: ['clog'] } } } }, { name: 'e', kinds: { cat: { take: { shoe: ['clog', 'x'] } } } }]).kinds.cat;
  assert.deepEqual([twice.give.shoes, twice.take.shoe], [['boot', 'boot'], ['clog', 'x']], 'added lists are concatenated, denied ones united');
});

test('an unknown key or a malformed value throws, naming the theme and the key', () => {
  const base = { name: 'base', kinds: { cat: { legs: 4 } } };
  assert.throws(() => layerThemes(TOY, [base, { name: 'mine', wings: 2 }]), /theme "mine": wings /);
  assert.throws(() => layerThemes(TOY, [base, { name: 'mine', kinds: { cat: { wings: 2 } } }]), /theme "mine": kinds\.cat\.wings /);
  assert.throws(() => layerThemes(TOY, [base, { name: 'mine', dials: { x: 'wide' } }]), /theme "mine": dials\.x must be a number/);
  assert.throws(() => layerThemes(TOY, [base, { name: 'mine', dials: [] }]), /theme "mine": dials must be a plain object/);
  assert.throws(() => layerThemes(TOY, [base, { name: 'mine', kinds: { cat: { give: { shoes: 'boot' } } } }]), /theme "mine": kinds\.cat\.give\.shoes must be a list of names/);
  assert.throws(() => layerThemes(TOY, [base, { name: 'mine', kinds: { dog: { colour: 'tan' } } }]), /theme "mine": kinds\.dog is new and has no "legs"/);
  assert.throws(() => layerThemes(TOY, [base, { dials: {} }]), /name must be a string/);
});

test('the duplicate-name guard', () => {
  assert.throws(() => assertNewName({ cap: 1 }, 'cap', 'hat'), /^Error: hat "cap" is already registered$/);
  assertNewName({ cap: 1 }, 'toString', 'hat'); assertNewName({ cap: 1 }, 'crown', 'hat');
  const map = new Map([['cap', 1]]); // limner-spatial keeps its registries as Maps
  assert.throws(() => assertNewName(map, 'cap', 'hat'), /^Error: hat "cap" is already registered$/); assertNewName(map, 'crown', 'hat');
});

test('the generic checks return findings and throw nothing', () => {
  assert.deepEqual(outOfRange(70, [14, 60], 'nose.width'), [{ check: 'range', path: 'nose.width', value: 70, min: 14, max: 60 }]);
  assert.deepEqual([outOfRange(14, [14, 60], 'p'), outOfRange(60, [14, 60], 'p')], [[], []]);
  assert.deepEqual(denied('cap', ['cap'], 'hat.style'), [{ check: 'denied', path: 'hat.style', name: 'cap' }]);
  assert.deepEqual([denied('crown', ['cap'], 'p'), denied('cap', undefined, 'p')], [[], []]);
  assert.deepEqual(unknown('crwn', ['cap', 'crown'], 'hat.style'), [{ check: 'unknown', path: 'hat.style', name: 'crwn' }]);
  assert.deepEqual(unknown('crown', ['cap', 'crown'], 'p'), []);
});
