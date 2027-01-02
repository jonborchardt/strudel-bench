// A theme's own parts (THEMES.md, "Parts of its own"): registered under the theme's name when it is resolved, and cut on
// worker threads that import the theme's module first.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { resolveTheme, limnerSpatial, createBench, themeGiven, personOf, partsOf, meshPart, HATS, OUTFITS } from '../index.mjs'; import { measure } from '../measure.mjs';
import { Worker } from './thread.mjs'; import worn from './worn.theme.mjs'; import { HEM } from './worn-shapes.mjs';
const URL_ = new URL('./worn.theme.mjs', import.meta.url), WORN = { hat: { style: 'worn/crown' }, outfit: { style: 'worn/smock' } };
const hat = () => ({ solids: () => ({ line: null, parts: [] }) }), named = (list, n) => list.filter((x) => x === n).length;
globalThis.Worker = Worker;

test('a theme\'s hat and garment are cut on a worker thread that imports the theme, and measured', async () => {
  const bench = createBench({ size: 2, theme: URL_ });
  try {
    assert.ok(!HATS.includes('worn/crown'), 'nothing is registered before the first cut');
    const { meshes, person } = await bench.cut(WORN, null, 4), by = (n) => meshes.find((m) => m.name === n);
    for (const n of ['hat', 'main']) assert.ok(by(n)?.I.length > 0, `${n} has a mesh`);
    assert.ok(HATS.includes('worn/crown') && OUTFITS.includes('worn/smock'), 'and this thread knows them too');
    const m = measure(person); assert.ok(m.parts.includes('hat') && m.parts.includes('main'), m.parts.join(' ')); assert.ok(Math.abs(m.hem - HEM) < 1, `the hem is where the theme cut it: ${m.hem}`);
    assert.ok(Math.abs(measure({ ...WORN, outfit: { style: 'worn/smock', length: 1 } }).hem - HEM) < 1, 'whatever the length asked for');
  } finally { bench.close(); }
  const plain = createBench({ size: 2 }); // the same worker without the theme: this thread knows the parts by now, that one does not
  try { await assert.rejects(plain.cut(WORN, 'hat', 4), /no such hat: worn\/crown/); } finally { plain.close(); }
});
test('a module that is not there, has no default or holds a bad theme: cut rejects, naming the url', async () => {
  for (const [url, why] of [[new URL('./no-such.theme.mjs', import.meta.url).href, /could not be loaded/], ['data:text/javascript,export const theme = 1;', /no default export/], ['data:text/javascript,export default { name: "bad", colour: {} };', /theme "bad": colour is not a key/]]) {
    const bench = createBench({ size: 1, theme: url });
    try { await assert.rejects(bench.cut({}, 'hat', 4), (e) => e.message.includes(url) && why.test(e.message), url); } finally { bench.close(); }
  }
});
test('a theme that is only data may be an object; one that adds parts, or a url that is not absolute, is refused', async () => {
  const bench = createBench({ size: 1, theme: { name: 'data', odds: { glasses: 1 } } });
  try { assert.ok((await bench.cut({}, 'hat', 4)).meshes); } finally { bench.close(); }
  assert.equal(themeGiven(), null); assert.equal(themeGiven({ name: 'data' }).url, null); assert.equal(themeGiven(URL_).url, URL_.href);
  for (const t of [{ name: 'own', parts: { hat: { a: hat() } } }, { name: 'over', extends: [{ name: 'own', parts: { hat: { a: hat() } } }] }]) assert.throws(() => createBench({ theme: t }), /theme "own": adds parts.*URL of a module/);
  assert.ok(!HATS.includes('own/a'), 'and nothing of it was registered');
  for (const u of ['./worn.theme.mjs', 'worn.theme.mjs', '/themes/worn.mjs']) assert.throws(() => createBench({ theme: u }), /absolute URL/, u);
  assert.throws(() => createBench({ theme: { name: 'data', colour: {} } }), /theme "data": colour/);
});

test('parts are listed under the theme\'s name, cut, and may be named by the theme', () => {
  const L = limnerSpatial(worn); assert.equal(named(HATS, 'worn/crown'), 1); assert.equal(named(OUTFITS, 'worn/smock'), 1);
  const p = L.folk(3, 'human'); assert.deepEqual([p.hat.style, p.outfit.style], ['worn/crown', 'worn/smock']); assert.deepEqual(L.check(p, 'human').filter((f) => f.check === 'unknown'), []);
  const { parts } = partsOf(personOf(p)); for (const n of ['hat', 'main']) assert.ok(meshPart(parts.find((q) => q.name === n), [], 4).I.length, n);
  const D = limnerSpatial({ name: 'bare', extends: [worn], people: { human: { deny: { hats: ['worn/crown'] } } } }); assert.deepEqual(D.check(p, 'human').map((f) => [f.check, f.name]), [['denied', 'worn/crown']]);
  assert.equal(resolveTheme(worn).parts.hat.crown, worn.parts.hat.crown);
});
test('each layer\'s parts go under that layer\'s own name, and two layers may have the same short name', () => {
  const low = { name: 'low', parts: { hat: { crown: hat() } } }, high = { name: 'high', extends: [low], parts: { hat: { crown: hat() }, prop: { wand: { solids: () => [] } } } }, T = resolveTheme(high);
  for (const n of ['low/crown', 'high/crown']) { assert.equal(named(HATS, n), 1, n); assert.ok(partsOf(personOf({ hat: { style: n } }), 'hat')); }
  assert.ok(!HATS.includes('high/low/crown')); assert.equal(T.parts.hat.crown, high.parts.hat.crown, 'in the resolved theme the later layer\'s stands'); assert.ok(T.parts.prop.wand);
});
test('resolving again is no second registration; another part under a taken name throws and registers nothing', () => {
  const base = { name: 'shared', parts: { hat: { cap: hat() } } }, a = { name: 'a1', extends: [base], parts: { hat: { x: hat() } } }, b = { name: 'b1', extends: [base] };
  resolveTheme(a); resolveTheme(a); resolveTheme(b); limnerSpatial(a); assert.equal(named(HATS, 'shared/cap'), 1); assert.equal(named(HATS, 'a1/x'), 1);
  const twin = { name: 'shared', parts: { hat: { fresh: hat(), cap: hat() }, outfit: { robe: { solids: () => null } } } };
  assert.throws(() => resolveTheme(twin), /theme "shared": parts\.hat\.cap .*"shared\/cap" is already another part/); assert.ok(!HATS.includes('shared/fresh') && !OUTFITS.includes('shared/robe'));
  assert.throws(() => resolveTheme({ name: 'two', parts: { hat: { y: hat() } }, odds: { glases: 1 } }), /odds\.glases/); assert.ok(!HATS.includes('two/y'), 'a theme that fails registers none');
  assert.throws(() => resolveTheme({ name: 'three', parts: { hat: { z: hat() } }, people: { elf: { deny: { hats: ['none'] } } } }), /may not hold "none"/); assert.ok(!HATS.includes('three/z'));
});
test('an unknown kind of part, or one without solids, throws naming the theme and the key', () => {
  const bad = (parts, path, must) => assert.throws(() => resolveTheme({ name: 'mine', parts }), (e) => e.message.startsWith(`theme "mine": ${path} `) && e.message.includes(must), path);
  bad({ shoe: {} }, 'parts.shoe', 'not a key'); bad([], 'parts', 'plain object'); bad({ hat: [] }, 'parts.hat', 'plain object');
  for (const part of [{}, { solids: [] }, null, 7]) bad({ hat: { crown: part } }, 'parts.hat.crown', 'solids');
  bad({ outfit: { robe: { white: true } } }, 'parts.outfit.robe', 'solids'); assert.ok(!HATS.includes('mine/crown'));
});
