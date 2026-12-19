// web/visual/permafrost.mjs: the winter wilderness, on the same interface as the other worlds. What it must honour
// (injected randomness, deterministic plain state, a script that fits any song, every onset doing its one thing, a
// seek rebuilding what the script made), not how the snow looks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import permafrost, { planOf, hash3 } from '../web/visual/permafrost.mjs';
import { eventOf, clockOf, createPerformance, fallbackScore, STEP } from '../web/visual/host.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { layerBase } from '../lib/song.mjs';

const song = (g, seed = 3) => g.song({ cps: .5, key: 'C:minor', seed, visual: 'permafrost' }, [
  g.section('intro', 4, { role: 'establish', pad: { space: .8 }, drums: { density: .3 } }),
  g.section('build', 4, { role: 'develop', drums: { density: .5 }, bass: { density: .5 }, melody: { notes: '0 2 4 7' } }),
  g.section('lake', 4, { role: 'develop', drums: { density: .6 }, bass: { density: .6 }, melody: { notes: '0 2 4 7' } }),
  g.section('drop', 4, { role: 'climax', dropout: 1, drums: { density: .9 }, bass: { density: .8 }, melody: { density: .7, notes: '0 2 4 7' }, pad: { arp: 'up' } }),
  g.section('out', 4, { role: 'release', pad: { space: .8 } }),
]).strudel;
const streamOf = (ir) => {
  const out = [];
  for (const s of ir.sections) for (const [name, l] of Object.entries(s.layers))
    for (const h of l.pattern.queryArc(0, s.cycles)) if (h.hasOnset()) { const c = s.offset + h.whole.begin.valueOf(); out.push(eventOf(h, name, layerBase(name), c / ir.meta.cps)); }
  return out.sort((a, b) => a.t - b.t);
};
const ctxStub = () => { const calls = {}, grad = { addColorStop() {} }; return new Proxy({}, { get: (o, k) => (k === 'calls' ? calls : (...a) => { calls[k] = (calls[k] ?? 0) + 1; return String(k).startsWith('create') ? grad : undefined; }), set: () => true }); };
const run = (ir, seconds = 40, draw = null) => {
  const p = createPerformance(permafrost, composeVisual(ir), { w: 16, h: 9 });
  for (const e of streamOf(ir)) p.push(e);
  for (let t = 0; t <= seconds; t += 1 / 30) { p.advance(t, t * ir.meta.cps); if (draw) p.draw(draw, 640, 360); }
  return p;
};
const forbid = (obj, key) => { const was = obj[key]; obj[key] = () => { throw new Error(`${key} called inside the world`); }; return () => { obj[key] = was; }; };
const base = { t: 0, cycle: 0, dur: .25, gain: 1, velocity: 1, pan: .5, cutoff: null, room: 0, note: null, voice: null, role: null };
/** A state the script has walked to song cycle `c`, with no onsets played. */
const at = (score, c) => { const p = createPerformance(permafrost, score); p.advance(0, c); p.advance(0.1, c + 0.05 * score.cps); return p.state; };

test('permafrost is importable in Node and draws a whole song on a stub context with no randomness or clock of its own', async () => {
  const g = await ready;
  const undo = [forbid(Math, 'random'), forbid(Date, 'now'), forbid(performance, 'now')];
  try {
    const ctx = ctxStub(), p = run(song(g), 40, ctx);
    assert.equal(composeVisual(song(g)).world, 'permafrost');
    assert.ok(ctx.calls.fillRect > 1000 && ctx.calls.lineTo > 1000 && ctx.calls.createLinearGradient > 100, 'a sky, a ground, trees and snow');
    assert.ok(p.state.cam.z > 70, 'out of the forest and onto the lake by the end');
  } finally { for (const u of undo) u(); }
});

test('the same score and stream give the same state; another seed gives another; the state is plain data', async () => {
  const g = await ready;
  const a = JSON.stringify(run(song(g)).state), b = JSON.stringify(run(song(g)).state), c = JSON.stringify(run(song(g, 4)).state);
  assert.equal(a, b); assert.notEqual(a, c);
  assert.ok(!/NaN/.test(a), 'no number went bad');
  const st = run(song(g)).state;
  assert.deepEqual(JSON.parse(JSON.stringify(st)), st);
  assert.equal(hash3(3, 4, 5, 6), hash3(3, 4, 5, 6)); assert.ok(hash3(3, 4, 5, 6) >= 0 && hash3(3, 4, 5, 6) < 1);
});

test('the script fits the song: forest, discovery, the lake, the storm on the peak, aftermath; the camera never jumps between sections', async () => {
  const g = await ready;
  const plan = planOf(composeVisual(song(g)));
  assert.deepEqual(plan.secs.map((m) => m.name), ['isolation', 'discovery', 'pressure', 'whiteout', 'aftermath']);
  for (let i = 1; i < plan.secs.length; i++) assert.deepEqual(plan.secs[i].from, plan.secs[i - 1].to, 'each move starts where the last ended');
  assert.ok(plan.secs[3].storm > 0.6 && plan.secs[0].storm < 0.15 && plan.secs[4].storm < 0.05, 'the storm is the peak');
  assert.ok(plan.secs[0].to.z < 70 && plan.secs[2].to.z > 90 && plan.secs[4].to.y > 15, 'through the trees, out on the ice, high at the end');
  const sec = (name, at, bars, energy) => ({ name, at, until: at + bars, bars, energy });
  const quiet = planOf({ total: 40, cps: 0.5, sections: [sec('a', 0, 8, .3), sec('b', 8, 8, .4), sec('c', 16, 8, .5), sec('d', 24, 8, .35), sec('e', 32, 8, .3)] });
  assert.ok(quiet.secs.every((m) => m.at >= 0) && quiet.secs.some((m) => m.name === 'whiteout'), 'a song with no contrast walks the stages by time');
  const calm = planOf({ total: 24, cps: 0.5, sections: [sec('a', 0, 8, .2), sec('b', 8, 8, 1), sec('c', 16, 8, .2), sec('d', 24, 8, .9), sec('e', 32, 8, .1)] });
  assert.deepEqual(calm.secs.map((m) => m.stage), [0, 3, 2, 3, 4], 'a song with two peaks storms twice');
  const loop = planOf(fallbackScore());
  assert.ok(loop.loop && loop.total === 96 && loop.secs.length === 5, 'no sections: the walk every 96 bars');
});

test('every job: a kick cracks the ice on the lake and drops the boughs in the forest; a snare turns the wind; hats glint; a bass note is a gust or pressure; a note is a shaft of light; a long sample is fog', async () => {
  const g = await ready;
  const score = composeVisual(song(g));
  const one = (st, evs, c) => { permafrost.step(st, STEP, evs, clockOf(score, c)); return st; };
  const kick = { ...base, layer: 'drums', kind: 'drums', voice: 'bd', role: 'pulse' };
  const forest = one(at(score, 1), [kick], 1.06);
  assert.ok(forest.shocks.length === 1 && forest.sheds.length >= 1 && forest.puffs.length >= 1, 'in the forest the boughs let go');
  assert.equal(forest.cracks.filter((k) => !k.keep).length, 0);
  const lake = at(score, 10), kept = lake.cracks.length;
  one(lake, [kick], 10.03);
  assert.ok(lake.cracks.length > kept && lake.shocks.length === 1 && lake.flash > 0.1, 'on the lake the ice cracks');
  for (let i = 0; i < 60; i++) one(lake, [], 10.04);
  assert.ok(lake.cracks.some((k) => !k.keep && k.g > 2), 'and the crack runs');
  const sn = at(score, 10), side = sn.side; one(sn, [{ ...base, layer: 'drums', kind: 'drums', voice: 'sd', role: 'impact' }], 10.03);
  assert.ok(sn.side === -side && Math.sign(sn.windTo) === sn.side && sn.vortex.a > 0.9 && sn.gusts.length === 1);
  const hat = one(at(score, 10), [{ ...base, layer: 'drums', kind: 'drums', voice: 'hh', role: 'grain' }], 10.03);
  assert.equal(hat.glints.length, 4);
  const gust = one(at(score, 1), [{ ...base, layer: 'bass', kind: 'bass', note: 36 }], 1.06);
  assert.ok(gust.gusts.length === 1 && gust.blooms.length === 0, 'a bass note in the forest is a gust');
  const press = one(at(score, 10), [{ ...base, layer: 'bass', kind: 'bass', note: 36 }], 10.03);
  assert.ok(press.blooms.length === 1, 'on the lake it is pressure under the ice');
  const lo = one(at(score, 10), [{ ...base, layer: 'melody', kind: 'melody', note: 50 }], 10.03), hi = one(at(score, 10), [{ ...base, layer: 'melody', kind: 'melody', note: 76 }], 10.03);
  assert.ok(lo.shafts.length === 1 && hi.shafts.length === 1 && lo.frost.length === 1 && lo.glow > 0.3);
  const left = (st) => { const c = st.cam, sh = st.shafts[0]; return (sh.x - c.x) * Math.cos(c.yaw) - (sh.z - c.z) * Math.sin(c.yaw); };
  assert.ok(left(lo) < left(hi), 'a low note lands to the left of a high one');
  const raw = one(at(score, 10), [{ ...base, layer: 'raw', kind: 'raw', note: 36 }], 10.03); assert.equal(raw.blooms.length, 1, 'a raw part\'s low note is bass by what it is');
  const voice = one(at(score, 10), [{ ...base, layer: 'raw', kind: 'raw', role: 'hit', dur: 4 }], 10.03);
  assert.ok(voice.fogs.length === 1 && voice.glowEnd > voice.t + 4);
  for (let i = 0; i < 120; i++) one(voice, [], 10.04);
  assert.ok(voice.glow > 0.8, 'the horizon lit while it lasts');
});

test('a seek rebuilds what the script made; a boundary on the lake opens a great fracture; silence and dropouts stop time; the song coming round starts over', async () => {
  const g = await ready;
  const score = composeVisual(song(g)), sought = at(score, 13.5);
  assert.ok(sought.cracks.length > 0 && sought.cracks.every((k) => k.keep && k.g === k.n), 'the great fractures of the boundaries passed, whole');
  assert.ok(sought.storm > 0.3 && sought.cam.z > 80, 'and the storm and the walk where a play would have them');
  const p = createPerformance(permafrost, score); for (let c = 0; c <= 8.2; c += 0.01) p.advance(c / score.cps, c);
  assert.ok(p.state.cracks.some((k) => k.great && k.keep), 'played: the boundary into the lake cracked it');
  const st = at(score, 15.2); for (let i = 0; i < 90; i++) permafrost.step(st, STEP, [], clockOf(score, 15.5)); // the drop's dropout bar
  assert.ok(st.ts < 0.05, 'suspended');
  const q = at(score, 18); assert.ok(q.cover === 1 && q.plaster === 1 && q.sky === 1, 'after the storm: snow on the lake, plastered trees, an open sky');
  permafrost.step(q, STEP, [], clockOf(score, 19.9)); permafrost.step(q, STEP, [], clockOf(score, 0.01));
  assert.ok(q.cracks.length === 0 && q.cover === 0 && q.cam.z < 10, 'round again: the land as it began');
});

test('a plain pattern (no song) walks the endless script on the fallback score', async () => {
  const g = await ready;
  const p = createPerformance(permafrost, fallbackScore(0.5), { w: 16, h: 9 });
  const [h] = g.note('c4').queryArc(0, 1);
  p.push(eventOf(h, null, null, 0.1));
  for (let t = 0; t <= 150; t += 1 / 30) p.advance(t, t * 0.5);
  assert.ok(p.state.cam.z > 80 && p.state.sec >= 3, 'through the stages on its own');
  p.draw(ctxStub(), 320, 180);
});
