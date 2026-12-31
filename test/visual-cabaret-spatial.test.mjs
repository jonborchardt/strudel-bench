// cabaret-spatial: the flat cabaret's state read and not changed, a programme that fills the song, and steps that land on
// its beats. The clips are read from the package's files, as the page fetches them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ready } from './_scope.mjs';
import { run, ctxStub, forbid, KICK, base } from './_visual.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { createPerformance, STEP, clockOf } from '../web/visual/host.mjs';
import { WORLDS } from '../web/visual/stage.mjs';
import cabaret, { viewOf, itemsOf, sceneOf, markOf, fit } from '../web/visual/cabaret-spatial.mjs';
import { NUMBERS, CLIPS, clips, clipFrom, secondOf, planOf } from '../web/visual/cabaret-spatial/numbers.mjs';
import { CAST, dancerOf } from '../web/visual/cabaret-spatial/company.mjs';
import { VELVET, EDGE, LEGS, LEG, WIDE } from '../web/visual/cabaret-spatial/theatre.mjs';
import { bonesOf, on } from '../web/visual/troupe.mjs';
import { BONES, DANCES, danceOf } from '../web/visual/limner-spatial.mjs';

const load = () => { for (const n of Object.keys(CLIPS)) if (!clips.has(n)) clipFrom(n, fs.readFileSync(new URL(`../limner-spatial/${DANCES[n].file}`, import.meta.url), 'utf8')); };
const song = (g, seed = 3) => g.song({ cps: 0.5, key: 'C:minor', seed }, [
  g.section('a', 8, { role: 'verse', drums: { density: 0.6 }, bass: { density: 0.4 }, melody: { density: 0.4 } }),
  g.section('b', 24, { role: 'climax', dropout: 1, drums: { density: 0.9, aggression: 0.8 }, bass: { density: 0.8 }, melody: { density: 0.7 }, pad: {} }),
]).strudel;
const finite = (v, at = '') => { if (typeof v === 'number') assert.ok(Number.isFinite(v), at); else if (ArrayBuffer.isView(v)) assert.ok(v.every(Number.isFinite), at); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'person' && k !== 'rig') finite(x, `${at}.${k}`); };

test('the flat world\'s state, read and not changed, and the flat picture without WebGL', async () => {
  const g = await ready, ir = song(g), back = [forbid(Math, 'random'), forbid(Date, 'now')]; load();
  try {
    assert.equal(WORLDS['cabaret-spatial'], cabaret); const flat = run(WORLDS.cabaret, ir, 5).state, a = run(cabaret, ir, 5).state;
    assert.deepEqual(a, run(cabaret, ir, 5).state, 'the same song, the same state'); for (const k of Object.keys(flat)) assert.deepEqual(a[k], flat[k], `${k} is the flat world's`);
    assert.deepEqual(JSON.parse(JSON.stringify(a)), a, 'plain data'); assert.equal(new Set(itemsOf(a).map((i) => i.key)).size, 2 * CAST);
    const was = JSON.stringify(a), v = viewOf(a); assert.deepEqual(viewOf(a), v); assert.equal(JSON.stringify(a), was, 'a look changes nothing');
    const ctx = ctxStub(); cabaret.draw(a, ctx, 320, 180); assert.ok(ctx.calls.fill > 5); assert.equal(ctx.calls.save, ctx.calls.restore);
  } finally { back.forEach((f) => f()); }
});

test('every number, in every shot: whole people, nobody under the boards, a camera that is somewhere', async () => {
  const g = await ready; load(); const s = run(cabaret, song(g), 2).state;
  for (const [name, N] of Object.entries(NUMBERS)) N.shots.forEach((kind, k) => { // a bar into each of its shots
    s.plan = [{ at: 0, bars: 32, i: 0, name, h: 0.37, first: 5, loud: 0.5, shots: N.shots.map((x, j) => ({ at: j * 4, len: 4, kind: x, side: 1, who: 0.6 })) }]; s.ix = 0; s.local = k * 4 + 1.3; const v = viewOf(s); assert.equal(v.sc.kind, kind); finite(v.cam, `${name} ${kind}`); assert.equal(v.people.length, N.n);
    for (const p of v.people) { const B = bonesOf(p.rig, p.q, p.move); finite(B, `${name} ${p.key}`); for (const [n, d] of [['footL', -1], ['footR', 1]]) assert.ok(on(B, BONES.indexOf(n), p.rig.ankle(d))[1] > 1, `${name}: ${p.key} stands on the boards`); }
    assert.equal(new Set(v.people.map((p) => p.key)).size, N.n, 'nobody twice');
  });
});

test('nobody is ever in the curtains: every bone of everybody, through every number, clear of the cloth', async () => {
  const g = await ready; load(); const s = run(cabaret, song(g), 2).state, worst = {};
  for (const [name, N] of Object.entries(NUMBERS)) for (const h of [0.05, 0.37, 0.71]) for (let local = 0.1; local < 32; local += 0.9) {
    s.plan = [{ at: 0, bars: 32, i: 0, name, h, first: 5, loud: 0.5, shots: N.shots.map((kind, j) => ({ at: j * 32 / N.shots.length, len: 32 / N.shots.length, kind, side: 1, who: 0.6 })) }]; s.ix = 0; s.local = local;
    for (const p of viewOf(s).people) {
      const R = p.rig, B = bonesOf(R, p.q, p.move), pts = [['head', R.eye(1)], ['pelvis', [0, R.pelvisY, 0]]]; for (const d of [-1, 1]) { const S = d < 0 ? 'L' : 'R', w = R.wrist(d), a = R.ankle(d); pts.push([`arm${S}`, R.shoulder(d)], [`hand${S}`, w], [`hand${S}`, [w[0] + d * 10, w[1] - 12, w[2]]], [`shin${S}`, R.knee(d)], [`foot${S}`, [a[0], a[1], a[2] + 16]]); }
      if (p.cane) for (const z of [-88, 18]) pts.push(['handR', on(fit(R), 0, [3, 9, z])]); // both ends of the cane
      for (const [b, at] of pts) { const [x, , z] = on(B, BONES.indexOf(b), at); // how far from the nearest cloth, where there is any
        const gap = Math.min(Math.abs(x) > EDGE - 10 ? VELVET - 9 - z : 99, ...LEGS.map((l, k) => (Math.abs(x) > LEG(k) - 10 && Math.abs(x) < LEG(k) + WIDE + 10 ? Math.sign(p.mark.z - l) * (z - l) - 5 : 99))); if (gap < (worst[name]?.[0] ?? 99)) worst[name] = [Math.round(gap), b, N.clip(p.i, 0, h), Math.round(x), Math.round(z), h]; } }
  }
  if (process.env.SHOW) console.log(worst); for (const [name, w] of Object.entries(worst)) assert.ok(w[0] > 0, `${name}: ${w}`);
});

test('the programme fills the song: they come on first, the finale is at the climax and the end, and no number follows itself', async () => {
  const g = await ready, one = composeVisual(song(g)), seen = new Set(); for (let seed = 1; seed < 30; seed++) {
    const score = { ...one, seed }, plan = planOf(score); assert.equal(plan[0].name, 'entrance'); assert.equal(plan.at(-1).name, 'finale'); assert.equal(plan.find((p) => p.i === 1).name, 'finale');
    plan.forEach((p, i) => { seen.add(p.name); if (i && p.name !== 'finale') assert.notEqual(p.name, plan[i - 1].name); });
    score.sections.forEach((s, i) => { let at = 0; for (const p of plan.filter((q) => q.i === i)) { assert.equal(p.at, at); at += p.bars; assert.equal(p.shots[0].at, 0); assert.ok(p.shots.every((q) => q.len > 0)); } assert.equal(at, s.bars); });
  }
  assert.ok(seen.size > 8, 'and different songs see different numbers');
});

test('the steps are on the beat: the hips of a dance are lower on it than between, and no clip is raced or dragged', () => {
  load(); const rig = dancerOf(3, 0).rig;
  for (const [name, [n]] of Object.entries(CLIPS)) if (n) for (const spb of [0.4, 0.5, 0.75]) { const rate = (secondOf(name, 8, spb) - secondOf(name, 0, spb)) / (8 * spb); assert.ok(rate > 0.68 && rate < 1.48, `${name} at ${rate.toFixed(2)} of its speed`); }
  for (const name of ['jumping-jacks', 'wild-legs', 'animal-dance']) { const y = (b) => danceOf(rig, clips.get(name), secondOf(name, b, clips.get(name).duration / CLIPS[name][0])).pelvis[13], mean = (o) => Array.from({ length: 16 }, (_, b) => y(b + o)).reduce((a, v) => a + v, 0) / 16; assert.ok(mean(0) < mean(0.5), name); }
});

test('a kick takes them down, a snare lifts whoever is in front and sets them down, a note finds a singer; a seek agrees with a play', async () => {
  const g = await ready; load(); const score = composeVisual(song(g)), clock = clockOf(score, 1), p = createPerformance(cabaret, score, { w: 16, h: 9 }), s = p.state;
  cabaret.step(s, STEP, [{ ...KICK }], clock); assert.ok(s.kick > 0.8); assert.ok(viewOf(s).people[1].move[5] < 0.95, 'down');
  cabaret.step(s, STEP, [{ ...base, layer: 'drums', kind: 'drums', voice: 'sd', role: 'impact' }], clock); let top = 0; for (let i = 0; i < 40; i++) { cabaret.step(s, STEP, [], clock); top = Math.max(top, s.hop); } assert.ok(top > 0.95); assert.equal(s.hop, 0);
  cabaret.step(s, STEP, [{ ...base, layer: 'melody', kind: 'melody', note: 67 }], clock); assert.equal(s.sung, 1); assert.ok(viewOf(s).people[s.singer].q.jaw > 0.3);
  const play = createPerformance(cabaret, score, { w: 16, h: 9 }); for (let t = 0; t <= 20; t += 0.05) play.advance(t, t * score.cps); const seek = createPerformance(cabaret, score, { w: 16, h: 9 }); seek.advance(20, play.state.cycle ?? 20 * score.cps); seek.advance(20 + STEP, (20 + STEP) * score.cps); play.advance(20 + STEP, (20 + STEP) * score.cps);
  const at = (q) => { const c = sceneOf(q.state); return [c.no, c.k]; }; assert.deepEqual(at(seek), at(play));
});

test('the first spot stands on whoever sings, in the numbers that walk too', async () => {
  const g = await ready; load(); const s = run(cabaret, song(g), 2).state, clock = clockOf(composeVisual(song(g)), 1);
  for (const name of ['entrance', 'parade']) {
    const N = NUMBERS[name]; s.plan = [{ at: 0, bars: 32, i: 0, name, h: 0.37, first: 5, loud: 0.5, shots: [{ at: 0, len: 32, kind: 'wide', side: 1, who: 0.6 }] }];
    s.ix = 0; s.local = 8; const sc = sceneOf(s); viewOf(s).people.forEach((p, i) => assert.deepEqual(markOf(s, sc, i), p.mark, `${name} ${i}`));
    for (let k = 0; k < 120; k++) cabaret.step(s, STEP, [], { ...clock, index: 0, bar: 8, barPhase: 0 });
    const m = viewOf(s).people[s.singer].mark; assert.ok(Math.hypot(s.lamps[0][0] - m.x, s.lamps[0][1] - m.z) < 2, `${name}: the spot is on the singer`); assert.equal(N.n, viewOf(s).people.length);
  }
});

test('an edit while playing lays the programme out again, as a fresh start would, and keeps the rest', async () => {
  const g = await ready; load(); const one = composeVisual(song(g)), S = one.sections, end = S.at(-1), more = { ...one, sections: [...S, { ...end, at: end.until, until: end.until + end.until - end.at, role: 'release' }], total: end.until + end.until - end.at };
  const p = createPerformance(cabaret, one, { w: 16, h: 9 }); for (let t = 0; t <= 3; t += 0.05) p.advance(t, t * one.cps); const t = p.state.t, fresh = createPerformance(cabaret, more, { w: 16, h: 9 }).state;
  p.setScore(more); for (const k of ['plan', 'lens', 'roles', 'slotOf', 'cps']) assert.deepEqual(p.state[k], fresh[k], k); assert.equal(p.state.t, t); assert.equal(p.state.plan.at(-1).i, S.length);
});
