// undead-spatial and faces-spatial (web/visual/troupe.mjs behind both; boxing-spatial has a file of its own): each runs the flat world's own
// state untouched, reads it into plain finite numbers without changing it, has everybody it shows on the sculptor's list, and
// draws the flat picture where there is no WebGL (Node). Then what is each one's own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import { run, ctxStub, forbid } from './_visual.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { createPerformance } from '../web/visual/host.mjs';
import { WORLDS } from '../web/visual/stage.mjs';
import * as undead from '../web/visual/undead-spatial.mjs';
import * as faces from '../web/visual/faces-spatial.mjs';
import { bonesOf, planted, stepFeet, untilNext } from '../web/visual/troupe.mjs';
import { NAMES, corpseOf, leadOf, STEPS } from '../web/visual/undead-spatial/dead.mjs';
import { ROUTINES } from '../web/visual/undead.mjs';
import { CAST_MODULES } from 'limner';
import { partsOf } from '../web/visual/limner-spatial.mjs';

const ALL = { undead, faces };
const song = (g, seed = 3) => g.song({ cps: 0.5, key: 'C:minor', seed }, [
  g.section('a', 3, { role: 'verse', drums: { density: 0.6 }, bass: { density: 0.4 }, melody: { density: 0.4 } }),
  g.section('b', 3, { role: 'climax', drums: { density: 0.9, aggression: 0.8 }, bass: { density: 0.8 }, melody: { density: 0.7 }, pad: {}, fx: { riser: 1 } }),
]).strudel;
const finite = (v, at = '') => { if (typeof v === 'number') assert.ok(Number.isFinite(v), at); else if (ArrayBuffer.isView(v)) assert.ok(v.every(Number.isFinite), at); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'person' && k !== 'rig') finite(x, `${at}.${k}`); };

for (const [name, mod] of Object.entries(ALL)) test(`${name}-spatial: the flat world's state, read and not changed, nobody shown who is not being sculpted, and the flat picture without WebGL`, async () => {
  const g = await ready, ir = song(g), world = mod.default, back = [forbid(Math, 'random'), forbid(Date, 'now')];
  try {
    assert.equal(WORLDS[`${name}-spatial`], world);
    const flat = run(WORLDS[name], ir, 9).state, a = run(world, ir, 9).state, b = run(world, ir, 9).state;
    assert.deepEqual(a, b, 'the same song, the same state'); for (const k of Object.keys(flat)) if (k !== 'figures') assert.deepEqual(a[k], flat[k], `${k} is the flat world's`);
    assert.deepEqual(JSON.parse(JSON.stringify({ ...a, end: 0, lens: 0 })), { ...a, end: 0, lens: 0 }, 'plain data');
    const listed = new Set(mod.itemsOf(a).map((i) => i.key));
    for (const t of [0.4, 2.1, 5, 6.2, 9, 11.9]) {
      const s = run(world, ir, t).state, was = JSON.stringify(s), v = mod.viewOf(s); assert.equal(JSON.stringify(s), was, 'a look changes nothing'); assert.deepEqual(mod.viewOf(s), v);
      finite({ cam: v.cam }); assert.ok(v.people.length, `somebody is there at ${t}`);
      for (const p of v.people) { finite(p.q, `${p.key} at ${t}`); finite(bonesOf(p.rig, p.q, p.move), `${p.key} bones`); for (const h of ['head', 'body']) assert.ok(listed.has(`${p.key}:${h}`) || p.key === 'undead:lead:dead', `${p.key}:${h}`); }
    }
    const ctx = ctxStub(); world.draw(a, ctx, 320, 180); assert.ok(ctx.calls.fill > 5); assert.equal(ctx.calls.save, ctx.calls.restore);
  } finally { back.forEach((f) => f()); }
});

test('undead-spatial: limner\'s own cast by name, every one of them whole, and every step of every routine', () => {
  assert.deepEqual([...NAMES, 'thrillerLead'].sort(), [...CAST_MODULES.undead.ZOMBIE_NAMES].sort());
  for (const p of [...NAMES.map(corpseOf), leadOf(true), leadOf(false)]) { finite(p.build); finite(p.head); partsOf(p); }
  for (const r of Object.values(ROUTINES)) for (const n of r) assert.ok(STEPS[n], n);
});

test('faces-spatial: everybody has a turn before anybody comes round again', () => {
  for (const seed of [0, 7, 23]) assert.equal(new Set(Array.from({ length: faces.CAST }, (_, i) => faces.turnOf(seed, i + 30))).size, faces.CAST);
});

test('troupe: feet go one at a time and get there, and the next hit is found', () => {
  const f = planted([[0, 0], [20, 0]]), to = [[30, 10], [50, 10]]; for (let i = 0; i < 60; i++) { stepFeet(f, to, 1 / 60); assert.ok(f.some((x) => x.k >= 1), 'one is down'); }
  assert.deepEqual(f.map((x) => [x.x, x.z]), to); assert.equal(untilNext([1, 2, 3], 1.5, 0.5), 1); assert.equal(untilNext([1], 1, 1), Infinity);
});

test('undead-spatial: a cut while the music has dropped out takes the feet along', async () => {
  const g = await ready, ir = g.song({ cps: 0.5, seed: 5 }, [g.section('a', 16, { dropout: 6, drums: { density: 0.8 }, bass: { density: 0.6 } }), g.section('b', 8, { role: 'climax', dropout: 4, drums: { density: 0.9 } })]).strudel, score = composeVisual(ir), p = createPerformance(undead.default, score, { w: 16, h: 9 }); let cuts = 0, was = '';
  for (let k = 0; k < 24 * 120; k++) { p.advance(k / 60, k / 120); const s = p.state; if (s.freeze <= 0.5) { was = `${s.section}:${s.shotIx}`; continue; } if (`${s.section}:${s.shotIx}` !== was) { was = `${s.section}:${s.shotIx}`; cuts++; }
    const v = undead.viewOf(s); for (const o of v.people) { const f = s.figures[o.i].feet, far = Math.min(...f.map((q) => Math.hypot(q.x - o.mark.x, q.z - o.mark.z))); assert.ok(far < 60, `${o.key} stands ${far.toFixed(0)} cm from the feet at ${(k / 60).toFixed(1)} s`); } }
  assert.ok(cuts > 0, 'a shot changed in the silence');
});
