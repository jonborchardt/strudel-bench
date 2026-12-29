// Where one part meets the next: what is under a thing must not come out through it.
import test from 'node:test'; import assert from 'node:assert/strict';
import { personOf, rigOf, partsOf, folk } from '../index.mjs';

const solid = (p, name) => partsOf(personOf(p)).parts.find((q) => q.name === name).f;

test('a bare neck of any thickness stays inside the shoulders it stands on', () => {
  for (const style of ['bare', 'hides']) for (const neckR of [5, 10, 13, 16]) {
    const p = { build: { neckR }, outfit: { style } }, SY = rigOf(personOf(p)).shoulderY, skin = solid(p, 'skin'), body = solid(p, style === 'bare' ? 'skintorso' : 'body');
    for (let y = SY - 24; y <= SY + 4; y += 2) for (let a = 0; a < 6.28; a += 0.4) for (let r = 0; r < 20; r += 1) { const x = r * Math.sin(a), z = r * Math.cos(a) - 1; if (skin(x, y, z) < -0.05) assert.ok(body(x, y, z) < 0.05, `${style} ${neckR}: the neck is out at ${[x, y, z].map((v) => v.toFixed(1))}`); }
  }
});

test('a pointed ear is covered by a hood', () => {
  for (const point of [0.6, 1, 1.4]) {
    const p = { ears: { point }, hat: { style: 'hood' } }, rig = rigOf(personOf(p)), skin = solid(p, 'skin'), hat = solid(p, 'hat'); let far = 0, at;
    for (let y = -4; y < 12; y += 0.5) for (let z = -10; z < 0; z += 0.5) for (let x = 14; x < 40; x += 0.25) { const q = rig.inHead([x, y, z]); if (skin(...q) < 0 && x > far) { far = x; at = q; } }
    assert.ok(far > 18, 'there is an ear'); assert.ok(hat(...at) < 0, `point ${point}: its tip is out of the hood`);
  }
});

test('a large ear that stands out is covered by a hood', () => {
  for (const p of [{ ears: { size: 1.7, out: 1.7 }, hat: { style: 'hood' } }, { ears: { size: 1.4, out: 1.4 }, uneven: { ear: 1 }, hat: { style: 'hood' } }, folk(32)]) { const rig = rigOf(personOf(p)), skin = solid(p, 'skin'), hat = solid(p, 'hat');
  for (let y = -14; y < 11; y += 0.5) for (let z = -10; z < 5; z += 0.5) { let x = 40; while (x > 10 && skin(...rig.inHead([x, y, z])) > 0) x -= 0.25; if (x > 21) assert.ok(hat(...rig.inHead([x, y, z])) < 0, `out at ${[x, y, z]}`); } }
});

test('bare shoulders end inside their own bounds', () => {
  for (const build of [{ neck: 7, neckR: 14 }, { neck: 15 }, { neck: 20, neckR: 5 }, { neck: 6, neckR: 16, head: 1.2 }]) for (const [style, name] of [['bare', 'skintorso'], ['hides', 'body']]) {
    const { f, bounds: B } = partsOf(personOf({ build, outfit: { style } })).parts.find((q) => q.name === name); for (let x = -18; x <= 18; x += 1) for (let z = -18; z <= 22; z += 1) assert.ok(f(x, B[4], z) > 0, `${style} ${JSON.stringify(build)}: cut off at the top`);
  }
});
