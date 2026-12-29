// web/visual/caldera.mjs: a jungle round a volcano, edited by the song. What Node can hold it to: the edit (a function of
// the score alone, whole, quicker where the song is loud, the refrain known again), cameras that never enter the ground,
// what each kind of sound does and which of them matter, a view that only reads the state and is finite all the way
// through, and the flat picture where there is no WebGL. How it looks is judged from renders (npm run world).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import { base, KICK, ctxStub, run, forbid } from './_visual.mjs';
import caldera, { viewOf, jobOf } from '../web/visual/caldera.mjs';
import { SHOTS, planOf, cameraOf, firesOf, stands, lit } from '../web/visual/caldera/shots.mjs';
import { landOf } from '../web/visual/caldera/land.mjs';
import { createPerformance, clockOf, fallbackScore, STEP } from '../web/visual/host.mjs';
import { composeVisual, onsetsOf } from '../lib/visual.mjs';

const quietPart = { pad: { space: .8 }, melody: { density: .2, notes: '0 ~ 2 ~' } }, loudPart = { drums: { density: .9 }, bass: { density: .8 }, melody: { density: .8, notes: '0 2 4 7' } };
const song = (g, seed = 3) => g.song({ cps: .5, key: 'C:minor', seed, visual: { world: 'caldera', composition: 'single' } }, [
  g.section('intro', 8, { role: 'establish', ...quietPart }), g.section('verse', 8, { role: 'develop', drums: { density: .4 }, bass: { density: .5 }, fx: { riser: 2 } }),
  g.section('chorus', 16, { role: 'climax', ...loudPart }), g.section('break', 8, { role: 'release', ...quietPart }), g.section('chorus2', 16, { role: 'climax', ...loudPart }),
]).strudel;
const scoreOf = (g, seed) => { const ir = song(g, seed); return composeVisual(ir, { onsets: onsetsOf(ir, 2) }); };
const bad = (v) => (typeof v === 'number' ? !Number.isFinite(v) : v && typeof v === 'object' && !v.river ? Object.values(v).some(bad) : false); // the land (it has a river) is not a frame's own
const snare = { ...KICK, voice: 'sd', role: 'impact' };

test('the edit: whole, the same every time, quicker where the song is loud, and the seed changes it', async () => {
  const g = await ready, score = scoreOf(g), p = planOf(score); assert.equal(score.world, 'caldera');
  assert.deepEqual(planOf(score), p); assert.notDeepEqual(planOf(scoreOf(g, 4)).shots.map((s) => s.name), p.shots.map((s) => s.name));
  assert.equal(p.shots[0].at, 0); assert.ok(Math.abs(p.shots.at(-1).until - p.total) < 1e-9);
  p.shots.forEach((s, i) => { assert.ok(SHOTS[s.name]); assert.ok(s.sec > 0.25, `${s.name} for ${s.sec} s`); if (i) { assert.equal(s.at, p.shots[i - 1].until); assert.notEqual(s.name, p.shots[i - 1].name, 'a cut changes the picture'); } });
  for (const s of p.sections) assert.ok(p.shots.some((x) => x.at === s.at), 'a new section is a cut');
  const mean = (i) => { const l = p.shots.filter((s) => s.i === i); return l.reduce((a, s) => a + s.sec, 0) / l.length; };
  assert.ok(mean(0) > 2 * mean(2), `quiet ${mean(0)}, loud ${mean(2)}`); assert.ok(p.shots.some((s) => s.run && s.i === 2), 'the climax has runs of quick cuts');
  const open = (i) => p.shots.find((s) => s.i === i); assert.equal(open(2).name, open(4).name, 'the same parts open on the same shot'); assert.notDeepEqual(open(2).k, open(4).k, 'seen otherwise');
  assert.ok(new Set(p.shots.map((s) => s.name)).size > 9); assert.ok(p.sections[4].stones >= p.sections[0].stones && p.sections[4].fires > p.sections[0].fires);
});

test('no camera is in the ground or the water, in any shot, in two valleys', () => {
  for (const seed of [3, 58]) { const L = landOf(seed); assert.ok(firesOf(L).every((f) => !bad(f)));
    for (const name of Object.keys(SHOTS)) for (let i = 0; i < 6; i++) for (const p of [0, .5, 1]) { const f = (n) => { const x = Math.sin(i * 12.9 + n * 78.2) * 43758.5; return x - Math.floor(x); }, c = cameraOf(L, { name, at: 0, until: 1, sec: 8, k: [f(1), f(2), f(3), f(4)], s: i % 2 ? 1 : -1 }, p);
      assert.ok(!bad(c), name); assert.ok(c.eye[1] >= .5 && c.eye[1] > L.h(c.eye[0], c.eye[2]) + .4, `${name} at ${c.eye}`); assert.ok(Math.hypot(...c.at.map((x, k) => x - c.eye[k])) > 1); } }
});

test('a run is plain data, the same twice, and viewOf only reads it and is finite', async () => {
  const g = await ready, undo = [forbid(Math, 'random'), forbid(Date, 'now')];
  try {
    const ir = song(g), a = run(caldera, ir, 30), b = run(caldera, ir, 30); assert.equal(JSON.stringify(a.state), JSON.stringify(b.state)); assert.deepEqual(JSON.parse(JSON.stringify(a.state)), a.state);
    const score = scoreOf(g), p = createPerformance(caldera, score); let n = 0;
    for (let t = 0; t < 100; t += 1 / 20) { if (n % 5 === 0) p.push({ ...[KICK, snare, { ...base, layer: 'melody', kind: 'melody', note: 72 }, { ...base, layer: 'bass', kind: 'bass', note: 36 }, { ...base, layer: 'pad', kind: 'pad', note: 60 }][(n / 5) % 5], t }); p.advance(t, t * .5);
      if (n++ % 40 === 0) { const was = JSON.stringify(p.state), v = viewOf(p.state); assert.equal(JSON.stringify(p.state), was, 'only read'); assert.ok(!bad(v), `a number went bad at ${t}`); assert.ok(v.lightN <= 10); for (const [k, z] of [['stones', 12], ['flames', 8], ['puffs', 12], ['bolts', 8], ['figures', 12], ['birds', 8]]) assert.equal(v[k].length % z, 0, k); } }
    const ctx = ctxStub(); a.draw(ctx, 640, 360); assert.ok(ctx.calls.fill >= 2, 'the flat picture');
  } finally { undo.forEach((f) => f()); }
});

test('a seek and a play are on the same shot', async () => {
  const g = await ready, score = scoreOf(g), p = createPerformance(caldera, score), q = createPerformance(caldera, score);
  for (let t = 0; t <= 60; t += .1) p.advance(t, t * .5); q.advance(0, 29.9); q.advance(.2, 30); assert.equal(q.state.shot, p.state.shot);
});

test('what sounds: every kick is light, the ones that matter are more; a snare flashes; a voice stills the place', async () => {
  const g = await ready, score = scoreOf(g), at = (c) => clockOf(score, c), fresh = () => createPerformance(caldera, score).state, step = (s, ev, c) => caldera.step(s, STEP, ev, at(c));
  let s = fresh(); step(s, [], 16); step(s, [KICK], 16); assert.ok(s.heat > .9 && s.leap > .9 && s.bursts.length === 1 && s.bursts[0].big && s.erupt === 1, 'the climax begins with an eruption');
  for (let i = 0; i < 90; i++) step(s, [], 16.2); const n = s.bursts.length; step(s, [{ ...KICK, gain: .5 }], 16.3); assert.ok(s.heat > .5); assert.equal(s.bursts.length, n, 'an ordinary kick is light and no more');
  s = fresh(); step(s, [snare], 1.3); assert.ok(s.flash > .4 && s.bolts.length === 1); step(s, [snare], 1.31); assert.equal(s.bolts.length, 1, 'not a bolt for every one');
  s = fresh(); for (let i = 0; i < 40; i++) step(s, i ? [] : [{ ...base, layer: 'raw', kind: 'raw', sound: 'ly_01', dur: 2 }], 1); assert.ok(s.hush > .7); assert.ok(viewOf(s).wind[2] < .6 * s.air.wind);
  s = fresh(); step(s, [{ ...base, layer: 'melody', kind: 'melody', note: 72 }], 1); step(s, [{ ...base, layer: 'melody', kind: 'melody', note: 74 }], 1); assert.deepEqual(s.marks.map((x) => x > .5).slice(0, 3), [true, true, false]);
});

test('the figures are the band\'s: a kick is a step, a snare lifts the arms, a gong bows them; and no two blows running are thrown alike', async () => {
  const g = await ready, score = scoreOf(g), at = clockOf(score, 17), s = createPerformance(caldera, score).state, on = (ev) => { caldera.step(s, STEP, ev, at); for (let i = 0; i < 12; i++) caldera.step(s, STEP, [], at); return viewOf(s).figures; };
  const a = on([]), n = s.figures; assert.ok(n >= 3 && a.length >= n * 12); const b = on([KICK]); assert.equal(s.steps, 1); assert.notEqual(a[0], b[0], 'they have moved');
  on([snare]); assert.ok(s.arms > .5); on([{ ...base, layer: 'raw', kind: 'raw', sound: 'gong', dur: 1 }]); assert.ok(s.bow > .4);
  const shape = (k) => { s.bursts = [{ t: s.t - .5, cyc: s.cyc, g: 1, big: true, n: k }]; const o = viewOf(s).bursts[0]; return JSON.stringify([o.q[1], o.d.slice(3), o.e.slice(1)]); }; for (let k = 0; k < 12; k++) assert.notEqual(shape(k), shape(k + 1));
});

test('a raw part is read by what it plays', () => {
  const s = { slotOf: { raw: 'grain' } }, job = (o) => jobOf(s, { ...base, layer: 'raw', kind: 'raw', sound: null, ...o }, .25);
  assert.equal(job({ sound: 'gm_taiko_drum', note: 35 }), 'kick'); assert.equal(job({ sound: 'bassdrum1' }), 'kick'); assert.equal(job({ sound: 'gong' }), 'ring'); assert.equal(job({ sound: 'gm_contrabass', note: 35, dur: 1 }), 'bass');
  assert.equal(job({ sound: 'ly_05', dur: 4 }), 'voice'); assert.equal(job({ sound: 'gm_string_ensemble_1', note: 71, dur: 1 }), 'pad'); assert.equal(job({ sound: 'gm_french_horn', note: 66, dur: .1 }), 'line'); assert.equal(job({ sound: 'snare_modern', dur: .1 }), 'snare');
});

test('a pattern with no song behind it still has a film, quiet and loud', () => {
  const p = createPerformance(caldera, fallbackScore(.5)); for (let t = 0; t < 20; t += .1) p.advance(t, t * .5); assert.ok(!bad(viewOf(p.state))); assert.ok(p.state.plan.shots.length > 40);
});

test('a close-up is of a stone that stands and a fire that burns', () => {
  const L = landOf(3), fires = firesOf(L);
  for (const stones of [8, 11, 13]) for (const n of [1, 4, 14]) for (let k = 0; k < 1; k += .04) for (const name of ['stone', 'flame']) {
    const { at } = cameraOf(L, { name, at: 0, until: 1, sec: 4, k: [k, .3, .3, .3], s: 1, stones, fires: n }, .5), near = (o) => Math.hypot(o.x - at[0], o.z - at[2]) < .01;
    assert.ok(name === 'stone' ? L.stones.some((o, i) => stands(i, stones) && near(o)) : fires.slice(0, lit(n)).some(near), `${name} ${k} of ${stones} stones, ${n} fires`);
  }
});

test('no shot is a flash, whatever the seed, with a riser in the song', async () => {
  const g = await ready, score = scoreOf(g);
  for (let seed = 1; seed <= 300; seed++) for (const s of planOf({ ...score, seed }).shots) assert.ok(s.sec > .25, `seed ${seed}: ${s.name} for ${s.sec} s at ${s.at}`);
});

test('an edit while playing cuts the film again and keeps what sounded', async () => {
  const g = await ready, score = scoreOf(g), p = createPerformance(caldera, score); p.push({ ...KICK, t: .05 }); for (let t = 0; t < 30; t += .1) p.advance(t, t * .5);
  const steps = p.state.steps, longer = { ...score, total: score.total + 8, sections: score.sections.map((s, i) => ({ ...s, at: s.at + (i ? 8 : 0), until: s.until + 8, bars: s.bars + (i ? 0 : 8) })) };
  p.setScore(longer); assert.deepEqual(p.state.plan, planOf(longer)); assert.equal(p.state.steps, steps); assert.ok(!bad(viewOf(p.state)));
  const at = p.state.plan.shots[p.state.shot]; assert.ok(at.at <= p.state.cyc && at.until > p.state.cyc);
});

test('a name is read by its whole parts: a spoken word is not a drum for having one in it', () => {
  const job = (sound, dur = 4) => jobOf({ slotOf: { raw: 'grain' } }, { ...base, layer: 'raw', kind: 'raw', sound, dur }, .25);
  for (const n of ['hperception', 'custom_vox', 'v_grim', 'bellow']) assert.equal(job(n), 'voice', n);
  for (const n of ['timpani2', 'conga', 'bern_congahi', 'bassdrum1', 'gm_melodic_tom', 'EmuDrumulator_bd']) assert.equal(job(n), 'kick', n);
  assert.equal(job('EmuDrumulator_hh', .1), 'hat'); assert.equal(job('snare_rim'), 'snare'); assert.equal(job('fingercymbal'), 'ring'); assert.equal(job('sus_cymbal2'), 'ring');
});
