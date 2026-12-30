// What a reviewer found the other tests let through: each of these was wrong once.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { personOf, partsOf, sharesOf, rigOf } from '../index.mjs'; import { lookOf } from '../gl.mjs'; import { aged } from '../age.mjs';
/** The outermost surface along z at (x, y), looked for from `from` toward the middle. */
const edge = (parts, x, y, from) => { const s = Math.sign(from); for (let z = Math.abs(from); z > 0; z -= 0.1) if (parts.some((q) => q.f(x, y, z * s) < 0)) return z; return -1; };
test('what a figure is drawn with is the whole person: its shares know neither the tattoos nor how loose a sleeve is', () => {
  const p = personOf({ tattoo: { trunk: 1, arms: 0.5 }, outfit: { style: 'hoodie', loose: 1 }, uneven: { shoulder: 4 } }), rig = rigOf(p), look = lookOf(p, rig), head = sharesOf(p).find((s) => s.which === 'head');
  assert.deepEqual(look.tat.much.slice(0, 2), [1, 0.5]); assert.ok(Math.abs(look.arm[1] - rig.shoulder(1)[1]) < 1e-9); assert.ok(look.arm[2] > p.build.armR + 1);
  assert.equal(lookOf(personOf(head.settings), rig).tat, false, 'which is why it is not taken from a share'); assert.equal(lookOf(personOf({}), rigOf(personOf({}))).tat, false); });
test('hair that hangs behind lies on what is worn, on a straight back and a bent one', () => {
  const bad = []; for (const [n, s] of Object.entries({ long: { hair: { style: 'long', length: 30 } }, 'long, stooped': { hair: { style: 'long', length: 30 }, build: { stoop: 1 } }, 'long, hunched': { hair: { style: 'long', length: 30 }, build: { hump: 1 } }, 'long, at 85': aged({ body: 'feminine', hair: { style: 'long', length: 30 } }, 85), 'long, puffer': { hair: { style: 'long', length: 30 }, outfit: { style: 'puffer' } }, 'long, thin neck': { hair: { style: 'long', length: 30 }, build: { neck: 22 } }, 'swept tail': { hair: { style: 'swept', back: 40 }, outfit: { style: 'tee' } }, 'swept tail, puffer': { hair: { style: 'swept', back: 40 }, outfit: { style: 'puffer' } } })) {
    const { parts, rig } = partsOf(personOf(s)), hair = parts.filter((q) => q.name === 'hair'), on = parts.filter((q) => /^(main|coat|gown|under|knit)$/.test(q.name)); for (const y of [0, -4, -8, -12]) { const h = edge(hair, 0, rig.shoulderY + y, -60), c = edge(on, 0, rig.shoulderY + y, -60); if (h < 0 ? y > -8 : h < c - 0.5) bad.push(`${n} at ${y}: hair ${h.toFixed(1)}, cloth ${c.toFixed(1)}`); } } assert.deepEqual(bad, []); });
test('a tank top covers a bust of any size on any frame', () => {
  for (const bust of [2, 5, 9]) for (const [chest, shoulders] of [[20, 18], [27, 20], [38, 25], [30, 16], [38, 13]]) { const p = personOf({ build: { bust, chest, shoulders }, outfit: { style: 'bare' } }), { parts, rig } = partsOf(p), tank = parts.filter((q) => q.name === 'tank'), skin = parts.filter((q) => /^skin(torso|body)|^body$/.test(q.name)), y0 = rig.hipY + (118.5 - 84) * rig.T / 49, X = chest * 0.43, r = Math.min(chest * 0.42, 5.2 + bust * 0.45); assert.ok(tank.length && skin.length, 'worn');
    let bare = 0; for (let a = 0; a < 12; a++) for (const k of [0, 0.5, 0.85]) { const x = X + r * k * Math.cos(a * Math.PI / 6), y = y0 + (5.8 + bust * 0.45) * k * Math.sin(a * Math.PI / 6); if (edge(tank, x, y, 60) < edge(skin, x, y, 60)) bare++; } assert.equal(bare, 0, `bust ${bust}, chest ${chest}, shoulders ${shoulders}`); } });
test('another shoe is not another head', () => { const of = (shoe) => sharesOf({ outfit: { shoe, heel: 0 }, prop: { style: 'staff' } }).filter((s) => s.which !== 'body').map((s) => s.key); assert.deepEqual(of('boot'), of('shoe')); });
test('a flat top is flat on a curly head too', () => { const top = (flat) => { const { parts, rig } = partsOf(personOf({ hair: { style: 'curly', flat } })), h = parts.find((q) => q.name === 'hair'), at = (x) => { for (let y = 60; y > 0; y -= 0.1) if (h.f(x + rig.HD[0], y + rig.HD[1], rig.HD[2] - 2) < 0) return y; }; return Math.max(...[-9, 0, 9].map(at)) - Math.min(...[-9, 0, 9].map(at)); }; assert.ok(top(1) < 1 && top(0) > 1.5, `${top(1)} ${top(0)}`); });

test('a collar stands clear of the neck all the way round, or their edge is torn', () => {
  for (const definition of [0, 1]) for (const neckR of [4.4, 6]) {
    const { rig, parts } = partsOf(personOf({ hair: { style: 'none' }, build: { definition, neckR }, outfit: { style: 'tee' } })), top = rig.shoulderY + 11, cloth = parts.find((p) => p.name === 'main'), skin = parts.find((p) => p.name === 'skin');
    const out = (f, a) => { let r = 18; while (r > 0 && f(r * Math.sin(a), top, r * Math.cos(a) - 1) > 0) r -= 0.1; return r; }; // from outside: cloth is a shell
    for (const a of [0, 0.6, 1.2, 1.9, 2.6, 3.1]) assert.ok(out(cloth.f, a) - out(skin.f, a) > 1, `neck ${neckR}, definition ${definition}, at ${a}: ${(out(cloth.f, a) - out(skin.f, a)).toFixed(2)}`);
  }
});
