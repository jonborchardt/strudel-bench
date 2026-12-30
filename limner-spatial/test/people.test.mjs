import { test } from 'node:test'; import assert from 'node:assert/strict';
import { PEOPLE, personOf, rigOf, partsOf, meshPart, poseOf, restOf, walk, FACES, BONES, SETS } from '../index.mjs'; import { folk, asBody, KINDS } from '../folk.mjs'; import { HAIRS, HATS } from '../hair.mjs'; import { measure } from '../measure.mjs';
const { abs } = Math;
const cast = Object.entries(PEOPLE).map(([n, p]) => { const person = personOf(p); return [n, person, partsOf(person)]; });
const at = (bones, name, p) => { const m = bones.slice(16 * BONES.indexOf(name)); return [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]); };

for (const [name, person, { parts }] of cast) test(`${name}: every part is a mesh inside its bounds, on known bones`, () => {
  for (const q of parts) { const { V, I } = meshPart(q, parts, 3.2); assert.ok(I.length > 30, q.name + ' is empty'); assert.ok(V.every(Number.isFinite), q.name);
    // necks, trouser legs, boot tops and the strap's back are cut off where something covers them; nothing else may reach its bounds
    if (!/^(skin|trousers|strap|boot|sole)/.test(q.name)) for (let i = 0; i < V.length; i += 16) for (let a = 0; a < 3; a++) assert.ok(V[i + a] > q.bounds[a] && V[i + a] < q.bounds[a + 3] - q.cell, `${q.name} is cut by its bounds on ${'xyz'[a]}`);
    for (let i = 0; i < V.length; i += 16) { const w = V[i + 13] + V[i + 14] + V[i + 15]; assert.ok(abs(w - 1) < 1e-4, `${q.name}: weights sum to ${w}`); assert.ok(V[i + 13] >= -1e-6 && V[i + 14] >= -1e-6 && V[i + 15] >= -1e-6, q.name); } }
});
test('the same settings give the same mesh, and an unknown setting is refused', () => { const p = personOf(PEOPLE.tinker), cut = () => { const { parts } = partsOf(p); return meshPart(parts[parts.findIndex((q) => q.name === 'beard')], parts, 3).V; }; assert.deepEqual(cut(), cut()); assert.throws(() => personOf({ nose: { lenght: 2 } }), /lenght/); });
test('every pose is finite, and planted feet stay where they were put', () => { for (const [name, person] of cast) { const g = rigOf(person); for (const f of Object.values(FACES)) assert.ok(poseOf(g, { ...restOf(person), ...f }).every(Number.isFinite), name);
  const q = restOf(person, { yaw: 0.5 }); let still = 0; for (let t = 0; t < 4.3; t += 1 / 30) for (const s of [-1, 1]) { const k = s < 0 ? 'footL' : 'footR', a = poseOf(g, walk(g, q, t)), b = poseOf(g, walk(g, q, t + 1 / 30)), A = at(a, k, g.ankle(s)), B = at(b, k, g.ankle(s)); if (walk(g, q, t).foot[s < 0 ? 0 : 1].y === 0 && walk(g, q, t + 1 / 30).foot[s < 0 ? 0 : 1].y === 0) { still++; assert.ok(Math.hypot(A[0] - B[0], A[2] - B[2]) < 0.4, `${name} slides ${Math.hypot(A[0] - B[0], A[2] - B[2])} at ${t}`); } } assert.ok(still > 60); } });
test('nothing on a head floats: the ears are joined to it, whatever the skull and the jaw', () => {
  const loose = (s) => { const { parts, rig } = partsOf(personOf(s), 'head'), f = parts.find((q) => q.name === 'skin').f, K = rig.K, H = rig.HD, h = 0.8, [X, Y, Z] = [32, 30, 26], g = new Uint8Array(X * Y * Z), id = (i, j, k) => (k * Y + j) * X + i; let left = 0;
    for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) left += g[id(i, j, k)] = f(H[0] + K * i * h, H[1] + K * (j * h - 12), H[2] + K * (k * h - 12)) < 0 ? 1 : 0;
    const todo = [id(0, 15, 12)]; g[todo[0]] = 0; while (todo.length) { left--; const c = todo.pop(), i = c % X, j = ((c / X) | 0) % Y, k = (c / X / Y) | 0; for (const [a, b, d] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const x = i + a, y = j + b, z = k + d, m = id(x, y, z); if (x >= 0 && y >= 0 && z >= 0 && x < X && y < Y && z < Z && g[m]) { g[m] = 0; todo.push(m); } } } return left; };
  for (const kind of Object.keys(KINDS)) for (const seed of [4, 7]) assert.ok(loose(folk(seed, kind)) < 20, `${kind} ${seed}`); // a few points are only the grid's own crumbs; the smallest ear is about 50
  for (const width of [0.72, 1.2]) for (const jaw of [0.62, 1.35]) for (const out of [0.6, 1.8]) assert.ok(loose({ head: { width, jaw, height: 1.35, cheek: 0.3, ridge: 0.1 }, ears: { size: 0.4, out }, hair: { style: 'none' } }) < 20, `${width} ${jaw} ${out}`);
});
test('every set fits the packed corners: a floor that does not folds away and leaves a perfect mirror', () => { for (const [name, set] of Object.entries(SETS)) { assert.ok(set.alpha >= 0.9 && set.alpha <= 1, name); for (const { V } of set.meshes()) for (let i = 0; i < V.length; i += 16) for (let a = 0; a < 3; a++) assert.ok(abs(V[i + a]) < 1638, `${name}: ${V[i + a]} on ${'xyz'[a]}`); } });
test('a body is the same person built the other way', () => {
  for (const kind of Object.keys(KINDS)) for (let s = 0; s < 12; s++) {
    const f = folk(s, kind, 'feminine'), m = folk(s, kind, 'masculine'); assert.equal(f.skin, m.skin); assert.deepEqual(f.eyes.iris, m.eyes.iris); assert.ok(f.build.bust > 0 && !m.build.bust, kind); assert.equal(f.beard.style, 'none'); assert.ok(f.build.shoulders <= m.build.shoulders, kind);
    assert.deepEqual(folk(s, kind), folk(s, kind).body === 'feminine' ? f : m);
  }
  assert.throws(() => folk(1, 'human', 'nobody')); assert.throws(() => asBody({}, 'nobody'));
});
test('a bare chest with a bust always has a tank top over it, and no skin comes through', () => {
  for (const kind of ['human', 'orc', 'giant', 'goblin']) for (const style of ['bare', 'hides']) {
    const p = folk(3, kind, 'feminine'), { parts } = partsOf(personOf({ ...p, outfit: { ...p.outfit, style } }), 'body'), tank = parts.find((q) => q.name === 'tank'), skin = parts.find((q) => q.name === (style === 'bare' ? 'skintorso' : 'body')); assert.ok(tank, kind + style);
    const b = p.build, rig = rigOf(personOf(p)), y0 = rig.hipY + (118.5 - 84) * rig.T / 49; const front = (q, x, y) => { let z = 60; while (z > 0 && q.f(x, y, z) > 0) z -= 0.1; return z; };
    for (const dx of [-0.43, -0.3, 0, 0.3, 0.43]) for (const dy of [-3, 0, 2]) assert.ok(front(tank, dx * b.chest, y0 + dy) > front(skin, dx * b.chest, y0 + dy), `${kind} ${style} ${dx} ${dy}`);
    assert.ok(!partsOf(personOf({ ...folk(3, kind, 'masculine'), outfit: { style } }), 'body').parts.some((q) => q.name === 'tank'));
  }
});
test('no hair comes out through the top of a hat', () => {
  for (const hair of HAIRS) for (const hat of HATS) { if (hat === 'none') continue; const { rig, parts } = partsOf(personOf({ hair: { style: hair, volume: 1.4, stray: 1 }, hat: { style: hat } }), 'head'), { HD, K } = rig, h = parts.find((q) => q.name === 'hair'); if (!h) continue; for (let y = 17; y < 44; y += 1.5) for (let a = 0; a < 6.28; a += 0.4) for (const r of [6, 12, 18, 24]) assert.ok(h.f(HD[0] + K * r * Math.cos(a), HD[1] + K * y, HD[2] + K * (r * Math.sin(a) - 3)) > 0, `${hair} under ${hat} at ${y}`); }
});
test('the faintest bags under the eyes are faint, not a shelf across the face', () => { const wide = (bags) => measure(personOf({ ...folk(45, 'human'), eyes: { ...folk(45, 'human').eyes, bags } })).cheekWidth; for (const b of [0.01, 0.04, 0.08, 0.12, 0.2]) assert.ok(abs(wide(b) - wide(0)) < 1.5, `${b}: ${wide(b)} against ${wide(0)}`); });
