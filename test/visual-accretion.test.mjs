// web/visual/accretion.mjs: the universe that builds itself, on the same interface as the other worlds. What it must
// honour (injected randomness, deterministic plain state, a script that fits any song, every onset doing its one
// thing, a seek rebuilding the structure), not how the sky looks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import accretion, { planOf } from '../web/visual/accretion.mjs';
import { eventOf, clockOf, createPerformance, fallbackScore, STEP } from '../web/visual/host.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { layerBase } from '../lib/song.mjs';

const song = (g, seed = 3) => g.song({ cps: .5, key: 'C:minor', seed, visual: 'accretion' }, [
  g.section('intro', 4, { role: 'establish', pad: { space: .8 }, drums: { density: .3 } }),
  g.section('build', 4, { role: 'develop', drums: { density: .6 }, bass: { density: .6 }, melody: { notes: '0 2 4 7' } }),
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
const run = (ir, seconds = 32, draw = null) => {
  const p = createPerformance(accretion, composeVisual(ir), { w: 16, h: 9 });
  for (const e of streamOf(ir)) p.push(e);
  for (let t = 0; t <= seconds; t += 1 / 30) { p.advance(t, t * ir.meta.cps); if (draw) p.draw(draw, 640, 360); }
  return p;
};
const forbid = (obj, key) => { const was = obj[key]; obj[key] = () => { throw new Error(`${key} called inside the world`); }; return () => { obj[key] = was; }; };
const base = { t: 0, cycle: 0, dur: .25, gain: 1, velocity: 1, pan: .5, cutoff: null, room: 0, note: null, voice: null, role: null };
const alive = (st) => st.bodies.filter((b) => b.alive);

test('accretion is importable in Node and draws a whole song on a stub context with no randomness or clock of its own', async () => {
  const g = await ready;
  const undo = [forbid(Math, 'random'), forbid(Date, 'now'), forbid(performance, 'now')];
  try {
    const ctx = ctxStub(), p = run(song(g), 32, ctx);
    assert.equal(composeVisual(song(g)).world, 'accretion');
    assert.ok(ctx.calls.arc > 100 && ctx.calls.fillRect > 1000, 'bodies and dust');
    assert.ok(p.state.hero >= 0 && p.state.bodies[p.state.hero].alive, 'a dominant body');
  } finally { for (const u of undo) u(); }
});

test('the same score and stream give the same state; another seed gives another; the state is plain data', async () => {
  const g = await ready;
  const a = JSON.stringify(run(song(g)).state), b = JSON.stringify(run(song(g)).state), c = JSON.stringify(run(song(g, 4)).state);
  assert.equal(a, b); assert.notEqual(a, c);
  assert.ok(!/null,null|NaN/.test(a), 'no number went bad');
  const st = run(song(g)).state;
  assert.deepEqual(JSON.parse(JSON.stringify(st)), st);
});

test('the script fits the song: a moment per boundary, dominate on the climax, settle after; nine sections walk every kind in order', async () => {
  const g = await ready;
  const plan = planOf(composeVisual(song(g)));
  assert.deepEqual(plan.map((m) => [m.at, m.type]), [[4, 'coalesce'], [8, 'dominate'], [12, 'settle']]);
  const sec = (name, at, bars, energy, role) => ({ name, at, until: at + bars, bars, energy, role });
  const long = planOf({ total: 108, climax: 'h', peak: 'h', sections: [sec('a', 0, 12, .1), sec('b', 12, 8, .2), sec('c', 20, 16, .3), sec('d', 36, 16, .6), sec('e', 52, 8, .1), sec('f', 60, 16, .5), sec('g', 76, 8, .7), sec('h', 84, 16, 1), sec('i', 100, 8, .3)] });
  assert.deepEqual(long.map((m) => m.type), ['coalesce', 'coalesce', 'accrete', 'accrete', 'reveal', 'transfer', 'transfer', 'converge', 'converge', 'dominate', 'settle', 'settle']);
  assert.equal(long.find((m) => m.type === 'dominate').at, 84, 'on the downbeat of the climax');
  assert.ok(long.every((m) => m.lead > 0 && m.lead <= 4));
  assert.deepEqual(planOf(fallbackScore()), [], 'no sections: the endless script');
});

test('a collision is led: the faller\'s orbit decays over the bars before its moment, time hangs just before, and the merger lands on the boundary with a flash and ejecta', async () => {
  const g = await ready;
  const score = composeVisual(song(g)), p = createPerformance(accretion, score), at = (c) => p.advance(c / score.cps, c);
  p.advance(0, 0); at(1); assert.equal(p.state.leads.length, 0); assert.equal(alive(p.state).length, 4, 'four at birth');
  for (let c = 1; c <= 2.5; c += 0.01) at(c);
  const L = p.state.leads[0]; assert.ok(L && L.k === 0, 'the approach has begun');
  const far = p.state.bodies[L.B].a, B = L.B;
  for (let c = 2.5; c <= 3.9; c += 0.01) at(c);
  assert.ok(p.state.bodies[B].a < far && p.state.bodies[B].a < (p.state.bodies[L.A].r + p.state.bodies[B].r) * 1.2, 'fallen to within a hair of touching');
  for (let c = 3.9; c <= 3.985; c += 0.005) at(c);
  assert.ok(p.state.ts < 0.3, 'time hangs');
  const mass = alive(p.state).reduce((n, b) => n + b.m, 0);
  for (let c = 3.985; c <= 4.03; c += 0.005) at(c);
  assert.ok(!p.state.bodies[B].alive && p.state.hero === L.A, 'merged into the one that stayed');
  assert.ok(p.state.flash > 0.2 && p.state.parts.length >= 10 && p.state.shocks.length >= 1 && p.state.bodies[L.A].molten > 0.8);
  assert.ok(alive(p.state).reduce((n, b) => n + b.m, 0) >= mass, 'mass is kept (and the impact leaves moons)');
  assert.ok(alive(p.state).every((b, i) => b === p.state.bodies[p.state.hero] || b.par === p.state.hero), 'the loose bodies are its moons now');
});

test('every job: a kick sends a shock from the core, a snare cracks it and erupts, a hat is a grain, a bass note is gravity, a note lights a body by pitch, a long sample is tension and resonance', async () => {
  const g = await ready;
  const score = composeVisual(song(g));
  const fresh = () => { const p = createPerformance(accretion, score); p.advance(0, 0); for (let c = 0; c <= 5; c += 0.01) p.advance(c / score.cps, c); return p.state; };
  const one = (evs, st = fresh()) => { accretion.step(st, STEP, evs, clockOf(score, 5.01)); return st; };
  const calm = fresh(); for (let i = 0; i < 400; i++) accretion.step(calm, STEP, [], clockOf(score, 5.01));
  const n0 = calm.shocks.length, kick = one([{ ...base, layer: 'drums', kind: 'drums', voice: 'bd', role: 'pulse' }], calm);
  assert.equal(kick.shocks.length, n0 + 1); assert.ok(kick.bodies[kick.hero].hot > 0.8);
  const parts = calm.parts.length, yaw = calm.cam.yawTo, sn = one([{ ...base, layer: 'drums', kind: 'drums', voice: 'sd', role: 'impact' }], calm);
  assert.ok(sn.parts.length >= parts + 5 && sn.bodies[sn.hero].crack > 0.9 && sn.tiltV > 4 && sn.cam.yawTo > yaw + 0.1);
  const hat = one([{ ...base, layer: 'drums', kind: 'drums', voice: 'hh', role: 'grain' }]);
  assert.ok(hat.parts.some((x) => x.k === 0) && hat.shiver > 0.5);
  const bass = one([{ ...base, layer: 'bass', kind: 'bass', note: 36 }]);
  assert.ok(bass.gravTo > 0.5 && bass.wells.length === 1);
  const lowSt = fresh(), hiSt = fresh();
  one([{ ...base, layer: 'melody', kind: 'melody', note: 50 }], lowSt); one([{ ...base, layer: 'melody', kind: 'melody', note: 80 }], hiSt);
  const lit = (st) => st.bodies.findIndex((b) => b.alive && b.hot > 1);
  assert.ok(lit(lowSt) >= 0 && lit(hiSt) >= 0 && lit(lowSt) !== lit(hiSt), 'another pitch, another body');
  assert.ok(lowSt.bodies[lit(lowSt)].aTo < hiSt.bodies[lit(hiSt)].aTo, 'low notes light the inner bodies');
  assert.ok(lowSt.ring.length, 'a ring for a pitch class to light'); one([{ ...base, layer: 'melody', kind: 'melody', note: 62.12 }], lowSt); // a detuned note is still a pitch
  const raw = one([{ ...base, layer: 'raw', kind: 'raw', note: 36 }]); assert.ok(raw.gravTo > 0.5, 'a raw part\'s low note is bass by what it is');
  const voice = one([{ ...base, layer: 'raw', kind: 'raw', role: 'hit', dur: 4 }]);
  assert.ok(voice.susEnd > voice.t + 5 && voice.resEnd > voice.t + 5);
  for (let i = 0; i < 120; i++) accretion.step(voice, STEP, [], clockOf(score, 5.01));
  assert.ok(voice.tension > 0.8 && voice.res > 0.8);
});

test('a seek rebuilds the structure the script has reached; a dropout suspends; the song coming round starts the universe again', async () => {
  const g = await ready;
  const score = composeVisual(song(g)), played = run(song(g), 27).state;
  const p = createPerformance(accretion, score); p.advance(0, 13.5); p.advance(0.1, 13.55);
  assert.equal(p.state.next, played.next); assert.equal(p.state.stage, 3);
  assert.ok(p.state.hero >= 0 && p.state.bodies[p.state.hero].m > 2 && p.state.ring.length > 20, 'the dominant body and its ring, with no onsets played');
  const st = p.state; for (let i = 0; i < 60; i++) accretion.step(st, STEP, [], clockOf(score, 11.5)); // the drop's dropout bar
  assert.ok(st.ts < 0.01, 'suspended');
  const q = createPerformance(accretion, score).state;
  accretion.step(q, STEP, [], clockOf(score, 15.9)); accretion.step(q, STEP, [], clockOf(score, 0.01));
  assert.equal(q.next, 0); assert.equal(alive(q).length, 4); assert.equal(q.hero, -1);
});

test('a plain pattern (no song) runs the endless script on the fallback score', async () => {
  const g = await ready;
  const p = createPerformance(accretion, fallbackScore(0.5), { w: 16, h: 9 });
  const [h] = g.note('c4').queryArc(0, 1);
  p.push(eventOf(h, null, null, 0.1));
  for (let t = 0; t <= 120; t += 1 / 30) p.advance(t, t * 0.5);
  assert.ok(p.state.next >= 6 && p.state.hero >= 0, 'through the six kinds and on');
  p.draw(ctxStub(), 320, 180);
});
