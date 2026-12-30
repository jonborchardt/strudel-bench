// What the site stands on: the settings list, the links, the seeded people, and cutting a part in layers.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { createHash } from 'node:crypto';
import { DEFAULTS, KINDS, folk, personOf, partsOf, meshPart, packMesh, repaint, poseOf, sharesOf, STANCES, wornBy } from '../index.mjs';
import { DESCRIBED, NAMES, PLAIN, stateOf, linkOf, wordsOf } from '../described.mjs'; import { ITEMS, WHO, params, valueOf, encode, decode, OUTFITS } from '../schema.mjs';

test('every setting of a person has a control, and everybody is inside its range', () => {
  const walk = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? walk(v, p + k + '.') : [p + k])); assert.deepEqual(walk({ ...DEFAULTS, stance: {} }).filter((k) => !ITEMS[k]), []);
  for (const who of WHO) for (let seed = 0; seed < 25; seed++) { const p = params({ who, seed, ov: {} }); for (const c of Object.values(ITEMS)) { const v = valueOf(p, c.path); if (c.kind === 'num' && v !== undefined && v !== null) assert.ok(v >= c.min && v <= c.max, `${who} ${seed} ${c.path}: ${v}`); if (c.kind === 'pick') assert.ok(c.options.includes(v), `${who} ${c.path}: ${v}`); } }
});
test('a link is the state, and what does not belong in one is dropped', () => {
  const st = { who: 'orc', seed: 3, ov: { 'build.legs': 1.2, 'pose.face': 'sneer', 'eyes.lid': null, 'paint.gold': true } }; assert.deepEqual(decode(encode(st)), st);
  assert.deepEqual(decode(encode({ who: 'nobody', seed: 'x', ov: { 'build.legs': 99, 'hair.style': '<img>', skin: 'red', 'no.such': 1, __proto__: { a: 1 }, 'pose.jaw': 'NaN' } })), { who: 'human', seed: 0, ov: { 'build.legs': ITEMS['build.legs'].max } }); assert.equal(decode('%%').who, 'human');
});
test('a seed is a person, and every stance holds on every kind', () => {
  assert.deepEqual(folk(9, 'elf'), folk(9, 'elf')); assert.notDeepEqual(folk(9, 'elf'), folk(10, 'elf')); assert.throws(() => folk(1, 'nobody'));
  for (const who of Object.keys(KINDS)) for (const s of Object.keys(STANCES)) { const p = params({ who, seed: 2, ov: { 'pose.stance': s } }); assert.ok(poseOf(p.rig, p.pose).every(Number.isFinite), `${who} ${s}`); }
});
test('layers of a part are the part, and a repaint changes only its colours', () => {
  const person = personOf({ outfit: { style: 'tee' }, beard: { style: 'none' } }), { parts } = partsOf(person), q = parts.find((x) => x.name === 'skin'), tris = (m) => { const o = []; for (let i = 0; i < m.I.length; i += 3) o.push([0, 1, 2].map((k) => [0, 1, 2].map((c) => m.V[m.I[i + k] * 16 + c].toFixed(2)).join()).join(';')); return o; };
  const whole = tris(meshPart(q, parts, 5)), cut = [0, 1, 2].flatMap((k) => tris(meshPart(q, parts, 5, [k, 3]))); assert.deepEqual(cut.sort(), whole.sort());
  const other = partsOf(personOf({ ...person, skin: '#6b4029' })).parts.find((x) => x.name === 'skin'), a = packMesh(meshPart(q, parts, 5)), b = repaint(a, other); assert.ok(a.P.some((v, i) => v !== b.P[i])); assert.ok(a.P.every((v, i) => v === b.P[i] || (i % 24 >= 12 && i % 24 < 15)));
});
test('only what changed is cut again', () => {
  const p = folk(4, 'human'), of = (o) => Object.fromEntries(sharesOf(o).map((s) => [s.which, s])), a = of(p), hue = of({ ...p, skin: '#123456', outfit: { ...p.outfit, color: '#abcdef' } }), nose = of({ ...p, nose: { ...p.nose, length: 1.5 } });
  assert.equal(a.head.shape, hue.head.shape); assert.notEqual(a.head.key, hue.head.key); assert.equal(a.body.shape, hue.body.shape); assert.equal(a.body.key, nose.body.key); assert.notEqual(a.head.shape, nose.head.shape);
});
test('an outfit wears its own colours', () => { for (const style of OUTFITS) { const p = personOf({ outfit: { style, color: '#ff0000' } }), cut = partsOf(p, 'body').parts.filter((q) => q.cut), t = wornBy(p); if (cut.some((q) => q.name === 'main')) assert.deepEqual(t('main').slice(0, 3), [1, 0, 0], style); for (const q of cut) assert.ok(t(q.name) === null || t(q.name).length >= 3, q.name); } });
test('the site reaches the package by path and nothing else', () => { const f = new URL('../../limner-spatial.html', import.meta.url); if (!fs.existsSync(f)) return; const from = [...fs.readFileSync(f, 'utf8').matchAll(/^import .* from '([^']+)'/gm)].map((m) => m[1]); assert.deepEqual(from, ['./limner-spatial/index.mjs', './limner-spatial/described.mjs', './limner-spatial/described-v2.mjs', './limner-spatial/described-v3.mjs', './limner-spatial/described-v4.mjs', './limner-spatial/described-v5.mjs', './limner-spatial/described-more.mjs', './limner-spatial/ordinary.mjs', './limner-spatial/ordinary-v3.mjs', './limner-spatial/ordinary-v4.mjs', './limner-spatial/ordinary-v5.mjs', './limner-spatial/described-final.mjs', './limner-spatial/benchmarks.mjs', './limner-spatial/translate.mjs', './limner-spatial/verify.mjs', './limner-spatial/schema.mjs']); });
test('a described person is only settings there are, each asked for by words in the text', () => {
  assert.equal(DESCRIBED.length, 16); assert.deepEqual(Object.keys(PLAIN).filter((k) => !ITEMS[k]), []);
  // the names were told after the figures were done: a moved hash here means a figure was changed knowing who it is
  assert.equal(NAMES.length, DESCRIBED.length); assert.equal(createHash('sha256').update(JSON.stringify(DESCRIBED.map(linkOf))).digest('hex'), 'd1c21c342fa818e1dca85b61e252a6991006a69340f881dfaf7b15b5cab7b991');
  DESCRIBED.forEach((d, i) => {
    const st = stateOf(d), by = {}, n = i + 1; assert.equal(wordsOf(d).map((w) => w.text).join(''), d.text, `${n}`); assert.deepEqual(decode(linkOf(d)), st, `${n}: the link loses or clamps something`);
    for (const [words, ov] of [...d.from, ...d.near.map(([w, , o]) => [w, o])]) for (const [k, v] of Object.entries(ov)) { assert.ok(!(k in by), `${n}: ${k} is asked for twice, again by "${words}"`); by[k] = v; }
    for (const [w, why] of [...d.near, ...d.no]) assert.ok(why, `${n}: "${w}" says why not`);
    const p = params(st), at = d.near.some(([w]) => w.includes('tall')) ? 1e3 : 3; if (d.tall) assert.ok(Math.abs(p.rig.height - d.tall) <= at, `${n}: ${p.rig.height} cm for ${d.tall}`); assert.ok(poseOf(p.rig, p.pose).every(Number.isFinite));
  });
});
test('the page\'s own scripts parse', () => { // one apostrophe in a paragraph takes the whole page down
  const html = fs.readFileSync(new URL('../../limner-spatial.html', import.meta.url), 'utf8'), scripts = [...html.matchAll(/<script type="module"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.trim()); assert.ok(scripts.length);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'limner-page-'));
  try { scripts.forEach((s, i) => { const f = path.join(dir, `${i}.mjs`); fs.writeFileSync(f, s); const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
