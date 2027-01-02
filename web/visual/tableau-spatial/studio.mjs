// The sculptor's shop: turns the cast's settings into meshes on worker threads while the song plays, a rough one of
// everything first (in the order the film needs them) and then the finished ones, and keeps them in the browser
// (IndexedDB) so the next visit starts finished. The key is the sculptor's own source, so a change to it cuts again; with
// a theme, each mesh's own key also holds the theme's name and the text of its module and of all that module imports.
import { themeGiven } from '../limner-spatial.mjs';
const LEVEL = { head: [3, 1.35], hat: [3, 1.35], body: [3.2, 1.6], prop: [2, 1] }, FILES = ['solids', 'locks', 'person', 'rig', 'face', 'head', 'hair', 'body', 'wear', 'tailor', 'pose', 'props', 'parts', 'theme', 'sculpt'];
export const canSculpt = () => typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof fetch !== 'undefined';

const db = () => new Promise((ok) => { try { const r = indexedDB.open('limner-spatial', 1); r.onupgradeneeded = () => r.result.createObjectStore('meshes'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } });
const ask = (d, mode, f) => new Promise((ok) => { if (!d) return ok(null); try { const q = f(d.transaction('meshes', mode).objectStore('meshes')); q.onsuccess = () => ok(q.result ?? null); q.onerror = () => ok(null); } catch { ok(null); } });
const digest = (s) => { let a = 0x811c9dc5, b = 0x9e3779b9; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b + c, 0x85ebca6b) ^ (b >>> 13); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
// The text is read once, as comments, quoted texts and runs from an `import` or `export` to its first quote, so a keyword
// inside a comment starts nothing and a comment among the names or before the file is stepped over (or that file would be
// left out). Each piece can match in one way only and none can fail once begun (every close and the quoted name are
// optional), so nothing is read twice: the time is in proportion to the text, whatever the text. \x60 is the backtick.
const COMMENT = String.raw`(?:\/\/[^\n]*|\/\*(?:[^*]|\*(?!\/))*(?:\*\/)?)`, QUOTED = String.raw`'(?:[^'\\\n]|\\.)*'?|"(?:[^"\\\n]|\\.)*"?|\x60(?:[^\x60\\]|\\[^])*\x60?`;
const COMMENTS = new RegExp(COMMENT, 'g'), IMPORTS = new RegExp(String.raw`${COMMENT}|${QUOTED}|\b(?:import|export)\b(?:${COMMENT}|[^'"\x60;()=/])*(?:['"]([^'"]+)['"])?`, 'g'), END = '\n*/';
/** The files a module's text statically imports: the quoted name that follows `from`, or `import` itself, with only space and comments between. A comment or a text left open to the end throws: what it hides is not known. */
export const importsOf = (text) => [...(text + END).matchAll(IMPORTS)].filter((m) => {
  if (m.index + m[0].length === text.length + END.length) throw new Error('a comment or a quoted text is never closed'); // it took END for its close
  return m[1] && /(?:^|[^\w$.])(?:from|import)$/.test(m[0].slice(0, -m[1].length - 2).replace(COMMENTS, ' ').trimEnd());
}).map((m) => m[1]);
/** The text of a module and of every module it statically imports, followed all the way, as one digest. An import worked out at run time is not seen; a source that cannot be read throws. */
async function sourcesOf(url) {
  const seen = new Map(), read = async (u) => { if (seen.has(u)) return; seen.set(u, ''); const r = await fetch(u); if (r.ok === false) throw new Error(`${u}: ${r.status}`); const t = await r.text(); seen.set(u, t); await Promise.all(importsOf(t).map((f) => read(new URL(f, u).href))); };
  await read(url); return digest([...seen].map(([u, t]) => u + '\n' + t).sort().join('\n'));
}

/** `onDone(item, level, { rig, person, meshes })` is called as each comes off the bench. `theme`: as `createBench` takes it (limner-spatial's THEMES.md), a module's absolute URL when it adds parts, which every worker imports before it cuts. */
export function createStudio(onDone, onFail = (e) => console.error(`[tableau-spatial] sculpt: ${e.message}`), { theme } = {}) {
  const themed = themeGiven(theme), told = themed?.url ? { theme: themed.url } : {};
  // what a themed mesh's id ends on; null when a source cannot be read, and then nothing is kept or served: better cut again than stale
  const mark = themed ? themed.ready.then(async (T) => `:${T.name}:${themed.url ? await sourcesOf(themed.url) : ''}`).catch(() => null) : Promise.resolve('');
  const have = new Map(), queue = [], waiting = [], size = Math.max(1, Math.min(6, Math.floor((globalThis.navigator?.hardwareConcurrency ?? 4) / 2))); let workers = null, busy = 0, broken = false, store = null;
  const version = Promise.all(FILES.map((f) => fetch(new URL(`../../../limner-spatial/${f}.mjs`, import.meta.url)).then((r) => r.text()))).then((t) => digest(t.join(''))); version.catch(() => {}); // no open() when nothing is used, so a rejection nobody awaits would be unhandled
  const settle = () => { if (!queue.length && !busy) for (const f of waiting.splice(0)) f(); };
  const open = async () => { store ??= (async () => { const d = await db(), v = await version; if (d && (await ask(d, 'readonly', (s) => s.get('version'))) !== v) { await ask(d, 'readwrite', (s) => s.clear()); await ask(d, 'readwrite', (s) => s.put(v, 'version')); } return d; })().catch(() => null); return store; };
  const next = async (w) => {
    queue.sort((a, b) => a.level - b.level || a.rank - b.rank); const job = queue.shift(); if (!job) { workers.push(w); settle(); return; }
    busy++; const { item, level } = job;
    try {
      await themed?.ready; // its parts are known here before onDone takes anybody apart
      const m = await mark, d = m === null ? null : await open(), id = `${digest(JSON.stringify([item.person, item.which]))}:${level}${m}`; let got = await ask(d, 'readonly', (s) => s.get(id));
      if (!got) { got = await new Promise((ok, no) => { w.onmessage = (e) => (e.data.error ? no(new Error(`${item.key}: ${e.data.error}`)) : ok(e.data)); w.onerror = (e) => { broken = true; no(new Error(e.message ?? 'the worker did not start')); }; w.postMessage({ person: item.person, which: item.which, coarse: LEVEL[item.which][level], ...told }); }); ask(d, 'readwrite', (s) => s.put(got, id)); }
      have.get(item.key).level = level; onDone(item, level, got);
    } catch (e) { onFail(e); }
    busy--; if (broken) { queue.length = 0; settle(); return; } next(w);
  };
  return {
    get left() { return queue.length + busy; }, get broken() { return broken; },
    /** Items in the order they are needed; `fine` asks for the finished ones too. What is here or on the bench is not asked for twice. */
    want(items, fine) {
      if (broken) return; workers ??= Array.from({ length: size }, () => new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' }));
      items.forEach((item, rank) => { const h = have.get(item.key) ?? { asked: -1, level: -1 }; have.set(item.key, h); for (let l = h.asked + 1; l <= (fine ? 1 : 0); l++) { queue.push({ item, level: l, rank }); h.asked = l; } });
      while (queue.length && workers.length) next(workers.pop());
    },
    done: () => new Promise((ok) => { waiting.push(ok); settle(); }),
    forget() { have.clear(); queue.length = 0; },
  };
}
