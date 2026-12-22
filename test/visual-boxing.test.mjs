// web/visual/boxing.mjs: the architecture a world must honour (injected randomness only, deterministic plain state)
// and what this world promises: a kick is red's punch and blue's recoil after it, a snare the reverse, a hat a step,
// the bass the crowd, the lead a bulb, the bell on a boundary, the stools in a quiet section, a clinch on a dropout,
// a wind-up on a riser, the knockout on the last bar, and the one seam with limner (the arms). Human eyes judge the look.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import boxing, { figureOps } from '../web/visual/boxing.mjs';
import { portraitOps } from 'limner';
import { createPerformance } from '../web/visual/host.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { ctxStub, run, forbid, base, KICK } from './_visual.mjs';

// cps .5, so a bar is 2 s: a 0-8 s (its last bar a dropout), b 8-12 s (quiet, its last bar a riser), c 12-20 s (the last bar from 18 s)
const song = (g, seed = 3) => g.song({ cps: .5, key: 'C:minor', seed, visual: 'boxing' }, [
  g.section('a', 4, { role: 'develop', dropout: 1, drums: { density: .9 }, bass: { density: .8 }, melody: { density: .7, notes: '0 2 4 7' } }),
  g.section('b', 2, { role: 'release', pad: { space: .8 }, fx: { riser: 1 } }),
  g.section('c', 4, { role: 'climax', drums: { density: .9 }, bass: { density: .8 }, melody: { density: .7, notes: '0 2 4 7' } }),
]).strudel;
const SNARE = { ...KICK, voice: 'sd', role: 'impact' }, HAT = { ...KICK, voice: 'hh', role: 'grain' };
const clean = (o) => !/NaN|undefined|Infinity/.test(JSON.stringify(o));
/** A performance with no stream of its own, and `to(t, ...events)`: the events pushed at their times, then advanced to t. */
const stage = (g, seed) => { const p = createPerformance(boxing, composeVisual(song(g, seed)), { w: 16, h: 9 }); let now = 0; return { p, to(t, ...evs) { for (const e of evs) p.push(e); while (now < t - 1e-9) { now = Math.min(t, now + 1 / 30); p.advance(now, now * .5); } return p.state; } }; };

test('boxing runs a song deterministically with no randomness or clock of its own, and draws every stage of it', async () => {
  const g = await ready;
  const undo = [forbid(Math, 'random'), forbid(Date, 'now'), forbid(performance, 'now')];
  try {
    assert.equal(composeVisual(song(g)).world, 'boxing');
    for (const seconds of [3, 7.5, 10, 11.8, 19.9]) { // boxing, the clinch, the stools, the wind-up, the knockout
      const p = run(boxing, song(g), seconds), ctx = ctxStub();
      p.draw(ctx, 320, 180);
      assert.ok(ctx.calls.fillRect > 20 && ctx.calls.fill > 10 && ctx.calls.fillText === 1 && ctx.calls.ellipse > 20, `${seconds} s: the hall, the crowd, the round card and two figures`);
      assert.ok(clean(p.state), `${seconds} s: a clean state`);
    }
    assert.equal(JSON.stringify(run(boxing, song(g), 8).state), JSON.stringify(run(boxing, song(g), 8).state));
    assert.notEqual(JSON.stringify(run(boxing, song(g, 3), 1).state.a.who), JSON.stringify(run(boxing, song(g, 4), 1).state.a.who), 'another seed, other fighters');
  } finally { for (const u of undo) u(); }
});

test('a kick is red\'s body shot and a snare blue\'s head shot: the arm is out on the hit, the recoil comes after', async () => {
  const st = stage(await ready);
  let s = st.to(3); assert.ok(s.sit < 0.05 && s.a.punch < 0.01 && s.b.hurt < 0.01, 'out of the corners, nobody hit yet');
  s = st.to(3 + 1 / 30, { ...KICK, t: 3.01 });
  assert.ok(s.a.punch > 0.8 && s.a.aim === 'body' && s.b.hurt > 0.8 && s.stars.length === 1, 'the kick: red\'s arm out, blue hit, a star where it landed');
  assert.ok(s.b.punch < 0.01 && s.a.hurt < 0.01, 'and nothing of blue\'s');
  const early = s.b.fold; s = st.to(3.12); assert.ok(early < 0.75 && s.b.fold > 0.4 && s.a.punch < 0.5, 'the fold follows the blow while the arm comes home');
  s = st.to(4 + 1 / 30, { ...SNARE, t: 4.01 });
  assert.ok(s.b.punch > 0.8 && s.b.aim === 'head' && s.a.hurt > 0.8 && s.stars.length === 2, 'the snare: blue\'s arm out, red hit');
  const hand = s.a.hand; s = st.to(4.5, { ...KICK, t: 4.4 }); assert.equal(s.a.hand, -hand, 'the hands take turns');
});

test('hats are steps, the bass throws the crowd, the lead sets off a bulb where its pitch is', async () => {
  const st = stage(await ready);
  let s = st.to(3); const at = s.cTo, sway = s.swayTo;
  s = st.to(3.1, { ...HAT, t: 3.05 }); assert.ok(Math.abs(s.cTo - at) > 30 && s.a.hop > 0.3, 'a hat: a pace along the ropes and a hop');
  s = st.to(3.2, { ...HAT, t: 3.15 }); assert.ok(s.b.hop > 0.3, 'the other one takes the next');
  for (let i = 0; i < 40; i++) s = st.to(3.3 + i * 0.05, { ...HAT, t: 3.26 + i * 0.05 }); assert.ok(Math.abs(s.cTo) <= 520, 'the walk turns before the ropes');
  s = st.to(5.6, { ...base, layer: 'bass', kind: 'bass', note: 36, t: 5.55 }); assert.ok(s.swayTo === -sway && s.surge > 0.5, 'a bass note: the stand goes the other way');
  s = st.to(5.8, { ...base, layer: 'melody', kind: 'melody', note: 60, t: 5.65 }, { ...base, layer: 'melody', kind: 'melody', note: 72, t: 5.7 }, { ...base, layer: 'melody', kind: 'melody', note: 60, t: 5.75 });
  assert.equal(s.bulbs.length, 3); assert.ok(s.bulbs[1].x > 0.9 && s.bulbs[2].x < 0.1, 'the high note on the right, the low one on the left');
});

test('the script: the bell on a boundary, a clinch on a dropout, the stools and the wind-up in the quiet section, the knockout on the last bar, the same after a seek', async () => {
  const g = await ready, st = stage(g);
  let s = st.to(5); assert.ok(s.bell < 0.01 && s.clinch < 0.01, 'no bell at the start, no clinch in the open');
  s = st.to(7.6); assert.ok(s.clinch > 0.8, 'the dropout: a clinch');
  s = st.to(8.1); assert.ok(s.bell > 0.7 && s.section === 1, 'the boundary: the bell');
  s = st.to(10, { ...KICK, t: 9.9 }); assert.ok(s.sit > 0.9 && s.a.punch > 0.3 && s.b.hurt === 0 && s.stars.length === 0, 'the quiet section: on the stools, a kick is shadow boxing');
  s = st.to(11.8); assert.ok(s.wind > 0.8, 'the riser: the wind-up');
  s = st.to(14); assert.ok(s.sit < 0.05, 'two bars on the stools, then back in the middle for the rest of the quiet section');
  s = st.to(17.9); assert.ok(s.sit < 0.05 && s.wind < 0.05 && s.ko === 0 && s.fall < 0.01, 'back out for the last round');
  s = st.to(18.1); const loser = s[s.lose], winner = s.lose === 'a' ? s.b : s.a;
  assert.ok(s.ko > 0 && winner.punch > 0.3 && winner.aim === 'head' && loser.hurt > 0.3, 'the last bar opens on the punch that ends it');
  s = st.to(19.9, { ...KICK, t: 19 }); assert.ok(s.fall > 0.9 && s.win > 0.9 && s.bulbs.length > 8 && s.a.punch < 0.01, 'down and staying down, the arms up, the bulbs going; a kick is no more punches');
  const late = stage(g).p; late.advance(13, 6.5); late.advance(13.1, 6.55);
  assert.equal(late.state.section, 2); assert.equal(late.state.walk, st.to(19.9).walk, 'a seek into the last round walks the way the play did'); assert.equal(late.state.lose, s.lose);
});

test('the seam with limner: the body loses exactly its two hanging arms, the posed pair carries the gloves', async () => {
  const s = createPerformance(boxing, composeVisual(song(await ready)), { w: 16, h: 9 }).state, p = { ...s.a.who, build: {} };
  const arms = { [-1]: { e: [120, 530], w: [236, 404], lift: 0.5 }, 1: { e: [400, 430], w: [600, 500], lift: 0.5 } }, all = portraitOps(p), { body, arms: posed } = figureOps(p, arms, '#b3202a');
  const cut = all.length - body.length;
  assert.ok(cut >= 16 && cut % 2 === 0 && body.at(-1).k === 'pop', `two arms came off the end of the body group: ${cut} ops`);
  assert.equal(body.filter((o) => o.k === 'push').length, body.filter((o) => o.k === 'pop').length, 'the groups still balance');
  assert.equal(posed.filter((o) => o.fill === '#b3202a').length, 4, 'two gloves, a fist and a thumb each');
  assert.ok(posed.some((o) => o.k === 'ellipse' && o.cx > 600) && clean(posed), 'the lead glove past the wrist it was given');
});
