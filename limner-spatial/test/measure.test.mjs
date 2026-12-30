// What a person measures, read off the solids: the check that a setting does to the sculpture what its name says.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { personOf, rigOf, partsOf, meshPart, folk, poseOf, restOf, FACES, BONES } from '../index.mjs'; import { ITEMS, GROUPS } from '../schema.mjs'; import { measure, faceDistance } from '../measure.mjs';
export const PLAINLY = { hair: { style: 'none' }, beard: { style: 'none', moustache: false }, head: { boxy: false, lines: 0 }, nose: { bend: 0 }, outfit: { style: 'tee' } };
const lay = (o, path, v) => { const [a, b] = path.split('.'); return { ...o, [a]: { ...o[a], [b]: v } }; };
/** A plain person with these settings, by path. */
const one = (ov = {}, base = PLAINLY) => personOf(Object.entries(ov).reduce((o, [k, v]) => lay(o, k, v), base)), m = (ov, base) => measure(one(ov, base));

test('legs raise the height by what the rig says', () => { const a = one({ 'build.legs': 0.9 }), b = one({ 'build.legs': 1.2 }); assert.ok(Math.abs(measure(b).height - measure(a).height - (rigOf(b).height - rigOf(a).height)) < 1); });
test('widths and lengths follow their settings', () => {
  assert.ok(m({ 'head.width': 1.1 }).faceWidth > m({ 'head.width': 0.8 }).faceWidth * 1.1); assert.ok(m({ 'nose.out': 1.4 }).noseOut > m({ 'nose.out': 0.6 }).noseOut * 1.4);
  assert.ok(m({ 'build.waist': 30 }).waistWidth > m({ 'build.waist': 15 }).waistWidth * 1.5); assert.ok(m({ 'build.arms': 1.2 }).armReach > m({ 'build.arms': 0.9 }).armReach * 1.15);
  assert.ok(m({ 'outfit.style': 'overcoat' }).hem < m({ 'outfit.style': 'suit' }).hem - 20);
});
test('parts are named as they are worn', () => { assert.ok(m({ 'beard.style': 'full' }).parts.includes('beard')); assert.ok(!m().parts.includes('beard')); });
test('a face is no distance from itself, and some from another', () => { const a = m(), b = m({ 'nose.length': 1.4, 'head.jaw': 0.8 }); assert.equal(faceDistance(a, a), 0); assert.ok(faceDistance(a, b) > 0.2); assert.equal(faceDistance(a, b), faceDistance(b, a)); });
test('a crowd is not one family: whoever is most like you is still somebody else', () => { const M = Array.from({ length: 40 }, (_, i) => measure({ ...folk(i + 1, 'human'), outfit: { style: 'tee' } })), near = M.map((a, i) => Math.min(...M.filter((_, j) => j !== i).map((b) => faceDistance(a, b)))).sort((a, b) => a - b); assert.ok(near[20] > 1.1 && near[0] > 0.7, `${near[20]}, ${near[0]}`); });
test('everything measured is a number, on every kind', () => { for (const kind of ['human', 'gnome', 'goblin', 'visitor', 'giant']) for (const body of ['feminine', 'masculine']) for (const [k, v] of Object.entries(measure(personOf(folk(2, kind, body))))) if (k !== 'parts') assert.ok(Number.isFinite(v), `${kind} ${body} ${k}: ${v}`); });

const faceItems = GROUPS.filter((g) => ['head', 'eyes and brows', 'nose, mouth, ears', 'uneven', 'marks'].includes(g.name)).flatMap((g) => g.items).filter((c) => c.kind === 'num');
const ends = { low: () => 'min', high: () => 'max', mixed: (i) => (i % 2 ? 'min' : 'max'), 'mixed the other way': (i) => (i % 2 ? 'max' : 'min') };
for (const [name, end] of Object.entries(ends)) for (const more of [{}, { beard: { style: 'full' }, glasses: { style: 'round' }, hair: { style: 'long' } }]) test(`all face settings at their ends (${name}${more.beard ? ', bearded, with glasses' : ''}): whole meshes, in reach of the packed corners`, () => {
  const p = one(Object.fromEntries(faceItems.map((c, i) => [c.path, c[end(i)]])), { ...PLAINLY, ...more }), { parts } = partsOf(p, 'head');
  for (const q of parts) { const { V, I } = meshPart(q, parts, 4 * (q.cell < 0.3 ? 0.6 : 1)); assert.ok(I.length > 12, `${q.name} is empty`); for (let i = 0; i < V.length; i += 16) { for (let a = 0; a < 16; a++) if (!Number.isFinite(V[i + a])) assert.fail(`${q.name} has a hole in it`); for (let a = 0; a < 3; a++) assert.ok(Math.abs(V[i + a]) < 327, q.name); } }
});

// ---- the bones: each setting, from end to end, moves the measure it is named for, and never the eyes
const moves = (path, key, { least = 0.05, sign = 1, base = {}, cm = 1 } = {}) => test(`${path} moves ${key}`, () => {
  const c = ITEMS[path]; assert.ok(c, 'no such setting'); const a = m({ ...base, [path]: c.min }), b = m({ ...base, [path]: c.max }), d = (b[key] - a[key]) * sign; assert.ok(d > Math.abs(a[key]) * least || d > cm, `${key}: ${a[key]} to ${b[key]}`); if (!path.startsWith('eyes')) assert.equal(a.eyeGap, b.eyeGap); });
moves('head.depth', 'headDepth'); moves('head.crown', 'crownShare'); moves('head.forehead', 'foreheadSlope', { sign: -1 }); moves('head.cheekY', 'cheekHeight'); moves('head.cheekOut', 'cheekWidth'); moves('head.hollow', 'cheekHollow'); moves('head.plump', 'cheekFull'); moves('head.jowl', 'jowl'); moves('head.jawAngle', 'jawWidth'); moves('head.chinWidth', 'chinWidth'); moves('head.chinOut', 'chinOut');
test('high wide cheekbones over hollow cheeks, both at once', () => { const a = m(), b = m({ 'head.hollow': 1.2, 'head.cheekOut': 1.3 }); assert.ok(b.cheekWidth > a.cheekWidth * 1.04, `${a.cheekWidth} ${b.cheekWidth}`); assert.ok(b.cheekHollow > a.cheekHollow + 0.8, `${a.cheekHollow} ${b.cheekHollow}`); });
test('the hair lies on the skull whatever its shape', () => {
  for (const style of ['crop', 'buzz', 'part', 'long', 'swept']) for (const over of [{}, { depth: 1.2, crown: 1, forehead: 1 }, { depth: 0.82, crown: -1, forehead: -1 }, { depth: 1.2, crown: -1, forehead: -1 }]) {
    const { rig, parts } = partsOf(personOf({ ...PLAINLY, head: { ...PLAINLY.head, ...over }, hair: { style } }), 'head'), skin = parts.find((q) => q.name === 'skin').f, hair = parts.find((q) => q.name === 'hair').f, H = rig.HD, K = rig.K;
    for (let a = 1.75 * Math.PI; a < 3.2 * Math.PI; a += 0.3) for (const up of [0.5, 0.8, 1.1, 1.4]) { const d = [Math.cos(up) * Math.sin(a), Math.sin(up), -Math.abs(Math.cos(up) * Math.cos(a))], hit = (f) => { let t = 60; while (t > 0 && f(H[0] + d[0] * t, H[1] + 4 * K + d[1] * t, H[2] - 3 * K + d[2] * t) > 0) t -= 0.1; return t; }, s = hit(skin), h = hit(hair); assert.ok(h > s - 0.6 && /* a parting shows the scalp */ h < s + 14, `${style} ${JSON.stringify(over)} at ${a.toFixed(2)}, ${up}: skin ${s.toFixed(1)}, hair ${h.toFixed(1)}`); }
  }
});
test('a full beard covers the flesh of a heavy jaw', () => {
  for (const jaw of [{ jowl: 1.5, plump: 1.3 }, { chinWidth: 1.6, chinOut: 5 }, { jawAngle: 1, jowl: 1.5, jaw: 1.12, boxy: true }]) { const { rig, parts } = partsOf(personOf({ ...PLAINLY, head: { ...PLAINLY.head, ...jaw }, beard: { style: 'full' } }), 'head'), at = (n) => { const f = parts.find((q) => q.name === n).f; return (a, y) => { let t = 40; while (t > 0 && f(rig.HD[0] + rig.K * t * Math.sin(a), rig.HD[1] + rig.K * y, rig.HD[2] + rig.K * t * Math.cos(a)) > 0) t -= 0.1; return t; }; }, skin = at('skin'), beard = at('beard');
    for (let a = 0.45; a < 1.3; a += 0.15) for (const d of [-1, -3.5, -6]) if (skin(a, rig.my + d) > 9) /* nearer in is the neck */ assert.ok(beard(a, rig.my + d) > skin(a, rig.my + d), `${JSON.stringify(jaw)} at ${a.toFixed(2)}, ${d}: beard ${beard(a, rig.my + d).toFixed(1)}, skin ${skin(a, rig.my + d).toFixed(1)}`); }
});

// ---- noses: other shapes, not other sizes
moves('nose.point', 'tipWidth', { sign: -1, least: 0.4, cm: 99 }); moves('nose.angle', 'tipAngle', { cm: 0.25 }); moves('nose.nostril', 'noseWidth'); moves('nose.bridge', 'bridgeWidth'); moves('nose.root', 'noseRoot'); moves('nose.hook', 'noseCurve');
test('a tip that turns up is not a shorter nose', () => { const l = [-1, 0, 1].map((a) => m({ 'nose.angle': a }).noseLength); for (const v of l) assert.ok(Math.abs(v / l[1] - 1) < 0.1, l.join()); });
test('an aquiline, a scooped and a pointed nose are further apart than two sizes of one', () => {
  const [a, b, c] = [{ 'nose.hook': 1.4 }, { 'nose.hook': -1.2 }, { 'nose.point': 1 }].map((o) => m(o)), size = faceDistance(m({ 'nose.length': 0.9 }), m({ 'nose.length': 1.08 })); for (const [x, y] of [[a, b], [a, c], [b, c]]) assert.ok(faceDistance(x, y) > size, `${faceDistance(x, y)} against ${size}`); });
test('no daylight between a nose and its face', () => { for (const o of [{ 'nose.hook': 1.4, 'nose.angle': -0.5, 'nose.length': 1.15 }, { 'nose.point': 0.9, 'nose.length': 1.5, 'nose.out': 1.4, 'nose.angle': -1, 'nose.width': 0.55 }, { 'nose.point': 1, 'nose.out': 1.7, 'nose.hook': 1.6, 'nose.width': 0.35, 'nose.bridge': 0.4 }]) {
  const { rig, parts } = partsOf(one(o), 'head'), f = parts.find((q) => q.name === 'skin').f, H = rig.HD, K = rig.K; for (let y = 1; y > -5.4 * (o['nose.length'] ?? 1); y -= 0.25) { let z = 45; while (f(H[0], H[1] + y * K, H[2] + z * K) > 0) z -= 0.1; for (z -= 0.3; z > 4; z -= 0.1) assert.ok(f(H[0], H[1] + y * K, H[2] + z * K) < 0, `${JSON.stringify(o)} at ${y}, ${z.toFixed(1)}`); } } });

// ---- eyes and brows
moves('eyes.depth', 'eyeDepth', { cm: 0.8 });
test('eyes that are built wide open still blink shut, and tilt as they are built', () => {
  const bone = (ov, q) => { const p = one(ov), b = poseOf(rigOf(p), { ...restOf(p), ...FACES.neutral, ...q }), i = 16 * BONES.indexOf('lidUR'), h = 16 * BONES.indexOf('head'); return [b.slice(i, i + 12), b.slice(h, h + 12)]; }, up = (ov, q) => { const [l, h] = bone(ov, q); return Math.atan2(l[4] * h[8] + l[5] * h[9] + l[6] * h[10], l[4] * h[4] + l[5] * h[5] + l[6] * h[6]); }; // how far the lid is turned on the head about x
  assert.ok(up({ 'eyes.lidded': 1.3 }) < up() - 0.1, 'wider'); assert.ok(up({ 'eyes.lidded': 0.6 }) > up() + 0.1, 'narrower'); assert.ok(Math.abs(up({ 'eyes.lidded': 1.3 }, { blink: 1 }) - up({}, { blink: 1 })) < 1e-9, 'blink');
  assert.notDeepEqual(bone({ 'eyes.tilt': 0.3 }), bone()); });
test('a face at rest is the same left and right', () => { const q = { ...restOf(one()), ...FACES.neutral }; for (const k of ['open', 'brow', 'browTilt']) assert.equal(q[k][0], q[k][1], k); assert.deepEqual([q.slant, q.smile, q.skew], [0, 0, 0]); });
test('brows run as long, as far apart and as tilted as they are asked to', () => { const span = (ov) => { const { parts, rig } = partsOf(one(ov), 'head'), q = parts.find((x) => x.name === 'browR'), { V } = meshPart(q, parts, 1.5); let a = 99, b = 0, ya = 0, yb = 0; for (let i = 0; i < V.length; i += 16) { if (V[i] < a) { a = V[i]; ya = V[i + 1]; } if (V[i] > b) { b = V[i]; yb = V[i + 1]; } } return { in: a / rig.K, long: (b - a) / rig.K, rise: ya - yb }; }, o = span(); assert.ok(span({ 'brows.length': 1.3 }).long > o.long * 1.15); assert.ok(span({ 'brows.gap': -1 }).in < 0.3 && span({ 'brows.gap': 1.5 }).in > o.in + 1); assert.ok(span({ 'brows.tilt': 1 }).rise > o.rise + 1); });
