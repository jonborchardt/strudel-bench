// web/visual/kitchen.mjs: the architecture a world must honour (injected randomness only, deterministic plain state)
// and what this world promises: a kick is the knife down and the food one slice shorter, a snare the pan tossed with
// the left hand on its handle, a hat a pinch of salt, the bass the flame, the lead the hand at a tub and its ingredient
// on the board, a plate out and a new dish on a boundary, hands off in a dropout. Human eyes judge the look.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import kitchen from '../web/visual/kitchen.mjs';
import { createPerformance, comingOf } from '../web/visual/host.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { ctxStub, run, forbid, base, KICK } from './_visual.mjs';

// cps .5, so a bar is 2 s: a 0-8 s (its last bar a dropout), b 8-12 s (quiet, its last bar a riser), c 12-20 s
const song = (g, seed = 3) => g.song({ cps: .5, key: 'C:minor', seed, visual: 'kitchen' }, [
  g.section('a', 4, { role: 'develop', dropout: 1, drums: { density: .9 }, bass: { density: .8 }, melody: { density: .7, notes: '0 2 4 7' } }),
  g.section('b', 2, { role: 'release', pad: { space: .8 }, fx: { riser: 1 } }),
  g.section('c', 4, { role: 'climax', drums: { density: .9 }, bass: { density: .8 }, melody: { density: .7, notes: '0 2 4 7' } }),
]).strudel;
const SNARE = { ...KICK, voice: 'sd', role: 'impact' }, HAT = { ...KICK, voice: 'hh', role: 'grain' };
const LEAD = { ...base, layer: 'melody', kind: 'melody', note: 60 }, BASS = { ...base, layer: 'bass', kind: 'bass', note: 36 };
const clean = (o) => !/NaN|undefined|Infinity/.test(JSON.stringify(o));
/** The score with nothing predicted, so the left hand only reacts: what the tests of single hits stand on. */
const blind = (g) => { const score = structuredClone(composeVisual(song(g))); for (const x of score.sections) for (const p of Object.values(x.parts)) delete p.ahead; return score; };
/** A performance with no stream of its own, and `to(t, ...events)`: the events pushed at their times, then advanced to t. */
const stage = (g, score = blind(g)) => { const p = createPerformance(kitchen, score, { w: 16, h: 9 }); let now = 0; return { p, to(t, ...evs) { for (const e of evs) p.push(e); while (now < t - 1e-9) { now = Math.min(t, now + 1 / 30); p.advance(now, now * .5); } return p.state; } }; };

test('kitchen runs a song deterministically with no randomness or clock of its own, and draws every stage of it', async () => {
  const g = await ready;
  const undo = [forbid(Math, 'random'), forbid(Date, 'now'), forbid(performance, 'now')];
  try {
    assert.equal(composeVisual(song(g)).world, 'kitchen');
    for (const seconds of [3, 7.5, 8.1, 11.8, 19.9]) { // cooking, the dropout, the boundary, the riser, the end
      const p = run(kitchen, song(g), seconds), ctx = ctxStub();
      p.draw(ctx, 320, 180);
      assert.ok(ctx.calls.fillRect > 30 && ctx.calls.fill > 100 && ctx.calls.clip === 1 && ctx.calls.save === ctx.calls.restore, `${seconds} s: the station, the food clipped at the cut, every save restored`);
      assert.ok(clean(p.state), `${seconds} s: a clean state`);
    }
    assert.equal(JSON.stringify(run(kitchen, song(g), 8).state), JSON.stringify(run(kitchen, song(g), 8).state));
    const dishes = (seed) => run(kitchen, song(g, seed), 1).state.dishes;
    assert.notEqual(JSON.stringify(dishes(3)), JSON.stringify(dishes(4)), 'another seed, other dishes');
    assert.ok(dishes(3).length === 3 && dishes(3).every((d) => new Set(d.ings).size === 5), 'a dish per section, five different ingredients each');
  } finally { for (const u of undo) u(); }
});

test('a kick cuts: the blade is down on the hit, the food a slice shorter, the slice off to the pile; the board is never empty and the pile never grows', async () => {
  const st = stage(await ready);
  let s = st.to(3); const ing = s.item.ing;
  assert.ok(s.chop < 0.01 && s.item.len === 1 && s.pile.length === 0, 'a whole ingredient waiting, the knife up');
  s = st.to(3 + 1 / 30, { ...KICK, t: 3.01 });
  assert.ok(s.chop > 0.8 && Math.abs(s.item.len - 7 / 8) < 1e-9 && s.item.feed > 0.5, 'the kick: the knife down, an eighth gone, the food not yet fed back up');
  assert.ok(s.pile.length === 1 && s.pile[0].ing === ing && s.pile[0].x < 1.2, 'and the slice just past the blade');
  s = st.to(3.4); assert.ok(s.chop < 0.05 && s.item.feed < 0.01 && s.pile[0].x > 1.22, 'then the knife lifts, the food is fed up, the slice has slid to the pile');
  for (let i = 0; i < 7; i++) s = st.to(3.5 + i * 0.1, { ...KICK, t: 3.45 + i * 0.1 });
  assert.ok(s.item.len === 1 && s.item.ing !== ing, 'eight cuts use it up, and the next of the dish is on the board at once');
  for (let i = 0; i < 20; i++) s = st.to(4.3 + i * 0.1, { ...KICK, t: 4.25 + i * 0.1 });
  s = st.to(7); assert.equal(s.pile.length, 7, 'the pile keeps its last seven, the rest went to the bowl');
});

test('a snare tosses the pan with the left hand on its handle; a lead note puts the hand at its tub and the ingredient on the board', async () => {
  const st = stage(await ready);
  let s = st.to(3); const home = { ...s.L }, tosses = s.tosses;
  s = st.to(3 + 1 / 30, { ...SNARE, t: 3.01 });
  assert.ok(s.toss < 0.05 && s.jerk > 0.7 && s.tosses === tosses + 1 && s.grip > 0, 'the snare: the contents leave the pan, the pan pulled back');
  assert.ok(s.L.x < home.x - 0.15 && s.L.y > home.y && s.L.open === 0, 'and the hand is on the handle on that frame, closed');
  s = st.to(3.6); assert.ok(s.toss > 0.38 && s.jerk < 0.01 && Math.abs(s.L.x - home.x) < 0.02, 'they land, the hand is back on the food');
  s = st.to(4 + 1 / 30, { ...LEAD, t: 4.01, note: 60 });
  assert.ok(s.tub[0] > 0.7 && s.carry && s.L.x < 0.6 && s.L.y < 0.6, 'a C: the hand at the first tub (a step on its way back by now), something in it');
  const got = s.carry.ing; s = st.to(4.4); assert.ok(s.carry === null && s.item.ing === got && s.item.len === 1, 'carried to the board: it is what the knife cuts next');
  s = st.to(5 + 1 / 30, { ...LEAD, t: 5.01, note: 71 }); assert.ok(s.tub[4] > 0.7 && s.L.x > 1, 'a B: the last tub');
  s = st.to(6 + 1 / 30, { ...SNARE, t: 6.01 }, { ...LEAD, t: 6.012, note: 60 });
  assert.ok(s.L.open === 0 && s.L.x < 0.75 && s.tub[0] > 0.7 && s.want === 0 && !s.carry, 'a note on the snare: the tub lights, the toss keeps the hand');
  s = st.to(6.2); assert.ok(s.want === -1 && s.carry, 'and the hand goes for it as soon as it lets go');
});

test('the left hand is seen coming: it leaves for the handle before a snare the score predicts, with no event at all', async () => {
  const g = await ready, score = composeVisual(song(g)), coming = comingOf(score, 0.5, 3);
  const lead = (c) => c.note !== undefined && score.cast[c.part].slot === 'line';
  const snare = coming.find((c) => c.role === 'impact' && !coming.some((o) => lead(o) && o.cycle > c.cycle - 0.1 && o.cycle < c.cycle)); // one no lead note comes just before (a note on the same beat waits for the pan)
  assert.ok(snare, 'the score predicts a snare');
  const st = stage(g, score), t = snare.cycle / .5;
  const s = st.to(t - 0.02); assert.ok(s.L.x < 0.76 && s.L.open < 0.1 && s.tosses === 1 && s.jerk === 0, 'on the handle ahead of the hit, the pan not yet tossed');
});

test('hats are salt, the bass is the flame (the lower the bigger), the pad is steam', async () => {
  const st = stage(await ready);
  let s = st.to(3); const idle = s.flame, steam = s.steam.length;
  s = st.to(3.05, { ...HAT, t: 3.01 }); assert.ok(s.salt.length === 1 && s.salt[0].life > 0.7 && s.flick > 0.5, 'a hat: a pinch lands, the fingers open');
  s = st.to(3.1, { ...BASS, t: 3.08, note: 52 }); const high = s.flame;
  s = st.to(3.2, { ...BASS, t: 3.18, note: 33 }); assert.ok(high > idle + 0.1 && s.flame > high + 0.2, 'a bass note turns the burners up, a low one further');
  s = st.to(5); assert.ok(Math.abs(s.flame - idle) < 0.02, 'and they settle back to the pilot');
  s = st.to(5.05, { ...base, layer: 'pad', kind: 'pad', t: 5.01 }); assert.ok(s.steam.length >= steam + 3, 'the pad: a gust of steam');
});

test('the script: hands off in a dropout, the plate out and a new dish on a boundary, the garnish on a riser, the same after a seek', async () => {
  const g = await ready, st = stage(g);
  let s = st.to(5, { ...KICK, t: 4.5 }); assert.ok(s.off < 0.01 && s.slide < 0.01 && s.pile.length === 1 && Math.abs(s.prog - 5 / 8) < 0.02, 'cooking: hands on, the plate five eighths filled');
  s = st.to(7.6); assert.ok(s.off > 0.8, 'the dropout: hands off');
  s = st.to(8.1); assert.ok(s.slide > 0.7 && s.section === 1 && s.prog < 0.05, 'the boundary: the plate slides out, an empty one is down');
  assert.ok(s.item.ing === s.dishes[1].ings[0] && s.item.len === 1 && s.pile.every((p) => p.out), 'a new dish on the board, the old pile on its way out');
  s = st.to(9.5); assert.ok(s.wind < 0.05 && s.off < 0.05 && s.pile.length === 0);
  s = st.to(11.8); assert.ok(s.wind > 0.8 && s.prog > 0.85, 'the riser: the garnish, the plate nearly full');
  s = st.to(13.1);
  const late = stage(g).p; late.advance(13, 6.5); late.advance(13.1, 6.55);
  assert.equal(late.state.section, 2); assert.equal(JSON.stringify(late.state.dishes), JSON.stringify(s.dishes)); assert.equal(late.state.item.ing, s.item.ing, 'a seek into the last section finds the dish the play did');
});
