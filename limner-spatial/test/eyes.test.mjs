// The opening of an eye: its outline is what tells one kind of eye from another, so that is what is held here.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { personOf, partsOf, rigOf } from '../index.mjs'; import { lidsOf } from '../rig.mjs';
const eyes = (e) => personOf({ eyes: e }).eyes, arc = (u) => Math.sqrt(1 - u * u);
/** How far apart the lids stand at u, in a face at rest. */
const open = (e, u) => { const L = lidsOf(eyes(e)) ?? { upper: () => 0, lower: () => 0 }; return 0.4 * arc(u) + L.upper(u) - (L.lower(u) - 0.52 * arc(u)); }, middle = (e, u) => { const L = lidsOf(eyes(e)); return (0.4 * arc(u) + L.upper(u) + L.lower(u) - 0.52 * arc(u)) / 2; };
test('left alone, the lids are the plain half shells they were', () => { assert.equal(lidsOf(eyes({})), null); assert.equal(rigOf(personOf({})).ER, 2.75); });
test('an opening is narrowed, drawn out and pointed without its height changing', () => {
  for (const e of [{ wide: 0.7 }, { almond: 1 }, { almond: 0.4 }]) { assert.ok(Math.abs(open(e, 0) - open({}, 0)) < 0.01, JSON.stringify(e)); assert.ok(open(e, 0.98) < 0.02 && open(e, -0.98) < 0.02, JSON.stringify(e)); }
  assert.ok(open({ wide: 0.7 }, 0.75) <= 0 && open({}, 0.75) > 0.5); assert.ok(open({ almond: 1 }, 0.75) < 0.75 * open({}, 0.75));
  assert.ok(Math.abs(open({ wide: 1.3 }, 0) * 1.3 - open({}, 0)) < 0.01, 'a wider ball, no higher an opening'); assert.ok(rigOf(personOf({ eyes: { wide: 1.3 } })).ER > 3.5);
});
test('each corner, the peak and the lower lid move alone', () => {
  assert.ok(middle({ outer: 1 }, 0.9) - middle({ outer: -1 }, 0.9) > 0.3); assert.ok(Math.abs(middle({ outer: 1 }, -0.9) - middle({ outer: -1 }, -0.9)) < 1e-9); assert.ok(middle({ inner: 1 }, -0.9) - middle({ inner: -1 }, -0.9) > 0.3);
  assert.ok(open({ peak: 1 }, 0.5) > open({ peak: 1 }, -0.5) + 0.15); assert.ok(open({ lower: 1 }, 0) - open({ lower: -1 }, 0) > 0.4);
});
test('lashes come out from under a hood, never through it', () => {
  for (const e of [{ hood: 1, lash: 1, lashes: 1 }, { crease: -1, lash: 1, lashes: 1, lashCurl: 1 }, { hood: 0.6, almond: 1, lash: 1 }]) {
    const { rig, parts } = partsOf(personOf({ eyes: e })), lash = parts.find((p) => p.name === 'lashR'), fold = parts.find((p) => p.name === 'foldR'), K = rig.K, c = rig.inHead(rig.eye(1)), R = rig.ER * K; let through = 0, all = 0;
    for (let x = -1; x <= 1; x += 0.04) for (let y = 0.1; y <= 1; y += 0.04) { const at = (r) => [c[0] + x * r, c[1] + y * r, c[2] + Math.sqrt(Math.max(0, 1 - x * x - y * y)) * r]; if (x * x + y * y > 0.95 || fold.f(...at(R + 0.5 * K)) > -0.1) continue; all++; for (let r = R + 1 * K; r < R + 1.7 * K; r += 0.1) if (lash.f(...at(r)) < 0) { through++; break; } }
    assert.ok(all > 40, `${all} places looked at`); assert.ok(through / all < 0.12, `${JSON.stringify(e)}: ${through} of ${all}`);
  }
});
test('with no bags the cheek runs up into the lower lid; with them there is a line between the two', () => {
  /** How far the skin lies inside the ball the lower lid is part of, a little below the lid, at its widest. */
  const step = (e) => { const p = personOf({ eyes: e }), { rig, parts } = partsOf(p, 'head'), f = parts.find((q) => q.name === 'skin').f, [x, y, z] = rig.eye(1), R = rig.ER + 0.63; return Math.max(...[0.6, 0.7, 0.8].map((a) => f(...[x, y - R * Math.sin(a), z + R * Math.cos(a)].map((v, i) => rig.HD[i] + v * rig.K)))) / rig.K; };
  assert.ok(step({ bags: 0 }) < 0.15, `${step({ bags: 0 })}`); assert.ok(step({ bags: 1 }) > 0.5, `${step({ bags: 1 })}`); assert.ok(step({ bags: 0.5 }) < step({ bags: 1 }) && step({ bags: 0.5 }) > step({ bags: 0 })); for (const e of [{ size: 1.3, bags: 0 }, { depth: 1, bags: 0 }]) assert.ok(step(e) < 0.3, JSON.stringify(e) + step(e));
});
