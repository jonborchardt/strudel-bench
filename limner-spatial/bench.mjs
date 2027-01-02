// Sculpting off the page's own thread: the parts of a person shared out among module workers, big ones cut in layers, so
// a rough head is ready in about a tenth of a second and a slider can be dragged over it.
import { personOf } from './person.mjs';
import { partsOf } from './sculpt.mjs';
import { partOf } from './parts.mjs';
import { heelOf, soleOf, gripOf, handOf } from './rig.mjs';
import { themeGiven } from './index.mjs'; // a circle, and a harmless one: a hoisted function, only called once both modules have loaded
const LAYER = 9000; // about how many grid points of surface one worker takes at a time

/** `theme`: a theme that adds parts, as the absolute URL of a module whose default export it is, which every worker imports before it cuts; one that is only data may be the object (THEMES.md). `cut(person, which, coarse)` -> { rig, person, meshes } as `load` takes it, or null if `signal` was aborted first. `which`: null for everything, or 'head' | 'hat' | 'body' | 'prop'. Lower `rank` goes first; `slow` work never takes the last two workers, so a quick cut always finds one. */
export function createBench({ size = Math.max(2, Math.min(8, (globalThis.navigator?.hardwareConcurrency ?? 4) - 2)), theme } = {}) {
  const themed = themeGiven(theme), told = themed?.url ? { theme: themed.url } : {}; const free = [], queue = [], all = []; let slowBusy = 0;
  const pump = () => {
    queue.sort((a, b) => a.rank - b.rank || b.weight - a.weight);
    for (let n = 0; n < queue.length && (free.length || all.length < size);) {
      const job = queue[n]; if (job.signal?.aborted) { queue.splice(n, 1); job.done(null); continue; }
      if (job.slow && slowBusy >= Math.max(1, size - 2)) { n++; continue; }
      queue.splice(n, 1); let w = free.pop(); if (!w) { w = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' }); all.push(w); }
      if (job.slow) slowBusy++;
      const end = (f) => { if (job.slow) slowBusy--; free.push(w); f(); pump(); };
      w.onmessage = ({ data }) => end(() => (data.error ? job.fail(new Error(data.error)) : job.done(data.mesh))); w.onerror = (e) => { e.preventDefault?.(); end(() => job.fail(new Error(e.message || 'the sculpting worker did not start'))); };
      w.postMessage(job.ask);
    }
  };
  return {
    size,
    async cut(settings, which = null, coarse = 1, { rank = 0, slow = coarse < 3, signal } = {}) {
      await themed?.ready; // its parts are known here before anybody is taken apart
      const person = personOf(settings), { rig, parts } = partsOf(person, which), jobs = [];
      parts.forEach((q, i) => { const c = /^(lid|lash|brow|lip|hoop|glasses|strings)/.test(q.name) ? Math.min(coarse, 2.6) : coarse < 4 && /^(hat|visor)$/.test(q.name) ? Math.min(coarse, 1.8) /* a brim too, once nobody is dragging */ : coarse, b = q.bounds, h = q.cell * c, /* what is thin falls through a rough grid: eyes without lids stare */ [x, y, z] = [0, 1, 2].map((a) => (b[a + 3] - b[a]) / h), weight = 2 * (x * y + y * z + z * x), n = Math.max(1, Math.min(size, Math.floor(y / 8), Math.round(weight / LAYER)));
        for (let k = 0; k < n; k++) jobs.push(new Promise((done, fail) => queue.push({ rank, slow, signal, weight: weight / n, done, fail, ask: { person, which, i, coarse: c, slice: n > 1 ? [k, n] : null, ...told } }))); });
      pump(); const meshes = await Promise.all(jobs); return signal?.aborted || meshes.includes(null) ? null : { rig, person, meshes: meshes.filter((m) => m.I.length) };
    },
    close() { for (const w of all) w.terminate(); },
  };
}

/** A person as the shares that are cut apart, [{ which, settings, key, shape }]: a head, a body and what is held, each with only the settings it is made from. Two people with the same `key` can wear the same meshes; the same `shape` means only colours differ, and `repaint` will do. */
export function sharesOf(settings) {
  const { stance: _, age: _a, hands, outfit, prop, worn: { eyepatch, patchColor, ...worn }, uneven: { shoulder, arm, spine, lid: _l, ...lop }, eyes: { iris: _i, irisSize: _is, pupil: _p, ...eyes }, tattoo: _t, decor: _d, limbs, ...p } = personOf(settings), heel = heelOf(outfit), sole = soleOf(outfit), s = gripOf({ prop, limbs }), fist = { prop: s ? { style: 'staff', hand: s < 0 ? 'left' : 'right' } : { style: 'none' } }; // a heel lifts the head and what is held; a hand that holds is closed
  return [['head', { ...p, uneven: lop, eyes, worn: { eyepatch, patchColor }, outfit: { trim: outfit.trim, heel, sole, ...(partOf('hair', p.hair.style).hangs || p.hair.back > 5 ? { style: outfit.style, loose: outfit.loose } : {}) /* hair that hangs lies on the coat */ } }], ['body', { hands, uneven: { shoulder, arm, spine }, skin: p.skin, blush: p.blush, build: p.build, head: { jawLength: p.head.jawLength }, worn, limbs, ...fist, outfit, ...(outfit.style === 'overcoat' && /^(long|locs)$/.test(p.hair.style) && !/hood/.test(p.hat.style) ? { hair: { style: 'long' } } : {}) /* a collar lies closer under hair that hangs over it */ }], ...(!handOf({ prop, limbs }) ? [] : [['prop', { build: p.build, head: { jawLength: p.head.jawLength }, uneven: { shoulder, arm }, limbs, prop, outfit: { heel, sole } }]])]
    .map(([which, s]) => ({ which, settings: s, key: which + JSON.stringify(s), shape: which + JSON.stringify(s, (k, v) => ((k === 'worn' && typeof v === 'number') /* how worn the cloth is, not what is worn */ || ['lid', 'color', 'ribbonColor', 'gray', 'stubble', 'tie', 'roll', 'chain', 'metal', 'pattern', 'patternSize', 'patternOn', 'polish', 'shine'].includes(k) || (typeof v === 'string' && v[0] === '#') ? 0 : k === 'mark' ? [v.wart, v.wart && v.wartX, v.wart && v.wartY] : v)) }));
}
