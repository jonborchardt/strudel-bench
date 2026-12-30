// The face is one surface: whatever is asked of it together, it has no step in it, and its mouth fits on its front.
import test from 'node:test'; import assert from 'node:assert/strict';
import { personOf, rigOf, partsOf } from '../index.mjs'; import { faceSolid } from '../face.mjs'; import { ell, frontOf } from '../solids.mjs'; import { ITEMS } from '../schema.mjs';
const surface = (head, more = {}) => { const p = personOf({ head: { width: 0.92, jaw: 0.92, boxy: false, ...head }, ...more }), h = p.head; return { p, rig: rigOf(p), f: faceSolid(p, rigOf(p), ell(0, 7 * h.height, -2.5, 15.2 * h.width, 14.5 * h.height, 17), { bearded: false }).face }; };
/** How far the front goes in or out over a twentieth of a centimetre up, at the worst place away from the eyes. */
const step = (f, my) => { let worst = 0; for (const x of [0, 1, 4, 8]) { let was = null; for (let y = my - 4; y < 13; y += 0.05) { if (y > -4.6 && y < 4.4 && x) { was = null; continue; } const z = frontOf(f, x, y); if (z < 6) { was = null; continue; } if (was !== null) worst = Math.max(worst, Math.abs(z - was)); was = z; } } return worst; };
test('no setting of the skull or the flesh puts a step in the face', () => {
  const each = Object.values(ITEMS).filter((c) => /^head\./.test(c.path) && c.max !== undefined && !/lines|folds|cleft|neckFolds/.test(c.path)); assert.ok(each.length > 18);
  for (const c of each) for (const v of [c.min, c.max]) { const { f, rig } = surface({ [c.path.split('.')[1]]: v }); const s = step(f, rig.my); assert.ok(s < 0.3, `${c.path} ${v}: ${s.toFixed(2)}`); }
});
test('the new ones do what they say', () => {
  const at = (head, x, y) => frontOf(surface(head).f, x, y), my = -12.9; assert.ok(at({ temples: 1 }, 10, 7) < at({}, 10, 7) - 0.6); assert.ok(at({ temples: -1 }, 10, 7) > at({}, 10, 7) + 0.6); assert.ok(at({ midface: 1 }, 0, -7) > at({ midface: -1 }, 0, -7) + 2); assert.ok(at({ muzzle: 1 }, 0, my) > at({}, 0, my) + 0.8); assert.ok(at({ cleft: 1 }, 0, -18) < at({}, 0, -18) - 0.4);
  const under = (u) => { const { f } = surface({ underchin: u }); let y = -40; while (f(0, y, 5) > 0) y += 0.1; return y; }; assert.ok(under(1) < under(0) - 1.5);
});
test('a mouth is never wider than the front of its face', () => { for (const jaw of [0.62, 0.8, 1, 1.35]) { const { rig, f } = surface({ jaw }, { mouth: { width: 1.7 } }); assert.ok(frontOf(f, rig.mouthR, rig.my) > 6.5, `jaw ${jaw}`); } });
