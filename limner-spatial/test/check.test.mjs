// Everybody whole: the checks of scripts/check.mjs over seeds of every kind, over every number of the head and the build at both ends, and over many ends at once.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { check, checkAll, crease, everybody, torn } from '../scripts/check.mjs'; import { partsOf, personOf } from '../index.mjs'; import { cone, ell, un } from '../solids.mjs';
test('seeds of every kind, every number at its ends and many ends at once: no loose bits, no hair in the air, feet on the floor, no crease in a cheek', { timeout: 300000 }, async () => {
  const list = everybody(1); for (const n of ['ends together 19', 'ends together 36']) assert.ok(list.some(([m]) => m === n), n); assert.deepEqual(await checkAll(list, 4), {}); });
test('a crease is seen and reported when there is one', () => {
  const bare = { beard: { style: 'none', moustache: false } }, made = partsOf(personOf(bare)), { HD, K } = made.rig, groove = (f) => (x, y, z) => f(x, y, z) + 2 * K * Math.exp(-(((y - HD[1]) / K + 8) ** 2)); assert.deepEqual(check({}), []); assert.deepEqual(check(bare, 5, made), []);
  const cut = { ...made, parts: made.parts.map((q) => (q.name === 'skin' ? { ...q, f: groove(q.f) } : q)) }, { worst, where } = crease(cut); assert.ok(worst > 1.25 && Math.abs(where[1] + 8) < 1, `${worst} at ${where}`);
  assert.ok(check(bare, 5, cut).includes(`face: a crease of ${worst.toFixed(2)} at ${where}`)); });
/** A made-up part, and thirteen leaning rods of one thickness, as braids are. */
const part = (name, f) => ({ name, f, cell: 0.45, bounds: [-26, -26, -26, 26, 26, 26], mat: 0, color: [0, 0, 0], bone: 'head' }), rods = (r) => un(0, ...Array.from({ length: 13 }, (_, i) => cone([3 * i - 20, -18, i % 3], [3 * i - 17, 18, 0], r, r)));
test('hair that is wrong in a finer cut too is still reported', () => {
  const bit = part('hair', un(0, ell(-4, 0, 0, 18, 18, 18), ell(20, 0, 0, 3.2, 3.2, 3.2))); assert.deepEqual(torn(bit, [], 5), { loose: '1 loose bits' });
  assert.match(torn(part('hair', rods(0.4)), [], 5).inward, /triangles face in/); });
test('a finding about hair that only the quick cut has is dropped; the same finding about any other part is kept', () => {
  const braids = rods(1); assert.match(torn(part('beard', braids), [], 5).inward, /triangles face in/); assert.deepEqual(torn(part('hair', braids), [], 5), {}); });
