// web/visual/tableau-spatial.mjs: tableau's own state behind a 3D picture. What Node can hold it to: the shared step, a
// view that is a pure and finite reading of the state, hands and feet that go where they are sent, everything a shot
// needs being on the sculptor's list, and the flat picture where there is no WebGL. The look is judged from renders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ready } from './_scope.mjs';
import flat from '../web/visual/tableau.mjs';
import spatial, { viewOf, itemsOf, statueOf } from '../web/visual/tableau-spatial.mjs';
import { wearOf, personOfIdentity, BUILDS, SINGERS, WARDROBE, buildOf } from '../web/visual/tableau-spatial/cast.mjs';
import { personOf, partsOf, rigOf, poseOf, restOf, BONES, CUTS, HATS, HAIRS, PROPS } from '../web/visual/limner-spatial.mjs';
import { ARCHETYPE_NAMES } from '../web/visual/limner.mjs';
import { moodAt, mouths, sing, lipsAt } from '../web/visual/tableau-spatial/acting.mjs';
import { createPerformance } from '../web/visual/host.mjs';
import { composeVisual, onsetsOf, sungOf } from '../lib/visual.mjs';
import SUNG from '../lib/sung.json' with { type: 'json' };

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

test('the singers are as tall as they are', () => { for (const [n, cm] of [['yolandi', 156], ['ninja', 187]]) assert.ok(Math.abs(rigOf(personOf(SINGERS[n].person)).height - cm) < 1, n); });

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

test('a song that plays its singers\' voices is sung by them alone: each to their own voice, in clothes made for them, and with half the film left to everybody else', async () => {
  await ready; const { transpiler } = await import('@strudel/transpiler'), { evaluate } = await import('@strudel/core');
  for (const file of ['why-im-hot-desert-dub', 'why-im-hot-industrial-ebm']) {
    const { pattern } = await evaluate(fs.readFileSync(new URL(`../songs/${file}.strudel`, import.meta.url), 'utf8'), transpiler), ir = pattern.strudel, score = composeVisual(ir, { onsets: onsetsOf(ir, 2) }); assert.ok(score.sung.length > 10);
    const heard = { ninja: 0, yolandi: 0 }, seen = { ninja: 0, yolandi: 0 }, moved = { ninja: 0, yolandi: 0 }; let others = 0, theirs = 0, all = 0, run = 0; const company = new Set();
    const p = createPerformance(spatial, score); for (let t = 0; t < score.total / score.cps; t += 0.2) { p.advance(t, t * score.cps); const s = p.state, v = viewOf(s), lips = lipsAt(score.sung, score.cps, t * score.cps); if (!v) continue;
        if (!v.fx) for (const p of v.people) if (p.idn.name === 'yolandi') for (const o of v.people) if (o.idn.name === 'ninja' && Math.abs(o.q.x - p.q.x) < 60) assert.ok(p.q.z > o.q.z, `hidden behind him at ${t}`);
        if (v.people.length) { all++; if (v.people.some((q) => SINGERS[q.idn.name])) { theirs++; run += 0.2; assert.ok(run < 16, `${file}: only them for ${run} s at ${t}`); } else run = 0; for (const q of v.people) if (!SINGERS[q.idn.name]) company.add(q.idn.name); }
      for (const n of Object.keys(lips)) if (lips[n] > 0.5) { heard[n]++; if (v.people.some((q) => q.idn.name === n)) seen[n]++; }
      for (const q of v.people) if (SINGERS[q.idn.name]) { assert.equal(q.look.hat, null); assert.equal(q.look.build, q.idn.name); if (q.q.jaw > 0.1) moved[q.idn.name]++; } else { others++; assert.equal(q.q.jaw, 0, `${q.idn.name} sings at ${t}`); } }
    assert.deepEqual(p.state.cast.filter((c) => SINGERS[c.name]).length, 2); assert.ok(others > 50); assert.ok(theirs / all > 0.35 && theirs / all < 0.6, `${file}: theirs ${theirs / all}`); assert.ok(company.size >= 15, `${file}: ${company.size} others`);
    for (const n of ['ninja', 'yolandi']) { assert.ok(heard[n] > 20, `${file}: ${n} heard ${heard[n]}`); assert.ok(seen[n] / heard[n] > 0.35, `${file}: ${n} seen ${seen[n]} of ${heard[n]}`); assert.ok(moved[n] > 8, `${n} ${moved[n]}`); }
    const items = itemsOf(p.state), keys = new Set(items.map((i) => i.key)); for (const n of ['ninja', 'yolandi']) assert.ok(keys.has(`head:${n}`) && keys.has(`body:${n}:${Object.keys(WARDROBE[n])[0]}`)); assert.ok(!keys.has('body:yolandi:own'), 'she is never in plain clothes');
    const s = p.state, worn = (n) => s.plan.flat().filter((sh) => sh.ids.some((id) => s.cast[id].name === n)).map((sh) => sh.alts.map((a) => wearOf(s.cast[s.leads[s.singers.indexOf(n)]], a[sh.ids.findIndex((id) => s.cast[id].name === n)]).cut).slice(0, sh.fx === 'grid' ? 1 : undefined)), hers = worn('yolandi');
    for (const cuts of hers) assert.equal(new Set(cuts).size, 1, 'a snare does not change her clothes, a cut does'); hers.forEach(([c], i) => assert.ok(!i || c !== hers[i - 1][0], `${file}: ${c} in two of her shots running`)); assert.ok(new Set(hers.flat()).size >= Math.min(hers.length, Object.keys(WARDROBE.yolandi).length)); assert.deepEqual([...new Set(worn('ninja').flat())], ['own']);
    for (const it of items) if (it.key.startsWith('body:yolandi:')) assert.ok(partsOf(personOf(it.person), 'body').parts.length > 5 && it.person.outfit.sole === SINGERS.yolandi.person.outfit.sole, `${it.key}: on the same soles, or her head would float`);
  }
  const her = lipsAt([{ at: 0, clip: 'hotvoc_b1', begin: 0, end: 1, speed: 1 }], 0.5, 0.5), him = lipsAt([{ at: 0, clip: 'hotvoc_a2', begin: 0, end: 1, speed: 1 }], 0.5, 0.5); assert.deepEqual([Object.keys(her), Object.keys(him)], [['yolandi'], ['ninja']]);
});

const CLIP = 'hotvoc_b1', singing = (g, at = 0, layer = null) => { const v = layer ?? { raw: { pattern: g.s(CLIP).slow(2).late(at) } }; return g.song({ cps: 0.5, key: 'C:minor', seed: 3, visual: 'tableau-spatial', packs: ['why-im-hot-voice'] }, [g.section('a', 8, { drums: { density: .5 }, ...v }), g.section('b', 8, { role: 'climax', drums: { density: .8 }, melody: { notes: '0 2 4 7' } })]).strudel; }, scored = (ir) => composeVisual(ir, { onsets: onsetsOf(ir, 2) });

test('the lips keep to a voice at whatever speed it is played, and stop where it is cut off', async () => {
  const g = await ready, track = SUNG.packs['why-im-hot-voice'].clips[CLIP].length / SUNG.fps;
  const natural = sungOf(singing(g, 0, { raw: { pattern: g.s(CLIP).slow(4).speed(1 / track).unit('c') } }))[0]; assert.ok(Math.abs(natural.speed - 1) < 1e-9, `${natural.speed}`);
  const cut = sungOf(singing(g, 0, { raw: { pattern: g.s(CLIP).slow(4).clip(0.25) } })); assert.equal(cut[0].until, 1); assert.ok(Object.keys(lipsAt(cut.slice(0, 1), 0.5, 0.9)).length); assert.deepEqual(lipsAt(cut.slice(0, 1), 0.5, 1.1), {});
});

test('an edit while it plays reaches the singers, and one that moves nothing does not cut the film', async () => {
  const g = await ready, one = scored(singing(g)), two = scored(singing(g, 0.5)), p = createPerformance(spatial, one); for (let t = 0; t < 3; t += 0.1) p.advance(t, t / 2); const plan = p.state.plan, shot = p.state.shotIx;
  p.setScore(scored(singing(g))); assert.equal(p.state.plan, plan); assert.equal(p.state.shotIx, shot);
  p.setScore(two); assert.deepEqual(p.state.sung, two.sung); assert.deepEqual(p.state.plan, createPerformance(spatial, two).state.plan); p.advance(3.1, 1.55); assert.ok(viewOf(p.state)); assert.deepEqual(JSON.parse(JSON.stringify(p.state)), p.state);
});

test('a statue is one of the company in a robe of their own size, and it is on the sculptor\'s list', async () => {
  await ready; const { transpiler } = await import('@strudel/transpiler'), { evaluate } = await import('@strudel/core'), { pattern } = await evaluate(fs.readFileSync(new URL('../songs/why-im-hot-industrial-ebm.strudel', import.meta.url), 'utf8'), transpiler), score = scored(pattern.strudel); let n = 0;
  for (const sc of [score, { ...score, sung: undefined }]) { const s = createPerformance(spatial, sc).state, keys = new Set(itemsOf(s).map((i) => i.key)); for (const sh of s.plan.flat()) sh.sculptures.forEach((_, i) => { const st = statueOf(s, sh, i); n++; assert.ok(!SINGERS[st.idn.name]); assert.equal(st.look.cut, 'robe'); assert.equal(st.look.build, buildOf(st.idn)); assert.ok(keys.has(`body:${st.look.build}:robe`) && keys.has('head:' + st.idn.name)); }); }
  assert.ok(n > 3, `${n} statues`);
});
