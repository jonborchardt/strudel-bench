// The journey through wonderland, laid out from the score alone, so a seek, a play and an export are in the same place.
// A song is a string of stays, each in one room (rooms.mjs), and every stay ends by going through something standing in
// that room (its gate: a door, a mirror, a keyhole, a cup, a burrow) into the next. The gates are crossed on the song's
// own seams: a section's first beat, a phrase's. The song's shape is the journey's:
//   the same parts sounding again    the same room again, but it has changed: the light, the hour, which way is down
//   a loud section                   short stays, fast, gravity turning on the phrase
//   a quiet one                      one place for a long while
//   how far in we are                `strange`: how loosely the laws are held
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * clamp(t);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const EVEN = 2; // seconds either side the look is evened out over
const TURN = 6; // seconds gravity takes over a quarter turn
const VIRTUAL = 40; // sections of eight bars for a pattern with no song behind it

export const KINDS = ['shaft', 'hall', 'wood', 'tea', 'garden', 'board', 'cards', 'stairs', 'dark', 'glass'];
/** How much a room suits a moment: q has loud, dread (dark, minor), strange, jump (how suddenly the song has changed), and 1 or 0 for the parts sounding: kick, mel, pad, voice. */
const SUITS = {
  shaft: (q) => 0.25 + 1.0 * q.jump + 0.2 * q.strange, hall: (q) => 0.5 + 0.25 * q.kick - 0.5 * Math.abs(q.loud - 0.5), wood: (q) => 0.55 + 0.35 * q.mel + 0.3 * q.pad - 0.5 * q.loud,
  tea: (q) => 0.5 + 0.35 * q.mel + 0.15 * q.loud - 0.2 * q.dread, garden: (q) => 0.6 + 0.3 * q.pad + 0.3 * q.mel - 0.6 * q.loud - 0.3 * q.dread, board: (q) => 0.4 + 0.45 * q.loud + 0.3 * q.kick,
  cards: (q) => 0.25 + 0.8 * q.loud + 0.15 * q.kick, stairs: (q) => 0.3 + 0.4 * q.loud + 0.4 * q.strange, dark: (q) => 0.15 + 0.55 * q.dread + 0.8 * q.voice - 0.3 * q.loud + 0.2 * q.strange, glass: (q) => 0.3 + 0.3 * q.voice + 0.35 * q.strange + 0.2 * q.mel,
};
// what may stand between two rooms, by the one we leave; `in` is what a room is best come upon by
const GATES = { shaft: ['door', 'keyhole', 'clock', 'cup'], hall: ['door', 'keyhole', 'mirror', 'frame', 'door'], wood: ['hole', 'door', 'keyhole', 'mirror'], tea: ['cup', 'cup', 'mirror', 'clock'], garden: ['door', 'hole', 'keyhole', 'frame'], board: ['mirror', 'card', 'hole', 'frame'], cards: ['card', 'card', 'hole', 'door'], stairs: ['door', 'hole', 'clock', 'keyhole'], dark: ['hole', 'door', 'mirror'], glass: ['mirror', 'mirror', 'clock', 'door'] };

const sounding = (s) => Object.keys(s.parts).filter((k) => s.parts[k].onsets > 0).sort();

/** { total, cps, stays, turns }, times in song cycles. A stay: { at, until, sec (seconds), i (section), kind, visit, seed, gate, loud, dread, strange, drop, inv, hour, law }. */
export function planOf(score, chess = -1) {
  const seed = score.seed ?? 1, H = (...n) => hash(n.reduce((a, x, i) => a + x * (i + 1) * 17.31, (seed % 9973) * 3.7)), cps = score.cps || 0.5;
  const src = score.sections.length ? score.sections : Array.from({ length: VIRTUAL }, (_, i) => ({ at: i * 8, until: i * 8 + 8, bars: 8, energy: 0.25 + 0.65 * H(i, 91), role: null, parts: {}, form: `${i % 6}` }));
  const total = score.total || VIRTUAL * 8, p = score.palette ?? {}, dark = clamp(0.5 + { warm: -0.2, pale: -0.3, cool: 0.1, dim: 0.35 }[p.temperature ?? 'cool'] + 0.5 * (0.5 - (p.luminance ?? 0.5)) + 0.2 * ((p.edge ?? 0.5) - 0.5));
  const own = Object.fromEntries(KINDS.map((k, i) => [k, hash(seed * 0.731 + i * 5.77)])); // a song has its own part of wonderland: some rooms it keeps coming to, some it never finds
  own.board = 0.35 + 0.65 * own.board; // but the chessboard is in every song: see the end
  const stays = [], forms = new Map(), used = {}, visits = {}; let level = src[0]?.energy ?? 0.5;
  src.forEach((s, i) => {
    const e = s.energy, loud = s.role === 'climax' ? Math.max(0.85, e) : e, calm = s.role === 'release' || s.role === 'establish', secs = (s.until - s.at) / cps, form = s.form && !s.parts ? s.form : sounding(s).join() || `${i % 6}`;
    const jump = clamp(Math.abs(e - level) * 1.6), drop = i > 0 && e - level > 0.12; level = e;
    if (stays.length && secs < 6) { stays.at(-1).until = s.until; stays.at(-1).sec += secs; return; } // too short to be anywhere: the last room goes on through it
    // how many rooms this section is, and the bars it is divided at
    const want = lerp(32, 9, loud ** 1.15) * (calm ? 1.25 : 1) * lerp(0.85, 1.2, H(i, 3)), barS = secs / s.bars, unit = 4 * barS >= 6 ? 4 : 8, cuts = [0], n = Math.max(1, Math.round(secs / want));
    for (let k = 1; k < n; k++) { const b = Math.round((k * s.bars) / n / unit) * unit; if ((b - cuts.at(-1)) * barS >= 6 && (s.bars - b) * barS >= 6) cuts.push(b); }
    const slots = new Set(Object.keys(s.parts).filter((k) => s.parts[k].onsets > 0).map((k) => score.cast?.[k]?.slot)), has = (...k) => (k.some((x) => slots.has(x)) ? 1 : 0), known = forms.get(form);
    cuts.forEach((b, k) => {
      const at = s.at + ((s.until - s.at) * b) / s.bars, until = k + 1 < cuts.length ? s.at + ((s.until - s.at) * cuts[k + 1]) / s.bars : s.until, deep = clamp((at + until) / 2 / total), o = stays.length, prev = stays.at(-1), strange = clamp(0.08 + 0.72 * deep ** 0.9 + 0.3 * loud * deep + 0.14 * (H(o, 5) - 0.5)), dread = clamp(0.55 * dark + 0.45 * H(o, 6) * (0.6 + 0.6 * strange));
      const q = { loud, dread, strange, jump: k ? 0 : jump, kick: has('impulse'), mel: has('line', 'counter'), pad: has('field'), voice: has('grain') };
      let kind = o === chess ? 'board' : known?.[k]; if (!kind || kind === prev?.kind) { let m = -99; for (const K of KINDS) { if (K === prev?.kind) continue; const v = SUITS[K](q) + 1.5 * own[K] + 0.7 * H(o, K.length * 7 + KINDS.indexOf(K), 9) - 0.2 * (used[K] ?? 0) - (stays.at(-2)?.kind === K ? 0.5 : 0); if (v > m) { m = v; kind = K; } } }
      if (!known) { if (!forms.has(form)) forms.set(form, []); forms.get(form)[k] = kind; }
      used[kind] = (used[kind] ?? 0) + 1; const visit = (visits[kind] = (visits[kind] ?? -1) + 1), g = GATES[kind];
      stays.push({ at, until, sec: (until - at) / cps, i, kind, visit, seed: Math.floor(hash(KINDS.indexOf(kind) * 3.1 + (seed % 997)) * 1e6), loud, dread, strange, drop: !k && drop, inv: visit > 0 && H(o, 11) < 0.25 + 0.4 * strange, hour: Math.floor(H(o, 12) * 1e4), law: H(o, 13), gate: g[Math.floor(H(KINDS.indexOf(kind), visit % 2, 14) * g.length)], calm });
    });
  });
  // the chessboard is come to in the first minute, or nobody who stops early ever sees it: if the song did not go there itself, it is laid out again with one of its early stays (not the opening one, if there is another) on the board
  const early = stays.filter((s) => s.at / cps < 60).length;
  if (chess < 0 && stays.length > 1 && !stays.slice(0, early).some((s) => s.kind === 'board')) return planOf(score, early > 1 ? 1 + Math.floor(H(31) * (early - 1)) : 0);
  if (!stays.length) stays.push({ at: 0, until: total, sec: total / cps, i: 0, kind: 'wood', visit: 0, seed: 1, loud: 0.4, dread: 0.4, strange: 0.3, drop: false, inv: false, hour: 1, law: 0.4, gate: 'door', calm: true });
  for (let i = 0; i < stays.length; i++) if (stays[i + 1]?.kind === 'shaft' && !['shaft', 'hall', 'stairs'].includes(stays[i].kind) && H(i, 15) < 0.7) stays[i].gate = 'hole'; // one falls down a hole
  // ---- when gravity turns: on the phrase, in the loud part of the journey more; and in a quiet room it comes slowly to rest
  // Slowly, always (TURN seconds for a quarter): quick, it is not the room that turns over but the camera that falls. And never before the last turn is done
  const turns = [{ at: -1, to: 0, dur: 1 }], turn = (at, to) => { const a = turns.at(-1); turns.push({ at: Math.max(at, a.at + a.dur), to, dur: TURN * Math.sqrt(Math.abs(to - a.to) / (Math.PI / 2)) * cps }); };
  stays.forEach((s, o) => {
    const now = turns.at(-1).to, upright = Math.round(now / (Math.PI * 2)) * Math.PI * 2, bars = src[s.i].bars, bar = (src[s.i].until - src[s.i].at) / bars;
    if (s.loud < 0.55 || s.kind === 'shaft') { if (Math.abs(now - upright) > 0.1) turn(s.at + bar, upright); return; }
    const each = bar / cps < 1.6 ? 8 : 4; for (let t = s.at + each * bar, k = 0; t < s.until - 2.2 * cps; t += each * bar, k++) if (H(o, k, 21) < 0.2 + 0.6 * s.strange * s.loud && t >= turns.at(-1).at + turns.at(-1).dur) turn(t, turns.at(-1).to + (H(o, k, 22) < 0.5 ? -1 : 1) * (H(o, k, 23) < 0.25 * s.strange ? 1 : 0.5) * Math.PI);
  });
  return { total, cps, stays, turns };
}

export const stayAt = (plan, cyc) => { let lo = 0, hi = plan.stays.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (plan.stays[m].at <= cyc + 1e-9) lo = m; else hi = m - 1; } return lo; };
/** Which way is down, as the camera's roll. */
export function rollAt(plan, cyc) {
  let i = plan.turns.length - 1; while (i > 0 && plan.turns[i].at > cyc) i--; const b = plan.turns[i], a = plan.turns[i - 1]; if (!a) return b.to;
  return lerp(a.to, b.to, smooth(b.at, b.at + b.dur, cyc));
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
export const vec = { sub, dot, cross, unit, plus: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k] };

/** How fast a gate is gone through, in its own heights a second: the same on both sides of it. */
export const paceOf = (a, b) => lerp(0.42, 1.05, ((a?.loud ?? b.loud) + (b?.loud ?? a.loud)) / 2);
/** The camera on its way through a room at song cycle `cyc`: the look and the up of the moments around this one, evened out, so that a way that turns a corner in space turns us over slowly. Closer to a gate fewer moments, in it none: both sides of it have to agree. */
export function walk(room, stay, before, after, cyc) {
  const now = walkRaw(room, stay, before, after, cyc), cps = (stay.until - stay.at) / Math.max(0.5, stay.sec), w = Math.min(EVEN * cps, cyc - stay.at, stay.until - cyc); if (!(w > 1e-3)) return now;
  const f = [0, 0, 0], u = [0, 0, 0]; for (let k = -9; k <= 9; k++) { const a = k ? walkRaw(room, stay, before, after, cyc + (k / 10) * w) : now, g = 1 + Math.cos((k / 10) * Math.PI); for (let i = 0; i < 3; i++) { f[i] += g * a.fwd[i]; u[i] += g * a.up[i]; } }
  const fwd = unit(f); return { ...now, fwd, up: unit(sub(u, fwd.map((x) => x * dot(u, fwd)))) };
}
/** Where the way itself has us: { eye, fwd, up, size (how big whoever is looking is; 1 is a person), s, p }. */
function walkRaw(room, stay, before, after, cyc) {
  const T = Math.max(0.5, stay.sec), p = clamp((cyc - stay.at) / (stay.until - stay.at)), { path } = room, L = path.len, v0 = paceOf(before, stay) * room.enter.h * T, v1 = paceOf(stay, after) * room.gate.h * T;
  const s = (p ** 3 - 2 * p * p + p) * v0 + (3 * p * p - 2 * p ** 3) * L + (p ** 3 - p * p) * v1, F = path.at(s), size = lerp(room.size[0], room.size[1], s / L);
  const ahead = Math.min(4.5 * size, 0.85 * s + 1e-3), a = path.at(s + ahead), free = smooth(0, 3 * room.size[0], s), chord = unit(sub(a.p, F.p)); let fwd = unit(F.t.map((x, i) => x + (chord[i] - x) * free)); // in a gate we look straight along the way, or the two sides would not agree
  for (const l of room.looks) { const w = 0.72 * free * smooth(L, L - 3 * room.size[1], s) * smooth(l.s - l.w, l.s, s) * smooth(l.s + l.w, l.s, s); if (w > 0.001) { const d = unit(sub(l.p, F.p)); fwd = unit(fwd.map((x, i) => x * (1 - w) + d[i] * w)); } }
  // up is the way's own, turned as the look is turned from the way. Not what is left of it across the look: looking down a hole nothing is, and the picture flipped over in a frame
  const lean = dot(F.u, fwd) / Math.max(0.05, 1 + dot(F.t, fwd)), up = unit(F.u.map((x, i) => x - lean * (F.t[i] + fwd[i])));
  return { eye: F.p, fwd, up: unit(sub(up, fwd.map((x) => x * dot(up, fwd)))), axis: F.t, u: F.u, size, s, p };
}
