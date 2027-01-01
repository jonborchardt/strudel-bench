// boxing-spatial: the film is the score's alone (a seek, a play and an export agree), a look changes nothing, everybody shown is
// on the sculptor's list, the camera stays in the building, and most of what is struck in the song is not a blow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import { run, ctxStub, forbid } from './_visual.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { createPerformance } from '../web/visual/host.mjs';
import { WORLDS } from '../web/visual/stage.mjs';
import world, { viewOf, itemsOf, hauntAt } from '../web/visual/boxing-spatial.mjs';
import { planOf, seatsOf, onAt, bloodOf } from '../web/visual/boxing-spatial/shots.mjs';
import { PLACES, NAMES, meshesOf, toRoom } from '../web/visual/boxing-spatial/places.mjs';
import { CAST, memberOf, strippedOf } from '../web/visual/boxing-spatial/cast.mjs';
import { POSES, fighter, strikeOf } from '../web/visual/boxing-spatial/acts.mjs';
import { armAt, hullOf, outOf } from '../web/visual/boxing-spatial/flesh.mjs';
import { bonesOf } from '../web/visual/troupe.mjs';
import { partsOf, poseOf, BONES } from '../web/visual/limner-spatial.mjs';

const song = (g, seed = 3) => g.song({ cps: 0.5, key: 'C:minor', seed }, [
  g.section('a', 8, { role: 'establish', pad: {} }),
  g.section('b', 16, { role: 'verse', drums: { density: 0.6 }, bass: { density: 0.4 }, melody: { density: 0.4 } }),
  g.section('c', 24, { role: 'climax', drums: { density: 0.9, aggression: 0.8 }, bass: { density: 0.8 }, melody: { density: 0.7 }, pad: {}, fx: { riser: 2 } }),
  g.section('d', 8, { role: 'release', pad: {} }),
]).strudel;
const finite = (v, at) => { if (typeof v === 'number') assert.ok(Number.isFinite(v), at); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) finite(x, `${at}.${k}`); };
const at = (score, t) => { const p = createPerformance(world, score, { w: 16, h: 9 }); p.advance(0, 0); p.advance(t, t * score.cps); return p.state; };

test('boxing-spatial: the same song the same state, plain data, read without being changed, and nobody shown who is not being cut', async () => {
  const g = await ready, ir = song(g), score = composeVisual(ir), back = [forbid(Math, 'random'), forbid(Date, 'now')];
  try {
    assert.equal(WORLDS['boxing-spatial'], world);
    const a = run(world, ir, 9).state; assert.deepEqual(a, run(world, ir, 9).state); assert.deepEqual(JSON.parse(JSON.stringify(a)), a);
    const listed = new Set(itemsOf(a).map((i) => i.key)); let met = 0;
    for (let t = 0.3; t < 111; t += 1.7) {
      const s = at(score, t), was = JSON.stringify(s), v = viewOf(s); assert.equal(JSON.stringify(s), was, 'a look changes nothing');
      finite({ cam: v.cam, print: v.print, focus: v.focus, haze: v.haze, lamps: v.lamps.map((l) => [l.a, l.b, l.color]) }, `at ${t.toFixed(1)}`);
      for (const p of v.people) { met++; finite(p.q, `${p.m.key} at ${t.toFixed(1)}`); assert.ok(bonesOf(p.m.rig, p.q, p.move).every(Number.isFinite)); for (const h of ['head', 'body']) assert.ok(listed.has(h === "head" ? `${p.m.key}:head` : `${p.m.bodyKey ?? p.m.key}:body`)); }
      const [hx, hz] = PLACES[v.place].half, o = toRoom(v.place, [0, 0, 0]); assert.ok(Math.abs(v.cam.eye[0] - o[0]) < hx && Math.abs(v.cam.eye[2] - o[2]) < hz, `the camera is through a wall of the ${v.place} at ${t.toFixed(1)}`);
    }
    assert.ok(met > 200, `${met} people met`);
    const ctx = ctxStub(); world.draw(a, ctx, 320, 180); assert.ok(ctx.calls.fillRect + ctx.calls.fill > 3); assert.equal(ctx.calls.save, ctx.calls.restore);
  } finally { back.forEach((f) => f()); }
});

test('boxing-spatial: the edit covers the song without a gap, is the seed\'s, and most beats are not a blow', async () => {
  const g = await ready, score = composeVisual(song(g)), same = planOf(score), plans = [1, 2, 3, 4, 5, 6].map((seed) => planOf({ ...score, seed })); assert.deepEqual(planOf(score), same);
  for (const p of plans) {
    assert.equal(p.shots[0].at, 0); assert.ok(Math.abs(p.shots.at(-1).until - p.total) < 0.06); p.shots.forEach((s, i) => { assert.ok(s.until > s.at); if (i) assert.ok(Math.abs(s.at - p.shots[i - 1].until) < 1e-6, `a gap at ${s.at}`); });
    const strong = p.hits.filter((h) => h.w > 0.8).length, blows = p.scenes.flatMap((s) => s.bout?.blows ?? []).filter((b) => !b.floor); assert.ok(blows.length > 4 && blows.length < strong / 2, `${blows.length} blows on ${strong} hits`);
    for (const b of blows) assert.ok(p.hits.some((h) => Math.abs(h.t - b.t) < 1e-6), 'a blow is on a hit the score knows of');
    for (const f of p.flashes) assert.ok(f.until - f.at < 0.12);
  }
  assert.ok(plans.some((p) => p.scenes.some((s) => s.bout?.blows.length))); assert.ok(new Set(plans.map((p) => p.scenes.map((s) => s.place + s.mode).join())).size >= 5, 'another seed is another film');
});

test('boxing-spatial: a played stretch and a seek show the same film; an edit while it plays re-cuts it', async () => {
  const g = await ready, score = composeVisual(song(g)), p = createPerformance(world, score, { w: 16, h: 9 }); p.advance(0, 0); for (let k = 1; k <= 60 * 40; k++) p.advance(k / 60, k / 120); const a = viewOf(p.state), b = viewOf(at(score, 40));
  for (const k of ['place', 'mode', 'kind']) assert.equal(a[k], b[k]); assert.deepEqual(a.people.map((x) => x.m.n), b.people.map((x) => x.m.n)); a.people.forEach((x, i) => assert.ok(Math.hypot(x.x - b.people[i].x, x.z - b.people[i].z) < 1));
  const other = composeVisual(g.song({ cps: 0.5, seed: 3 }, [g.section('z', 12, { drums: { density: 0.7 } })]).strudel); p.setScore(other); assert.deepEqual(p.state.plan, planOf({ ...other, seed: p.state.seedN }));
});

test('boxing-spatial: a blow lands on the other man on its beat, from somewhere, is seen, and nobody has his fists inside anybody', async () => {
  const g = await ready, score = composeVisual(song(g)); let seen = 0, held = 0, sunk = 0;
  for (let seed = 1; seed < 5; seed++) {
    const p = planOf({ ...score, seed });
    for (const sc of p.scenes) {
      const men = sc.pair.map((n) => strippedOf(seed, n)), bones = (i, t) => { const f = fighter(sc.bout, i, men, t, [0, 0, 0]); return { ...f, B: poseOf(men[i].rig, f.q) }; };
      for (const b of (sc.bout?.blows ?? []).filter((x) => !x.floor).slice(0, 5)) {
        const i = b.side > 0 ? 1 : 0, m = men[b.by], far = (t) => { const me = bones(b.by, t), he = bones(1 - b.by, b.t), at = strikeOf(men[1 - b.by], he.B, b, ((by) => [by.x, by.z])(bones(b.by, b.t))).at; return Math.hypot(...armAt(m, me.B, i, 1)[0][0].map((v, k) => v - at[k])); };
        seen++; assert.ok(far(b.t) < 6, `${far(b.t).toFixed(0)} cm off on the beat`); assert.ok(far(b.t - 0.12) > 18, 'it comes from somewhere'); assert.equal(onAt(p, b.t).shot.kind, 'strike', 'and it is looked at');
      }
      if (sc.bout) for (let t = sc.at; t < sc.until; t += 0.9) { const f = bones(0, t), h = hullOf(men[0].rig, men[0].person); if (f.down > 0.05 || sc.bout.blows.some((b) => Math.abs(b.t - t) < 0.5)) continue; for (const a of [0, 1]) { const [q, r] = armAt(men[0], f.B, a, f.q.curl[a])[0], o = outOf(h, f.B, men[0].rig.scale, q, r); held++; if (o && Math.hypot(...o) > 4) sunk++; } }
    }
  }
  assert.ok(seen > 5); assert.ok(held > 100 && sunk <= held * 0.01, `${sunk} of ${held} hands inside their owner`);
  assert.equal(bloodOf({ hurt: [] }, 3, 9), null); const hurt = [{ t: 1, n: 3, by: 4, w: 1, kind: 'straight', side: 1 }]; assert.ok(bloodOf({ hurt }, 3, 9).face[0] > bloodOf({ hurt }, 3, 1.1).face[0]); assert.equal(bloodOf({ hurt }, 5, 9), null);
});

test('boxing-spatial: every place and everybody can be made, and every pose is whole', () => {
  for (const n of NAMES) for (const m of meshesOf(n)()) { assert.ok(m.I.length); let far = 0; for (let i = 0; i < m.V.length; i += 16) far = Math.max(far, Math.abs(m.V[i]), Math.abs(m.V[i + 1]), Math.abs(m.V[i + 2])); assert.ok(far < 1638, `${n}: a corner past what a vertex can say`); }
  for (let n = 0; n < CAST; n++) { const m = memberOf(5, n); partsOf(m.person); finite(m.person.build, m.key); const b = strippedOf(5, n); partsOf(b.person); assert.equal(b.rig.HD[1], m.rig.HD[1], 'the same head fits'); }
  for (const [n, f] of Object.entries(POSES)) for (const v of [0.1, 0.4, 0.6, 0.9]) finite(f({ H: 170, S: 138, W: 90, X: 27, far: 80 }, v), n);
  assert.ok(seatsOf({ key: 0, salt: 3, mode: 'fight', place: 'pit', pair: [1, 2], loud: 1 }, 5).length > 9);
});

test('boxing-spatial: no forearm flips between two frames, an empty room is haunted by the clock alone, and a big room has rows behind the rows', async () => {
  const g = await ready, score = composeVisual(song(g)), rot = (B, n, G) => { const k = 16 * BONES.indexOf(n), m = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m.push(B[k + c * 4 + r] / G); return m; }; let frames = 0, flips = 0;
  for (let seed = 1; seed < 3; seed++) for (const sc of planOf({ ...score, seed }).scenes.filter((x) => x.bout).slice(0, 3)) {
    const men = sc.pair.map((n) => strippedOf(seed, n));
    for (const i of [0, 1]) { let was = null; for (let t = sc.at; t < Math.min(sc.until, sc.at + 12); t += 1 / 60) { const f = fighter(sc.bout, i, men, t, [0, 0, 0]), B = poseOf(men[i].rig, f.q), now = ['foreL', 'foreR'].map((n) => rot(B, n, men[i].rig.scale)); if (was && f.down < 0.05) for (const a of [0, 1]) { frames++; if (Math.acos(Math.max(-1, Math.min(1, (now[a].reduce((q, v, k) => q + v * was[a][k], 0) - 1) / 2))) > 1.2) flips++; } was = f.down < 0.05 ? now : null; } }
  }
  assert.ok(frames > 2000 && flips < frames * 0.004, `${flips} of ${frames} forearms turned right round in a sixtieth of a second`);
  let on = 0; for (let t = 0; t < 20; t += 1 / 30) { assert.equal(hauntAt(t, 3), hauntAt(t, 3)); on += hauntAt(t, 3); } assert.ok(on > 20 && on < 300, `there for ${on} of 600 frames`);
  const sc = { key: 0, salt: 3, place: 'warehouse', pair: [1, 2], loud: 0.9, him: false }, ring = seatsOf({ ...sc, mode: 'fight' }, 5); assert.ok(ring.some((p) => p.row > 1) && ring.length > 26, `${ring.length} in a warehouse`); assert.ok(seatsOf({ ...sc, mode: 'fight', place: 'stair' }, 5).length < 12, 'and no more on the stairs than fit');
  for (const [k, p] of ring.entries()) for (const q of ring.slice(k + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 30, 'nobody stands in anybody');
});

test('boxing-spatial: those who stand round keep their hands out of each other and out of their own heads', async () => {
  const g = await ready, score = composeVisual(song(g)); let hands = 0, inOther = 0, inHead = 0;
  for (let t = 20; t < 95; t += 2.5) { const people = viewOf(at(score, t)).people; for (const a of people) {
    if (a.row === undefined) continue; // the two who fight are meant to reach each other
    for (const i of [0, 1]) { const [p, r] = armAt(a.m, a.bones, i, a.q.curl?.[i] ?? 0)[0]; hands++;
      for (const b of people) { const o = outOf(hullOf(b.m.rig, b.m.person), b.bones, b.m.rig.scale, p, r); if (!o || Math.hypot(...o) / b.m.rig.scale < 6) continue; if (b.m === a.m && b.x === a.x) inHead += p[1] > a.head[1] - 30 * a.m.rig.scale ? 1 : 0; else inOther++; } }
  } }
  assert.ok(hands > 200, `a crowd to look at (${hands} hands)`);
  assert.ok(inOther <= hands * 0.02, `${inOther} of ${hands} hands are in somebody else`);
  assert.ok(inHead <= hands * 0.02, `${inHead} of ${hands} hands are in their owner's head`);
});
