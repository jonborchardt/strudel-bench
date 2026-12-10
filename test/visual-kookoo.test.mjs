// web/visual/kookoo.mjs: the cuckoo clock on the same interface as the other worlds. What it must honour (injected
// randomness, deterministic plain state, one mechanism per part worked on every onset), not how the clock looks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import kookoo from '../web/visual/kookoo.mjs';
import { clockOf, createPerformance, fallbackScore, eventOf, STEP } from '../web/visual/host.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { ctxStub, run, forbid, base, KICK } from './_visual.mjs';

const song = (g, seed = 3) => g.song({ cps: .5, key: 'C:minor', seed, visual: 'kookoo' }, [
  g.section('intro', 2, { role: 'establish', pad: { space: .8 }, drums: { density: .3 }, fx: { riser: 1 } }),
  g.section('drop', 2, { role: 'climax', dropout: 1, drums: { density: .9 }, bass: { density: .8 }, melody: { density: .7, notes: '0 2 4 7' }, pad: { arp: 'up' }, perc: { sound: 'cajon' } }),
]).strudel;
// six raw parts, as a song of plain patterns has them: every one is grain, and takes a mechanism by its place in the cast
const raws = (g) => g.song({ cps: .5, visual: 'kookoo' }, [g.section('a', 2, Object.fromEntries(['raw', 'raw2', 'raw3', 'raw4', 'raw5', 'raw6'].map((k) => [k, { pattern: g.note('c3 e3') }])))]).strudel;

test('kookoo is importable in Node and draws on a stub context with no randomness or clock of its own', async () => {
  const g = await ready;
  const undo = [forbid(Math, 'random'), forbid(Date, 'now'), forbid(performance, 'now')];
  try {
    const ctx = ctxStub(), p = run(kookoo, song(g), 8);
    assert.equal(composeVisual(song(g)).world, 'kookoo');
    p.draw(ctx, 640, 360);
    assert.ok(ctx.calls.fill > 100 && ctx.calls.stroke > 100, 'the paper, the case, the works');
  } finally { for (const u of undo) u(); }
});

test('the same score and stream give the same state; another seed gives another; the state is plain data', async () => {
  const g = await ready;
  const a = JSON.stringify(run(kookoo, song(g), 8).state), b = JSON.stringify(run(kookoo, song(g), 8).state), c = JSON.stringify(run(kookoo, song(g, 4), 8).state);
  assert.equal(a, b); assert.notEqual(a, c);
  const st = run(kookoo, song(g), 8).state;
  assert.deepEqual(JSON.parse(JSON.stringify(st)), st);
});

test('raw parts take the mechanisms in cast order, and each works its own on an onset', async () => {
  const g = await ready;
  const score = composeVisual(raws(g)), st = createPerformance(kookoo, score).state;
  assert.deepEqual(st.mech, { raw: 'bells', raw2: 'keeper', raw3: 'cart', raw4: 'sailor', raw5: 'boat', raw6: 'gull' });
  const hit = (layer, note = 60, dur = 1) => kookoo.step(st, STEP, [{ ...base, layer, kind: 'raw', note, dur }], clockOf(score, 0.1));
  hit('raw', 40); hit('raw', 75);
  assert.ok(st.bells[0].ham > 0.8 && st.bells[7].ham > 0.8 && st.bells[3].ham === 0, 'a low note is the big bell, a high one the small');
  hit('raw2', 70); assert.ok(st.keeper.hold > 1 && st.keeper.nod > 0.9 && st.win.l === 1 && st.puffs.length === 1, 'the keeper is called out for the length of the note, his windows light and his chimney puffs');
  const x = st.cart.to; hit('raw3'); assert.equal(st.cart.to, x + 95, 'the cart rides a length');
  for (let i = 0; i < 20; i++) hit('raw3');
  assert.ok(Math.abs(st.cart.to) <= 690 && st.cart.dir === -1, 'and turns at the buffers');
  hit('raw4'); assert.ok(st.sailor.hold > 1 && st.win.r === 1);
  const p = st.boat.to; hit('raw5'); assert.ok(st.boat.to > p + 0.02 && st.sea.heave > 0.5, 'the boat steams on and the sea heaves');
  hit('raw6'); assert.ok(st.gull.hold > 1 && st.gull.beak === 1);
  for (let i = 0; i < 40; i++) kookoo.step(st, STEP, [], clockOf(score, 0.1));
  assert.ok(st.keeper.out > 0.9 && st.gull.out > 0.9, 'they come out');
  for (let i = 0; i < 400; i++) kookoo.step(st, STEP, [], clockOf(score, 0.1));
  assert.ok(st.keeper.out < 0.1 && st.gull.out < 0.1, 'and go back in when the note is over');
});

test('slotted parts work by slot: a kick moves the boat, a snare calls the gull, a hat turns the escapement, the melody calls the keeper, the pad lights the lamp', async () => {
  const g = await ready;
  const score = composeVisual(song(g));
  const one = (ev) => { const st = createPerformance(kookoo, score).state; kookoo.step(st, STEP, [ev], clockOf(score, 0.1)); return st; };
  assert.ok(one(KICK).boat.to > 0.1);
  assert.ok(one({ ...KICK, voice: 'sd', role: 'impact' }).gull.hold > 0);
  assert.ok(one({ ...KICK, voice: 'hh', role: 'grain' }).gearTo > 0);
  assert.ok(one({ ...base, layer: 'melody', kind: 'melody', note: 60 }).keeper.hold > 0);
  assert.ok(one({ ...base, layer: 'pad', kind: 'pad', note: 60 }).lamp.level > 0.5);
  assert.ok(one({ ...base, layer: 'bass', kind: 'bass', note: 36 }).sea.heave > 0.5);
});

test('the thin hand ticks a beat round the bar, the pendulum swings a beat a side, a boundary flashes the lamp, a dropout puts it out', async () => {
  const g = await ready;
  const score = composeVisual(song(g)), st = createPerformance(kookoo, score).state;
  kookoo.step(st, STEP, [], clockOf(score, 0.49)); const h1 = st.hand, p1 = st.pend;
  kookoo.step(st, STEP, [], clockOf(score, 0.74)); assert.ok(st.hand > h1 + 0.2 && Math.sign(st.pend) !== Math.sign(p1));
  assert.equal(st.grocer.walk, 1, 'no part took the grocer, and no bar has turned: he is in the back');
  kookoo.step(st, STEP, [], clockOf(score, 1.01)); assert.ok(st.grocer.walk < 0.1 && st.grocer.nod > 0.9, 'a new bar sets him walking his stall, ringing');
  for (let i = 0; i < 115; i++) kookoo.step(st, STEP, [], clockOf(score, 1.5)); assert.equal(st.grocer.walk, 1, 'and he is across and gone inside the bar');
  kookoo.step(st, STEP, [], clockOf(score, 2, clockOf(score, 1.95))); assert.ok(st.lamp.flare > 1);
  assert.equal(st.grocer.walk, 1, 'the next bar finds him still going round the back');
  for (let i = 0; i < 120; i++) kookoo.step(st, STEP, [], clockOf(score, 2.5));
  kookoo.step(st, STEP, [], clockOf(score, 1.2)); assert.ok(st.grocer.walk < 0.1, 'and a bar line after that long he is in at the right again'); // any other bar: the drop's last one is a dropout, where he stays in
  for (let i = 0; i < 200; i++) kookoo.step(st, STEP, [], clockOf(score, 3.5)); // the drop's dropout bar
  assert.ok(st.lamp.on < 0.05 && st.dark > 0.9);
});

test('a plain pattern (no song) runs on the fallback score', async () => {
  const g = await ready;
  const p = createPerformance(kookoo, fallbackScore(0.5), { w: 16, h: 9 });
  const [h] = g.note('c4').queryArc(0, 1);
  p.push(eventOf(h, null, null, 0.1)); p.advance(0, 0); p.advance(0.5, 0.25);
  assert.ok(p.state.keeper.hold > 0, 'a pitched hap with no part is a line: the keeper');
  p.draw(ctxStub(), 320, 180);
});
