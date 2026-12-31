// web/visual/wonderland.mjs: rooms inside rooms. What Node can hold it to: the journey (a function of the score alone,
// whole, faster where the song is loud, another one for another seed), a camera that goes through every gate without a
// jump and through nothing on the way, rooms that are finite and built the same twice, what each kind of sound does, a
// view that only reads the state, and the flat picture where there is no WebGL. How it looks is judged from renders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import { base, KICK, ctxStub, run, forbid } from './_visual.mjs';
import world, { viewOf, cameraOf, through } from '../web/visual/wonderland.mjs';
import { planOf, stayAt, rollAt, walk, vec, KINDS } from '../web/visual/wonderland/journey.mjs';
import { roomOf, RECORD } from '../web/visual/wonderland/rooms.mjs';
import { meshes } from '../web/visual/wonderland/meshes.mjs';
import { createPerformance, clockOf, fallbackScore, STEP } from '../web/visual/host.mjs';
import { composeVisual, onsetsOf } from '../lib/visual.mjs';

const quiet = { pad: { space: .8 }, melody: { density: .2, notes: '0 ~ 2 ~' } }, loud = { drums: { density: .9 }, bass: { density: .8 }, melody: { density: .8, notes: '0 2 4 7' } };
const song = (g, seed = 3) => g.song({ cps: .5, key: 'C:minor', seed, visual: { world: 'wonderland', composition: 'single' } }, [
  g.section('intro', 16, { role: 'establish', ...quiet }), g.section('verse', 16, { role: 'develop', drums: { density: .4 }, bass: { density: .5 }, fx: { riser: 2 } }),
  g.section('chorus', 16, { role: 'climax', ...loud }), g.section('break', 16, { role: 'release', ...quiet }), g.section('chorus2', 16, { role: 'climax', ...loud }),
]).strudel;
const scoreOf = (g, seed) => { const ir = song(g, seed); return composeVisual(ir, { onsets: onsetsOf(ir, 2) }); };
const bad = (v) => (typeof v === 'number' ? !Number.isFinite(v) : v && typeof v === 'object' ? (ArrayBuffer.isView(v) ? v.some((x) => !Number.isFinite(x)) : Object.entries(v).some(([k, x]) => k !== 'room' && bad(x))) : false); // a room is not a frame's own
const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])), STAY = { kind: 'hall', seed: 4242, visit: 0, at: 0, until: 8, sec: 16, i: 0, gate: 'door', loud: .5, dread: .4, strange: .6, hour: 44, law: .3, inv: false, drop: false };

test('the journey: whole, the same every time, faster where the song is loud, and another for another seed', async () => {
  const g = await ready, score = scoreOf(g), p = planOf(score); assert.equal(score.world, 'wonderland'); assert.deepEqual(planOf(score), p);
  assert.ok([4, 5, 6].some((n) => JSON.stringify(planOf({ ...score, seed: n }).stays.map((s) => s.kind)) !== JSON.stringify(p.stays.map((s) => s.kind))));
  assert.equal(p.stays[0].at, 0); assert.ok(Math.abs(p.stays.at(-1).until - p.total) < 1e-9);
  p.stays.forEach((s, i) => { assert.ok(KINDS.includes(s.kind)); assert.ok(s.sec >= 6, `${s.kind} for ${s.sec} s`); if (i) { assert.equal(s.at, p.stays[i - 1].until); assert.notEqual(s.kind, p.stays[i - 1].kind, 'a gate opens on somewhere else'); } });
  for (const s of score.sections) assert.ok(p.stays.some((x) => Math.abs(x.at - s.at) < 1e-9), 'a new section is gone into');
  for (let n = 1; n < 40; n++) assert.ok(planOf({ ...score, seed: n }).stays.some((s) => s.kind === 'board'), `no chessboard for seed ${n}`);
  for (let n = 1; n < 40; n++) { const p = planOf({ ...score, seed: n }); assert.ok(p.stays.some((s) => s.kind === 'board' && s.at / p.cps < 60), `no chessboard in the first minute for seed ${n}`); } // one that comes in the fourth minute is one nobody saw
  const mean = (i) => { const l = p.stays.filter((s) => s.i === i); return l.reduce((a, s) => a + s.sec, 0) / l.length; }; assert.ok(mean(0) > 1.3 * mean(2), `quiet ${mean(0)}, loud ${mean(2)}`);
  const open = (i) => p.stays.find((s) => s.i === i); assert.equal(open(2).kind, open(4).kind, 'the same parts, the same room'); assert.equal(open(2).seed, open(4).seed); assert.notEqual(open(2).visit, open(4).visit, 'and it has changed'); assert.ok(p.stays.at(-1).strange > p.stays[0].strange + .3, 'stranger as it goes');
});

test('every gate of every room is gone through without a jump, whatever is on the other side', () => {
  for (const [i, kind] of KINDS.entries()) for (const gate of ['door', 'mirror', 'keyhole', 'cup', 'hole', 'card', 'clock', 'frame']) {
    const next = { ...STAY, kind: KINDS[(i + 3) % KINDS.length], at: 8, until: 16, seed: 77 + i, strange: .7 }, s = world.init(fallbackScore(.5), () => .3); s.plan = { total: 16, cps: .5, stays: [{ ...STAY, kind, gate }, next], turns: [{ at: -1, to: .4, dur: 1 }] }; Object.assign(s, { t: 7, lean: .4, sway: .3 });
    const a = cameraOf(s, 0, 8 - 1e-7), b = cameraOf(s, 1, 8), c = through(a, a.room.gate, b.room), what = `${kind} by a ${gate} to ${next.kind}`; for (const k of ['eye', 'fwd', 'up', 'right']) assert.ok(dist(c[k], b[k]) < 0.02, `${what}: ${k} ${c[k]} ${b[k]}`); assert.ok(Math.abs(c.size - b.size) < 1e-6, what);
    const v = (i, x, y) => dist(cameraOf(s, i, x).eye, cameraOf(s, i, y).eye), k = b.room.enter.h / a.room.gate.h, va = v(0, 8 - .002, 8 - .001) * k, vb = v(1, 8.001, 8.002); assert.ok(Math.abs(va - vb) < 0.12 * vb, `${what}: ${va} a step into it, ${vb} out of it`);
  }
});

test('rooms: finite, the same twice, not two alike for two seeds, and nothing solid stands in the way', () => {
  const M = meshes(); for (const m of Object.values(M)) assert.ok(!bad([m.V, m.N, m.U]));
  for (const kind of KINDS) for (const [seed, strange] of [[11, .1], [4242, .9]]) { const st = { ...STAY, kind, seed, strange, visit: 1 }, r = roomOf(st), all = Object.entries(r.still); assert.ok(!bad([all.map(([, l]) => l.a), r.lamps, r.light, r.gate.p])); assert.ok(all.reduce((n, [, l]) => n + l.s.length, 0) > 60, `${kind} is furnished`);
    for (const [k, l] of all) { assert.ok(M[k], k); assert.equal(l.a.length, l.s.length * RECORD); assert.ok(l.s.every((x, i) => !i || x >= l.s[i - 1])); } assert.ok(r.path.len > 15 && r.path.S.every((o, i) => !i || o.s >= r.path.S[i - 1].s));
    for (const [k, l] of all) for (let i = 0; i < l.s.length; i++) { const o = l.a.subarray(i * RECORD), act = o[20]; if (act !== 10) continue; const w = Math.max(Math.hypot(o[0], o[1], o[2]), Math.hypot(o[4], o[5], o[6]), Math.hypot(o[8], o[9], o[10])); assert.ok(r.path.near([o[12], o[13], o[14]]) > .3 * Math.min(1, w), `a ${k} hangs in the way of the ${kind}`); } }
  const a = roomOf({ ...STAY, seed: 1 }), b = roomOf({ ...STAY, seed: 2 }); assert.notDeepEqual(a.path.S.at(-1).p, b.path.S.at(-1).p); for (let i = 0; i < 8; i++) roomOf({ ...STAY, seed: 90 + i }); const again = roomOf({ ...STAY, seed: 1 }); assert.notEqual(again, a, 'it had been let go'); assert.deepEqual(again.still, a.still);
});

test('a run is plain data, the same twice, and viewOf only reads it and is finite', async () => {
  const g = await ready, undo = [forbid(Math, 'random'), forbid(Date, 'now')];
  try {
    const ir = song(g), a = run(world, ir, 30), b = run(world, ir, 30); assert.equal(JSON.stringify(a.state), JSON.stringify(b.state)); assert.deepEqual(JSON.parse(JSON.stringify(a.state)), a.state);
    const score = scoreOf(g), p = createPerformance(world, score), voice = { ...base, layer: 'raw', kind: 'raw', sound: 'ly_01', dur: 2 }; let n = 0, gates = 0;
    for (let t = 0; t < 158; t += 1 / 20) { if (n % 5 === 0) p.push({ ...[KICK, { ...KICK, voice: 'sd', role: 'impact' }, { ...base, layer: 'melody', kind: 'melody', note: 72 }, { ...base, layer: 'bass', kind: 'bass', note: 36 }, { ...base, layer: 'pad', kind: 'pad', note: 60 }, n % 300 === 25 ? voice : KICK][(n / 5) % 6], t }); p.advance(t, t * .5);
      if (n++ % 23 === 0) { const was = JSON.stringify(p.state), v = viewOf(p.state); assert.equal(JSON.stringify(p.state), was, 'only read'); assert.ok(!bad(v), `a number went bad at ${t}`); assert.ok(v.main.u.uLn <= 10); if (v.gate) gates++; } }
    assert.ok(gates > 20, 'the next room is seen before it is reached'); const ctx = ctxStub(); a.draw(ctx, 640, 360); assert.ok(ctx.calls.fillRect > 5, 'the flat picture');
  } finally { undo.forEach((f) => f()); }
});

test('a seek and a play are in the same place, the same way up', async () => {
  const g = await ready, score = scoreOf(g), p = createPerformance(world, score), q = createPerformance(world, score); for (let t = 0; t <= 80; t += .1) p.advance(t, t * .5); q.advance(0, 39.9); q.advance(.2, 40); assert.equal(q.state.at, p.state.at);
  const [a, b] = [p.state, q.state].map((s) => cameraOf({ ...s, t: 0, lean: 0, sway: 0, rise: 0, drop: 0, odd: 0 }, s.at, 40)); assert.ok(dist(a.eye, b.eye) < 1e-6 && dist(a.up, b.up) < 1e-6);
});

test('the laws: what each sound changes', async () => {
  const g = await ready, score = scoreOf(g), fresh = () => createPerformance(world, score).state, step = (s, ev, n = 1, c = 4) => { for (let i = 0; i < n; i++) world.step(s, STEP, i ? [] : ev, clockOf(score, c)); return s; };
  let s = step(fresh(), [KICK]); assert.equal(s.kicks.length, 1); step(s, [], 12); assert.ok(Math.abs(s.sway) > .2, 'a kick swings us'); const side = Math.sign(s.swayTo); step(s, [KICK]); assert.equal(Math.sign(s.swayTo), -side, 'and the next one back'); for (let i = 0; i < 9; i++) step(s, [KICK], 9); assert.equal(s.kicks.length, 4);
  s = step(fresh(), [{ ...KICK, voice: 'sd', role: 'impact' }], 40); assert.ok(s.flipE[0] > .98 && s.flipE[1] === 0 && s.swapE > .98, 'a snare turns one set of things over'); step(s, [{ ...KICK, voice: 'sd', role: 'impact' }], 40); assert.ok(s.flipE[1] > .98);
  s = step(fresh(), [{ ...KICK, voice: 'hh', role: 'grain' }], 30); assert.ok(s.tickE > .98); s = step(fresh(), [{ ...base, layer: 'bass', kind: 'bass', note: 36 }], 12); assert.ok(s.low > .5 && viewOf(s).laws.uWarp[2] > .04, 'the bass is the building');
  s = step(fresh(), [{ ...base, layer: 'melody', kind: 'melody', note: 74 }], 8); assert.ok(s.noteE[2] > .5 && s.noteE[3] === 0, 'a note lights its own'); s = step(fresh(), [{ ...base, layer: 'raw', kind: 'raw', sound: 'ly_01', dur: 2 }], 60); assert.ok(s.hush > .7 && s.grin.k > .5, 'a voice, and the grin'); s = step(fresh(), [KICK], 400); assert.ok(s.still > .8 && s.grin, 'silence, and we are not alone');
});

test('gravity turns in a loud song on its phrases, not in a quiet one, and comes to rest', async () => {
  const g = await ready, score = scoreOf(g); let n = 0; for (let seed = 1; seed < 40; seed++) { const p = planOf({ ...score, seed }); n += p.turns.length - 1; for (const t of p.turns.slice(1)) { const s = p.stays[stayAt(p, t.at)]; if (s.loud < .55) assert.ok(Math.abs(Math.sin(t.to / 2)) < 1e-6, 'upright again in a quiet room'); } for (let c = 0; c < p.total; c += .05) assert.ok(Math.abs(rollAt(p, c + .05) - rollAt(p, c)) / (.05 / p.cps) < .56, 'never faster than 32 degrees a second'); } assert.ok(n > 20, `${n} turns`);
  assert.equal(planOf({ ...score, sections: score.sections.map((s) => ({ ...s, energy: .2, role: 'develop' })) }).turns.length, 1);
});

test('up is never somewhere else all at once: not on the stairs, not over the edge of a hole', async () => {
  const g = await ready, score = scoreOf(g), { dot, cross, unit, sub } = vec, dt = .1; for (let seed = 1; seed < 9; seed++) { const p = planOf({ ...score, seed }); p.stays.forEach((st, i) => { const room = roomOf(st, seed); let a = null; for (let t = dt; t < st.sec - dt; t += dt) {
    const b = walk(room, st, p.stays[i - 1], p.stays[i + 1], st.at + t * p.cps); if (a) { const u = unit(sub(a.up, b.fwd.map((x) => x * dot(a.up, b.fwd)))), roll = Math.abs(Math.atan2(dot(cross(u, b.up), b.fwd), dot(u, b.up))) * 180 / Math.PI / dt; assert.ok(roll < 120, `${st.kind} by the ${st.gate}: ${roll.toFixed(0)} degrees a second`); } a = b; } }); }
});

test('a pattern with no song behind it still has a journey; an edit while playing keeps what sounded', async () => {
  const p = createPerformance(world, fallbackScore(.5)); for (let t = 0; t < 20; t += .1) p.advance(t, t * .5); assert.ok(!bad(viewOf(p.state))); assert.ok(p.state.plan.stays.length > 20);
  const g = await ready, score = scoreOf(g), q = createPerformance(world, score); q.push({ ...KICK, t: .05 }); for (let t = 0; t < 30; t += .1) q.advance(t, t * .5); const k = q.state.kicks.length, longer = { ...score, total: score.total + 8, sections: score.sections.map((s, i) => ({ ...s, at: s.at + (i ? 8 : 0), until: s.until + 8, bars: s.bars + (i ? 0 : 8) })) };
  q.setScore(longer); assert.deepEqual(q.state.plan, planOf(longer)); assert.equal(q.state.kicks.length, k); assert.ok(!bad(viewOf(q.state)));
});
