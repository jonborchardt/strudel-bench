// A dance from an animation file, on anybody's bones. `parseBvh` reads the file, `clipOf` makes a loop of a piece of it, facing
// us over the origin, and `danceOf` puts a moment of that on a rig: turns are the performer's, lengths are the dancer's own, and
// the legs are solved so that a foot on the floor stays on it. A function of time alone: a seek and a play agree.
import { ARM, side } from './rig.mjs';
import { mul, nrm, dot, less, apply, chain, T, neg, Rx, Rz, turn, about } from './pose.mjs';
import { clamp, mix, sm } from './solids.mjs';
import { DANCES } from './dances/index.mjs';
export { DANCES };
const { sin, cos, hypot, sqrt, min, max, abs, floor, atan2, acos, PI } = Math;
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], conj = ([x, y, z, w]) => [-x, -y, -z, w];
const qmat = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1], spin = (q, p) => apply(qmat(q), p);
const lerp = (a, b, k) => a.map((v, i) => mix(v, b[i], k)), slerp = (a, b, k) => nrm(lerp(a, dot4(a, b) < 0 ? b.map((v) => -v) : b, k)), dot4 = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0); // the short way round

/** A BVH file as text -> { joints: [{ name, parent, offset, channels }], frames, dt, data }: `data` has every channel of every frame, in the file's order. */
export function parseBvh(text) {
  const bad = (why) => { throw new Error(`not a BVH file that can be read: ${why}`); }, w = String(text).split(/\s+/).filter(Boolean), joints = [], up = []; let i = 0, cur = -1; if (w[i++] !== 'HIERARCHY') bad('it does not begin with HIERARCHY');
  const num = () => { const v = Number(w[i++]); if (w[i - 1] === undefined || !Number.isFinite(v)) bad(`a number was expected, not ${w[i - 1] ?? 'the end of the file'}`); return v; }, add = (name) => { joints.push({ name, parent: cur, offset: [0, 0, 0], channels: [] }); up.push(cur); cur = joints.length - 1; if (w[i++] !== '{') bad(`${name} is not opened`); };
  for (; w[i] !== 'MOTION';) { const k = w[i++]; if (k === undefined) bad('it has no MOTION'); else if (k === 'ROOT' || k === 'JOINT') add(w[i++]); else if (k === 'End') { i++; add(`${joints[cur]?.name} end`); } else if (k === '}') { if (!up.length) bad('one } too many'); cur = up.pop(); } else if (cur < 0) bad(`${k} outside a joint`); else if (k === 'OFFSET') joints[cur].offset = [num(), num(), num()]; else if (k === 'CHANNELS') { const n = num(); joints[cur].channels = w.slice(i, i += n); if (!joints[cur].channels.every((c) => /^[XYZ](position|rotation)$/.test(c))) bad(`the channels of ${joints[cur].name}`); } else bad(`what is ${k}?`); }
  if (up.length || !joints.length) bad('the skeleton is not closed'); i++; if (w[i++] !== 'Frames:') bad('no Frames:'); const frames = num(); if (w[i++] !== 'Frame' || w[i++] !== 'Time:') bad('no Frame Time:'); const dt = num(), wide = joints.reduce((n, j) => n + j.channels.length, 0), data = Float64Array.from(w.slice(i), Number);
  if (!(dt > 0) || !(frames > 0) || !wide) bad('it has no motion in it'); if (data.length !== frames * wide) bad(`${data.length} numbers where ${frames} frames of ${wide} make ${frames * wide}`); if (!data.every(Number.isFinite)) bad('something in the motion is not a number'); return { joints, frames, dt, data };
}
/** Where every joint is and how it is turned, in the room of the file, at one frame: { [name]: { p, r } }, `r` a quaternion. */
export function jointsAt({ joints, data }, frame) {
  const wide = joints.reduce((n, j) => n + j.channels.length, 0), all = [], o = {}; let k = frame * wide;
  for (const j of joints) { let p = [...j.offset], r = [0, 0, 0, 1]; for (const c of j.channels) { const v = data[k++], a = 'XYZ'.indexOf(c[0]); if (c.endsWith('position')) p[a] = v; else { const h = v * PI / 360, q = [0, 0, 0, cos(h)]; q[a] = sin(h); r = qmul(r, q); } } if (j.parent >= 0) { const u = all[j.parent]; p = spin(u.r, p).map((v, i) => v + u.p[i]); r = qmul(u.r, r); } all.push(o[j.name] = { p, r }); } return o;
}
/** Our bones by the names CMU's files give theirs. A file's left is the dancer's own; our L is the left as we face them. */
export const CMU = { pelvis: 'Hips', spine: 'Spine', chest: 'Spine1', neck: 'Neck1', head: 'Head', ...Object.fromEntries([['R', 'Left'], ['L', 'Right']].flatMap(([k, w]) => Object.entries({ arm: 'Arm', fore: 'ForeArm', hand: 'Hand', thigh: 'UpLeg', shin: 'Leg', foot: 'Foot' }).map(([n, v]) => [n + k, w + v]))) };
/** A piece of a file as a loop. Its first frame is a T-pose facing +z, which every turn is measured from and which is never played; `from` and `to` count from the frame after it. For `blend` seconds the start is mixed with what comes after the end, so nothing jumps. `stay` keeps somebody who walks over one spot, as on a treadmill, and `travel` in the clip is how far that was (`travelOf`). */
export function clipOf(bvh, { map = CMU, from = 0, to = null, blend = 0.25, stay = false } = {}) {
  const { frames, dt } = bvh, names = Object.keys(map), have = new Set(bvh.joints.map((j) => j.name)); for (const n of Object.keys(CMU)) if (!map[n]) throw new Error(`the map names no joint for ${n}`); for (const n of names) if (!have.has(map[n])) throw new Error(`the file has no joint called ${map[n]}, which the map wants for ${n}`);
  const over = Math.ceil(blend / dt - 1e-9), last = to ?? frames - 2 - over; if (!(from >= 0) || !(last > from) || last + over > frames - 2) throw new Error(`frames ${from} to ${last} and ${blend} s more: the file has ${frames - 1}`);
  const T0 = jointsAt(bvh, 0), rest = Object.fromEntries(names.map((n) => [n, T0[map[n]].p])), F = []; for (let f = from; f <= last + over; f++) { const J = jointsAt(bvh, f + 1); F.push(Object.fromEntries(names.map((n) => [n, { p: J[map[n]].p, r: qmul(J[map[n]].r, conj(T0[map[n]].r)) }]))); }
  const n0 = last - from, gone = less(F[n0].pelvis.p, F[0].pelvis.p); gone[1] = 0; if (stay) F.forEach((o, i) => { for (const n of names) o[n].p = o[n].p.map((v, c) => v - gone[c] * i / n0); });
  const loop = F.slice(0, n0), sum = (g) => loop.reduce((a, o) => a + g(o), 0) / loop.length, ahead = (o) => spin(o.pelvis.r, [0, 0, 1]), h = -atan2(sum((o) => ahead(o)[0]), sum((o) => ahead(o)[2])) / 2, H = [0, sin(h), 0, cos(h)], mid = [sum((o) => o.pelvis.p[0]), 0, sum((o) => o.pelvis.p[2])];
  for (const o of F) for (const n of names) o[n] = { p: spin(H, less(o[n].p, mid)), r: qmul(H, o[n].r) };
  const low = loop.flatMap((o) => [o.footL.p[1], o.footR.p[1]]).sort((a, b) => a - b), len = (a, b) => hypot(...less(rest[a], rest[b])), leg = (len('thighL', 'shinL') + len('shinL', 'footL') + len('thighR', 'shinR') + len('shinR', 'footR')) / 2, duration = (last - from) * dt;
  const both = (a, b, k) => Object.fromEntries(names.map((n) => [n, { p: lerp(a[n].p, b[n].p, k), r: slerp(a[n].r, b[n].r, k) }])), get = (x) => { const i = min(F.length - 1, floor(x + 1e-9)), k = max(0, x - i); return k < 1e-9 || i + 1 >= F.length ? F[i] : both(F[i], F[i + 1], k); };
  return { duration, leg, travel: stay ? spin(H, gone) : [0, 0, 0], floor: low[floor(low.length * 0.05)], rest, at: (t) => { const u = ((t % duration) + duration) % duration, x = u / dt; return u < blend ? both(get(x), get(last - from + x), 1 - sm(0, 1, u / blend)) : get(x); } };
}
const loaded = new Map();
export function loadDance(name) {
  const d = Object.hasOwn(DANCES, name) && DANCES[name]; if (!d) return Promise.reject(new Error(`no such dance: ${name}`));
  if (!loaded.has(name)) { const p = fetch(new URL(d.file, import.meta.url)).then((r) => { if (!r.ok) throw new Error(`the dance ${name} did not load: ${r.status}`); return r.text(); }).then((t) => clipOf(parseBvh(t), d)); p.catch(() => loaded.delete(name)); loaded.set(name, p); } return loaded.get(name);
}

const legs = (rig) => hypot(...less(rig.knee(1), rig.hip(1))) + hypot(...less(rig.ankle(1), rig.knee(1)));
/** How far a `stay` clip would have carried these legs by t, [x, z] before `scale` and `yaw`: move the figure by this (or the floor the other way) and the feet stand still. */
export const travelOf = (rig, clip, t) => [0, 2].map((i) => clip.travel[i] * t / clip.duration * legs(rig) / clip.leg);

const SOLE = [[-4, -6], [4, -6], [-4, 16], [4, 16]];
/** One matrix a bone for a moment of a clip, over the origin and before `scale`: `poseOf(rig, { ...pose, body: danceOf(rig, clip, t) })`. Each joint is where its parent has carried it, so nobody's bones change length. */
export function danceOf(rig, clip, t) {
  const o = clip.at(t), m = {}, st = rig.stoop, I = Rx(0), k = legs(rig) / clip.leg, sole = rig.ankle(1)[1], room = (p) => [p[0] * k, sole + (p[1] - clip.floor) * k, p[2] * k], way = (a, b) => nrm(less(clip.rest[b], clip.rest[a]));
  const put = (n, bind, P, C = I) => { m[n] = chain(T(P), qmat(o[n].r), C, T(neg(bind))); }, on = (n, up, bind, C) => put(n, bind, apply(m[up], bind), C);
  put('pelvis', [0, rig.hipY, 0], room(lerp(o.thighL.p, o.thighR.p, 0.5))); on('spine', 'pelvis', [0, (rig.hipY + rig.spineY) / 2, 0]); on('chest', 'spine', [0, rig.spineY, 0], Rx(0.36 * st)); on('neck', 'chest', [0, rig.neckY, -2], Rx(0.20 * st)); on('head', 'neck', [0, rig.headY, 0], Rx(0.06 * st));
  for (const s of [-1, 1]) { const q = side(s), n = (v) => v + q, A = nrm(ARM(s)), C = turn(A, way(n('arm'), n('fore'))), D = turn(A, way(n('fore'), n('hand')));
    const up = apply(chain(qmat(o[n('arm')].r), C), A), c = m.chest, e = acos(clamp(-dot([c[4], c[5], c[6]], up), -1, 1)) * 180 / PI; m[n('clav')] = mul(c, about(rig.clav(s), Rz(s * clamp(0.25 * (e - 60), 0, 30) * PI / 180))); // the file's collarbones hold nothing, and a shoulder goes up with an arm that is past about this height
    on(n('arm'), n('clav'), rig.shoulder(s), C); on(n('fore'), n('arm'), rig.elbow(s), D); on(n('hand'), n('fore'), rig.wrist(s), D);
    const h0 = rig.hip(s), k0 = rig.knee(s), a0 = rig.ankle(s), l1 = hypot(...less(k0, h0)), l2 = hypot(...less(a0, k0)), hip = apply(m.pelvis, h0), R = qmat(o[n('foot')].r), under = min(...SOLE.map(([x, z]) => apply(R, [x * rig.feet, -a0[1], z * rig.feet])[1])), want = room(o[n('foot')].p); want[1] = max(want[1], -under); // no corner of the sole goes through the floor
    const v = less(want, hip), D2 = clamp(hypot(...v), abs(l1 - l2) + 0.15, l1 + l2 - 0.15), d = nrm(v), bent = less(room(o[n('shin')].p), hip), pole = nrm(less(bent, d.map((c) => c * dot(bent, d)))), x = (l1 * l1 - l2 * l2 + D2 * D2) / (2 * D2), y = sqrt(max(0, l1 * l1 - x * x)), knee = hip.map((c, i) => c + d[i] * x + pole[i] * y), foot = hip.map((c, i) => c + d[i] * D2);
    const aim = (b, a, z, A, Z) => { const Q = qmat(o[b].r); m[b] = chain(T(A), turn(nrm(apply(Q, less(z, a))), nrm(less(Z, A))), Q, T(neg(a))); }; aim(n('thigh'), h0, k0, hip, knee); aim(n('shin'), k0, a0, knee, foot); put(n('foot'), a0, foot); }
  return m;
}
