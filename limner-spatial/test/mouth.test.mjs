// The lips lie on the face and the teeth behind it, however wide, thin or narrow any of them is.
import test from 'node:test'; import assert from 'node:assert/strict';
import { personOf, rigOf, partsOf, folk } from '../index.mjs';
const of = (o) => { const p = personOf({ ...o, beard: { style: 'none', moustache: false } }), rig = rigOf(p), { parts } = partsOf(p, 'head'); return { rig, f: (n) => { const q = parts.filter((x) => n.test(x.name)); return (x, y, z) => Math.min(...q.map((o) => o.f(...rig.inHead([x, y, z])))); } }; };

test('a wide or a thin lip shows all the way to the corner', () => {
  for (const o of [{}, ...[[1.3, 0.85], [1.35, 0.52], [1, 0.52], [1.5, 1.2]].map(([width, full]) => ({ mouth: { width, full }, head: { width: 1.05, folds: 1 } })), folk(34), folk(36)]) { const { rig, f } = of(o), skin = f(/^skin$/), lip = f(/^lip/), { width, full } = personOf(o).mouth, w = personOf(o).head.width, mw = 4.6 * width;
    for (const x of [0.2, 0.45, 0.6, 0.75, 0.88]) for (const s of [-1, 1]) { let shown = false; for (let y = rig.my - 1.4; y < rig.my + 1.4 && !shown; y += 0.1) { let z = 24; while (z > 4 && skin(s * x * mw, y, z) > 0 && lip(s * x * mw, y, z) > 0) z -= 0.05; shown = lip(s * x * mw, y, z) <= 0.02; } assert.ok(shown, `width ${width}, full ${full}, face ${w}: no lip at ${x} of the way`); } }
});
test('teeth stay behind the skin beside the mouth', () => {
  for (const head of [{ width: 0.78, jaw: 0.84 }, { width: 1, jaw: 0.88, hollow: 1 }, { jaw: 0.8, jawAngle: 1 }].map((head) => ({ mouth: { width: 1.4 }, head })).concat(folk(36))) { const { rig, f } = of(head), skin = f(/^skin$/), teeth = f(/^teeth$/), mw = 4.6 * personOf(head).mouth.width; for (let x = -mw; x <= mw; x += 0.4) for (const y of [rig.my + 1.2, rig.my + 1.8, rig.my + 2]) for (let z = 6; z < 22; z += 0.25) if (teeth(x, y, z) < 0) assert.ok(skin(x, y, z) < -0.5, `out at ${[x, y, z]}`); }
});
