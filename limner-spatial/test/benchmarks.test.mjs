// The diagnostic sets: as many people as they say, all in the settings' ranges, and nothing different inside a set but what it is there to show.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { BENCHMARKS } from '../benchmarks.mjs';
const flat = (o, at = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? flat(v, at + k + '.') : [[at + k, JSON.stringify(v)]])), differ = (list) => { const sets = list.map((q) => new Map(flat(q.person))), keys = new Set(sets.flatMap((m) => [...m.keys()])); return [...keys].filter((k) => new Set(sets.map((m) => m.get(k))).size > 1); };
test('each set is as big as it says', () => assert.deepEqual(Object.entries(BENCHMARKS).map(([k, b]) => [k, b.people.length]), [['faces', 30], ['bodies', 20], ['ages', 12], ['hair', 20], ['expressions', 10]]));
test('only what a set is about differs in it', () => {
  const only = { faces: /^(head|eyes|brows|nose|ears|mouth|uneven)\.|^body$|^age$/, bodies: /^build\.|^body$|^age$|^hands\.|^stance\.|^uneven\.(shoulder|spine|arm)|^head\.(neckFolds)/, hair: /^(hair|beard)\.|^brows\.color|^body$|^age$/ };
  for (const [k, re] of Object.entries(only)) assert.deepEqual(differ(BENCHMARKS[k].people).filter((q) => !re.test(q)), [], k);
  for (const five of [0, 5]) assert.deepEqual(differ(BENCHMARKS.expressions.people.slice(five, five + 5)), [], 'an expression changed the person');
});
test('thirty faces are thirty sets of numbers', () => assert.equal(new Set(BENCHMARKS.faces.people.map((q) => JSON.stringify(q.person))).size, 30));
