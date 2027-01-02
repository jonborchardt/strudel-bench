// Hair, beards, hats, props, pendants and outfits are registered by name, and somebody else may add to them.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process';
import { definePart, HAIRS, HATS, PROPS, CUTS, personOf, partsOf, sharesOf, meshPart, rigOf, restOf, poseOf, holding, keepHold } from '../index.mjs'; import { PENDANTS } from '../props.mjs'; import { BEARDS, OUTFITS } from '../schema.mjs'; import { MAIN } from '../tailor.mjs'; import { along } from '../rig.mjs';
const ALL = ['overcoat', 'gown', 'hides', 'tunic', 'suit', 'jacket', 'puffer', 'hoodie', 'sweater', 'tee', 'robe', 'bare'], WHITE = ['suit', 'jacket', 'puffer', 'hoodie', 'sweater', 'tee', 'robe', 'bare'];
const ball = ([x, y, z], r) => (X, Y, Z) => Math.hypot(X - x, Y - y, Z - z) - r, round = ([x, y, z], r) => [x - r, y - r, z - r, x + r, y + r, z + r];

test('the built-in ones, in their order', () => { // before anything is added below
  assert.deepEqual([...HAIRS], ['none', 'swept', 'bun', 'mohawk', 'buzz', 'crop', 'receding', 'part', 'curly', 'afro', 'bob', 'long', 'ponytail', 'braids', 'locs', 'wispy']);
  assert.deepEqual([...BEARDS], ['none', 'full', 'moustache', 'curtain', 'goatee', 'sideburns']);
  assert.deepEqual([...HATS], ['none', 'cone', 'beanie', 'cap', 'bucket', 'brim', 'hood', 'tall']);
  assert.deepEqual([...PROPS], ['none', 'flower', 'orb', 'staff', 'cane', 'crutch', 'book', 'bag']);
  assert.deepEqual([...PENDANTS], ['none', 'disc', 'drop', 'cross']);
  assert.deepEqual([...OUTFITS], ALL);
  assert.deepEqual([...CUTS], WHITE);
});
test('the outfits are in their order whichever module is loaded first', () => {
  for (const first of ['index', 'schema', 'wear']) {
    const code = `await import('./${first}.mjs'); const { OUTFITS, CUTS } = await import('./wear.mjs'), { OUTFITS: listed } = await import('./schema.mjs'); console.log(JSON.stringify([OUTFITS, CUTS, listed]));`;
    assert.deepEqual(JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: new URL('..', import.meta.url), encoding: 'utf8' })), [ALL, WHITE, ALL], first);
  }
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
// ---- outfits: a smock made with what the body hands every garment, registered with cloth and, the same solids, without
const smock = ({ b, rig, Y, ZF, hemOf, trunkOf, armOf, ended, follow, add, AX }) => {
  const hem = Y(hemOf(70)), tr = trunkOf(3, hem, b.hips + 4, b.hipDepth + 4), trunk = tr.f(), sleeves = [-1, 1].map((s) => ended(armOf(s, 2.5), s, 0.8)), X = AX(3);
  add('main', (x, y, z) => Math.min(trunk(x, y, z), sleeves[0](x, y, z), sleeves[1](x, y, z)), [-X, hem - 4, -b.hipDepth - 14, X, rig.shoulderY + 17, ZF + 16], 0.55, '#ffffff', 7, follow(sleeves, trunk));
  return tr;
};
const body = (outfit, more = {}) => partsOf(personOf({ ...more, outfit }), 'body'), names = (q) => q.parts.map((p) => p.name), part = (q, n) => q.parts.find((p) => p.name === n), main = (q) => q.parts.find((p) => MAIN.test(p.name));
/** How far forward a solid comes at (x, y). */
const front = (f, x, y) => { let z = 70; while (z > -30 && f(x, y, z) > 0) z -= 0.1; return z; };
/** A place `t` of the way down the arm on side `s`. */
const down = (q, s, t) => along(q.rig.shoulder(s), [s * 0.643, -0.766, 0], t * (q.rig.UA + q.rig.FA));
const TAILORED = { sleeve: 0.45, cuff: 'turned', collar: 'stand', front: 'buttons' };
test('an outfit from outside is cut round the body, tailored and worn under a necklace and a scarf', () => {
  definePart('outfit', 'test/smock', { white: true, solids: smock });
  assert.equal(OUTFITS.at(-1), 'test/smock', 'it is last in the list'); assert.deepEqual([...CUTS], WHITE, 'the cuts are still the package\'s own');
  const worn = (o = {}, more) => body({ style: 'test/smock', ...o }, more), plain = worn(), lowest = (q) => { const { V } = meshPart(main(q), [], 4); let y = 1e9; for (let i = 1; i < V.length; i += 16) y = Math.min(y, V[i]); return y; };
  assert.ok(meshPart(main(plain), [], 4).I.length, 'its body has a mesh'); assert.ok(main(plain).cut, 'white: it is coloured when drawn');
  const short = worn({ sleeve: 0.45 });
  for (const s of [-1, 1]) { const past = down(short, s, 0.57), arm = part(short, 'skinarm' + (s < 0 ? 'L' : 'R')); assert.ok(main(plain).f(...past) < 0, 'as cut, the sleeve goes on down the arm'); assert.ok(main(short).f(...past) > 0.5, 'sleeve: it ends where it is told'); assert.ok(arm && arm.f(...past) < 0, 'and the arm comes out of it'); assert.ok(main(short).f(...down(short, s, 0.33)) < 0, 'and no sooner'); }
  assert.deepEqual(names(worn({ cuff: 'turned' })).filter((n) => /^cuff/.test(n)), ['cuffL', 'cuffR'], 'cuff');
  assert.ok(part(worn({ collar: 'stand' }), 'neckline'), 'collar');
  const open = worn({ front: 'open' }), y = open.rig.hipY + open.rig.T * 0.6; assert.ok(front(part(open, 'under').f, 0, y) > front(main(open).f, 0, y), 'front: open, what is under it shows');
  const done = worn({ front: 'buttons' }), by = done.rig.shoulderY + 2, d = front(part(done, 'buttons').f, 0.8, by) - front(main(done).f, 0.8, by); assert.ok(d > 0.3 && d < 1.8, `front: its buttons lie on it (${d})`);
  const belted = worn({ belt: '#ff0000' }); assert.ok(part(belted, 'belt') && part(belted, 'clasp'), 'belt');
  const [high, mid, low] = [-1, 0, 1].map((length) => lowest(worn({ length }))); assert.ok(high > mid + 5 && mid > low + 5, `hem: it follows outfit.length (${high}, ${mid}, ${low})`);
  const decked = worn({ neck: 'scarf' }, { worn: { necklace: 2, pendant: 'disc' } }); for (const n of ['necklace', 'pendant', 'scarf']) assert.ok(meshPart(part(decked, n), [], 2).I.length, n);
});
test('an outfit can say it has no cloth to cut, as bare and hides do', () => {
  definePart('outfit', 'test/pelt', { white: true, noCloth: true, solids: smock });
  const past = (q) => down(q, 1, 0.57);
  for (const style of ['test/pelt', 'bare', 'hides']) { const plain = body({ style }), set = body({ style, ...TAILORED }); assert.deepEqual(names(set), names(plain), `${style} is as it was cut`);
    if (style !== 'test/pelt') for (const [i, p] of plain.parts.entries()) { const a = meshPart(p, [], 4), b = meshPart(set.parts[i], [], 4); assert.ok(a.I.length, `${style}: ${p.name} has a mesh`); for (const k of ['V', 'I']) assert.ok(Buffer.from(a[k].buffer).equals(Buffer.from(b[k].buffer)) /* not deepEqual: its diff of two meshes runs out of memory */, `${style}: the shape of ${p.name} is as it was cut`); } }
  const pelt = body({ style: 'test/pelt', ...TAILORED }), cloth = body({ style: 'test/smock', ...TAILORED });
  assert.ok(main(pelt).f(...past(pelt)) < 0, 'its sleeve is as long as it was cut');
  assert.ok(main(cloth).f(...past(cloth)) > 0.5, 'the same solids with cloth are cut short');
  assert.notDeepEqual(names(cloth), names(body({ style: 'test/smock' })), 'and have a cuff, a collar and buttons');
});
test('every outfit is cut round the bust', () => {
  assert.ok(OUTFITS.includes('test/smock'));
  for (const style of OUTFITS) {
    const [flat, full] = [0, 5].map((bust) => { const q = body({ style }, { build: { bust } }), b = personOf({ build: { bust } }).build, y = q.rig.hipY + (118.5 - 84) * q.rig.T / 49; return { q, z: Math.max(...q.parts.map((p) => front(p.f, b.chest * 0.43, y))) }; });
    assert.ok(full.z > flat.z + 2, `${style}: ${flat.z} -> ${full.z}`);
    if (/^(bare|hides)$/.test(style)) { assert.ok(part(full.q, 'tank'), `${style} has a tank top over a bust`); assert.ok(!part(flat.q, 'tank'), `${style} has none without`); }
  }
});
test('a name is taken once, and only these kinds of thing have names', () => {
  for (const [kind, name, list] of [['hair', 'crop', HAIRS], ['beard', 'full', BEARDS], ['outfit', 'suit', OUTFITS]]) { assert.throws(() => definePart(kind, name, { solids: () => null }), new RegExp(`${kind}.*${name}`)); assert.equal(list.filter((n) => n === name).length, 1); }
  assert.throws(() => definePart('hat', 'cap', { solids: () => ({ line: null, parts: [] }) }), /hat.*cap/); assert.equal(HATS.filter((n) => n === 'cap').length, 1);
  assert.throws(() => definePart('shoe', 'x', { solids: () => [] }), /shoe/);
  for (const part of [undefined, {}, { solids: [] }]) assert.throws(() => definePart('hat', 'test/empty', part), /hat.*test\/empty.*solids/);
  assert.ok(!HATS.includes('test/empty'));
  for (const part of [undefined, {}, { white: true }]) assert.throws(() => definePart('outfit', 'test/empty', part), /outfit.*test\/empty.*solids/);
  assert.ok(!OUTFITS.includes('test/empty'));
});
test('what nobody has defined is refused by name', () => {
  for (const s of [{ hair: { style: 'nope' } }, { beard: { style: 'nope' } }, { hat: { style: 'nope' } }, { prop: { style: 'nope' } }, { worn: { pendant: 'nope' } }, { outfit: { style: 'nope' } }]) assert.throws(() => partsOf(personOf(s)), /nope/);
  assert.throws(() => partsOf(personOf({ outfit: { style: 'nope' } }), 'body'), /outfit.*nope/);
  const p = personOf({ prop: { style: 'nope' } }); assert.deepEqual(holding(p, rigOf(p)), {});
});
