// web/visual/kaiju.mjs: on the same interface as the other worlds (deterministic, no randomness or clock of its own,
// draws), and its promises: the tail drawn back before the kick it lands on and the shell in flight before its snare,
// both from the score alone; a monster that only moves by steps; a tower that takes more blows than a low house; a
// tank crushed on a phrase's first kick; and a block that is down by its section's end.
// (A draw on a fresh state before any step is test/visual-director.test.mjs's, over every world.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import kaiju, { swingOf, mxOf, standing } from '../web/visual/kaiju.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { createPerformance, fallbackScore, clockOf, STEP } from '../web/visual/host.mjs';
import { ctxStub, run, forbid, streamOf, base, KICK } from './_visual.mjs';
const song = (g, seed = 3) => g.song({ cps: .5, key: 'C:minor', seed, visual: 'kaiju' }, [
  g.section('intro', 2, { role: 'establish', drums: { density: .3 } }),
  g.section('drop', 2, { role: 'climax', drums: { density: .9 }, bass: {}, melody: { density: .7, notes: '0 2 4 7' } }),
]).strudel;
// one long section, so no boundary is near the hit under test; a bar is 2 s, so the phrase kicks are at 8 s, 16 s, 24 s
const long = (g) => g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'kaiju' }, [g.section('verse', 16, { drums: { density: .5, fill: false }, bass: {}, melody: { notes: '0 2 4 7' } })]).strudel;
// a performance stepped on one grid of times, from grid index `from` (a play from the middle starts there cold)
const grid = Array.from({ length: 2000 }, (_, i) => i * STEP);
const play = (ir, { from = 0, events = true } = {}) => {
  const score = composeVisual(ir), p = createPerformance(kaiju, score, { w: 16, h: 9 });
  if (events) for (const e of streamOf(ir)) if (e.t >= grid[from]) p.push(e); // a seek does not replay what already sounded
  let i = from; p.advance(grid[i], grid[i] * score.cps);
  return { to(t) { while (grid[i + 1] <= t + 1e-9) { i++; p.advance(grid[i], grid[i] * score.cps); } return p.state; } };
};
const hitOf = (ir, role) => streamOf(ir).find((e) => e.role === role && e.t > 3 && e.t < 7.5);

test('kaiju runs a song deterministically with no randomness or clock of its own, and draws', async () => {
  const g = await ready;
  const undo = [forbid(Math, 'random'), forbid(Date, 'now'), forbid(performance, 'now')];
  try {
    assert.equal(composeVisual(song(g)).world, 'kaiju');
    const p = run(kaiju, song(g), 7.5), ctx = ctxStub();
    p.draw(ctx, 320, 180);
    assert.ok(ctx.calls.fillRect > 100 && ctx.calls.arc > 20 && ctx.calls.ellipse > 3, 'a street, a monster and an army, not a blank frame');
    assert.ok(p.state.done[1] > 0, 'the kicks took wall off the second block');
    assert.equal(JSON.stringify(p.state), JSON.stringify(run(kaiju, song(g), 7.5).state));
  } finally { for (const u of undo) u(); }
});

test('lookahead: the tail is drawn back before a kick sounds, is all but on its mark a step before, and the kick\'s own step takes the wall', async () => {
  const g = await ready, ir = long(g), kick = hitOf(ir, 'pulse'), { to } = play(ir);
  const early = { ...to(kick.t - 0.25).blow };
  assert.ok(Math.abs(early.tau - 0.25) < 0.02 && swingOf(early) > 0.25, 'a quarter second before the kick the club is that far from it, well back');
  const before = to(kick.t - STEP), was = before.done[0];
  assert.ok(before.blow.key === early.key && before.blow.tau > 0 && before.blow.tau < 2 * STEP && swingOf(before.blow) < 0.12, 'one step before: still coming down, all but there');
  assert.ok(!before.hit || before.hit.age > 0.1, 'and nothing has been struck');
  const after = to(kick.t + STEP);
  assert.ok(after.done[0] > was + 0.05, 'the band is gone on the step the kick fired');
  assert.ok(!after.hit.stamp && after.hit.age <= 2 * STEP, 'struck by the club');
  const reach = after.hit.x - mxOf(after, after.cyc);
  assert.ok(reach > 0.2 && reach < 0.5, `just in front of it, not a stretch: ${reach}`);
  assert.ok(after.chunks.filter((c) => c.age <= 2 * STEP).length >= 3, 'its pieces are in the air');
  assert.notEqual(after.blow.key, early.key, 'and the tail is on to the next kick');
});

test('lookahead: a shell is in flight before a snare sounds and bursts on the monster on its step, which flinches', async () => {
  const g = await ready, ir = long(g), snare = hitOf(ir, 'impact'), { to } = play(ir);
  const early = to(snare.t - 0.25).shells.map((x) => ({ ...x }));
  assert.ok(early.length === 1 && Math.abs(early[0].tau - 0.25) < 0.02, 'a quarter second before: one shell, that far out');
  assert.ok(to(snare.t - STEP).flinch < 0.5, 'not hit yet');
  const s = to(snare.t + STEP);
  assert.ok(s.burst.age <= 2 * STEP && !s.burst.instant && s.flinch > 0.8, 'it bursts on the beat, from the shell that was coming');
  assert.ok(!s.shells.some((x) => x.key === early[0].key), 'and that shell is spent');
});

test('a predicted hit that never sounds is a miss; a hit nobody predicted still strikes', async () => {
  const g = await ready, ir = long(g), kick = hitOf(ir, 'pulse'), snare = hitOf(ir, 'impact'), { to } = play(ir, { events: false });
  const [first, second] = [kick, snare].sort((a, b) => a.t - b.t);
  for (const e of [first, second]) {
    const was = to(e.t - 0.1).done[0], s = to(e.t + 0.1);
    if (e === kick) assert.ok(Math.abs(s.blow.tau + 0.1) < 0.02 && swingOf(s.blow) < 0, 'past its beat and unanswered: the club is past its mark');
    else assert.ok(s.shells.some((x) => Math.abs(x.tau + 0.1) < 0.02), 'past its beat and unanswered: the shell flies on');
    assert.deepEqual([s.done[0], s.chunks.length, s.hit, s.burst], [was, 0, null, null], 'no events, nothing broken, nothing hit');
  }
  const score = fallbackScore(), st = kaiju.init(score, () => 0.5, { w: 16, h: 9 });
  kaiju.step(st, STEP, [], clockOf(score, 0));
  kaiju.step(st, STEP, [KICK, { ...base, layer: 'drums', kind: 'drums', voice: 'sd', role: 'impact' }], clockOf(score, STEP * score.cps));
  assert.ok(st.blow === null && st.done[0] > 0 && st.hit.stamp && st.chunks.length > 0, 'no score to predict from: a stamp, and the wall goes from the shock');
  assert.ok(st.burst.instant && st.flinch === 1, 'and a shot straight home');
  kaiju.draw(st, ctxStub(), 320, 180);
});

test('what is seen coming is the score\'s, not the run\'s: a play from the middle shows what a play from the top does', async () => {
  const g = await ready, ir = long(g), kick = hitOf(ir, 'pulse'), T = kick.t - 0.3;
  const seen = (s) => [s.blow, s.shells, s.done, s.feet];
  const top = seen(play(ir).to(T)), middle = seen(play(ir, { from: Math.floor((T - 0.05) / STEP) }).to(T));
  assert.ok(top[0].tau > 0.25 && top[2][0] > 0.5, 'a swing under way, part of the block down');
  assert.deepEqual(middle, top);
});

test('it only moves by steps: a foot on the ground stays where it is while the body passes over it, and bass notes are footfalls', async () => {
  const g = await ready, ir = long(g), { to } = play(ir);
  let last = to(2).feet, moved = 0, left = 9, right = -9; const x0 = mxOf(to(2), to(2).cyc), planted = last.map(() => new Set()), lifted = last.map(() => false);
  for (let t = 2 + STEP; t < 12; t += STEP) {
    const s = to(t);
    s.feet.forEach((f, i) => {
      if (f.up > 0) lifted[i] = true; else planted[i].add(Math.round(f.x * 1e6));
      if (f.up === 0 && last[i].up === 0 && f.x !== last[i].x) moved++;
      assert.ok(Math.abs(f.x - mxOf(s, s.cyc)) < 0.75, 'and never out of the leg\'s reach');
    });
    last = s.feet; left = Math.min(left, mxOf(s, s.cyc) - 0.24 * t); right = Math.max(right, mxOf(s, s.cyc) - 0.24 * t); // the camera is at 0.24 heights a second
  }
  assert.ok(right <= 0.05 + 1e-9 && left >= -0.32 - 1e-9, `it stays centre-left in the frame: ${left} to ${right}`);
  const s = to(12);
  assert.equal(moved, 0, 'no foot slid');
  assert.ok(mxOf(s, s.cyc) - x0 > 1.5, 'while the body went a long way');
  assert.ok(lifted.every(Boolean) && planted.every((p) => p.size > 4), 'on every leg, a step at a time');
  const bass = streamOf(ir).filter((e) => e.layer === 'bass' && e.t > 2 && e.t < 12);
  assert.ok(bass.filter((e) => s.falls.some((f) => Math.abs(f.c - e.t * 0.5) < 1e-3)).length >= bass.length / 4, 'the bass\'s notes are where the feet come down');
});

test('a tower takes more blows than a low house, and both are down in the end', async () => {
  const g = await ready, ir = long(g), { to } = play(ir), blows = new Map();
  for (const e of streamOf(ir).filter((x) => x.role === 'pulse' && x.t < 30)) {
    const was = to(e.t - STEP).done[0], s = to(e.t + STEP), b = s.blocks[0];
    for (const l of b.lots) if (l.stomp == null && standing(l, was) > standing(l, s.done[0])) blows.set(l, (blows.get(l) ?? 0) + 1);
  }
  const s = to(30), fallen = s.blocks[0].lots.filter((l) => l.stomp == null && standing(l, s.done[0]) === 0), mean = (ls) => ls.reduce((n, l) => n + (blows.get(l) ?? 1), 0) / ls.length;
  const tall = fallen.filter((l) => l.tall), low = fallen.filter((l) => !l.tall);
  assert.ok(tall.length >= 2 && low.length >= 2 && Math.min(...tall.map((l) => l.H)) > 1.4 * Math.max(...low.map((l) => l.H)), 'towers well over the roofline among the low houses');
  assert.ok(mean(tall) > 1.3 * mean(low) && Math.max(...tall.map((l) => blows.get(l))) >= 3, `towers ${mean(tall)} blows, low houses ${mean(low)}`);
});

test('a phrase\'s first kick is for the army: the club comes down on a tank, its wreck is left, and another is in within a bar', async () => {
  const g = await ready, ir = long(g), { to } = play(ir);
  const coming = { ...to(8 - 0.25).blow }, was = to(8 - STEP).done[0];
  assert.ok(coming.army != null && Math.abs(coming.tau - 0.25) < 0.02 , 'seen coming for that tank');
  const n = to(8 - STEP).wrecks.length;
  const s = to(8 + STEP);
  assert.deepEqual([s.wrecks.length, s.unit.tanks[coming.army] < 0.1, s.done[0]], [n + 1, true, was], 'crushed on the beat; the wall is not touched by that kick');
  const wreck = s.wrecks.at(-1).x;
  assert.ok(to(10).unit.tanks[coming.army] > 0.6 && to(10).wrecks.some((q) => q.x === wreck), 'a bar on: the replacement has rolled in, the wreck is where it was');
});

test('a block is down by its section\'s end: the riser charges, the boundary brings the rest down and takes a tank; a dropout stills it; a kickless block stands', async () => {
  const g = await ready;
  const ir = g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'kaiju' }, [g.section('a', 4, { dropout: 1, drums: { density: .9 }, fx: { riser: 2 } }), g.section('b', 4, { melody: { notes: '0 2 4 7' } })]).strudel;
  const { to } = play(ir), a = to(3).blocks[0];
  assert.ok(to(3).done[0] > 0 && to(3).charge === 0, 'the kicks are working along it');
  assert.deepEqual([to(6.8).blow, to(6.8).shells], [null, []], 'inside the dropout bar (6 s to 8 s): nothing coming');
  assert.ok(to(7.9).charge > 0.9 && to(7.9).done[0] < a.sum, 'the riser has it charged, some of the block still up');
  const s = to(8 + 2 * STEP), mx = mxOf(s, s.cyc);
  assert.ok(s.done[0] === a.sum && a.lots.every((l) => standing(l, s.done[0], s.cyc) < 1e-9), 'the boundary brings the rest down: no house of the block stands');
  assert.ok(s.chunks.length > 10 && s.shake > 0.8 && s.hit.stamp && s.wrecks.length >= 1, 'in pieces, with a shock, and the head of the column with it');
  assert.ok(!s.blocks[1].kicks && to(10).done[1] === 0 && to(10).blow === null, 'a section with no kick: its block stands whole, the tail at rest');
  assert.ok(mxOf(to(12), to(12).cyc) > mx + 0.5 && to(12).unit.jets[0] > 0.8, 'while the monster walks on past it and the jets fly the lead');
});

test('the last bar is the ending, by the seed: it goes down or walks on dark, and both draw', async () => {
  const g = await ready, endings = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const p = run(kaiju, song(g, seed), 7.9);
    assert.ok(p.state.end > 0.9, 'the last bar (6 s to 8 s) is nearly through');
    endings.add(p.state.ending); p.draw(ctxStub(), 320, 180);
  }
  assert.deepEqual([...endings].sort(), ['falls', 'leaves']);
});

test('a footfall comes down on a tank: the foot is lifted high over it, the tank is wrecked on that step and replaced within a bar', async () => {
  const g = await ready, ir = long(g), { to } = play(ir), falls = to(1).falls;
  const k = falls.findIndex((f) => f.on?.tank != null && f.c > 1 && [8, 16, 24].every((t) => Math.abs(f.c / 0.5 - t) > 2.5)), f = falls[k], t = f.c / 0.5;
  assert.ok(falls.filter((x) => x.on?.tank != null).length >= 2, 'a few times in a loud section');
  assert.ok(Math.max(...[0.25, 0.2, 0.15, 0.1, 0.05].map((d) => to(t - d).feet[k & 1].up)) > 1.5, 'the front foot of that footfall is high in the air before it');
  const before = to(t - STEP), n = before.wrecks.length, there = before.unit.tanks[f.on.tank] > 0.9;
  const s = to(t + STEP);
  assert.ok(there && s.wrecks.length === n + 1 && s.unit.tanks[f.on.tank] < 0.1 && s.shake > 0.8, 'the tank is flat and burning on the step the foot lands');
  assert.ok(Math.abs(s.wrecks.at(-1).x - s.feet[k & 1].x) < 0.02 && s.feet[k & 1].up === 0, 'under the foot');
  assert.ok(to(t + 2).unit.tanks[f.on.tank] > 0.6, 'a bar on: another has rolled in');
});

test('a footfall comes down on a small house: it is whole until then and flat after, the tail never works it, and a cold start agrees', async () => {
  const g = await ready, ir = long(g), { to } = play(ir), b = to(1).blocks[0], k = to(1).falls.findIndex((f) => f.on?.lot), f = to(1).falls[k], l = f.on.lot, t = f.c / 0.5;
  assert.ok(l.small && b.lots.includes(l) && l.tau === 0, 'a small house of the block, out of the tail\'s work');
  const before = to(t - STEP), pieces = before.chunks.length;
  assert.equal(standing(l, before.done[0], before.cyc), l.H, 'whole until the foot lands');
  const s = to(t + STEP);
  assert.ok(standing(l, s.done[0], s.cyc) === 0 && s.chunks.length > pieces + 3 && s.shake > 0.8, 'down in one go, in pieces, on the step the foot lands');
  assert.ok(Math.abs(s.feet[0].x - (l.x0 + l.w / 2)) < 1e-9 && s.feet[0].up === 0, 'under the front near foot');
  const cold = play(ir, { from: Math.ceil((t + 1) / STEP) }).to(t + 1.5), top = to(t + 1.5);
  assert.ok(standing(l, cold.done[0], cold.cyc) === 0 && standing(b.lots[0], cold.done[0], cold.cyc) === standing(b.lots[0], top.done[0], top.cyc), 'a play from after it shows it down too');
  assert.deepEqual(cold.feet, top.feet);
  const end = to(31.9);
  assert.ok(end.done[0] >= b.lim - 1e-9 && b.lots.filter((x) => x.stomp != null).every((x) => standing(x, end.done[0], end.cyc) === 0), 'and the script still has the block down to its last by the section\'s end');
});
