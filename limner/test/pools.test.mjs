// A cast's pools are queries resolved when a generator uses them. A file of its own: it registers a part, and the
// registry is the process's, so no other test file may see it (its tag, `only:_t`, is one no shipped cast asks for).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CASTS, TOPS, poolOf, parts, characterFrom, identityFrom, seed, prng } from '../index.mjs';
import { definePart } from '../portrait.mjs';
import { EDITORIAL } from '../people.mjs';

const state = (n) => { const s = {}; seed(s, prng(n)); return s; };

test('no cast works its pools out when its file loads', () => {
  for (const f of readdirSync(new URL('../casts/', import.meta.url))) assert.ok(!/\bparts\(/.test(readFileSync(new URL(`../casts/${f}`, import.meta.url), 'utf8')), `casts/${f} calls parts(`);
  assert.ok(!/\bPOOLS\b[^\n]*\bparts\(/.test(readFileSync(new URL('../people.mjs', import.meta.url), 'utf8')), 'nor the editorial POOLS');
  for (const [name, cast] of Object.entries(CASTS)) for (const [key, pool] of Object.entries(cast.pools)) {
    assert.ok([pool].flat().every((x) => typeof x === 'string' || typeof x.kind === 'string'), `${name}.${key} is a query, names, or both`);
    assert.ok(Array.isArray(poolOf(cast, key)) && poolOf(cast, key).every((n) => typeof n === 'string'), `${name}.${key} resolves to names`);
  }
});

test('poolOf: a query is run, a list is the list, names and queries keep their order, absent is not empty', () => {
  const cast = { pools: { tops: { kind: 'top', all: ['everyday'] }, hair: ['bald', 'bald', 'buzz'], glasses: [], jackets: ['blazer', { kind: 'jacket', any: ['only:dwarf'] }, 'bomber'] } };
  assert.deepEqual(poolOf(cast, 'tops'), parts('top', { all: ['everyday'] }));
  assert.deepEqual(poolOf(cast, 'hair'), ['bald', 'bald', 'buzz'], 'duplicates are weights, kept');
  assert.deepEqual(poolOf(cast, 'glasses'), []);
  assert.deepEqual(poolOf(cast, 'jackets'), ['blazer', ...parts('jacket', { any: ['only:dwarf'] }), 'bomber']);
  assert.equal(poolOf(cast, 'accessories'), undefined);
  assert.equal(poolOf(EDITORIAL, 'accessories'), undefined, 'the editorial cast has no accessories pool');
  assert.equal(poolOf(CASTS.noir, 'accessories').length, 3);
});

test('a part registered after every cast was imported is in the pool that asks for its tag, and a generator reaches it', () => {
  const cast = { ...EDITORIAL, name: '_t', pools: { ...EDITORIAL.pools, tops: { kind: 'top', any: ['only:_t'] } } };
  assert.deepEqual(poolOf(cast, 'tops'), []);
  assert.equal(characterFrom(cast, state(1)).top.style, 'crewTshirt', 'an empty pool gives the default part');
  definePart('top', '_t_late', { draw: TOPS.crewTshirt, tags: ['only:_t'] });
  assert.deepEqual(poolOf(cast, 'tops'), ['_t_late']);
  for (let n = 1; n < 6; n++) assert.equal(characterFrom(cast, state(n)).top.style, '_t_late');
  for (const shipped of Object.values(CASTS)) assert.ok(!poolOf(shipped, 'tops').includes('_t_late'), 'and no shipped cast can reach it');
});

test('a cast with no accessories pool draws from the built-in fallback, and one with an empty pool draws none', () => {
  const none = { ...EDITORIAL, pools: { ...EDITORIAL.pools, accessories: [] } }, ns = Array.from({ length: 80 }, (_, i) => i + 1);
  const fallback = ns.map((n) => characterFrom(EDITORIAL, state(n))), empty = ns.map((n) => characterFrom(none, state(n)));
  assert.ok(fallback.filter((c) => c.accessories.length).length > 5, 'earrings and headphones from the fallback');
  assert.ok(empty.every((c) => c.accessories.length === 0), 'an empty pool is a pool: nothing');
  assert.deepEqual(empty.map((c) => ({ ...c, accessories: [] })), fallback.map((c) => ({ ...c, accessories: [] })), 'one draw either way: nobody else changes');
});

test('reading a pool takes no draw: the generators leave the caller\'s state where they did', () => {
  const a = state(3), b = state(3), literal = { ...EDITORIAL, pools: Object.fromEntries(Object.keys(EDITORIAL.pools).map((k) => [k, poolOf(EDITORIAL, k)])) };
  assert.deepEqual(characterFrom(EDITORIAL, a), characterFrom(literal, b)); assert.deepEqual(identityFrom(EDITORIAL, a, 'goldHood'), identityFrom(literal, b, 'goldHood'));
  assert.deepEqual(a, b, 'the same cursor after a character and an identity, queries or names');
});
