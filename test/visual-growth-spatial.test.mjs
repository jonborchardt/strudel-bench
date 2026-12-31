// web/visual/growth-spatial.mjs: growth's own state behind a tree of its own. What Node can hold it to: the shared step,
// a view that is a pure and finite reading of the state, a tree that is whole and in one piece, that every song finishes
// it, that a seek lands on the same tree, a camera that never jumps or goes under, and the flat picture where there is no
// WebGL. How it looks is judged from renders (npm run world).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import { ctxStub, streamOf, base, KICK, forbid } from './_visual.mjs';
import flat from '../web/visual/growth.mjs';
import spatial, { viewOf, cameraOf, shotsOf, earningOf, earnedAt, hourOf } from '../web/visual/growth-spatial.mjs';
import { placeOf, sizeAt, height, sprayMesh, clumpMesh, blossomMesh, fernMesh } from '../web/visual/growth-spatial/tree.mjs';
import { createPerformance, clockOf, fallbackScore, STEP } from '../web/visual/host.mjs';
import { composeVisual, onsetsOf } from '../lib/visual.mjs';

const song = (g, kit = {}) => g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'growth-spatial' }, [
  g.section('intro', 4, { role: 'establish', pad: { space: .8 }, ...kit, fx: { riser: 1 } }),
  g.section('drop', 8, { role: 'climax', dropout: 1, ...kit, bass: { density: .8 }, melody: { density: .7, notes: '0 2 4 7' } }),
  g.section('out', 12, { role: 'release', pad: { space: .8 }, ...kit }),
]).strudel;
const DRUMS = { drums: { density: .8 } };
const scoreOf = (ir) => composeVisual(ir, onsetsOf(ir, 2));
const play = (world, ir, seconds, seen = () => {}) => { const score = scoreOf(ir), p = createPerformance(world, score); for (const e of streamOf(ir)) p.push(e); for (let t = 0; t <= seconds; t += 1 / 30) { p.advance(t, t * score.cps); seen(p.state); } return p; };
const bad = (v) => (typeof v === 'number' ? !Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).some(bad) : false);

test('the state is the flat world\'s own and a little more, the same twice, with no clock or chance of its own; without WebGL its picture is drawn', async () => {
  const g = await ready, ir = song(g, DRUMS), undo = [forbid(Math, 'random'), forbid(Date, 'now')]; assert.equal(scoreOf(ir).world, 'growth-spatial');
  try {
    const a = play(spatial, ir, 14), b = play(spatial, ir, 14), f = play(flat, ir, 14);
    assert.equal(JSON.stringify(a.state), JSON.stringify(b.state)); assert.deepEqual(JSON.parse(JSON.stringify(a.state)), a.state, 'plain data');
    for (const k of Object.keys(f.state)) assert.deepEqual(a.state[k], f.state[k], k);
    const ctx = ctxStub(); a.draw(ctx, 640, 360); assert.ok(ctx.calls.fillRect > 1);
  } finally { for (const u of undo) u(); }
});

test('viewOf reads the state, changes nothing, and is finite all the way through a song', async () => {
  const g = await ready; let n = 0;
  play(spatial, song(g, DRUMS), 48, (s) => { if (n++ % 11) return; const was = JSON.stringify(s), { place, ...v } = viewOf(s); assert.equal(JSON.stringify(s), was, 'only read'); assert.ok(!bad(v), `a number went bad at ${s.t}`); assert.ok(Math.abs(Math.hypot(...v.key) - 1) < 1e-6 && v.key[1] > 0, 'the light is over the ground'); });
});

test('every song finishes its tree, with kicks or without, and it never shrinks', async () => {
  const g = await ready;
  for (const kit of [DRUMS, {}]) { let was = 0; const p = play(spatial, song(g, kit), 47.9, (s) => { assert.ok(s.grown >= was); was = s.grown; }); assert.ok(p.state.grown > .96, `${p.state.grown}`); assert.ok(p.state.open > .2, 'in blossom'); assert.ok(p.state.shed > .3, 'and letting go'); }
});

test('a seek lands on the tree a play would have grown', async () => {
  const g = await ready, ir = song(g, DRUMS), score = scoreOf(ir);
  for (const t of [6, 20, 40]) { const a = play(spatial, ir, t).state, p = createPerformance(spatial, score); p.advance(0, t * score.cps); p.advance(.1, (t + .1) * score.cps); const b = p.state; assert.ok(Math.abs(a.grown - b.grown) < .04, `${t}: ${a.grown} and ${b.grown}`); assert.equal(a.tree, b.tree); }
});

test('what each sound does: a kick is a pulse and no flash, a snare shakes the crown from a fork that is there, a hat fireflies, the bass the roots, a note the light, a pad the wind', async () => {
  const g = await ready, score = scoreOf(song(g, DRUMS)), at = (evs, n = 1) => { const s = createPerformance(spatial, score).state; for (let i = 0; i < 30; i++) spatial.step(s, STEP, [], clockOf(score, 8)); spatial.step(s, STEP, evs, clockOf(score, 8)); for (let i = 1; i < n; i++) spatial.step(s, STEP, [], clockOf(score, 8)); return s; }, still = viewOf(at([]));
  const kick = viewOf(at([KICK])); assert.ok(kick.beats[1] > .5); for (const k of ['keyC', 'amb', 'fogC', 'expo']) assert.deepEqual(kick[k], still[k], `a kick is no flash: ${k}`);
  const s = at([{ ...KICK, voice: 'sd', role: 'impact' }]); assert.equal(s.hits.length, 1); assert.ok(s.hits[0].p[1] < sizeAt(placeOf(s.tree), s.grown)[0] + .5, 'a fork the tree already has'); assert.ok(viewOf(s).hitK[0] > .5);
  assert.ok(Math.max(...at([{ ...KICK, voice: 'hh', role: 'grain' }]).flare) > .8);
  assert.ok(viewOf(at([{ ...base, layer: 'bass', kind: 'bass', note: 36 }])).bass[1] > .5);
  const left = at([{ ...base, layer: 'melody', kind: 'melody', note: 50, pan: 0 }], 40), right = at([{ ...base, layer: 'melody', kind: 'melody', note: 50, pan: 1 }], 40); assert.ok(right.pull[0] - left.pull[0] > .4); assert.ok(Math.hypot(right.lean[0] - left.lean[0], right.lean[1] - left.lean[1]) > .3);
  assert.ok(at([{ ...base, layer: 'pad', kind: 'pad', note: 60, dur: 1 }], 40).breath > .3);
});

test('the camera never jumps, stays over the ground and looks at the tree; the film ends on the whole of it', async () => {
  const g = await ready; let was = null;
  const p = play(spatial, song(g, DRUMS), 47.9, (s) => { const { eye, at } = cameraOf(s, s.cyc); assert.ok(eye[1] > height(eye[0], eye[2]) + .15); assert.ok(Math.hypot(eye[0], eye[2]) < 22, 'inside the clearing'); if (was) assert.ok(Math.hypot(...eye.map((x, i) => x - was[i])) < .03 * s.stand + .03, `a jump at ${s.t}`); was = eye; assert.ok(!bad(at)); });
  assert.equal(p.state.shots.at(-1).view, 3); assert.equal(p.state.shots[0].view, 0); assert.deepEqual(shotsOf(scoreOf(song(g, DRUMS))), p.state.shots);
});

test('the night has no seams: whatever the light is, it is out when another takes its place', () => {
  let was = hourOf(0); for (let p = 0; p <= 1; p += .0005) { const h = hourOf(p); assert.ok(!bad(h)); for (const j of [3, 4, 5, 6, 7]) h[j].forEach((x, i) => assert.ok(Math.abs(x - was[j][i]) < .05, `${j} at ${p}`)); if (h[9] !== was[9]) assert.ok(Math.max(...h[3]) < .05); was = h; }
});

test('the place is whole, one piece, the same for a seed and another for another', () => {
  for (const seed of [0, 1, 77, 999]) {
    const p = placeOf(seed); for (const k of ['wood', 'leaves', 'forest', 'canopy', 'ferns', 'grass']) assert.ok(!p[k].some((x) => !Number.isFinite(x)), k); assert.equal(p.wood.length % 20, 0); assert.equal(p.leaves.length % 12, 0);
    const [t, w] = sizeAt(p, 1); assert.ok(t > 12 && t < 18 && w > 5 && w < 10, `${t} x ${w}`); assert.ok(sizeAt(p, .5)[1] > 2, 'branches by the middle'); for (let g = 0; g < 1; g += .02) assert.ok(sizeAt(p, g + .02)[0] >= sizeAt(p, g)[0]);
    const ends = new Set(); let loose = 0; for (let i = 0; i < p.wood.length; i += 20) { if (p.wood[i + 17] !== 0) continue; const from = `${p.wood[i]},${p.wood[i + 1]},${p.wood[i + 2]}`; assert.ok(p.wood[i + 7] >= p.wood[i + 3], 'done after it is born'); if (i && !ends.has(from)) loose++; ends.add(`${p.wood[i + 4]},${p.wood[i + 5]},${p.wood[i + 6]}`); } assert.equal(loose, 0, 'every branch grows out of another');
  }
  assert.equal(placeOf(999), placeOf(999)); assert.notDeepEqual(placeOf(999).wood, placeOf(77).wood);
  for (const m of [sprayMesh(), clumpMesh(), blossomMesh(), fernMesh()]) { const n = m.V.length / 4; assert.equal(m.N.length, n * 4); assert.ok(m.I.every((i) => i < n)); assert.ok(![...m.V, ...m.N].some((x) => !Number.isFinite(x))); }
});

test('a pattern with no song behind it grows too; an edit while playing keeps the tree and lays the film out again', async () => {
  const f = fallbackScore(.5), s = createPerformance(spatial, f).state; for (let i = 0; i < 1200; i++) spatial.step(s, STEP, i % 30 ? [] : [KICK], clockOf(f, i / 120)); assert.ok(s.grown > 0 && s.grown <= 1); const { place, ...v } = viewOf(s); assert.ok(!bad(v));
  const g = await ready, score = scoreOf(song(g, DRUMS)), p = createPerformance(spatial, score); p.advance(0, 0); p.advance(2, 1); const grown = p.state.grown, longer = { ...score, total: score.total + 8, sections: score.sections.map((x, i) => ({ ...x, at: x.at + (i ? 8 : 0), until: x.until + 8, bars: x.bars + (i ? 0 : 8) })) };
  p.setScore(longer); assert.deepEqual(p.state.shots, shotsOf(longer)); assert.deepEqual(p.state.earning, earningOf(longer)); assert.equal(p.state.grown, grown); assert.ok(earnedAt(earningOf(longer), longer.total, longer.cps) > .999);
});
