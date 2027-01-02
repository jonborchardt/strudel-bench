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
/** What a person grows: the head's `parts`, and of the one called `name` the part itself (`part`), its surface in the head's own coordinates (`points`, and `seen`: those of them outside the skin) and whether a place is `inside` it. */
function cut(settings, name = 'hair') {
  const { rig: { HD, K }, parts } = partsOf(personOf(settings), 'head'), part = parts.find((p) => p.name === name), skin = parts.find((p) => p.name === 'skin').f;
  assert.ok(part, `${JSON.stringify(settings)} has a part called ${name}`);
  const { V, I } = meshPart(part, parts, 2), points = [], seen = [];
  assert.ok(I.length, `the ${name} of ${JSON.stringify(settings)} has a mesh with triangles in it`);
  for (let i = 0; i < V.length; i += 16) { // 16 numbers a vertex, its place first
    const at = [V[i], V[i + 1], V[i + 2]], point = at.map((v, a) => (v - HD[a]) / K);
    points.push(point); if (skin(...at) > 0.05) seen.push(point);
  }
  return { parts, part, points, seen, inside: (x, y, z) => part.f(x * K + HD[0], y * K + HD[1], z * K + HD[2]) < 0 };
}
/** How far the furthest of the points goes, measured by `f`. */
const most = (points, f) => points.reduce((m, p) => Math.max(m, f(p)), -1e9);
test('a hair from outside lies on the scalp, stops at the hairline and is as long as it is told, region by region', () => {
  definePart('hair', 'test/moss', { solids: ({ layer, lengths, lying }) => lying(layer(lengths(2, 1.5, 1.5))) });
  assert.equal(HAIRS.at(-1), 'test/moss', 'it is last in the list');
  const moss = (o = {}) => cut({ hair: { style: 'test/moss', ...o } }), plain = moss();
  const height = (h) => most(h.points, ([, y]) => y), width = (h) => most(h.points, ([x, y]) => (y > 4 && y < 9 ? Math.abs(x) : 0)), drop = (h) => most(h.points, ([, y]) => -y);
  assert.ok(height(moss({ top: 7 })) > height(plain) + 3, 'hair.top raises the crown');
  assert.ok(width(moss({ side: 5 })) > width(plain) + 2, 'hair.side thickens the sides');
  assert.ok(drop(moss({ back: 20 })) > drop(plain) + 8, 'hair.back hangs below the nape');
  const overBrow = (y0, y1) => plain.seen.filter(([x, y, z]) => Math.abs(x) < 7 && z > 5 && y > y0 && y < y1).length;
  assert.equal(overBrow(0, 11.5), 0, 'the forehead is bare under the hairline');
  assert.ok(overBrow(14, 18) > 20, 'and there is hair above it');
});
test('what a hair says of itself is heard: that it hangs, is thinned, curls, is matte', () => {
  // one solid registered twice, a ball with a tail down the back: only what is said beside it differs
  const fall = ({ hang }) => ({ f: (x, y, z) => Math.min(Math.hypot(x, y - 7, z + 3) - 19, Math.hypot(x, y - Math.max(-50, Math.min(0, y)), z + 14) - 7), bounds: [-20, -58, -23, 20, 27, 17], weights: (x, y) => hang(y) });
  definePart('hair', 'test/fall', { hangs: true, thinned: true, solids: fall });
  definePart('hair', 'test/stiff', { solids: fall });

  const behind = (style) => most(cut({ hair: { style }, outfit: { style: 'overcoat' }, build: { stoop: 1 } }).points, ([, , z]) => -z);
  assert.ok(behind('test/fall') > behind('test/stiff') + 2, 'hangs: it is pushed back over a coat');
  const headKey = (style, outfit) => sharesOf(personOf({ hair: { style }, outfit: { style: outfit } }))[0].key;
  for (const style of ['long', 'test/fall']) assert.notEqual(headKey(style, 'overcoat'), headKey(style, 'jacket'), `hangs: the head of ${style} is cut again for another coat`);
  assert.equal(headKey('test/stiff', 'overcoat'), headKey('test/stiff', 'jacket'), 'without hangs the coat makes no difference to the head');

  const hairAt = (style, o, at) => cut({ hair: { style, ...o } }).inside(...at);
  for (const [lost, at] of [[{ crown: 1 }, [0, 24, -8]], [{ recede: 0.8 }, [0, 21, 8]]]) {
    const said = JSON.stringify(lost);
    assert.ok(hairAt('test/fall', {}, at), `there is hair at ${at} before ${said}`);
    assert.ok(!hairAt('test/fall', lost, at), `thinned: ${said} takes the hair at ${at}`);
    assert.ok(hairAt('test/stiff', lost, at), `without thinned ${said} leaves the hair at ${at}`);
  }

  const moss = ({ layer, lying }) => lying(layer(3));
  definePart('hair', 'test/fleece', { curl: 0.6, solids: moss });
  definePart('hair', 'test/felt', { matte: true, solids: moss });
  definePart('hair', 'test/fur', { solids: moss });
  const [fleece, felt, fur] = ['test/fleece', 'test/felt', 'test/fur'].map((style) => cut({ hair: { style } })), curled = (h) => h.parts.some((q) => q.name === 'locks');
  assert.ok(curled(fleece), 'curl: it curls when no curl is asked for');
  assert.ok(!curled(felt) && !curled(fur), 'without curl it does not');
  assert.equal(felt.part.mat, 2.3, 'matte: nothing in it runs in strands');
  assert.equal(fur.part.mat, 2, 'without matte it is combed');
});
test('a beard from outside is worn: as a coat, as single hairs when it is sparse, and with a moustache', () => {
  definePart('beard', 'test/strap', { solids: ({ my, floorY, hang }) => ({ deep: 2, edge: (x, y, z) => Math.min(my - 3 - y, y - floorY, z), grows: (x, y) => y < my - 3, locks: () => hang(3, 3, () => 8, () => 2) }) });
  assert.equal(BEARDS.at(-1), 'test/strap', 'it is last in the list');
  const strap = (o = {}) => cut({ beard: { style: 'test/strap', moustache: false, ...o } }, 'beard'), staches = (h) => h.parts.filter((q) => /^stache/.test(q.name)).length;
  const coat = strap();
  assert.ok(!coat.part.locks, 'a full one is one coat'); // that it has a mesh is `cut`'s to say
  assert.ok(strap({ density: 0.4 }).part.locks.length > 20, 'a sparse one is single hairs');
  assert.equal(staches(coat), 0, 'no moustache when none is asked for');
  assert.equal(staches(strap({ moustache: true })), 2, 'both halves of one when it is');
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
