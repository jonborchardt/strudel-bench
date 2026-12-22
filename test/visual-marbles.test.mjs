// web/visual/marbles.mjs: on the same interface as the other worlds (deterministic, no randomness or clock of its
// own, draws), and its promise: a marble on its way before the hit it lands on, from the score alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import marbles, { posOf } from '../web/visual/marbles.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { createPerformance, fallbackScore, clockOf, STEP } from '../web/visual/host.mjs';
import { ctxStub, run, forbid, streamOf, KICK } from './_visual.mjs';
const song = (g, seed = 3) => g.song({ cps: .5, key: 'C:minor', seed, visual: 'marbles' }, [
  g.section('intro', 2, { role: 'establish', drums: { density: .3 } }),
  g.section('drop', 2, { role: 'climax', drums: { density: .9 }, bass: {}, melody: { density: .7, notes: '0 2 4 7' } }),
]).strudel;
// one long section, so no boundary is near the kick under test
const long = (g) => g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'marbles' }, [g.section('verse', 16, { drums: { density: .5, fill: false }, bass: {}, melody: { notes: '0 2 4 7' } })]).strudel;
// a performance stepped on one grid of times, from grid index `from` (a play from the middle starts there cold)
const grid = Array.from({ length: 1200 }, (_, i) => i * STEP);
const play = (ir, { from = 0, events = true } = {}) => {
  const score = composeVisual(ir), p = createPerformance(marbles, score, { w: 16, h: 9 });
  if (events) for (const e of streamOf(ir)) p.push(e);
  let i = from; p.advance(grid[i], grid[i] * score.cps);
  return { p, to(t) { while (grid[i + 1] <= t + 1e-9) { i++; p.advance(grid[i], grid[i] * score.cps); } return p.state; } };
};
const kickOf = (ir) => streamOf(ir).find((e) => e.role === 'pulse' && e.t > 3 && e.t < 12);
const kicks = (s) => s.marbles.filter((m) => m.kind === 'pulse');
const struck = (s, x) => s.hits.some((q) => q.kind === 'pulse' && q.x === x && q.age <= 2 * STEP);

test('marbles runs a song deterministically with no randomness or clock of its own, and draws', async () => {
  const g = await ready;
  const undo = [forbid(Math, 'random'), forbid(Date, 'now'), forbid(performance, 'now')];
  try {
    assert.equal(composeVisual(song(g)).world, 'marbles');
    const p = run(marbles, song(g), 8), ctx = ctxStub();
    p.draw(ctx, 320, 180);
    assert.ok(ctx.calls.fillRect > 100, 'a whole machine, not a blank frame');
    assert.ok(p.state.hits.length > 0 && p.state.turn > 0, 'the drums struck their targets and the bass turned the wheel');
    assert.ok(p.state.hits.some((q) => q.kind === 'line'), 'the lead rang a chime');
    assert.equal(JSON.stringify(p.state), JSON.stringify(run(marbles, song(g), 8).state));
  } finally { for (const u of undo) u(); }
});

test('lookahead: a marble is on its way before a kick sounds, is all but on the drum a step before, and the kick\'s own step strikes it', async () => {
  const g = await ready, ir = long(g), kick = kickOf(ir), { to } = play(ir);
  const early = kicks(to(kick.t - 0.5)).filter((m) => Math.abs(m.tau - 0.5) < 0.02);
  assert.equal(early.length, 1, 'half a second before the kick, one marble is half a second from its drum');
  const { key, x, L } = early[0];
  assert.ok(posOf(early[0])[1] < L.y - 0.1 && posOf(early[0])[0] < x, 'in the air, above the drum and short of it');
  const before = to(kick.t - STEP), m = before.marbles.find((o) => o.key === key);
  assert.ok(m && m.tau > 0 && m.tau < 2 * STEP && Math.abs(posOf(m)[1] - L.y) < 0.03, 'one step before: still falling, all but there');
  assert.ok(!struck(before, x), 'and the drum has not moved');
  const after = to(kick.t + STEP);
  assert.ok(struck(after, x), 'the drum is struck on the step the kick fired');
  assert.ok(!after.marbles.some((o) => o.key === key), 'the marble is no longer on its way');
  assert.ok(after.loose.some((o) => o.x > x - 0.01 && o.x < x + 0.02 && o.vy < 0), 'it is bouncing off');
});

test('a predicted marble whose hit never comes falls on through; a hit nobody predicted still strikes', async () => {
  const g = await ready, ir = long(g), kick = kickOf(ir), { to } = play(ir, { events: false });
  const s = to(kick.t + 0.2), miss = kicks(s).find((m) => Math.abs(m.tau + 0.2) < 0.02);
  assert.ok(miss && posOf(miss)[1] > miss.L.y, 'past its beat and unanswered: still drawn, below its drum');
  assert.equal(s.hits.length, 0, 'no events, no strikes');
  assert.ok(to(kick.t + 1).marbles.every((m) => m.tau >= -0.8 && (m.tau > -0.6 || posOf(m)[1] > 0.93)), 'a miss is kept until it is under the floor, never dropped in the air');
  const score = fallbackScore(), st = marbles.init(score, () => 0.5, { w: 16, h: 9 });
  marbles.step(st, STEP, [KICK], clockOf(score, 0));
  assert.deepEqual([st.hits.map((q) => q.kind), st.loose.length, st.hits[0].y0 != null], [['pulse'], 1, true], 'no score to predict from: the drum is struck all the same, by a marble shot down in a streak, which bounces off');
});

test('the marbles are the score\'s, not the run\'s: a play from the middle shows the marbles a play from the top does', async () => {
  const g = await ready, ir = long(g), kick = kickOf(ir), T = kick.t - 0.4;
  const flying = (s) => s.marbles.filter((m) => m.tau > 0.1).map((m) => [m.key, m.kind, m.x, +m.tau.toFixed(6)]);
  const top = flying(play(ir).to(T)), middle = flying(play(ir, { from: Math.floor((T - 0.05) / STEP) }).to(T));
  assert.ok(top.some((m) => m[1] === 'pulse') && top.some((m) => m[1] === 'grain') && top.some((m) => m[1] === 'line'), 'a kick\'s, a hat\'s and a chime\'s among them');
  assert.deepEqual(middle, top);
});

test('a dropout dispenses nothing and the machine coasts; the hopper dumps on the boundary, fuller after a riser', async () => {
  const g = await ready;
  const ir = g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'marbles' }, [g.section('a', 4, { dropout: 1, drums: { density: .9 }, fx: { riser: 2 } }), g.section('b', 4, { drums: {} })]).strudel;
  const { to } = play(ir), running = to(4.5).speed;
  assert.ok(to(4.5).marbles.length > 0);
  assert.equal(to(6.5).marbles.length, 0, 'inside the dropout bar (6 s to 8 s), further than the lookahead from its end: nothing on a rail');
  assert.ok(to(7.9).speed < running / 4, 'and the gears have all but stopped');
  assert.ok(to(8 + 2 * STEP).loose.length >= 40, 'the boundary dumps the hopper the riser filled');
});
