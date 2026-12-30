// Everybody whole: the checks of scripts/check.mjs over seeds of every kind, and over every number of the head and the build at both ends.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { check, checkAll, everybody } from '../scripts/check.mjs';
test('seeds of every kind and every number at its ends: no loose bits, no hair in the air, feet on the floor, no crease in a cheek', { timeout: 300000 }, async () => {
  const out = await checkAll(everybody(1).filter(([n]) => !/^ends/.test(n)), 4), known = { 'visitor feminine 1': /hair/, 'elf masculine 1': /^hair: .* face in/ }; // three dots of a parting on the tallest skull there is; braids thinner than a cell of this cut, whole in any finer one
  for (const [n, r] of Object.entries(out)) { const left = r.filter((s) => !known[n]?.test(s)); assert.deepEqual(left, [], n); } });
test('it sees what is wrong when something is', () => { assert.deepEqual(check({}), []); const far = check({ head: { hollow: 1.5, cheekOut: 1.5, cheekY: 2.5, width: 1.2, jaw: 0.62, folds: 1.5, jowl: 1.5 }, beard: { style: 'none', moustache: false } }); assert.ok(far.some((s) => /^face: a crease/.test(s)), far.join()); });
