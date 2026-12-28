// web/visual/kaiju-spatial.mjs: kaiju's own state behind a 3D picture. What Node can hold it to: the shared step, a view
// that is a pure and finite reading of the state, a camera that never jumps, walls that come to rest on the road, and the
// flat picture where there is no WebGL. How it looks is judged from renders (npm run world).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import flat from '../web/visual/kaiju.mjs';
import spatial, { viewOf, cameraOf, manAt, runnerAt } from '../web/visual/kaiju-spatial.mjs';
import { stage, soldier } from '../web/visual/kaiju-spatial/scene.mjs';
import { powered } from '../web/visual/kaiju-spatial/tower.mjs';
import * as meshes from '../web/visual/kaiju-spatial/meshes.mjs';
import { createPerformance, fallbackScore } from '../web/visual/host.mjs';
import { createQuality } from '../web/visual/glkit.mjs';
import { composeVisual, onsetsOf } from '../lib/visual.mjs';

const song = (g) => g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'kaiju-spatial' }, [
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
  const g = await ready, score = scoreOf(g); assert.equal(score.world, 'kaiju-spatial');
  const a = play(spatial, score, 20), b = play(spatial, score, 20), f = play(flat, score, 20);
  assert.equal(JSON.stringify(a.state), JSON.stringify(b.state)); assert.deepEqual(JSON.parse(JSON.stringify(a.state)), a.state, 'plain data');
  for (const k of Object.keys(f.state)) assert.deepEqual(['wrecks', 'chunks', 'bits', 'puffs'].includes(k) ? a.state[k].map(({ z, near, ...q }) => q) : a.state[k], f.state[k], k);
  const ctx = ctxStub(); a.draw(ctx, 640, 360); assert.ok(ctx.calls.fill > 10);
});

test('viewOf reads the state, changes nothing, and is finite and whole all the way through a song', async () => {
  const g = await ready, score = scoreOf(g), most = {}; let n = 0;
  play(spatial, score, 25, (s) => {
    if (n++ % 7) return; const was = JSON.stringify(s), v = viewOf(s); assert.equal(JSON.stringify(s), was, 'only read');
    assert.ok(!bad(v), `a number went bad at ${s.t}`); assert.ok(v.lampN <= 14);
    for (const [k, size] of [['houses', 16], ['puffs', 12], ['lines', 16]]) { assert.equal(v[k].length % size, 0, k); most[k] = Math.max(most[k] ?? 0, v[k].length / size); }
    for (const [k, a] of Object.entries(v.solids)) assert.equal(a.length % 20, 0, k);
    most.rubble = Math.max(most.rubble ?? 0, s.rubble.length); assert.ok(s.rubble.length <= 170);
  });
  assert.ok(most.houses > 100 && most.puffs > 50 && most.lines > 6 && most.rubble > 0, JSON.stringify(most));
});

test('the camera is a function of the cycle, and travels: it never jumps, and stays over the road', async () => {
  const g = await ready, s = createPerformance(spatial, scoreOf(g)).state; let was = null, low = 9;
  for (let c = 0; c < 12; c += 1 / 60) { const { eye } = cameraOf(s, c); assert.deepEqual(eye, cameraOf(s, c).eye); low = Math.min(low, eye[1]); if (was) assert.ok(Math.hypot(...eye.map((x, i) => x - was[i])) < .06, `a jump at ${c}`); was = eye; }
  assert.ok(low >= .055);
});

test('a plain pattern with no song behind it plays too, and long past what was laid out', () => {
  const p = play(spatial, fallbackScore(.5), 90); assert.ok(!bad(viewOf(p.state)));
});

test('a soldier belongs to the street: he never jumps or outruns a man, and a foot on the ground stays where it is', () => {
  let ran = 0, steps = 0;
  for (let k = 5; k < 30; k++) {
    let was = null, boots = null;
    for (let t = 0; t < 25; t += 1 / 120) {
      const q = manAt(k, t), G = stage(); soldier(G, [q.x, 0, q.z], q.yaw, q); if (q.run) ran++;
      const now = [0, 20].map((i) => G.lists.box.slice(i + 12, i + 15)); // the two boots are the first two boxes: the place of each
      if (was) { assert.ok(Math.hypot(q.x - was.x, q.z - was.z) < .16 / 120, `soldier ${k} at ${t}`);
        if (q.m === 1 && was.m === 1 && q.yaw === was.yaw) for (const i of [0, 1]) if (now[i][1] < .00081 && boots[i][1] < .00081) { steps++; assert.ok(Math.hypot(now[i][0] - boots[i][0], now[i][2] - boots[i][2]) < 2e-5, `soldier ${k} slides at ${t}`); } }
      was = q; boots = now;
    }
  }
  assert.ok(ran > 1000 && steps > 1000);
});

test('every blow of the club is seen: in the frame, and the shell not in the way', async () => {
  const g = await ready, score = scoreOf(g); let n = 0, last = null;
  play(spatial, score, 24, (s) => {
    const b = s.blow; if (!b || b.key === last || b.tau > .04) return; last = b.key; n++;
    const v = viewOf(s), m = [s.aim[0], Math.max(.03, .86 - s.aim[1]), v.mark[2]], d = m.map((x, i) => x - v.eye[i]), dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], z = dot(d, v.fwd);
    assert.ok(z > 0 && Math.abs(dot(d, v.right) / z * 2 * v.foc) < 16 / 9 && Math.abs(dot(d, v.up) / z * 2 * v.foc) < 1, `off the frame at ${s.t}`);
    const e = v.eye.map((x, i) => (x - v.bulk[i]) / v.bulkR[i]), h = d.map((x, i) => x / v.bulkR[i]), A = dot(h, h), B = dot(e, h); assert.ok(B > 0 || dot(e, e) - B * B / A > 1 || -B / A > 1, `behind the shell at ${s.t}`);
  });
  assert.ok(n > 5, `${n} blows`);
});

test('every mesh is a closed set of triangles with a normal to each corner', () => {
  for (const [k, make] of Object.entries(meshes)) { if (typeof make !== 'function') continue; const m = make(12), n = m.N.length / 3, size = k === 'house' ? 4 : 3; assert.ok(n > 7 && m.I.length >= 30, k); assert.equal(m.V.length, n * size, k); assert.equal(m.I.length % 3, 0, k); assert.ok(m.I.every((i) => i < n), k); assert.ok(![...m.V, ...m.N].some((x) => !Number.isFinite(x)), k); }
});

test('the tower comes down on the first beat of the loudest section, once, and the power goes with it', async () => {
  const g = await ready, score = scoreOf(g); let before, after;
  const p = play(spatial, score, 14, (s) => { const a = (s.cyc - s.tower.at) / s.cps; if (a < -.1) before = viewOf(s).solids.box.length; else if (a > .5 && !after) after = viewOf(s); });
  const s = p.state, loud = s.blocks.slice(1).reduce((a, b) => (b.e > a.e ? b : a)); assert.equal(s.tower.at, loud.at); assert.ok(before && after && !bad(after));
  assert.ok(powered(s.tower, -1, loud.at) && powered(s.tower, 0, s.tower.x + 1), 'on until it falls'); assert.ok(!powered(s.tower, 1, s.tower.x) && powered(s.tower, 1, s.tower.x + 1) && !powered(s.tower, 3, s.tower.x + 1), 'out from there, further off later');
  assert.equal(createPerformance(spatial, fallbackScore(.5)).state.tower, null, 'nothing louder to wait for');
});

test('a runner goes one way, never jumps, and a louder section sends out more of them', async () => {
  const g = await ready, s = createPerformance(spatial, scoreOf(g)).state; let out = 0;
  for (let k = 0; k < 60; k++) for (const side of [0, 1]) { let was = null; for (let t = 0; t < 24; t += 1 / 30) { const q = runnerAt(s, k, side, t); if (was) { assert.ok(q && q.x >= was.x && Math.hypot(q.x - was.x, q.z - was.z) < .008, `runner ${k} at ${t}`); } if (q && !was) out++; was = q; } }
  assert.ok(out > 5); const all = (e) => { const louder = { ...s, blocks: s.blocks.map((b) => ({ ...b, e })) }; let n = 0; for (let k = 0; k < 60; k++) if (runnerAt(louder, k, 0, 60)) n++; return n; }; assert.ok(all(1) > all(.1) * 2);
});

test('quality: never more lines than the canvas, backs off when slow, and an export is pinned at the best', () => {
  const q = createQuality('t', { low: { lines: 480 }, high: { lines: 1080 }, ultra: { lines: 2160 } }, 'high'); assert.equal(q.frame(720, 0).lines, 720); assert.equal(q.frame(2160, 16).lines, 1080);
  let now = 16; for (let i = 0; i < 30; i++) q.frame(1080, now += 50); assert.ok(q.frame(1080, now += 50).lines < 1080);
  q.pin(); assert.equal(q.level, 'ultra'); assert.equal(q.frame(2160, now += 50).lines, 2160); q.unpin(); assert.equal(q.level, 'high'); q.level = 'nonsense'; assert.equal(q.level, 'high');
});
