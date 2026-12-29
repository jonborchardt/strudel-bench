// What a person measures, read off the solids: the check that a setting does to the sculpture what its name says.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { personOf, rigOf, partsOf, meshPart, folk } from '../index.mjs'; import { ITEMS, GROUPS } from '../schema.mjs'; import { measure, faceDistance } from '../measure.mjs';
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
test('everything measured is a number, on every kind', () => { for (const kind of ['human', 'gnome', 'goblin', 'visitor', 'giant']) for (const body of ['feminine', 'masculine']) for (const [k, v] of Object.entries(measure(personOf(folk(2, kind, body))))) if (k !== 'parts') assert.ok(Number.isFinite(v), `${kind} ${body} ${k}: ${v}`); });

const faceItems = GROUPS.filter((g) => ['head', 'eyes and brows', 'nose, mouth, ears', 'uneven', 'marks'].includes(g.name)).flatMap((g) => g.items).filter((c) => c.kind === 'num');
const ends = { low: () => 'min', high: () => 'max', mixed: (i) => (i % 2 ? 'min' : 'max'), 'mixed the other way': (i) => (i % 2 ? 'max' : 'min') };
for (const [name, end] of Object.entries(ends)) for (const more of [{}, { beard: { style: 'full' }, glasses: { style: 'round' }, hair: { style: 'long' } }]) test(`all face settings at their ends (${name}${more.beard ? ', bearded, with glasses' : ''}): whole meshes, in reach of the packed corners`, () => {
  const p = one(Object.fromEntries(faceItems.map((c, i) => [c.path, c[end(i)]])), { ...PLAINLY, ...more }), { parts } = partsOf(p, 'head');
  for (const q of parts) { const { V, I } = meshPart(q, parts, 4 * (q.cell < 0.3 ? 0.6 : 1)); assert.ok(I.length > 12, `${q.name} is empty`); for (let i = 0; i < V.length; i += 16) { for (let a = 0; a < 16; a++) if (!Number.isFinite(V[i + a])) assert.fail(`${q.name} has a hole in it`); for (let a = 0; a < 3; a++) assert.ok(Math.abs(V[i + a]) < 327, q.name); } }
});
