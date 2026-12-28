// web/visual/accretion-spatial.mjs: accretion's own state and script behind a 3D picture. What Node can hold it to:
// the shared step, a view that is a pure and finite reading of the state, a collision that leaves its mark where it
// landed, and the flat picture where there is no WebGL. How it looks is judged from renders (npm run world).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import flat from '../web/visual/accretion.mjs';
import spatial, { viewOf } from '../web/visual/accretion-spatial.mjs';
import { ball } from '../web/visual/accretion-spatial/gl.mjs';
import { createPerformance, clockOf, fallbackScore, STEP } from '../web/visual/host.mjs';
import { composeVisual } from '../lib/visual.mjs';

const song = (g) => g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'accretion-spatial' }, [
  g.section('intro', 4, { role: 'establish', pad: { space: .8 }, drums: { density: .3 } }),
  g.section('build', 4, { role: 'develop', drums: { density: .6 }, bass: { density: .6 }, melody: { notes: '0 2 4 7' } }),
  g.section('more', 4, { role: 'develop', drums: { density: .7 }, bass: { density: .6 }, melody: { notes: '0 2 4 7' } }),
  g.section('drop', 4, { role: 'climax', dropout: 1, drums: { density: .9 }, bass: { density: .8 }, melody: { density: .7, notes: '0 2 4 7' } }),
  g.section('out', 4, { role: 'release', pad: { space: .8 } }),
]).strudel;
const base = { dur: .5, gain: 1, velocity: 1, pan: .5, cutoff: null, room: 0, note: null, voice: null, role: null };
const HITS = [{ ...base, layer: 'drums', kind: 'drums', voice: 'bd', role: 'pulse' }, { ...base, layer: 'drums', kind: 'drums', voice: 'sd', role: 'impact' }, { ...base, layer: 'drums', kind: 'drums', voice: 'hh', role: 'grain' }, { ...base, layer: 'bass', kind: 'bass', note: 36 }, { ...base, layer: 'melody', kind: 'melody', note: 67.12 }, { ...base, layer: 'raw', kind: 'raw', role: 'hit', dur: 4 }];
/** Every kind of onset, one a beat, over the song; `seen` at each step. */
const play = (world, score, seconds, seen = () => {}) => {
  const p = createPerformance(world, score); let beat = 0;
  for (let t = 0; t <= seconds; t += 1 / 30) { if (t * 2 >= beat) { p.push({ ...HITS[beat % HITS.length], t, cycle: t * score.cps }); beat++; } p.advance(t, t * score.cps); seen(p.state); }
  return p;
};
const bad = (v) => (typeof v === 'number' ? !Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).some(bad) : false);
const ctxStub = () => { const calls = {}, grad = { addColorStop() {} }; return new Proxy({}, { get: (o, k) => (k === 'calls' ? calls : (...a) => { calls[k] = (calls[k] ?? 0) + 1; return String(k).startsWith('create') ? grad : undefined; }), set: () => true }); };

test('the universe and its script are the flat world\'s own; without WebGL its picture is drawn', async () => {
  const g = await ready, score = composeVisual(song(g)); assert.equal(score.world, 'accretion-spatial');
  const a = play(spatial, score, 34), b = play(spatial, score, 34), f = play(flat, score, 34);
  assert.equal(JSON.stringify(a.state), JSON.stringify(b.state)); assert.deepEqual(JSON.parse(JSON.stringify(a.state)), a.state, 'plain data');
  assert.deepEqual(a.state.cam, f.state.cam); assert.equal(a.state.hero, f.state.hero); assert.deepEqual(a.state.parts, f.state.parts);
  assert.deepEqual(a.state.bodies.map((x) => [x.x, x.y, x.z, x.m]), f.state.bodies.map((x) => [x.x, x.y, x.z, x.m]));
  const ctx = ctxStub(); a.draw(ctx, 640, 360); assert.ok(ctx.calls.fillRect > 20);
});

test('viewOf reads the state, changes nothing, and is finite and whole all the way through a song', async () => {
  const g = await ready, score = composeVisual(song(g)); let n = 0; const most = {};
  play(spatial, score, 42, (s) => {
    if (n++ % 9) return; const was = JSON.stringify(s), v = viewOf(s); assert.equal(JSON.stringify(s), was, 'only read');
    assert.ok(!bad(v), `a number went bad at ${s.t}`); assert.ok(v.lampN <= 8 && v.castN <= 24 && v.near > 0);
    for (const [k, size] of [['near3', 28], ['far3', 28], ['lines', 16], ['discs', 12], ['rings', 12], ['puffs', 12]]) { assert.equal(v[k].length % size, 0, k); most[k] = Math.max(most[k] ?? 0, v[k].length / size); }
    most.lamps = Math.max(most.lamps ?? 0, v.lampN);
    assert.equal((v.near3.length + v.far3.length) / 28, s.bodies.filter((b) => b.alive && b.wait <= 0).length, 'every body, once');
  });
  assert.ok(most.near3 && most.far3 && most.discs && most.rings && most.lines > 200 && most.puffs > 100 && most.lamps > 1, JSON.stringify(most));
});

test('a collision marks the body where it was struck, and burns out', async () => {
  const g = await ready, score = composeVisual(song(g)), p = createPerformance(spatial, score); let first = null;
  for (let t = 0; t < 8.4; t += 1 / 60) { p.advance(t, t * score.cps); if (!first && p.state.hits.length) first = JSON.parse(JSON.stringify(p.state)); }
  assert.ok(first && Math.abs(first.cyc - 4) < .05, 'on the boundary'); const [k] = first.hits, b = first.bodies[k.b];
  assert.deepEqual(b.hit, k.dir); assert.ok(Math.abs(Math.hypot(...k.dir) - 1) < 1e-6 && k.big > .95 && k.big <= 1);
  assert.ok(viewOf(first).lampN >= 1); for (let t = 8.4; t < 12; t += 1 / 60) p.advance(t, t * score.cps); assert.equal(p.state.hits.length, 0);
});

test('a snare splits the dominant body toward where its sparks go; the song coming round forgets the collisions', async () => {
  const g = await ready, score = composeVisual(song(g)), p = createPerformance(spatial, score); p.advance(0, 5); p.advance(.1, 5.05); const s = p.state;
  spatial.step(s, STEP, [HITS[1]], clockOf(score, 5.06)); const b = s.bodies[s.hero], out = s.parts.filter((x) => x.k === 1 && x.age === 0);
  assert.ok(b.crack === 1 && out.length === 7 && out.reduce((q, x) => q + x.vx * b.hit[0] + x.vy * b.hit[1] + x.vz * b.hit[2], 0) > 0);
  s.hits.push({ b: 0, t: s.t, dir: [1, 0, 0], big: 1 }); spatial.step(s, STEP, [], clockOf(score, .01)); assert.equal(s.hits.length, 0);
});

test('a plain pattern runs the endless script; the ball is closed and round', () => {
  const p = play(spatial, fallbackScore(.5), 60); assert.ok(p.state.hero >= 0 && !bad(viewOf(p.state)));
  const m = ball(6); assert.equal(m.I.length, 6 * 6 * 6 * 6); assert.ok(m.I.every((i) => i < m.V.length / 3));
  for (let i = 0; i < m.V.length; i += 3) assert.ok(Math.abs(Math.hypot(m.V[i], m.V[i + 1], m.V[i + 2]) - 1) < 1e-6);
});
