// The eight casts: the same every time, made only of settings the editor has, and nobody standing in anybody.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { CROWDS, crowdOf, lineUp } from '../crowds.mjs'; import { params, encode, decode } from '../schema.mjs'; import { SETS, poseOf } from '../index.mjs';

const names = Object.keys(CROWDS);
test('eight casts, each with a seed of its own', () => { assert.equal(names.length, 8); assert.equal(new Set(names.map((n) => CROWDS[n].seed)).size, 8); assert.throws(() => crowdOf('nobody')); assert.throws(() => crowdOf(names[0], -1)); });
for (const name of names) test(name, () => {
  const c = CROWDS[name], cast = crowdOf(name), again = crowdOf(name, c.seed); assert.ok(SETS[c.set]); assert.deepEqual(cast, again); assert.equal(new Set(cast.map((p) => p.role)).size, cast.length);
  for (const { role, state } of cast) assert.deepEqual(decode(encode(state)), state, `${role}: a setting the editor does not have, or out of its range`);
  const people = cast.map(({ state }) => params(state)), { spots, cam } = lineUp(people, c.front), xs = spots.slice(0, c.front).map((s) => s.x); assert.equal(spots.length, cast.length); for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] > 40, `${cast[i].role} stands in ${cast[i - 1].role}`);
  people.forEach((p, i) => assert.ok(poseOf(p.rig, { ...p.pose, ...spots[i] }).every(Number.isFinite), cast[i].role)); assert.ok(cam().eye.every(Number.isFinite));
  const recast = crowdOf(name, c.seed + 1).map(({ state }) => params(state).person); assert.ok(recast.every((p, i) => p.brows.length !== people[i].person.brows.length || p.head.cheekOut !== people[i].person.head.cheekOut), 'another seed, other faces');
});
