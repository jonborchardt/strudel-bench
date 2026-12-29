// fireworks-spatial: fireworks.mjs in true 3D. The shells, what each onset fires and when are that world's own (its init
// and step run here unchanged: read its header for them); what is new is that the display hangs in the air over a bay.
// Every shell bursts at its own depth, its stars fly out in a ball and fall, their light finds the smoke, the hills, the
// crowd and the boats, and the water shows all of it again:
//   a kick                the shell seen climbing stands still on the beat and opens. Each section has a kind of shell
//                         (STYLES) it mostly fires; a climax is gold: willows and long trails, three at a time
//   a snare               a tilted ring of white crackle with a cloud in it, lower and to the side
//   hats                  the two fountains on the barge
//   a bass note           a fan of sparks off the deck, and a ring of light out over the water from it
//   a melody note         a comet off the barge, shedding sparks: pitch is how high
//   a pad                 the paper lanterns floating round the barge swell
//   a boundary            the volley, each shell a ball in a ball, and the crowd's arms go up; the camera travels to its next place
// The camera is a function of the cycle alone (cameraOf), so a seek, a play and an export agree. draw() reads the state
// and changes nothing: viewOf turns it into what the renderer is handed. Where there is no WebGL2 (Node, an old browser)
// the flat world's own picture is drawn instead.
import { clamp, ease, lerp, rgb } from './kit.mjs';
import flat from './fireworks.mjs';
import { hash } from './kaiju.mjs';
import { stage, add, sub, times, mix, cross, unit, len } from './kaiju-spatial/scene.mjs';
import { bayOf, crowdOf, walkersOf, smooth } from './fireworks-spatial/bay.mjs';
import { createGL } from './fireworks-spatial/gl.mjs';
import { createQuality } from './glkit.mjs';

const TAU = Math.PI * 2, WATER = 0.79, TUBE = 0.040, WIDE = 16 / 9; // the flat world's waterline; the top of a tube; its frame's width, which its shells are spread over
const LIGHTS = 14, SMOKE = 9, TRAVEL = 5, TAKE = 26; // lamps a frame; seconds smoke hangs, a move of the camera takes, and a section goes before the camera moves on
/** Where a shell of the flat world opens in this one: a depth of its own, the same for the shell and for its burst. */
export const spot = (u, y) => [(u - 0.5) * WIDE, WATER - y, (hash(Math.round(u * 1e6), Math.round(y * 1e6)) - 0.5) * 0.7];

// kinds of shell: how many stars; how far of the burst's size, the drag, the pull, seconds of trail; shape, spread, life, half width; crackle, light
const STYLES = {
  peony: { n: 230, k: [1, 4.4, 0.24, 0.10], q: [0, 0.10, 1.9, 0.0025], crackle: 0, light: 3.0 },
  chrysanthemum: { n: 210, k: [1.12, 3.4, 0.30, 0.42], q: [0, 0.14, 2.3, 0.0019], crackle: 0, light: 2.6 },
  willow: { n: 170, k: [1.15, 2.5, 0.42, 1.0], q: [0, 0.35, 3.4, 0.0014], crackle: 0.45, light: 2.4, gold: true },
  palm: { n: 190, k: [1.25, 2.9, 0.42, 0.55], q: [3, 0, 2.4, 0.0021], crackle: 0, light: 2.4 },
  ring: { n: 260, k: [1.2, 5.5, 0.20, 0.05], q: [1, 0.5, 1.25, 0.0020], crackle: 1, light: 4.2 },
};
const HOUSE = ['peony', 'chrysanthemum', 'palm', 'peony', 'chrysanthemum'];
const styleOf = (s, b, clock) => { if (b.kind === 'ring') return 'ring'; if (b.kind === 'volley') return 'peony'; const own = hash(b.off * 7919 + b.y * 1e6, 3), loud = s.climax[clock.section]; if (loud) return own < 0.55 ? 'willow' : 'chrysanthemum'; return own < 0.72 ? HOUSE[Math.floor(hash(s.seed0, 50 + clock.index) * HOUSE.length)] : HOUSE[Math.floor(own * 97) % HOUSE.length]; };

// ---------- the camera: places round the barge, as bearing (0 is the crowd's), distance, height, what height it looks at, lens, and how far it drifts ----------
const VIEWS = [
  { az: 0.02, d: 1.735, h: 0.0300, at: 0.43, foc: 1.22, sweep: 0.05 },  // among the crowd
  { az: 0.62, d: 1.20, h: 0.060, at: 0.31, foc: 0.80, sweep: 0.30 },   // from a boat
  { az: -0.55, d: 1.42, h: 0.60, at: 0.30, foc: 0.92, sweep: 0.45 },   // as high as the bursts, the bay below
  { az: -0.35, d: 0.80, h: 0.055, at: 0.35, foc: 0.56, sweep: 0.35 },  // close under them
  { az: 1.15, d: 1.60, h: 0.16, at: 0.32, foc: 0.96, sweep: 0.35 },    // down the bay
];
/** The film from the score alone: { at, until, view } in cycles. A long section is more than one shot; no view twice running, and never long away from the crowd. */
export function shotsOf(score) {
  const out = [], loudest = Math.max(...score.sections.map((x) => x.energy)); let was = -1, away = 0;
  score.sections.forEach((sec, i) => {
    const n = Math.max(1, Math.round((sec.until - sec.at) / score.cps / TAKE)), full = sec.role === 'climax' || sec.energy === loudest;
    for (let j = 0; j < n; j++) { let v = !out.length ? 0 : full && j < 2 ? (j ? 2 : 3) : Math.floor(hash((score.seed ?? 1) * 7 + i, j + 11) * VIEWS.length); if (v === was) v = (v + 1) % VIEWS.length; if (away >= 2) v = 0; away = v ? away + 1 : 0; was = v; out.push({ at: lerp(sec.at, sec.until, j / n), until: lerp(sec.at, sec.until, (j + 1) / n), view: v }); }
  });
  return out;
}
export function cameraOf(s, cyc) {
  const i = Math.max(0, s.shots.findLastIndex((x) => x.at <= cyc)), pose = (k) => { const x = s.shots[k], v = VIEWS[x?.view ?? 0], sec = (cyc - (x?.at ?? 0)) / s.cps, dir = k % 2 ? -1 : 1, slow = v.sweep * Math.sin(dir * sec * 0.035); return { ...v, az: v.az + slow, h: v.h * (1 + 0.10 * Math.sin(sec * 0.05)), d: v.d * (1 - (v.d > 1.7 ? 0.004 : 0.05) * Math.sin(sec * 0.06)) }; };
  const x = s.shots[i], span = (k) => (s.shots[k].until - s.shots[k].at) / s.cps; let p = pose(i);
  const travel = (a, b, k) => { const q = {}; for (const n of ['az', 'd', 'h', 'at', 'foc']) q[n] = lerp(a[n], b[n], k); q.h += 0.09 * Math.sin(Math.PI * k) ** 2; return q; }, ease = (t, T) => smooth(-T / 2, T / 2, t); // over the crowd's heads on the way
  if (x) { const since = (cyc - x.at) / s.cps, left = (x.until - cyc) / s.cps, T0 = i ? Math.min(TRAVEL, span(i), span(i - 1)) : 0, T1 = s.shots[i + 1] ? Math.min(TRAVEL, span(i), span(i + 1)) : 0; if (since < T0 / 2) p = travel(pose(i - 1), p, ease(since, T0)); else if (left < T1 / 2) p = travel(p, pose(i + 1), ease(-left, T1)); }
  return { eye: [Math.sin(p.az) * p.d, p.h, Math.cos(p.az) * p.d], at: [0, p.at, 0], foc: p.foc };
}

/** Everything the renderer needs for one frame, read off the state: plain numbers and arrays. */
export function viewOf(s) {
  const { pal } = s, bay = bayOf(s.seed0), { eye, at, foc } = cameraOf(s, s.cyc), fwd = unit(sub(at, eye)), right = unit(cross(fwd, [0, 1, 0])), up = cross(right, fwd), white = [1, 0.93, 0.82], gold = [1, 0.50, 0.13];
  const puffs = [], lines = [], lights = [], bursts = [], G = stage(eye, fwd), tone = (h, w = 0.06) => mix(rgb(h, 0.92, 0.58), [1, 1, 1], w);
  const puff = (p, r, col, a, seed = 0, kind = 0) => puffs.push([...p, r, ...col, a, kind, seed, 1, 0]), glow = (p, r, col, k) => puff(p, r, col, k, 0, 1), beam = (a, wa, b, wb, col, ka, kb) => lines.push(...a, wa, ...b, wb, ...times(col, ka), 0, ...times(col, kb), 0), light = (p, reach, col, k) => { if (k > 0.02) lights.push({ p, reach, col: times(col, k), w: k * reach }); };

  // the bursts: the stars are flown by the renderer, from their age
  for (const b of s.blooms) {
    const st = STYLES[b.style], life = st.q[2]; if (b.age >= life) continue;
    const p = spot(b.u, b.y), ring = b.style === 'ring', col = ring ? [1, 0.90, 0.68] : st.gold ? gold : tone(b.hue), late = ring || st.gold ? col : tone(b.hue + (hash(b.off, 8) < 0.5 ? 0 : 150)), k = b.age / life, R = b.r * 1.22 * st.k[0], turn = [hash(b.off, 5) * TAU, ring ? 0.5 + 0.9 * hash(b.off, 6) : hash(b.off, 6) * TAU];
    const star = (n, size, ca, cb, more = 1) => bursts.push({ n, uO: [...p, b.age], uK: [R * size, st.k[1], st.k[2], st.k[3]], uQ: st.q, uW: [...turn, st.crackle, st.light * more], uCa: ca, uCb: cb, uTail: st.k[3] > 0.3 ? mix(gold, ca, 0.35) : [0, 0, 0] });
    star(st.n, 1, col, late); if (b.kind === 'volley') star(90, 0.42, tone(b.hue + 150), white, 1.2);
    const pop = Math.exp(-b.age * 9), burn = (1 - k) ** 1.5 * Math.min(1, b.age * 8);
    glow(p, b.r * (0.5 + 1.2 * Math.min(1, b.age * 8)), mix(white, col, 0.45), 1.1 * pop); glow(p, b.r * 1.7, col, 0.10 * burn);
    light(p, 0.42 + b.r * 1.5, mix(col, white, pop), (ring ? 3.2 : 4.2) * pop + 1.7 * burn);
    if (b.streak && b.age < 0.12) beam([0, TUBE, 0], 0.001, p, 0.0024, gold, 0.3, 3 * (1 - b.age / 0.12));
  }

  // shells on their way up, each out of its own tube; what is left of a dud falls back
  for (const sh of s.shells) {
    const top = spot(sh.u, sh.y), fall = sh.tau0 * sh.tau0, place = (tau) => { const q = tau / sh.tau0; return [lerp(top[0], sh.x0, q), top[1] - (top[1] - TUBE) * ((tau * tau) / fall), lerp(top[2], (sh.x0 * 50 % 1) * 0.02, q)]; }, p = place(Math.max(sh.tau, -0.5)), big = sh.kind === 'volley' ? 1.35 : 1, col = sh.kind === 'impact' ? [0.62, 0.80, 1] : gold;
    if (sh.tau < 0) { glow(p, 0.012, [1, 0.20, 0.04], 1.2 * clamp(1 + sh.tau / 0.5)); continue; }
    let was = p; for (let i = 1; i < 14 && sh.tau + i * 0.020 <= sh.tau0; i++) { const q = place(sh.tau + i * 0.020), k = 1 - i / 14; beam(was, 0.0019 * big * k, q, 0.0019 * big * (k - 0.06), col, 2.6 * k * k, 2.6 * (k - 0.07) ** 2); was = q; if (i > 1) { const d = hash(sh.key, Math.floor((sh.tau0 - sh.tau) / 0.02) - i), e = hash(sh.key, 400 + Math.floor((sh.tau0 - sh.tau) / 0.02) - i); const f = add(q, [(d - 0.5) * 0.0016 * i, -0.0007 * i * i * d, (e - 0.5) * 0.0016 * i]); beam(f, 0.0007, add(f, [0, 0.004, 0]), 0.0007, col, 1.6 * k, 0.6 * k); } }
    glow(p, 0.020 * big, white, 2.0); light(p, 0.10, col, 1.4);
    const out = sh.tau0 - sh.tau; if (out < 0.30) { const m = place(sh.tau0), k = 1 - out / 0.30; glow(m, 0.05 + 0.10 * out, white, 2.4 * k ** 3); light(add(m, [0, 0.03, 0.03]), 0.16, white, 5 * k ** 3); puff(add(m, [0.03 * out, 0.02 + 0.10 * out, 0]), 0.012 + 0.07 * out, [0.16, 0.155, 0.15], 0.6 * k, hash(sh.key, 1)); }
  }

  // off the barge: the fountains and the bass's fan
  const rings = new Float32Array(16), deck = new Map(); let nr = 0, ringC = [0, 0, 0];
  s.jets.forEach((j) => {
    const mine = j.x === 0, o = [j.x, 0.046, 0], k = 1 - j.age / j.life, col = mine ? tone(j.hue) : [1, 0.62, 0.25], drag = 0.7, turn = hash(j.k, 9) * TAU;
    bursts.push({ n: mine ? 170 : 70, uO: [...o, j.age], uK: [(j.speed * (mine ? 1.7 : 1.25)) / drag, drag, 1, mine ? 0.13 : 0.08], uQ: [2, mine ? 0.95 : j.spread * 1.3, j.life * 1.05, mine ? 0.0019 : 0.0014], uW: [turn, 0, 0, mine ? 3.4 : 2.6], uCa: col, uCb: col, uTail: [0, 0, 0] });
    if (j.age < 0.3) { glow(add(o, [0, 0.02, 0]), mine ? 0.12 : 0.05, col, (mine ? 1.6 : 0.8) * k ** 4); const was = deck.get(j.x), lit = (mine ? 5 : 1.6) * smooth(0.3, 0, j.age); if (!was || lit > was.lit) deck.set(j.x, { lit, reach: mine ? 0.30 : 0.13, col }); } // one lamp to a mouth, however many times it has just been fired
    if (mine) { rings.set([0.06 + 1.9 * j.age, k * k, 0, 0], (nr++ % 4) * 4); ringC = times(col, 0.40); }
  });
  for (const [x, l] of deck) light([x, 0.106, 0], l.reach, l.col, l.lit);
  // comets: the tune. A hot head, the tail it has flown, and sparks that fall out of it
  s.comets.forEach((c) => {
    const key = Math.round(c.vy * 1e5), vz = (hash(key, Math.round(c.vx * 1e5)) - 0.5) * 0.34, end = 2 * c.vy, fade = smooth(end + 0.1, end * 0.55, c.age), col = tone(c.hue, 0.10), place = (t) => [c.vx * t, TUBE + c.vy * t - 0.5 * t * t, vz * t]; let was = place(c.age); if (was[1] < 0) return;
    glow(was, 0.030, mix(col, white, 0.5), 2.2 * fade); light(was, 0.17, col, 2.4 * fade);
    for (let i = 1; i <= 16; i++) { const t = c.age - i * 0.026; if (t < 0) break; const q = place(t), k = 1 - i / 17; beam(was, 0.0030 * (k + 0.06), q, 0.0030 * k, col, 3.4 * fade * (k + 0.06) ** 2, 3.4 * fade * k * k); was = q; }
    for (let i = Math.floor(c.age / 0.03), j = 0; j < 16 && i > 0; i--, j++) { const t0 = i * 0.03, a = c.age - t0, h = (n) => hash(key + i, n) - 0.5, q = add(place(t0), [h(1) * 0.10 * a, h(2) * 0.05 * a - 0.35 * a * a, h(3) * 0.10 * a]), k = fade * (1 - j / 16); beam(q, 0.0009, add(q, [0, 0.0035, 0]), 0.0005, gold, 2.4 * k * (h(Math.floor(c.age * 16) + 9) > -0.15 ? 1 : 0.2), 0.8 * k); }
  });

  // smoke: where each burst was, going downwind and lit by the next one
  for (const f of s.fumes) { const p = spot(f.u, f.y), a = 0.20 * Math.min(1, f.age * 1.4) * (1 - f.age / SMOKE) ** 1.4; if (a < 0.01) continue; for (let i = 0; i < 3; i++) { const h = (n) => hash(f.off + i * 97, n) - 0.5, r = 0.055 + 0.024 * f.age ** 0.8; puff([p[0] + h(1) * 0.17 + 0.030 * f.age, Math.max(r * 0.5, p[1] + h(2) * 0.11 - 0.006 * f.age), p[2] + h(3) * 0.17], r * (1.3 + h(4)), [0.115, 0.12, 0.135], a, h(5) + 0.5); } }

  crowdOf(G, bay.crowd, s.t, s.beat, s.cheer + 0.55 * s.awe); walkersOf(G, bay, s.t);
  // the lanterns: always a little, and up on every chord
  bay.lanterns.forEach(([x, z, h], i) => { const y = 0.0050 + 0.0012 * Math.sin(s.t * 1.1 + h * 40), k = (0.22 + 1.25 * s.haze) * (0.85 + 0.15 * Math.sin(s.t * (5 + 3 * h) + i)), c = [1, 0.40, 0.10], a = h * TAU + 0.2 * Math.sin(s.t * 0.4 + i); G.at([x, y, z], a).box([0, 0, 0], 0.0040, 0.0055, 0.0040, c, { mat: 2, glow: 1.5 * k }); glow([x, y + 0.002, z], 0.013 + 0.014 * s.haze, c, 0.6 * k); });
  if (s.haze > 0.05) light([0, 0.05, 0.3], 0.5, [1, 0.42, 0.12], 0.5 * s.haze);

  const far = (p) => (p[0] - eye[0]) ** 2 + (p[1] - eye[1]) ** 2 + (p[2] - eye[2]) ** 2; puffs.sort((a, b) => far(b) - far(a)); lights.sort((a, b) => b.w - a.w);
  const F = (a) => new Float32Array(a), lamps = F(LIGHTS * 4), lampC = F(LIGHTS * 4), all = [0, 0, 0], cut = lights[LIGHTS]?.w ?? 0;
  for (const l of lights) for (let c = 0; c < 3; c++) all[c] += l.col[c] * l.reach;
  lights.splice(LIGHTS); lights.forEach((l, i) => { lamps.set([...l.p, l.reach], i * 4); l.col = times(l.col, smooth(0, 0.35, 1 - cut / l.w)); }); // the last lamps fade out before they lose their place, so none blinks
  const night = rgb(pal.hue, 0.45, 0.32), sum = Math.max(...all), dim = 1 / (1 + 0.16 * sum); lights.forEach((l, i) => lampC.set([...times(l.col, dim), 0], i * 4)); // the more goes off at once the less each adds, as an eye would have it
  return {
    t: s.t, eye, right, up, fwd, foc, moon: unit([-0.5, 0.55, -0.6]), moonC: times([0.62, 0.74, 1], 0.05), amb: add(times(night, 0.10), all, 0.010 * dim), glowC: times(all, 0.012 * dim), low: add(times(night, 0.055), all, 0.0035 * dim), fog: 0.16 + 0.10 * s.haze,
    land: bay, solids: G.lists, puffs: F(puffs.flat()), lines: F(lines), bursts, lamps, lampC, lampN: lights.length, rings, ringC, expo: 1.45 * (0.45 + 0.55 * dim),
  };
}

const quality = createQuality('fireworks', { low: { lines: 480, mirror: false }, medium: { lines: 720, mirror: true }, high: { lines: 1080, mirror: true }, ultra: { lines: 2160, mirror: true } }, 'high');
let G; // undefined: not asked for yet; null: there is no WebGL2 here
const renderer = () => { if (G === undefined || G?.lost) { try { G = createGL(); } catch (e) { console.error(e.message); G = null; } } return G; };

export default {
  name: 'fireworks-spatial',
  quality, // the page shows a pick for a world that has one
  async prepare() { quality.pin(); renderer(); }, // an export is drawn at the best there is, whatever the page plays at
  release() { quality.unpin(); },
  // cheer: how loud the crowd is, the section's energy and more after a volley; awe: up at every shell that opens. blooms, fumes: the flat world's bursts and smoke kept for longer, since here stars fall and smoke hangs; shots: the film
  init(score, rng, size) { return { ...flat.init(score, rng, size), cyc: 0, beat: 0, cheer: 0, awe: 0, blooms: [], fumes: [], shots: shotsOf(score) }; },
  rescore(s, score) { flat.rescore(s, score); s.shots = shotsOf(score); },
  step(s, dt, events, clock) {
    const old = new Set([...s.bursts, ...s.smoke]);
    flat.step(s, dt, events, clock); s.cyc = clock.cycle; s.beat = clock.bar * clock.beats + clock.beat + clock.beatPhase;
    for (const list of [s.blooms, s.fumes]) for (const x of list) x.age += dt;
    for (const b of s.bursts) if (!old.has(b)) s.blooms.push({ kind: b.kind, u: b.u, y: b.y, r: b.r, hue: b.hue, off: b.off, streak: b.streak, age: 0, style: styleOf(s, b, clock) });
    for (const p of s.smoke) if (!old.has(p)) s.fumes.push({ u: p.u, y: p.y, off: p.off, age: 0 });
    s.cheer = ease(s.cheer, s.blooms.some((b) => b.kind === 'volley') ? 1 : clock.energy ** 1.5, 1.6, dt);
    s.awe = ease(s.awe, s.blooms.some((b) => b.kind !== 'ring' && b.age < 0.35) ? 1 : 0, s.blooms.some((b) => b.kind !== 'ring' && b.age < 0.35) ? 7 : 1.4, dt);
    s.blooms = s.blooms.filter((b) => b.age < STYLES[b.style].q[2]).slice(-48); s.fumes = s.fumes.filter((f) => f.age < SMOKE).slice(-90);
  },
  draw(s, ctx, w, h) {
    const g = renderer(); if (!g) { flat.draw(s, ctx, w, h); return; }
    const q = quality.frame(h, globalThis.performance?.now() ?? 0), gh = q.lines, gw = Math.max(2, Math.round((w * gh) / h));
    g.render(viewOf(s), gw, gh, q.mirror);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(g.canvas, 0, 0, w, h);
  },
};
