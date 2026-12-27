// web/visual/ducks.mjs: on the same interface as the other worlds (deterministic, no randomness or clock of its
// own, draws), and the game it claims to be: the board always agrees with what happened.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import ducks from '../web/visual/ducks.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { fallbackScore, clockOf, STEP } from '../web/visual/host.mjs';
import { ctxStub, run, forbid, KICK, base } from './_visual.mjs';
const song = (g) => g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'ducks' }, [
  g.section('intro', 4, { role: 'establish', drums: { density: .5 }, melody: { notes: '0 2 4 7' } }),
  g.section('drop', 8, { role: 'climax', drums: { density: .9 }, bass: {}, melody: { density: .7, notes: '0 2 4 7' } }),
]).strudel;

test('ducks runs a song deterministically with no randomness or clock of its own, and draws', async () => {
  const g = await ready;
  const undo = [forbid(Math, 'random'), forbid(Date, 'now'), forbid(performance, 'now')];
  try {
    assert.equal(composeVisual(song(g)).world, 'ducks');
    const p = run(ducks, song(g), 12), ctx = ctxStub();
    p.draw(ctx, 320, 180);
    assert.ok(ctx.calls.fillRect > 300, 'a whole scene, not a blank frame');
    assert.equal(JSON.stringify(p.state), JSON.stringify(run(ducks, song(g), 12).state));
  } finally { for (const u of undo) u(); }
});

test('the board is the game: every duck flushed is hit, got away or still up, the last round ends on GAME OVER', async () => {
  const g = await ready, s = run(ducks, song(g), 23.9).state; // 12 bars at .5 cps: 24 s
  assert.ok(s.shots > 5 && s.allHits > 0, 'the kicks fired and something was hit');
  assert.equal(s.allHits + s.allOuts + s.toys.filter((b) => b.st === 'fly').length, s.serial, 'no duck unaccounted for');
  assert.equal(s.marks.length, s.hits + s.outs, 'one mark on the board per duck of this round');
  assert.ok(s.ammo >= 0 && s.score > 0);
  assert.equal(s.banner?.text, 'GAME OVER');
  assert.equal(s.toys.filter((b) => b.st === 'fly').length, 0, 'nothing is flushed into the last bar');
});

test('a shot at an empty sky spends no shell; a duck under the crosshair is hit, every shell missed lets them all go', () => {
  const score = fallbackScore(), clock = clockOf(score, 0);
  const fresh = () => { const s = ducks.init(score, () => 0.5, { w: 16, h: 9 }); ducks.step(s, STEP, [KICK], clock); ducks.step(s, STEP, [{ ...base, layer: 'melody', kind: 'melody', note: 60 }], clock); for (let i = 0; i < 40; i++) ducks.step(s, STEP, [], clock); return s; }; // and two thirds of a second for them to clear the reeds, where nothing can be shot
  let s = fresh();
  const n = s.toys.length;
  assert.ok(n >= 2, 'somebody is playing, so the note flushed ducks: never one alone');
  assert.equal(s.ammo, n + 1, 'a shell more than ducks, and the first kick, at an empty sky, spent none');
  Object.assign(s.aim, { u: s.toys[0].u, y: s.toys[0].y });
  ducks.step(s, STEP, [KICK], clock);
  assert.deepEqual([s.toys[0].st, s.hits, s.ammo, s.marks], ['hit', 1, n, [1]]);
  s = fresh();
  for (let i = 0; i <= n; i++) { Object.assign(s.aim, { u: s.toys[0].u > 0.5 ? 0.1 : 0.9, y: 20 }); ducks.step(s, STEP, [KICK], clock); }
  assert.deepEqual([s.toys.map((b) => b.st), s.outs, s.ammo, s.marks.length, s.pose], [Array(n).fill('esc'), n, 0, n, 'cover']);
});
