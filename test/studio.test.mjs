// The sculptor's shop (web/visual/tableau-spatial/studio.mjs) with a theme: every worker is told its module, and a
// themed mesh's place in the store also depends on the theme's name and the text of its sources. fetch, indexedDB and
// Worker are stubs here and put back after; the last test cuts on a real thread.
import { test, after } from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises'; import { spawnSync } from 'node:child_process';
import { createStudio, importsOf } from '../web/visual/tableau-spatial/studio.mjs';
import { Worker as Thread } from '../limner-spatial/test/thread.mjs';

const THEME = new URL('../limner-spatial/test/worn.theme.mjs', import.meta.url).href, SHAPES = new URL('./worn-shapes.mjs', THEME).href, NOTED = new URL('./worn-noted.mjs', THEME).href, SIDE = new URL('./worn-side.mjs', THEME).href;
const kept = { fetch: globalThis.fetch, indexedDB: globalThis.indexedDB, Worker: globalThis.Worker };
after(() => { for (const [k, v] of Object.entries(kept)) if (v === undefined) delete globalThis[k]; else globalThis[k] = v; });

const store = new Map(), texts = new Map(), sent = [];
const req = (result) => { const q = {}; queueMicrotask(() => { q.result = result; q.onsuccess?.(); }); return q; };
const box = { get: (k) => req(store.get(k)), put: (v, k) => { store.set(k, v); return req(k); }, clear: () => { store.clear(); return req(); } };
const fakeDb = { open() { const r = req({ createObjectStore() {}, transaction: () => ({ objectStore: () => box }) }); queueMicrotask(() => r.onupgradeneeded?.()); return r; } };
const fakeFetch = async (u) => { const url = String(u), t = texts.has(url) ? texts.get(url) : /\/limner-spatial\/[a-z]+\.mjs$/.test(url) ? 'the sculptor' : null; if (t === null) throw new Error(`cannot read ${url}`); return { ok: true, text: async () => t }; };
class FakeWorker { postMessage(m) { sent.push(m); queueMicrotask(() => this.onmessage({ data: { meshes: [], cut: sent.length } })); } }
const stubs = () => { Object.assign(globalThis, { fetch: fakeFetch, indexedDB: fakeDb, Worker: FakeWorker }); texts.clear(); texts.set(THEME, 'import { ball } from \'./worn-shapes.mjs\';\nimport {\n  rod, // a stick (cm), don\'t scale\n  /* r = radius; */ ring,\n} from /* beside */ \'./worn-noted.mjs\';\nimport /* for what it does */ \'./worn-side.mjs\';\nexport default {};'); texts.set(SHAPES, 'export const ball = 1;'); texts.set(NOTED, 'export const rod = 1, ring = 1;'); texts.set(SIDE, 'globalThis.side = 1;'); };
const ITEM = { key: 'somebody', person: { hat: { style: 'cap' } }, which: 'hat' };
/** One visit: a new studio asked for the item; how many cuts it took, what it handed on and what failed. */
async function visit(theme, item = ITEM) {
  const before = sent.length, done = [], failed = [], studio = createStudio((i, level, got) => done.push(got), (e) => failed.push(e.message), { theme });
  studio.want([item], false); await studio.done(); return { cuts: sent.length - before, done, failed, asked: sent.slice(before) };
}
const ids = () => [...store.keys()].filter((k) => k !== 'version');

test('without a theme: the message, the id and the cache are as they were', async () => {
  stubs(); store.clear();
  const a = await visit(); assert.equal(a.cuts, 1); assert.deepEqual(Object.keys(a.asked[0]), ['person', 'which', 'coarse']); assert.equal(ids().length, 1); assert.match(ids()[0], /^[0-9a-z]+:0$/);
  const b = await visit(); assert.equal(b.cuts, 0, 'the second visit is served from the store'); assert.deepEqual(b.done, a.done);
});
test('with a theme: each worker is told the module, and the id holds the theme\'s name and a digest of its sources', async () => {
  stubs(); store.clear(); await visit(); const plain = ids()[0];
  const a = await visit(THEME); assert.deepEqual(a.failed, []); assert.equal(a.cuts, 1); assert.equal(a.asked[0].theme, THEME);
  const themed = ids().find((k) => k !== plain); assert.ok(themed.startsWith(`${plain}:worn:`) && themed.length > plain.length + 8, themed);
  assert.equal((await visit(THEME)).cuts, 0, 'unchanged, it is served');
  texts.set(SHAPES, 'export const ball = 2;'); assert.equal((await visit(THEME)).cuts, 1, 'a file the theme only imports changed: cut again'); assert.equal(ids().length, 3);
  assert.equal((await visit(THEME)).cuts, 0); assert.equal((await visit()).cuts, 0, 'and the mesh without a theme is still there');
  texts.set(NOTED, 'export const rod = 2, ring = 1;'); assert.equal((await visit(THEME)).cuts, 1, 'a file imported with comments among the names changed'); assert.equal((await visit(THEME)).cuts, 0);
  texts.set(SIDE, 'globalThis.side = 2;'); assert.equal((await visit(THEME)).cuts, 1, 'a file imported for what it does, behind a comment, changed'); assert.equal((await visit(THEME)).cuts, 0);
  texts.set(THEME, texts.get(THEME) + '\n// a word'); assert.equal((await visit(THEME)).cuts, 1, 'the module itself changed');
});
test('a theme full of comments and no import is scanned at once: the scan never tries a comment two ways', () => {
  // a scan that backtracks never comes back and would hold this thread's own timer too, so it runs in a process that is stopped after 20 s
  const line = (i) => `  // what the town is like, line ${i}: mostly old people (hats on nearly all), don't ask`;
  const text = ['import { ball } from \'./worn-shapes.mjs\';', 'export default {', ...Array.from({ length: 10 }, (_, i) => line(i)), '/'.repeat(40), '  name: "town",', '};', 'export { a, /* x */ b, /* y */ c, /* z */ d, // and\n  e, /* one more */ f }', 'import {\n  rod, // a stick\n} from /* beside */ \'./worn-noted.mjs\'', 'import /* for what it does */ \'./worn-side.mjs\';'].join('\n');
  const scan = (t) => spawnSync(process.execPath, ['--input-type=module', '-e', `import { importsOf } from ${JSON.stringify(new URL('../web/visual/tableau-spatial/studio.mjs', import.meta.url).href)}; let t = ''; for await (const c of process.stdin) t += c; console.log(JSON.stringify(importsOf(t)));`], { input: t, timeout: 20000, encoding: 'utf8' });
  const r = scan(text); assert.equal(r.error, undefined, `the scan did not finish: ${r.error?.message}`); assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), ['./worn-shapes.mjs', './worn-noted.mjs', './worn-side.mjs']);
  const many = scan(['export default {', ...Array.from({ length: 200 }, (_, i) => line(i)), ...Array.from({ length: 200 }, (_, i) => `/* ${i} * / */`), 'export export import "', '};'].join('\n'));
  assert.equal(many.error, undefined, `200 comment lines: the scan did not finish: ${many.error?.message}`); assert.deepEqual(JSON.parse(many.stdout), []);
  // what is and is not an import (here, now that the scan is known to come back)
  assert.deepEqual(importsOf('import a from \'./a.mjs\';\r\nimport \'./b.mjs\';\r\nexport * from "./c.mjs";\nexport { x } from \'./d.mjs\'\nexport { y }\nimport \'./e.mjs\'\nconst z = await import(\'./no.mjs\'), u = import.meta.url + \'./no2.mjs\';\nexport const q = \'./no3.mjs\';\nexport default { from: \'./no4.mjs\' }'), ['./a.mjs', './b.mjs', './c.mjs', './d.mjs', './e.mjs']);
  assert.deepEqual(importsOf('// we import the shapes of @scope/* here, and don\'t export\nconst glob = \'src/*.mjs\', say = "to import \'./no.mjs\'";\nimport { ball } from \'./worn-shapes.mjs\';'), ['./worn-shapes.mjs'], 'a keyword in a comment or a quoted text starts nothing, and /* in either opens no comment');
  assert.throws(() => importsOf('export const ball = 1; /* never closed\nexport * from \'./hidden.mjs\';'), /never closed/);
});
test('a source with a comment left open: what it hides is not known, so cut every time and nothing kept', async () => {
  stubs(); store.clear(); texts.set(SHAPES, 'export const ball = 1; /* never closed');
  for (const _ of [1, 2]) { const v = await visit(THEME); assert.equal(v.cuts, 1); assert.deepEqual(v.failed, []); }
  assert.deepEqual(ids(), []);
});
test('a source that cannot be read: cut every time, and nothing kept', async () => {
  stubs(); store.clear(); texts.delete(SHAPES);
  for (const _ of [1, 2]) { const v = await visit(THEME); assert.equal(v.cuts, 1); assert.equal(v.done.length, 1); assert.deepEqual(v.failed, []); }
  assert.deepEqual(ids(), []);
});
test('with a theme and nothing readable at all: it still cuts, and no rejection is left unhandled', async () => {
  stubs(); store.clear(); globalThis.fetch = async (u) => { throw new Error(`cannot read ${u}`); };
  const unhandled = []; const note = (e) => unhandled.push(e); process.on('unhandledRejection', note);
  try { const v = await visit(THEME); assert.equal(v.cuts, 1); assert.deepEqual(v.failed, []); await new Promise((ok) => setTimeout(ok, 20)); } finally { process.off('unhandledRejection', note); }
  assert.deepEqual(unhandled, []); assert.deepEqual(ids(), []);
});
test('a theme that is only data gives its name; one with parts, or a url that is not absolute, is refused', async () => {
  stubs(); store.clear(); await visit(); const plain = ids()[0];
  const a = await visit({ name: 'data', odds: { glasses: 1 } }); assert.equal(a.cuts, 1); assert.ok(!('theme' in a.asked[0])); assert.ok(ids().includes(`${plain}:data:`), ids().join(' '));
  assert.equal((await visit({ name: 'data' })).cuts, 0);
  const own = { name: 'own', parts: { hat: { lid: { solids: () => ({ line: null, parts: [] }) } } } };
  for (const t of [own, { name: 'over', extends: [own] }]) assert.throws(() => createStudio(() => {}, () => {}, { theme: t }), /theme "own": adds parts.*URL of a module/);
  assert.throws(() => createStudio(() => {}, () => {}, { theme: './worn.theme.mjs' }), /absolute URL/);
});
test('a module that cannot be used: onFail names the url, and done() still resolves', async () => {
  stubs(); const unhandled = []; const note = (e) => unhandled.push(e); process.on('unhandledRejection', note);
  for (const [url, why] of [[new URL('./no-such.theme.mjs', import.meta.url).href, /could not be loaded/], ['data:text/javascript,export const theme = 1;', /no default export/], ['data:text/javascript,export default { name: "bad", colour: {} };', /theme "bad": colour/]]) {
    const v = await visit(url); assert.equal(v.cuts, 0); assert.equal(v.done.length, 0); assert.equal(v.failed.length, 1); assert.ok(v.failed[0].includes(url) && why.test(v.failed[0]), v.failed[0]);
  }
  await new Promise((ok) => setTimeout(ok, 20)); process.off('unhandledRejection', note); assert.deepEqual(unhandled, []);
});
test('on a real thread, the studio\'s own worker imports the theme and cuts its hat', async () => {
  const threads = []; class Tracked extends Thread { constructor(url) { super(url); threads.push(this); } } // the studio never closes its workers: the test does
  Object.assign(globalThis, { Worker: Tracked, fetch: async (u) => ({ ok: true, text: () => readFile(new URL(u), 'utf8') }) }); delete globalThis.indexedDB; // no store: it cuts
  const worn = { key: 'crowned', person: { hat: { style: 'worn/crown' } }, which: 'hat' }, { HATS } = await import('../web/visual/limner-spatial.mjs');
  try {
  const v = await visit(THEME, worn); assert.deepEqual(v.failed, []); assert.ok(v.done[0].meshes.find((m) => m.name === 'hat')?.I.length > 0); assert.ok(HATS.includes('worn/crown'), 'and this thread knew it before onDone');
  const bare = await visit(undefined, worn); assert.equal(bare.done.length, 0); assert.match(bare.failed[0], /no such hat: worn\/crown/);
  } finally { await Promise.all(threads.map((t) => t.terminate())); }
});
