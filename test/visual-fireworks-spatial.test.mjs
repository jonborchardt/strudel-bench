// web/visual/fireworks-spatial.mjs: fireworks' own state behind a 3D picture. What Node can hold it to: the shared step,
// a view that is a pure and finite reading of the state, a burst where its shell stood, a camera that never jumps or goes
// under, and the flat picture where there is no WebGL. How it looks is judged from renders (npm run world).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import { ctxStub, streamOf, KICK } from './_visual.mjs';
import flat from '../web/visual/fireworks.mjs';
import spatial, { viewOf, cameraOf, shotsOf, spot } from '../web/visual/fireworks-spatial.mjs';
import { bayOf, crowdOf, walkersOf, shoreOf } from '../web/visual/fireworks-spatial/bay.mjs';
import { stage } from '../web/visual/kaiju-spatial/scene.mjs';
import { starts } from '../web/visual/fireworks-spatial/gl.mjs';
import { createPerformance, clockOf, fallbackScore, STEP } from '../web/visual/host.mjs';
import { composeVisual, onsetsOf } from '../lib/visual.mjs';

const song = (g) => g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'fireworks-spatial' }, [
  g.section('intro', 4, { role: 'establish', pad: { space: .8 }, drums: { density: .3 }, fx: { riser: 1 } }),
  g.section('drop', 4, { role: 'climax', dropout: 1, drums: { density: .8 }, bass: { density: .8 }, melody: { density: .7, notes: '0 2 4 7' } }),
  g.section('long', 32, { role: 'release', pad: { space: .8 }, drums: { density: .5 } }),
]).strudel;
const scoreOf = (ir) => composeVisual(ir, onsetsOf(ir, 2));
const play = (world, ir, seconds, seen = () => {}) => {
  const score = scoreOf(ir), p = createPerformance(world, score); for (const e of streamOf(ir)) p.push(e);
  for (let t = 0; t <= seconds; t += 1 / 30) { p.advance(t, t * score.cps); seen(p.state); } return p;
};
const bad = (v) => (typeof v === 'number' ? !Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).some(bad) : false);

test('the state is the flat world\'s own and a little more; without WebGL its picture is drawn', async () => {
  const g = await ready, ir = song(g); assert.equal(scoreOf(ir).world, 'fireworks-spatial');
  const a = play(spatial, ir, 17), b = play(spatial, ir, 17), f = play(flat, ir, 17);
  assert.equal(JSON.stringify(a.state), JSON.stringify(b.state)); assert.deepEqual(JSON.parse(JSON.stringify(a.state)), a.state, 'plain data');
  for (const k of Object.keys(f.state)) assert.deepEqual(a.state[k], f.state[k], k);
  const ctx = ctxStub(); a.draw(ctx, 640, 360); assert.ok(ctx.calls.fillRect > 100);
});

test('viewOf reads the state, changes nothing, and is finite and whole all the way through a song', async () => {
  const g = await ready, most = {}; let n = 0;
  play(spatial, song(g), 22, (s) => {
    if (n++ % 9) return; const { land, ...was } = { ...s }, before = JSON.stringify(was), v = viewOf(s); assert.equal(JSON.stringify(s), before, 'only read');
    const { land: _, ...own } = v; assert.ok(!bad(own), `a number went bad at ${s.t}`); assert.ok(v.lampN <= 14);
    for (const [k, size] of [['puffs', 12], ['lines', 16]]) { assert.equal(v[k].length % size, 0, k); most[k] = Math.max(most[k] ?? 0, v[k].length / size); }
    most.bursts = Math.max(most.bursts ?? 0, v.bursts.length); most.ring = Math.max(most.ring ?? 0, v.rings[1]);
  });
  assert.ok(most.puffs > 60 && most.lines > 20 && most.bursts > 4 && most.ring > .5, JSON.stringify(most));
});

test('a burst opens exactly where its shell was standing', async () => {
  const g = await ready; let shells = [], met = 0; const seen = new Set();
  play(spatial, song(g), 16, (s) => { for (const b of s.blooms) { const k = `${b.u}/${b.y}`; if (b.streak || seen.has(k)) continue; seen.add(k); if (shells.includes(k)) met++; assert.ok(!bad(spot(b.u, b.y))); } shells = s.shells.map((x) => `${x.u}/${x.y}`); });
  assert.ok(met > 5 && met >= seen.size * .8, `${met} of ${seen.size}`);
});

test('the camera is a function of the cycle: it never jumps, and stays over the water or the bank', async () => {
  const g = await ready, score = scoreOf(song(g)), s = createPerformance(spatial, score).state, { height } = shoreOf(s.seed0); let was = null;
  assert.ok(s.shots.length > 3, 'a long section is more than one shot'); s.shots.slice(1).forEach((x, i) => { assert.notEqual(x.view, s.shots[i].view); assert.ok(Math.abs(x.at - s.shots[i].until) < 1e-9); });
  for (let t = 0; t < score.total / score.cps; t += 1 / 30) { const { eye } = cameraOf(s, t * score.cps); assert.ok(eye[1] > Math.max(0, height(eye[0], eye[2])) + .006, `too low at ${t}`); if (was) assert.ok(Math.hypot(...eye.map((x, i) => x - was[i])) < .025, `a jump at ${t}`); was = eye; }
  assert.deepEqual(shotsOf(score), s.shots);
});

test('a plain pattern with no song behind it plays too', () => {
  const score = fallbackScore(.5), s = createPerformance(spatial, score).state; for (let i = 0; i < 600; i++) spatial.step(s, STEP, i % 30 ? [] : [KICK], clockOf(score, i / 120));
  assert.ok(s.blooms.length); const { land, ...v } = viewOf(s); assert.ok(!bad(v));
});

test('the bay is whole and the same for a seed; a shell\'s stars are even over a ball', () => {
  const b = bayOf(5), n = b.mesh.V.length / 3; assert.equal(b.mesh.N.length, n * 3); assert.ok(b.mesh.I.every((i) => i < n)); assert.ok(![b.mesh.V, b.mesh.N, b.lines, ...Object.values(b.solids)].some((a) => a.some((x) => !Number.isFinite(x))));
  for (const a of Object.values(b.solids)) assert.equal(a.length % 20, 0); assert.equal(b.lines.length % 16, 0); assert.equal(bayOf(5), b);
  const d = starts(400), mean = [0, 1, 2].map((k) => { let q = 0; for (let i = 0; i < 200; i++) q += d[i * 4 + k]; return q / 200; }); assert.ok(Math.hypot(...mean) < .15); for (let i = 0; i < 400; i++) assert.ok(Math.abs(Math.hypot(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) - 1) < 1e-5);
});

test('the crowd moves, a little at a time, and a loud song gets their arms up', () => {
  const { crowd } = bayOf(5), at = (t, beat, cheer) => { const G = stage(); crowdOf(G, crowd, t, beat, cheer); return G.lists; }, gap = (a, b) => { let m = 0; for (let i = 12; i < a.length; i += 20) m = Math.max(m, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])); return m; };
  const a = at(5, 10, .3).ball; assert.deepEqual(a, at(5, 10, .3).ball); assert.ok(gap(a, at(7, 10, .3).ball) > .002); assert.ok(gap(a, at(5 + 1 / 60, 10 + 1 / 30, .3).ball) < .0009, 'nobody jumps');
  const high = (cheer) => { const l = at(5, 10, cheer).tube; let n = 0; for (let i = 0; i < l.length; i += 20) if (l[i + 5] > .0012 && l[i + 4 + 3] < .7) n++; return n; }; assert.ok(high(1) > high(0) + 300, `${high(0)} then ${high(1)}`);
});

test('a walker goes one way and a foot on the ground does not slide', () => {
  const b = bayOf(5), at = (t) => { const G = stage(); walkersOf(G, b, t); return G.lists.tube; }, ends = (l, i) => [0, 1, 2].map((k) => l[i + 12 + k] - l[i + 4 + k]); let planted = 0;
  for (let t = 0; t < 4; t += 1 / 60) { const p = at(t), q = at(t + 1 / 60); for (let w = 0; w < 70; w++) for (const leg of [0, 2]) { const i = (w * 5 + leg) * 20, a = ends(p, i), c = ends(q, i), W = b.walkers[w], up = (e, u) => e[1] - b.height(((W.x + W.way * W.v * u) % 2.2 + 2.2) % 2.2 - 1.1, W.z); if (up(a, t) < 1e-6 && up(c, t + 1 / 60) < 1e-6 && Math.abs(a[0]) < 1) { planted++; assert.ok(Math.abs(c[0] - a[0]) < 1e-5, `walker ${w} slides ${c[0] - a[0]} at ${t}`); } } }
  assert.ok(planted > 5000);
});

test('an edit while playing lays the film out again', async () => {
  const g = await ready, score = scoreOf(song(g)), p = createPerformance(spatial, score); p.advance(0, 0); p.advance(.1, .05);
  const longer = { ...score, total: score.total + 8, sections: score.sections.map((s, i) => ({ ...s, at: s.at + (i ? 8 : 0), until: s.until + 8, bars: s.bars + (i ? 0 : 8) })) };
  p.setScore(longer); assert.deepEqual(p.state.shots, shotsOf(longer)); assert.equal(p.state.sections, longer.sections);
});
