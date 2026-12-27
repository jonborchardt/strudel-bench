// web/visual/permafrost-spatial.mjs: permafrost's own state and script behind a 3D picture. What Node can hold it to:
// the shared step, a view that is a pure and finite reading of the state, geometry that is where the script says, and
// the flat picture where there is no WebGL. How it looks is judged from renders (npm run world).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import flat, { treeAt, pathX, SHORE, FAR } from '../web/visual/permafrost.mjs';
import spatial, { viewOf } from '../web/visual/permafrost-spatial.mjs';
import { terr, ground, mountains, pine, forest } from '../web/visual/permafrost-spatial/land.mjs';
import { createPerformance, clockOf, STEP } from '../web/visual/host.mjs';
import { composeVisual } from '../lib/visual.mjs';

const song = (g) => g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'permafrost-spatial' }, [
  g.section('intro', 4, { role: 'establish', pad: { space: .8 }, drums: { density: .3 } }),
  g.section('build', 4, { role: 'develop', drums: { density: .5 }, bass: { density: .5 }, melody: { notes: '0 2 4 7' } }),
  g.section('lake', 4, { role: 'develop', drums: { density: .6 }, bass: { density: .6 }, melody: { notes: '0 2 4 7' } }),
  g.section('drop', 4, { role: 'climax', drums: { density: .9 }, bass: { density: .8 }, melody: { density: .7, notes: '0 2 4 7' } }),
  g.section('out', 4, { role: 'release', pad: { space: .8 } }),
]).strudel;
const base = { dur: .5, gain: 1, velocity: 1, pan: .5, cutoff: null, room: 0, note: null, voice: null, role: null };
const HITS = [{ ...base, layer: 'drums', kind: 'drums', voice: 'bd', role: 'pulse' }, { ...base, layer: 'drums', kind: 'drums', voice: 'sd', role: 'impact' }, { ...base, layer: 'drums', kind: 'drums', voice: 'hh', role: 'grain' }, { ...base, layer: 'bass', kind: 'bass', note: 36 }, { ...base, layer: 'melody', kind: 'melody', note: 67 }, { ...base, layer: 'raw', kind: 'raw', role: 'hit', dur: 4 }];
/** Every kind of onset once a beat over the whole song, watched at each step. */
const play = (world, score, seconds, seen = () => {}) => {
  const p = createPerformance(world, score); let beat = 0;
  for (let t = 0; t <= seconds; t += 1 / 30) { if (t * 2 >= beat) { const e = HITS[beat % HITS.length]; p.push({ ...e, t, cycle: t * score.cps }); beat++; } p.advance(t, t * score.cps); seen(p.state, p); }
  return p;
};
const bad = (v) => (typeof v === 'number' ? !Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).some(bad) : false);
const ctxStub = () => { const calls = {}, grad = { addColorStop() {} }; return new Proxy({}, { get: (o, k) => (k === 'calls' ? calls : (...a) => { calls[k] = (calls[k] ?? 0) + 1; return String(k).startsWith('create') ? grad : undefined; }), set: () => true }); };

test('the walk, the weather and the fractures are the flat world\'s own; without WebGL its picture is drawn', async () => {
  const g = await ready, score = composeVisual(song(g)); assert.equal(score.world, 'permafrost-spatial');
  const a = play(spatial, score, 30), b = play(spatial, score, 30), f = play(flat, score, 30);
  assert.equal(JSON.stringify(a.state), JSON.stringify(b.state)); assert.ok(!/null|NaN/.test(JSON.stringify(a.state.cam)));
  assert.deepEqual(a.state.cam, f.state.cam); assert.deepEqual(a.state.plan, f.state.plan); assert.equal(a.state.storm, f.state.storm);
  assert.ok(a.state.fall > 10, 'the snow has come down some way');
  const ctx = ctxStub(); a.draw(ctx, 640, 360); assert.ok(ctx.calls.fillRect > 20);
});

test('viewOf reads the state, changes nothing, and is finite all the way through a song', async () => {
  const g = await ready, score = composeVisual(song(g)); let n = 0, most = 0, shafts = 0, lamps = 0;
  play(spatial, score, 40, (s) => {
    if (n++ % 12) return; const was = JSON.stringify(s), v = viewOf(s); assert.equal(JSON.stringify(s), was, 'only read');
    assert.ok(!bad(v), `a number went bad at ${s.t}`); assert.ok(v.lampN <= 14 && v.cracks.length % 12 === 0 && v.eye[1] > 0.9 && v.snow.share <= 1);
    most = Math.max(most, v.cracks.length); shafts = Math.max(shafts, v.shafts.length); lamps = Math.max(lamps, v.lampN);
  });
  assert.ok(most > 12 * 50 && shafts > 0 && lamps > 2, 'fractures, shafts and lights were all there');
});

test('a kick lights the ice from below and its fracture runs: longer each step, hottest at the front', async () => {
  const g = await ready, score = composeVisual(song(g)), p = createPerformance(spatial, score); p.advance(0, 10); p.advance(.1, 10.05); const s = p.state;
  const before = viewOf(s).cracks.length; spatial.step(s, STEP, [HITS[0]], clockOf(score, 10.06));
  const run = (k) => { for (let i = 0; i < k; i++) spatial.step(s, STEP, [], clockOf(score, 10.06)); return viewOf(s); }, a = run(3), an = a.cracks.length, b = run(12);
  assert.ok(a.lampN >= 1 && [...a.lamps].filter((_, i) => i % 4 === 1).some((y) => y < 0), 'a light under the surface');
  assert.ok(an > before && b.cracks.length > an, 'it runs'); let hot = 0; for (let i = 8; i < b.cracks.length; i += 12) hot = Math.max(hot, b.cracks[i]); assert.ok(hot > .5 && hot <= 1);
});

test('the land: trees where the script has them and none over the walk, meshes whole, the lake under the ice', () => {
  const sd = 1234, trees = forest(sd); let same = 0;
  for (let cz = 0; cz < 12; cz++) for (let cx = -8; cx < 8; cx++) { const t = treeAt(cx, cz, sd); if (t && trees.some((u) => u.x === t.x && u.z === t.z && u.h === t.h)) same++; else assert.equal(t, null); }
  assert.ok(same > 20 && trees.length > 800);
  for (const t of trees) if (t.z < SHORE && t.girth > .31) assert.ok(t.girth * t.h * .24 < Math.abs(t.x - pathX(t.z)) - 1.2, 'no bough across the lens');
  for (let z = 0; z < SHORE - 16; z += 3) assert.ok(Math.abs(terr(pathX(z), z, sd)) < .3, 'the walk is level');
  assert.ok(terr(0, (SHORE + FAR) / 2, sd) < 0);
  for (const m of [ground(sd), mountains(sd)]) assert.ok(m.P.every(Number.isFinite) && m.N.every(Number.isFinite) && m.I.every((i) => i < m.P.length / 3));
  for (const m of [pine(true), pine(false)]) assert.ok(m.V.length === m.B.length && m.I.every((i) => i < m.V.length / 4));
});
