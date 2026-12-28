// web/visual/tunnel-spatial.mjs: tunnel's own state behind a 3D picture. What Node can hold it to: the shared step, a
// view that is a pure and finite reading of the state, kicks seen coming that arrive on the beat, a snare that marks the
// wall ahead, and the flat picture where there is no WebGL. How it looks is judged from renders (npm run world).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import flat from '../web/visual/tunnel.mjs';
import spatial, { viewOf } from '../web/visual/tunnel-spatial.mjs';
import { ribMesh } from '../web/visual/tunnel-spatial/gl.mjs';
import { createPerformance, clockOf, fallbackScore, STEP } from '../web/visual/host.mjs';
import { composeVisual, onsetsOf } from '../lib/visual.mjs';

const song = (g) => g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'tunnel-spatial' }, [
  g.section('intro', 4, { role: 'establish', pad: { space: .8 }, drums: { density: .3 }, fx: { riser: 1 } }),
  g.section('drop', 4, { role: 'climax', dropout: 1, drums: { template: { bd: 'x...x...x...x...' } }, bass: { density: .8 }, melody: { density: .7, notes: '0 2 4 7' } }),
  g.section('out', 4, { role: 'release', pad: { space: .8 } }),
]).strudel;
const scoreOf = (g) => { const ir = song(g); return composeVisual(ir, onsetsOf(ir, 2)); };
const base = { dur: .5, gain: 1, velocity: 1, pan: .5, cutoff: null, room: 0, note: null, voice: null, role: null };
const HITS = [{ ...base, layer: 'drums', kind: 'drums', voice: 'bd', role: 'pulse' }, { ...base, layer: 'drums', kind: 'drums', voice: 'sd', role: 'impact' }, { ...base, layer: 'drums', kind: 'drums', voice: 'hh', role: 'grain' }, { ...base, layer: 'bass', kind: 'bass', note: 36 }, { ...base, layer: 'melody', kind: 'melody', note: 67.12 }, { ...base, layer: 'pad', kind: 'pad', note: 60, cutoff: 2000 }];
/** Every kind of onset, one a half beat, over the song; `seen` at each step. */
const play = (world, score, seconds, seen = () => {}) => {
  const p = createPerformance(world, score); let n = 0;
  for (let t = 0; t <= seconds; t += 1 / 30) { if (t * 4 >= n) { p.push({ ...HITS[n % HITS.length], t, cycle: t * score.cps }); n++; } p.advance(t, t * score.cps); seen(p.state); }
  return p;
};
const bad = (v) => (typeof v === 'number' ? !Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).some(bad) : false);
const ctxStub = () => { const calls = {}, grad = { addColorStop() {} }; return new Proxy({}, { get: (o, k) => (k === 'calls' ? calls : (...a) => { calls[k] = (calls[k] ?? 0) + 1; return String(k).startsWith('create') ? grad : undefined; }), set: () => true }); };

test('the state is the flat world\'s own and a little more; without WebGL its picture is drawn', async () => {
  const g = await ready, score = scoreOf(g); assert.equal(score.world, 'tunnel-spatial');
  const a = play(spatial, score, 20), b = play(spatial, score, 20), f = play(flat, score, 20);
  assert.equal(JSON.stringify(a.state), JSON.stringify(b.state)); assert.deepEqual(JSON.parse(JSON.stringify(a.state)), a.state, 'plain data');
  for (const k of Object.keys(f.state)) assert.deepEqual(a.state[k], f.state[k], k);
  const ctx = ctxStub(); a.draw(ctx, 640, 360); assert.ok(ctx.calls.stroke > 10);
});

test('viewOf reads the state, changes nothing, and is finite and whole all the way through a song', async () => {
  const g = await ready, score = scoreOf(g), most = {}; let n = 0;
  play(spatial, score, 24, (s) => {
    if (n++ % 7) return; const was = JSON.stringify(s), v = viewOf(s); assert.equal(JSON.stringify(s), was, 'only read');
    assert.ok(!bad(v), `a number went bad at ${s.t}`); assert.ok(v.hoopN <= 10 && v.lampN <= 8 && v.blowN <= 6);
    for (const [k, size] of [['rings', 8], ['strands', 24], ['puffs', 12]]) { assert.equal(v[k].length % size, 0, k); most[k] = Math.max(most[k] ?? 0, v[k].length / size); }
    for (const k of ['hoopN', 'lampN', 'blowN', 'iris']) most[k] = Math.max(most[k] ?? 0, v[k]);
  });
  assert.ok(most.rings > 17 && most.strands > 50 && most.puffs > 16 && most.hoopN > 3 && most.lampN > 1 && most.blowN > 1 && most.iris > .3, JSON.stringify(most));
});

test('the ribs stand still in the tunnel while we pass them, one to each ring of the flat world', async () => {
  const g = await ready, score = scoreOf(g); let last = -1;
  play(spatial, score, 10, (s) => { assert.ok(s.way > last); last = s.way; for (const r of s.rings) { const n = (s.way + r.z - .07) / (.93 / 14) - .5; assert.ok(Math.abs(n - Math.round(n)) < 1e-6, `ring at ${n}`); } });
  assert.ok(last > 1, 'further than the flat tunnel is long');
});

test('a predicted kick is a hoop that reaches the lens as it sounds, and a plain pattern predicts none', async () => {
  const g = await ready, score = scoreOf(g), s = createPerformance(spatial, score).state, kick = s.due.find((c) => c >= 5);
  assert.ok(Math.abs(kick - 5) < 1e-6, 'four on the floor from bar 4');
  const near = (beats) => { spatial.step(s, STEP, [], clockOf(score, kick - beats / 4)); const v = viewOf(s), d = []; for (let i = 0; i < v.hoopN; i++) d.push(v.hoops[i * 4] - v.x0); return d; };
  assert.ok(near(2).some((d) => Math.abs(d - 6.5) < 1e-3)); assert.ok(near(1).some((d) => Math.abs(d - 3.5) < 1e-3)); assert.ok(near(0).some((d) => Math.abs(d - .5) < 1e-3), 'at the edge of the frame on the beat');
  const p = play(spatial, fallbackScore(.5), 30); assert.equal(p.state.due.length, 0); assert.ok(!bad(viewOf(p.state)));
});

test('a snare strikes the wall ahead of us and is left behind; the rib is a closed set of triangles', async () => {
  const g = await ready, score = scoreOf(g), p = createPerformance(spatial, score), s = p.state;
  spatial.step(s, STEP, [HITS[1]], clockOf(score, 5)); assert.equal(s.blows.length, 1); const [b] = s.blows, x0 = s.way / (.93 / 14);
  assert.ok(b.x > x0 + 2 && b.a === s.dentPhase && b.g > .9); const v = viewOf(s); assert.ok(v.blows[2] > .2 && v.strands.length >= 22 * 24);
  for (let i = 0; i < 600; i++) spatial.step(s, STEP, [], clockOf(score, 5 + i / 240)); assert.equal(s.blows.length, 0);
  const m = ribMesh(8), n = m.V.length / 3; assert.equal(m.M.length, m.V.length); assert.ok(m.I.every((i) => i < n)); assert.equal(m.I.length, 7 * 8 * 6);
});
