// web/visual/monolith.mjs: on the same interface as the other worlds (deterministic, no randomness or clock of its
// own, draws without WebGL), and its promises: the sections told as one story, a plan that is the score's alone, a
// montage that changes the world and never the slab's place in the frame, and creatures whose behaviour is a
// function of the song's position. The picture itself is WebGL and is judged from renders (npm run world).
// (A draw on a fresh state before any step is test/visual-director.test.mjs's, over every world.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import monolith, { actsOf, modeOf, planOf, countIn, frameOf, CAMS } from '../web/visual/monolith.mjs';
import { SCENES } from '../web/visual/monolith/glsl.mjs';
import { posesOf, APES, JOINTS } from '../web/visual/monolith/apes.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { createPerformance, clockOf } from '../web/visual/host.mjs';
import { ctxStub, run, forbid, streamOf } from './_visual.mjs';

const ROLES = ['establish', 'develop', 'develop', 'release', 'develop', 'develop', 'climax', 'release'];
const song = (g) => g.song({ cps: .5, key: 'C:minor', seed: 3, visual: { world: 'monolith', composition: 'single' } }, ROLES.map((role, i) =>
  g.section(`s${i}`, 4, { role, drums: { density: i > 4 ? .9 : .2 }, bass: {}, melody: { notes: '0 2 4 7' } }))).strudel;

test('monolith runs a song deterministically with no randomness or clock of its own, and draws without WebGL', async () => {
  const g = await ready;
  const undo = [forbid(Math, 'random'), forbid(Date, 'now'), forbid(performance, 'now')];
  try {
    assert.equal(composeVisual(song(g)).world, 'monolith');
    const p = run(monolith, song(g), 40), ctx = ctxStub();
    p.draw(ctx, 320, 180);
    assert.ok(ctx.calls.fillRect >= 2 && ctx.calls.createLinearGradient === 1, 'a sky, a ground and a slab in flat paint, not a blank frame');
    assert.equal(JSON.stringify(p.state), JSON.stringify(run(monolith, song(g), 40).state));
  } finally { for (const u of undo) u(); }
});

test('the sections are acts of a film about the slab, with the climax as the passage and no act for a machine', async () => {
  const g = await ready, score = composeVisual(song(g));
  const acts = actsOf(score.sections), first = acts.indexOf('passage');
  assert.deepEqual([acts[0], acts[1], acts[6], acts[7]], ['nature', 'discovery', 'passage', 'stillness']);
  assert.equal(acts[first - 1], 'gateway', 'the gate is the section before the passage begins');
  assert.ok(acts.slice(first, 7).every((a) => a === 'passage') && acts.slice(2, first - 1).every((a) => a === 'worlds'), `${acts}`);
  assert.deepEqual(actsOf([{ energy: .2 }, { energy: .3 }, { energy: .4 }, { energy: .5 }, { energy: .95, role: null }, { energy: 1, role: 'climax' }, { energy: .2 }]).slice(3), ['gateway', 'passage', 'passage', 'stillness'], 'the passage is the whole loud run, from its first bar');
  assert.deepEqual(actsOf([{ role: 'develop', energy: 1 }]), ['worlds'], 'one section: the worlds');
  assert.ok(actsOf([{ energy: .2 }, { energy: .5 }, { energy: 1 }, { energy: .3 }]).includes('worlds'), 'a short song still visits them');
});

test('every scene and camera the plan names is built', async () => {
  const g = await ready, s = run(monolith, song(g), 1).state;
  for (const sec of s.plan) for (const shot of sec.shots) {
    assert.ok(shot.montage || SCENES[shot.scene], `${sec.act}: scene ${shot.scene}`);
    assert.ok(sec.shots[0].at === 0 && shot.bars > 0);
  }
  const ir = song(g), p = createPerformance(monolith, composeVisual(ir), { w: 16, h: 9 }), seen = new Set(); // the whole song, a frame every half second
  for (const e of streamOf(ir)) p.push(e);
  for (let t = 0; t < 64; t += .5) { p.advance(t, t * ir.meta.cps); const f = frameOf(p.state); seen.add(f.scene); assert.ok(SCENES[f.scene], f.scene); assert.ok(f.uniforms.uRo.every(Number.isFinite) && f.uniforms.uP.every(Number.isFinite), `${f.scene} at ${t}`); }
  assert.ok(seen.size >= 9, `a film of many places: ${[...seen]}`);
});

test('the plan is the score\'s: a play from the middle lays out the same film', async () => {
  const g = await ready, ir = song(g), full = run(monolith, ir, 30).state;
  const cold = monolith.init(composeVisual(ir), (await import('../lib/random.mjs')).prng(composeVisual(ir).seed ?? 1), { w: 16, h: 9 });
  assert.equal(JSON.stringify(cold.plan), JSON.stringify(full.plan));
});

test('a montage cut changes the world and leaves the slab exactly where it was in the frame', () => {
  const shot = { at: 0, bars: 8, montage: true, cam: 'approach', k: { sx: 1, a0: 1, r: .5 }, mono: true, seed: 5 };
  const s = { t: 20, sec: 0, local: 1.4, plan: [{ act: 'worlds', mode: 'montage', bars: 8, kicks: [], snares: [], inserts: [], shots: [shot] }], kick: 0, snare: 0, hat: 0, bass: 0, seedN: 1 };
  const seen = new Set();
  let ref = null;
  for (let cuts = 0; cuts < 8; cuts++) { // more and more kicks predicted before this moment: more cuts, the same camera
    const f = frameOf({ ...s, plan: [{ ...s.plan[0], kicks: Array.from({ length: cuts }, (_, i) => (i + 1) * .1) }] }), k = f.uniforms.uMono[3], rel = [...f.uniforms.uRo, ...f.uniforms.uTa].map((x) => +(x / k).toFixed(9));
    seen.add(f.scene); ref ??= rel;
    assert.deepEqual(rel, ref, `${f.scene}: the camera in slab lengths`);
    assert.equal(f.uniforms.uFov, CAMS.approach(.175, shot.k).mm / 12);
  }
  assert.equal(seen.size, 8, 'eight cuts, eight worlds');
});

test('cuts come from the score, not from what happened to sound: a seek sees the frame a play would', async () => {
  const g = await ready, ir = song(g), score = composeVisual(ir);
  const played = run(monolith, ir, 44).state, cold = monolith.init(score, (await import('../lib/random.mjs')).prng(score.seed ?? 1), { w: 16, h: 9 });
  monolith.step(cold, 1 / 60, [], clockOf(score, played.t * score.cps)); // dropped at the same moment with no event ever delivered
  const a = frameOf(played), b = frameOf(cold);
  assert.equal(a.scene, b.scene); assert.equal(a.cut, b.cut); assert.deepEqual(a.uniforms.uRo, b.uniforms.uRo);
  assert.equal(countIn([0, .5, 1.5], 0, 2), 3); assert.equal(countIn([0, .5, 1.5], 1, 5), 6); assert.equal(countIn([], 0, 9), 0);
});

test('the sensor and the station are motifs: brief cuts, the sensor never before the slab is touched', async () => {
  const g = await ready, long = g.song({ cps: .5, key: 'C:minor', seed: 3 }, ROLES.map((role, i) => g.section(`s${i}`, 16, { role, drums: { density: i > 4 ? .9 : .2 }, bass: {} }))).strudel;
  const score = composeVisual(long), plan = planOf(score, 12345), bar = 1 / score.cps;
  const cuts = plan.flatMap((sec, i) => sec.inserts.map((x) => ({ ...x, i })));
  const eyes = cuts.filter((x) => x.scene === 'eye'), touch = plan.findIndex((x) => x.act === 'discovery');
  assert.ok(eyes.length >= 2 && eyes.every((x) => x.i >= touch), 'seen, and never earlier');
  assert.ok(eyes[0].i === touch && eyes[0].at > plan[touch].bars - 2, 'first at the moment after the touch');
  assert.ok(eyes.every((x) => x.bars * bar <= 3.5 && x.bars * bar >= .2), 'a quarter of a second to a few seconds each');
  assert.ok(!plan.some((x) => x.shots.some((y) => y.scene === 'eye' || y.scene === 'station')), 'neither has a shot of its own');
  const total = plan.reduce((t, x) => t + x.bars, 0), slab = plan.reduce((t, x) => t + x.shots.filter((y) => y.montage || ['desert', 'moon', 'ice', 'lava', 'ocean', 'grass', 'giant', 'space'].includes(y.scene)).reduce((n, y) => n + y.bars, 0), 0);
  assert.ok(slab / total > .4, `the slab on its worlds is the bulk of the film: ${slab / total}`);
  assert.equal(modeOf('worlds', .1, null), 'contemplative'); assert.equal(modeOf('worlds', .4, null), 'mechanical'); assert.equal(modeOf('worlds', .8, null), 'montage');
});

test('the creatures: one pose per song position, finite, and the first one\'s hand ends on the slab', () => {
  const a = posesOf(7, .5, 12), b = posesOf(7, .5, 12);
  assert.equal(a.length, APES * JOINTS * 4);
  assert.deepEqual([...a], [...b]);
  assert.ok([...a].every(Number.isFinite));
  const end = posesOf(7, 1, 30), hand = [end[7 * 4], end[7 * 4 + 1], end[7 * 4 + 2]]; // ape 0, right hand
  assert.ok(Math.abs(hand[2] - .56) < .02 && Math.abs(hand[0]) <= 1.6 && hand[1] > 1.5, `on the face: ${hand}`);
  const start = posesOf(7, 0, 0);
  assert.ok(Math.hypot(start[0], start[2]) > 40, 'and they begin far off');
});

test('the light is fixed in the world through a shot: an orbit moves the lens, never the sun', () => {
  const shot = { at: 0, bars: 8, montage: false, scene: 'desert', cam: 'orbit', k: { sx: 1, a0: 1, r: .5 }, mono: true, seed: 5 };
  const s = { t: 20, sec: 0, local: 1, plan: [{ act: 'discovery', mode: 'observational', bars: 8, kicks: [], snares: [], inserts: [], shots: [shot] }], kick: 0, snare: 0, hat: 0, bass: 0, seedN: 1 };
  const a = frameOf(s), b = frameOf({ ...s, local: 7 });
  assert.notDeepEqual(a.uniforms.uRo, b.uniforms.uRo, 'the camera has gone round');
  assert.deepEqual(a.uniforms.uSun, b.uniforms.uSun, 'and the shadows have not');
});
