// Hair, beards, hats, props and pendants are registered by name, and somebody else may add to them.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { definePart, HAIRS, HATS, PROPS, personOf, partsOf, sharesOf, meshPart, rigOf, restOf, poseOf, holding, keepHold } from '../index.mjs'; import { PENDANTS } from '../props.mjs'; import { BEARDS } from '../schema.mjs';
const ball = ([x, y, z], r) => (X, Y, Z) => Math.hypot(X - x, Y - y, Z - z) - r, round = ([x, y, z], r) => [x - r, y - r, z - r, x + r, y + r, z + r];

test('the built-in ones, in their order', () => { // before anything is added below
  assert.deepEqual([...HAIRS], ['none', 'swept', 'bun', 'mohawk', 'buzz', 'crop', 'receding', 'part', 'curly', 'afro', 'bob', 'long', 'ponytail', 'braids', 'locs', 'wispy']);
  assert.deepEqual([...BEARDS], ['none', 'full', 'moustache', 'curtain', 'goatee', 'sideburns']);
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
/** What a person grows: the part called `name`, and its surface in the head's own coordinates. */
const cut = (s, name = 'hair') => { const { rig, parts } = partsOf(personOf(s), 'head'), q = parts.find((p) => p.name === name); if (!q) return { parts }; const { V, I } = meshPart(q, parts, 2), { HD, K } = rig, P = [], skin = parts.find((p) => p.name === 'skin').f; for (let i = 0; i < V.length; i += 16) P.push([0, 1, 2].map((a) => (V[i + a] - HD[a]) / K)); assert.ok(I.length, name); return { parts, q, P, seen: P.filter((_, i) => skin(V[i * 16], V[i * 16 + 1], V[i * 16 + 2]) > 0.05), in: (x, y, z) => q.f(x * K + HD[0], y * K + HD[1], z * K + HD[2]) < 0 }; };
const most = (P, f) => P.reduce((m, p) => Math.max(m, f(p)), -1e9);
test('a hair from outside lies on the scalp, stops at the hairline and is as long as it is told, region by region', () => {
  definePart('hair', 'test/moss', { solids: ({ layer, lengths, lying }) => lying(layer(lengths(2, 1.5, 1.5))) }); assert.equal(HAIRS.at(-1), 'test/moss');
  const moss = (o = {}) => cut({ hair: { style: 'test/moss', ...o } }).P, P = moss(), up = ([, y]) => y, wide = ([x, y]) => (y > 4 && y < 9 ? Math.abs(x) : 0), down = ([, y]) => -y;
  assert.ok(most(moss({ top: 7 }), up) > most(P, up) + 3); assert.ok(most(moss({ side: 5 }), wide) > most(P, wide) + 2); assert.ok(most(moss({ back: 20 }), down) > most(P, down) + 8);
  const brow = (y0, y1) => cut({ hair: { style: 'test/moss' } }).seen.filter(([x, y, z]) => Math.abs(x) < 7 && z > 5 && y > y0 && y < y1).length; assert.equal(brow(0, 11.5), 0, 'a bare forehead'); assert.ok(brow(14, 18) > 20, 'and hair above it');
});
test('what a hair says of itself is heard: that it hangs, is thinned, curls, is matte', () => {
  const fall = ({ hang }) => ({ f: (x, y, z) => Math.min(Math.hypot(x, y - 7, z + 3) - 19, Math.hypot(x, y - Math.max(-50, Math.min(0, y)), z + 14) - 7), bounds: [-20, -58, -23, 20, 27, 17], weights: (x, y) => hang(y) });
  definePart('hair', 'test/fall', { hangs: true, thinned: true, solids: fall }); definePart('hair', 'test/stiff', { solids: fall });
  const coat = { outfit: { style: 'overcoat' }, build: { stoop: 1 } }, back = (style, s) => most(cut({ hair: { style }, ...s }).P, ([, , z]) => -z), head = (style, outfit) => sharesOf(personOf({ hair: { style }, outfit: { style: outfit } }))[0].key;
  assert.ok(back('test/fall', coat) > back('test/stiff', coat) + 2); // back over the coat
  assert.notEqual(head('test/fall', 'overcoat'), head('test/fall', 'jacket')); assert.notEqual(head('long', 'overcoat'), head('long', 'jacket')); assert.equal(head('test/stiff', 'overcoat'), head('test/stiff', 'jacket'));
  const has = (style, o, at) => cut({ hair: { style, ...o } }).in(...at);
  for (const [lost, at] of [[{ crown: 1 }, [0, 24, -8]], [{ recede: 0.8 }, [0, 21, 8]]]) { assert.ok(has('test/fall', {}, at)); assert.ok(!has('test/fall', lost, at), JSON.stringify(lost)); assert.ok(has('test/stiff', lost, at)); }
  const moss = ({ layer, lying }) => lying(layer(3)); definePart('hair', 'test/fleece', { curl: 0.6, solids: moss }); definePart('hair', 'test/felt', { matte: true, solids: moss }); definePart('hair', 'test/fur', { solids: moss });
  const [fleece, felt, fur] = ['fleece', 'felt', 'fur'].map((n) => cut({ hair: { style: 'test/' + n } })), curls = (h) => h.parts.some((q) => q.name === 'locks'); assert.deepEqual([fleece, felt, fur].map(curls), [true, false, false]); assert.deepEqual([felt, fur].map((h) => h.q.mat), [2.3, 2]);
});
test('a beard from outside is worn: as a coat, as single hairs when it is sparse, and with a moustache', () => {
  definePart('beard', 'test/strap', { solids: ({ my, floorY, hang }) => ({ deep: 2, edge: (x, y, z) => Math.min(my - 3 - y, y - floorY, z), grows: (x, y) => y < my - 3, locks: () => hang(3, 3, () => 8, () => 2) }) }); assert.equal(BEARDS.at(-1), 'test/strap');
  const strap = (o = {}) => cut({ beard: { style: 'test/strap', moustache: false, ...o } }, 'beard'), stache = (h) => h.parts.filter((q) => /^stache/.test(q.name)).length;
  const h = strap(), thin = strap({ density: 0.4 }); assert.ok(!h.q.locks && h.P.length); assert.ok(thin.q.locks.length > 20); assert.equal(stache(h), 0); assert.equal(stache(strap({ moustache: true })), 2);
});
test('a name is taken once, and only these kinds of thing have names', () => {
  for (const [kind, name, list] of [['hair', 'crop', HAIRS], ['beard', 'full', BEARDS]]) { assert.throws(() => definePart(kind, name, { solids: () => null }), new RegExp(`${kind}.*${name}`)); assert.equal(list.filter((n) => n === name).length, 1); }
  assert.throws(() => definePart('hat', 'cap', { solids: () => ({ line: null, parts: [] }) }), /hat.*cap/); assert.equal(HATS.filter((n) => n === 'cap').length, 1);
  assert.throws(() => definePart('shoe', 'x', { solids: () => [] }), /shoe/);
  for (const part of [undefined, {}, { solids: [] }]) assert.throws(() => definePart('hat', 'test/empty', part), /hat.*test\/empty.*solids/);
  assert.ok(!HATS.includes('test/empty'));
});
test('what nobody has defined is refused by name', () => {
  for (const s of [{ hair: { style: 'nope' } }, { beard: { style: 'nope' } }, { hat: { style: 'nope' } }, { prop: { style: 'nope' } }, { worn: { pendant: 'nope' } }]) assert.throws(() => partsOf(personOf(s)), /nope/);
  const p = personOf({ prop: { style: 'nope' } }); assert.deepEqual(holding(p, rigOf(p)), {});
});
