// An ear's settings are independent: each moves the one measure it names and leaves the others.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { personOf, partsOf, DEFAULTS } from '../index.mjs';
const PLAIN = { hair: { style: 'none' }, beard: { style: 'none', moustache: false } };
/** How far the ear reaches out, up, down and to the back, in the head's own centimetres. */
function reach(ears) { const { rig: { HD, K }, parts } = partsOf(personOf({ ...PLAIN, ears })), f = parts.find((q) => q.name === 'skin').f, o = { out: 0, top: -99, low: 99, back: 99, wide: 0 }; let z0 = 99, z1 = -99;
  for (let x = 15.2; x < 34; x += 0.4) for (let y = -14; y < 16; y += 0.4) for (let z = -16; z < 6; z += 0.4) if (f(HD[0] + K * x, HD[1] + K * y, HD[2] + K * z) < 0) { o.out = Math.max(o.out, x); o.top = Math.max(o.top, y); o.low = Math.min(o.low, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } o.wide = z1 - z0; return o; }
const E0 = { out: 1.5 }, base = reach(E0), near = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m}: ${a} against ${b}`);
test('written out, the defaults are the ear as it was', () => assert.deepEqual(reach({ ...DEFAULTS.ears, ...E0 }), base));
test('a tip brings the top up and makes the ear no wider, and it stands out no further', () => { const q = reach({ ...E0, peak: 1 }); assert.ok(q.top > base.top + 1.5, `${q.top}`); near(q.wide, base.wide, 0.8, 'breadth'); near(q.out, base.out, 0.8, 'out'); near(q.low, base.low, 0.4, 'lobe'); });
test('length is not breadth, breadth is not length, and neither turns it out', () => { const l = reach({ ...E0, length: 1.4 }), w = reach({ ...E0, width: 1.4 }); assert.ok(l.top - l.low > base.top - base.low + 2.5); near(l.wide, base.wide, 0.8, 'breadth of a long one'); assert.ok(w.wide > base.wide + 0.8); near(w.top - w.low, base.top - base.low, 0.8, 'length of a broad one'); });
test('a lobe hangs lower and leaves the top alone', () => { const q = reach({ ...E0, lobe: 2 }), no = reach({ ...E0, lobe: 0 }); assert.ok(q.low < base.low - 0.8 && no.low > base.low + 0.4, `${q.low} ${base.low} ${no.low}`); near(q.top, base.top, 0.01, 'top'); });
