// web/visual/fireworks.mjs: on the same interface as the other worlds (deterministic, no randomness or clock of its
// own, draws), and the lookahead it proves: a shell in flight before the kick it bursts on, from the score alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import fireworks from '../web/visual/fireworks.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { createPerformance, fallbackScore, clockOf, STEP } from '../web/visual/host.mjs';
import { ctxStub, run, forbid, streamOf, KICK } from './_visual.mjs';
const song = (g, seed = 3) => g.song({ cps: .5, key: 'C:minor', seed, visual: 'fireworks' }, [
  g.section('intro', 2, { role: 'establish', drums: { density: .3 } }),
  g.section('drop', 2, { role: 'climax', drums: { density: .9 }, bass: {}, melody: { density: .7, notes: '0 2 4 7' } }),
]).strudel;
// one long section, so no boundary volley is in the air near the kick under test
const long = (g) => g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'fireworks' }, [g.section('verse', 16, { drums: { density: .5, fill: false }, bass: {} })]).strudel;
// a performance stepped on one grid of times, from grid index `from` (a play from the middle starts there cold)
const grid = Array.from({ length: 1200 }, (_, i) => i * STEP);
const play = (ir, { from = 0, events = true } = {}) => {
  const score = composeVisual(ir), p = createPerformance(fireworks, score, { w: 16, h: 9 });
  if (events) for (const e of streamOf(ir)) p.push(e);
  let i = from; p.advance(grid[i], grid[i] * score.cps);
  return { p, to(t) { while (grid[i + 1] <= t + 1e-9) { i++; p.advance(grid[i], grid[i] * score.cps); } return p.state; } };
};
const kickOf = (ir) => streamOf(ir).find((e) => e.role === 'pulse' && e.t > 3 && e.t < 12);
const peonies = (s) => s.bursts.filter((b) => b.kind === 'peony');

test('fireworks runs a song deterministically with no randomness or clock of its own, and draws', async () => {
  const g = await ready;
  const undo = [forbid(Math, 'random'), forbid(Date, 'now'), forbid(performance, 'now')];
  try {
    assert.equal(composeVisual(song(g)).world, 'fireworks');
    const p = run(fireworks, song(g), 8), ctx = ctxStub();
    p.draw(ctx, 320, 180);
    assert.ok(ctx.calls.fillRect > 100, 'a whole scene, not a blank frame');
    assert.ok(p.state.bursts.length + p.state.jets.length + p.state.comets.length > 0, 'the drums, bass and melody each left something');
    assert.equal(JSON.stringify(p.state), JSON.stringify(run(fireworks, song(g), 8).state));
  } finally { for (const u of undo) u(); }
});

test('lookahead: a shell is climbing before a kick sounds, stands at its apex on the beat, and the kick\'s own step bursts it there', async () => {
  const g = await ready, ir = long(g), kick = kickOf(ir), { to } = play(ir);
  const early = to(kick.t - 0.5).shells.filter((sh) => sh.kind === 'pulse' && Math.abs(sh.tau - 0.5) < 0.02);
  assert.equal(early.length, 1, 'half a second before the kick, one shell is half a second from its apex');
  const { key, u, y } = early[0];
  const before = to(kick.t - STEP);
  assert.ok(before.shells.some((sh) => sh.key === key && sh.tau > 0 && sh.tau < 2 * STEP), 'one step before: still in the air, all but there');
  assert.ok(!peonies(before).some((b) => b.u === u && b.y === y), 'and nothing has burst at its apex yet');
  const after = to(kick.t + STEP);
  const b = peonies(after).find((x) => x.u === u && x.y === y);
  assert.ok(b && b.age <= 2 * STEP && !b.streak, 'the burst is at the shell\'s apex, on the step the kick fired');
  assert.ok(!after.shells.some((sh) => sh.key === key), 'and the shell is spent');
});

test('a predicted shell whose kick never comes falls back as a dud; a kick nobody predicted still bursts', async () => {
  const g = await ready, ir = long(g), kick = kickOf(ir), { to } = play(ir, { events: false });
  const s = to(kick.t + 0.2);
  assert.ok(s.shells.some((sh) => sh.kind === 'pulse' && Math.abs(sh.tau + 0.2) < 0.02), 'past its beat and unlit: still drawn, falling');
  assert.equal(s.bursts.length, 0, 'no events, no bursts');
  assert.ok(!to(kick.t + 1).shells.some((sh) => sh.tau < -0.55), 'and gone half a second later');
  const score = fallbackScore(), st = fireworks.init(score, () => 0.5, { w: 16, h: 9 });
  fireworks.step(st, STEP, [KICK], clockOf(score, 0));
  assert.deepEqual(peonies(st).map((x) => x.streak), [true], 'no score to predict from: the kick bursts off a streak from the barge');
});

test('the shells are the score\'s, not the run\'s: a play from the middle shows the shells a play from the top does', async () => {
  const g = await ready, ir = long(g), kick = kickOf(ir), T = kick.t - 0.4;
  const flying = (s) => s.shells.filter((sh) => sh.tau > 0.1).map((sh) => [sh.key, sh.kind, sh.u, sh.y, sh.x0, +sh.tau.toFixed(6)]);
  const top = flying(play(ir).to(T)), middle = flying(play(ir, { from: Math.floor((T - 0.05) / STEP) }).to(T));
  assert.ok(top.length > 0);
  assert.deepEqual(middle, top);
});

test('a section ends on a volley that was climbing for it, and a dropout bursts nothing', async () => {
  const g = await ready;
  const ir = g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'fireworks' }, [g.section('a', 4, { dropout: 1, drums: { density: .9 }, fx: { riser: 2 } }), g.section('b', 4, { role: 'climax', drums: {} })]).strudel;
  const { to } = play(ir);
  assert.equal(to(7.5).shells.filter((sh) => sh.kind === 'volley').length, 7, 'half a second before the bar line: five for the riser, two more into a climax');
  assert.equal(peonies(to(7.9)).filter((b) => b.age < 1.8).length, 0, 'through the dropout bar (6 s to 8 s) no kick bursts');
  assert.equal(to(8 + 2 * STEP).bursts.filter((b) => b.kind === 'volley').length, 7, 'and the volley breaks on the boundary');
  assert.ok(to(9.5).shells.some((sh) => sh.kind === 'pulse') && to(9.5).shells.filter((sh) => sh.kind === 'pulse').length % 3 === 0, 'in the climax every kick is a rack of three');
});
