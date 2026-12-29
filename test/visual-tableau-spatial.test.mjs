// web/visual/tableau-spatial.mjs: tableau's own state behind a 3D picture. What Node can hold it to: the shared step, a
// view that is a pure and finite reading of the state, hands and feet that go where they are sent, everything a shot
// needs being on the sculptor's list, and the flat picture where there is no WebGL. The look is judged from renders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import flat from '../web/visual/tableau.mjs';
import spatial, { viewOf, itemsOf } from '../web/visual/tableau-spatial.mjs';
import { wearOf, personOfIdentity, BUILDS } from '../web/visual/tableau-spatial/cast.mjs';
import { personOf, partsOf, rigOf, poseOf, restOf, BONES, CUTS, HATS, HAIRS, PROPS } from '../web/visual/limner-spatial.mjs';
import { ARCHETYPE_NAMES } from '../web/visual/limner.mjs';
import { moodAt, mouths, sing } from '../web/visual/tableau-spatial/acting.mjs';
import { createPerformance } from '../web/visual/host.mjs';
import { composeVisual, onsetsOf } from '../lib/visual.mjs';

const song = (g, seed = 3) => g.song({ cps: .5, key: 'C:minor', seed, visual: 'tableau-spatial' }, [
  g.section('intro', 8, { role: 'establish', pad: { space: .8 }, drums: { density: .3 }, fx: { riser: 1 } }),
  g.section('drop', 16, { role: 'climax', dropout: 1, drums: { density: .8 }, bass: { density: .8 }, melody: { density: .7, notes: '0 2 4 7' } }),
  g.section('out', 8, { role: 'release', pad: { space: .8 } }),
]).strudel;
const scoreOf = (g, seed) => { const ir = song(g, seed); return composeVisual(ir, onsetsOf(ir, 2)); };
const base = { dur: .5, gain: 1, velocity: 1, pan: .5, cutoff: null, room: 0, note: null, voice: null, role: null };
const HITS = [{ ...base, layer: 'drums', kind: 'drums', voice: 'bd', role: 'pulse' }, { ...base, layer: 'drums', kind: 'drums', voice: 'sd', role: 'impact' }, { ...base, layer: 'drums', kind: 'drums', voice: 'hh', role: 'grain' }, { ...base, layer: 'bass', kind: 'bass', note: 36 }, { ...base, layer: 'melody', kind: 'melody', note: 67.12 }];
const play = (world, score, seconds, seen = () => {}) => {
  const p = createPerformance(world, score); let n = 0;
  for (let t = 0; t <= seconds; t += 1 / 15) { if (t * 4 >= n) { p.push({ ...HITS[n % HITS.length], t, cycle: t * score.cps }); n++; } p.advance(t, t * score.cps); seen(p.state); }
  return p;
};
const bad = (v) => (typeof v === 'number' ? !Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).some(bad) : false);
const ctxStub = () => { const calls = {}, grad = { addColorStop() {} }; return new Proxy({}, { get: (o, k) => (k === 'calls' ? calls : (...a) => { calls[k] = (calls[k] ?? 0) + 1; return String(k).startsWith('create') ? grad : undefined; }), set: () => true }); };

test('the state is the flat world\'s own, a theme aside; without WebGL its picture is drawn', async () => {
  const g = await ready, score = scoreOf(g); assert.equal(score.world, 'tableau-spatial');
  const a = play(spatial, score, 20), f = play(flat, score, 20); for (const k of Object.keys(f.state)) assert.deepEqual(a.state[k], f.state[k], k); assert.deepEqual(JSON.parse(JSON.stringify(a.state)), a.state, 'plain data');
  const themed = createPerformance(spatial, { ...score, theme: 'orcs' }).state; assert.equal(themed.theme, null); assert.deepEqual(themed.cast.map((c) => c.name).sort(), [...ARCHETYPE_NAMES].sort(), 'its own twenty-four, whatever the song\'s theme');
  const ctx = ctxStub(); a.draw(ctx, 640, 360); assert.ok(ctx.calls.fill > 5);
});

test('viewOf reads the state, changes nothing, is finite, and shows nobody the sculptor was not asked for', async () => {
  const g = await ready, sets = new Set();
  for (const seed of [3, 8]) { const score = scoreOf(g, seed); let n = 0; play(spatial, score, 63, (s) => {
    if (n++ % 9) return; const was = JSON.stringify(s), v = viewOf(s); assert.equal(JSON.stringify(s), was, 'only read'); if (!v) return; sets.add(v.set);
    assert.ok(!bad({ ...v, people: v.people.map(({ idn, look, rig, ...p }) => p) }), `a number went bad at ${s.t}`); assert.ok(v.cam.eye[2] > 60 && v.cam.fov > 0.05 && v.cam.fov < 1.6);
    const keys = new Set(itemsOf(s).map((i) => i.key)); for (const p of v.people) { assert.ok(keys.has('head:' + p.idn.name)); assert.ok(keys.has(`body:${p.look.build}:${p.look.cut}`)); if (p.look.hat) assert.ok(keys.has(`hat:${p.idn.name}:${p.look.hat}`)); if (p.hold) assert.ok(keys.has(`prop:${p.look.build}:${p.hold}`)); }
  }); }
  assert.ok(sets.size >= 2, [...sets].join());
});

test('every one of the cast has settings the sculptor knows', async () => {
  const g = await ready, s = createPerformance(spatial, scoreOf(g)).state; assert.equal(s.cast.length, 24); assert.equal(BONES[4], 'head', 'the world reads the head by its place');
  for (const idn of s.cast) { const p = personOf(personOfIdentity(idn)); assert.ok(HAIRS.includes(p.hair.style), idn.name); assert.ok(!bad(rigOf(p))); assert.ok(partsOf(p, 'head').parts.length > 10); const w = wearOf(idn, { costume: idn.home.costume, variant: 0, makeup: [], marks: [], props: [] }); assert.ok(CUTS.includes(w.cut) && BUILDS[w.build] && (!w.hat || HATS.includes(w.hat))); }
  assert.throws(() => personOf({ hair: { styel: 'bob' } })); for (const style of PROPS.slice(1)) assert.ok(partsOf(personOf({ prop: { style } }), 'prop').parts.length);
});

test('a hand sent somewhere it can reach gets there', () => {
  const p = personOf({}), rig = rigOf(p), at = [22, rig.shoulderY - 20, 32], m = poseOf(rig, restOf(p, { reach: [null, { at }] })), k = 16 * BONES.indexOf('handR'), w = rig.wrist(1);
  const got = [0, 1, 2].map((r) => m[k + r] * w[0] + m[k + 4 + r] * w[1] + m[k + 8 + r] * w[2] + m[k + 12 + r]); assert.ok(Math.hypot(...got.map((v, i) => v - at[i])) < 1.5, got.join());
});

test('a note opens the mouth and lets it close; the lead sings alone until the song is up', () => {
  const s = { t: 0, energy: 0.3, slotOf: { hook: 'line', kit: 'impulse' }, ...mouths() }, step = (ev = []) => { s.t += 1 / 60; sing(s, 1 / 60, ev); }, note = (n) => ({ ...base, layer: 'hook', kind: 'melody', note: n, dur: .3 });
  for (const n of [60, 63, 67]) { let top = 0; step([note(n)]); for (let i = 0; i < 16; i++) { step(); top = Math.max(top, s.sing[0].o); } assert.ok(top > 0.2, `note ${n} opened it ${top}`); for (let i = 0; i < 40; i++) step(); assert.ok(s.sing[0].o < 0.03, 'and it closed'); }
  assert.equal(s.sing[1].o, 0); s.energy = 0.9; step([note(60)]); for (let i = 0; i < 6; i++) step(); assert.ok(s.sing[1].o > 0.2, 'then everyone');
  step([{ ...base, layer: 'kit', kind: 'drums', voice: 'sd', role: 'impact' }]); assert.ok(s.hit > 0.9);
});

test('a face changes its mind every two bars, and not by a hair', () => {
  for (const loud of [true, false]) for (let id = 0; id < 24; id++) for (let bar = 2; bar < 10; bar++) { const a = moodAt(id, bar * 2 + 1.9, loud), b = moodAt(id, bar * 2 + 3.9, loud), far = Math.abs(a.smile - b.smile) + Math.abs(a.tilt - b.tilt) + Math.abs(a.eyes - b.eyes) + Math.abs(a.brow[0] - b.brow[0]) / 3; assert.ok(far > 0.18, `${id} at ${bar}: ${far}`); assert.ok(!bad(a)); }
});
