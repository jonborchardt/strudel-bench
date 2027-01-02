// Hats, props and pendants are registered by name, and somebody else may add to them.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { definePart, HATS, PROPS, personOf, partsOf, meshPart, rigOf, restOf, poseOf, holding, keepHold } from '../index.mjs'; import { PENDANTS } from '../props.mjs';
const ball = ([x, y, z], r) => (X, Y, Z) => Math.hypot(X - x, Y - y, Z - z) - r, round = ([x, y, z], r) => [x - r, y - r, z - r, x + r, y + r, z + r];

test('the built-in ones, in their order', () => { // before anything is added below
  assert.deepEqual([...HATS], ['none', 'cone', 'beanie', 'cap', 'bucket', 'brim', 'hood', 'tall']);
  assert.deepEqual([...PROPS], ['none', 'flower', 'orb', 'staff', 'cane', 'crutch', 'book', 'bag']);
  assert.deepEqual([...PENDANTS], ['none', 'disc', 'drop', 'cross']);
});
test('a hat, a prop and a pendant from outside are worn and held', () => {
  definePart('hat', 'test/crown', { solids: ({ hh, C, bone }) => ({ line: 10 * hh, parts: [{ name: 'hat', f: ball([0, 24 * hh, -3], 6), bounds: round([0, 24 * hh, -3], 8), cell: 0.5, color: C, mat: 6, bone }] }) });
  definePart('prop', 'test/lamp', { solids: (p, rig) => { const at = rig.wrist(rig.holds); return [{ name: 'lamp', f: ball(at, 5), bounds: round(at, 7), cell: 0.5, color: [1, 1, 0], mat: 6, bone: 'handR' }]; } });
  definePart('pendant', 'test/bead', { solids: (y, z) => ball([0, y - 2, z], 1.5) });
  assert.deepEqual([HATS, PROPS, PENDANTS].map((l) => l.at(-1)), ['test/crown', 'test/lamp', 'test/bead']);
  const p = personOf({ hat: { style: 'test/crown' }, prop: { style: 'test/lamp' }, worn: { pendant: 'test/bead' } }), { rig, parts } = partsOf(p);
  for (const name of ['hat', 'lamp', 'pendant']) assert.ok(meshPart(parts.find((q) => q.name === name), [], 2).I.length, name);
  const q = { ...restOf(p), ...holding(p, rig), reach: [null, { on: 'chest', at: [20, 100, 20] }] }; assert.deepEqual(holding(p, rig), {}); assert.deepEqual(keepHold(q, p, rig).reach, q.reach); assert.ok(poseOf(rig, q).every(Number.isFinite));
});
test('a name is taken once, and only three kinds of thing have names', () => {
  assert.throws(() => definePart('hat', 'cap', { solids: () => ({ line: null, parts: [] }) }), /hat.*cap/); assert.equal(HATS.filter((n) => n === 'cap').length, 1);
  assert.throws(() => definePart('shoe', 'x', { solids: () => [] }), /shoe/);
  for (const part of [undefined, {}, { solids: [] }]) assert.throws(() => definePart('hat', 'test/empty', part), /hat.*test\/empty.*solids/);
  assert.ok(!HATS.includes('test/empty'));
});
test('what nobody has defined is refused by name', () => {
  for (const s of [{ hat: { style: 'nope' } }, { prop: { style: 'nope' } }, { worn: { pendant: 'nope' } }]) assert.throws(() => partsOf(personOf(s)), /nope/);
  const p = personOf({ prop: { style: 'nope' } }); assert.deepEqual(holding(p, rigOf(p)), {});
});
