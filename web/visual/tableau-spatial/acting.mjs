// What makes them people: a mouth that sings what the song plays, a face that keeps changing its mind, hands that do
// something else every two bars. Moods and gestures are functions of the bar alone, so a seek agrees with a play; only
// the mouths and the snare's jolt are kept in the state.
import { clamp, lerp, ease, decay } from '../kit.mjs';
import SUNG from '../../../lib/sung.json' with { type: 'json' };
const { floor, sin, abs } = Math, hash = (a, b) => { const x = sin(a * 269.5 + b * 183.3) * 43758.5453; return x - floor(x); }, soft = (t) => { const x = clamp(t); return x * x * (3 - 2 * x); };

// ---- singing. A vowel is how far the jaw drops and whether the lips push out (above 0) or draw wide (below)
export const VOWELS = [{ o: 1, p: 0 }, { o: 0.6, p: -0.9 }, { o: 0.78, p: 0.85 }, { o: 0.9, p: -0.4 }, { o: 0.4, p: 1 }];
const RANK = { voice: 4, line: 3, counter: 2, ground: 1, field: 0 }, REST = 1.6; // whose notes the mouths take: the highest that has sounded in the last REST seconds
export const mouths = () => ({ sing: [0, 1, 2].map(() => ({ o: 0, p: 0, to: 0, tp: 0, until: -1, flap: 0 })), syllable: 0, voiceRank: -1, voiceAt: -9, hit: 0, toss: 1 });
const CLIPS = Object.fromEntries(Object.values(SUNG.packs).flatMap(({ low, high, clips }) => Object.entries(clips).map(([n, track]) => [n, { low, high, track }])));
/** How wide each singer's mouth is at a song cycle, 0..1 by name, read off the clips the score says are playing (lib/sung.json). A function of the score alone, so a seek agrees with a play. */
export function lipsAt(sung, cps, cycle) {
  const out = {}; for (const e of sung) { if (e.at > cycle) break; if (cycle >= e.until) continue; const c = CLIPS[e.clip]; if (!c) continue; const k = floor(e.begin * c.track.length + ((cycle - e.at) / cps) * e.speed * SUNG.fps); if (k >= e.end * c.track.length) continue; const n = c.track.charCodeAt(k) - 48, her = n > 9, who = her ? c.high : c.low; out[who] = Math.max(out[who] ?? 0, (her ? n - 49 : n) / 9); } return out;
}
/** `cycle` is where the song is. With singers of its own (`s.sung`) their mouths follow their voices and nobody else's moves: s.sing[i] is s.singers[i]'s. */
export function sing(s, dt, events, cycle = 0) {
  s.hit = decay(s.hit, 7, dt);
  for (const e of events) {
    const slot = s.slotOf?.[e.layer] ?? { drums: 'impulse', bass: 'ground', melody: 'line', pad: 'field' }[e.kind] ?? 'grain';
    if (slot === 'impulse' && e.role === 'impact') { s.hit = 1; s.toss = -s.toss; }
    if (s.sung) continue;
    const voice = /voi?[cx]|vocal|speech|sing|choir|say/i.test(e.sound ?? ''), rank = voice ? RANK.voice : e.note === null || e.note === undefined ? undefined : RANK[slot]; if (rank === undefined || (rank < s.voiceRank && s.t - s.voiceAt < REST)) continue;
    if (s.t === s.voiceAt && rank === s.voiceRank && !voice) continue; // a chord is one syllable
    s.voiceRank = rank; s.voiceAt = s.t; s.syllable++; const V = VOWELS[floor(hash(s.syllable, (e.note ?? 0) + 1) * VOWELS.length)], loud = lerp(0.62, 1, s.energy) * lerp(0.7, 1, clamp(e.gain * e.velocity));
    for (let i = 0; i < 3; i++) { if (i && !(s.energy > 0.55 || rank === RANK.counter)) continue; // the others join in when the song is up
      const m = s.sing[i]; m.o *= 0.3; m.to = V.o * loud * (i ? 0.85 : 1); m.tp = V.p; m.flap = voice ? 1 : 0; m.until = s.t + clamp(e.dur * 0.9, 0.13, voice ? 8 : 1.4); }
  }
  if (s.sung) { const lips = lipsAt(s.sung, s.cps, cycle); s.sing.forEach((m, i) => { const o = lips[s.singers[i]] ?? 0; m.o = ease(m.o, o, 30, dt); m.p = ease(m.p, o > 0.1 ? VOWELS[floor(hash(floor((cycle / s.cps) * 5.5), i + 1) * VOWELS.length)].p : 0, 16, dt); }); return; }
  s.sing.forEach((m, i) => { const on = s.t < m.until, talk = m.flap ? 0.25 + 0.75 * abs(sin(s.t * 11 + i) * sin(s.t * 6.1 + 1)) : 1; m.o = ease(m.o, on ? m.to * talk : 0, on ? 26 : 11, dt); m.p = ease(m.p, on ? m.tp * (m.flap ? sin(s.t * 7.3) : 1) : 0, on ? 20 : 7, dt); });
}

// ---- moods: corners of the mouth, one corner over the other, the upper lip, pressed lips, brows, their tilt (above 0 angry), lids, cheeks
const mood = (o) => ({ smile: 0, skew: 0, upper: 0, press: 0, pucker: 0, jaw: 0, brow: [0, 0], tilt: 0, eyes: 0.9, squint: 0, ...o });
const M = {
  ecstatic: mood({ smile: 1.15, upper: 0.6, jaw: 0.07, brow: [2.6, 2.6], tilt: -0.12, squint: 0.5 }), fierce: mood({ smile: -0.35, upper: 1, jaw: 0.05, brow: [-1.7, -1.7], tilt: 0.36, squint: 0.4, eyes: 1 }),
  sly: mood({ smile: 0.6, skew: 0.75, brow: [-1, 2.7], tilt: 0.05, eyes: 0.75, squint: 0.5 }), haughty: mood({ smile: -0.45, press: 0.5, brow: [2.3, 2.3], eyes: 0.42 }),
  sneer: mood({ smile: -0.25, skew: 0.85, upper: 1.1, brow: [-1.5, 0.9], tilt: 0.2, eyes: 0.62, squint: 0.5 }), sneerLeft: mood({ smile: -0.25, skew: -0.85, upper: 1.1, brow: [0.9, -1.5], tilt: 0.2, eyes: 0.62, squint: 0.5 }), glare: mood({ smile: -0.55, press: 0.8, brow: [-2, -2], tilt: 0.4, eyes: 0.85, squint: 0.3 }), contempt: mood({ smile: -0.5, skew: -0.55, press: 0.4, brow: [1.6, 2.4], tilt: 0.06, eyes: 0.4 }), snarl: mood({ smile: -0.7, upper: 1.5, jaw: 0.08, brow: [-2, -2], tilt: 0.42, eyes: 1.05, squint: 0.6 }),
  longing: mood({ smile: -0.3, jaw: 0.03, brow: [1.3, 1.3], tilt: -0.34, eyes: 0.95 }), disgust: mood({ smile: -0.8, skew: 0.6, upper: 1.1, brow: [-1.3, 0.8], tilt: 0.16, eyes: 0.7, squint: 0.7 }),
}, QUIET = [M.contempt, M.sneer, M.glare, M.haughty, M.sly, M.sneerLeft, M.longing], UP = [M.snarl, M.sneer, M.fierce, M.ecstatic, M.glare, M.sneerLeft, M.disgust]; // a mean lot: one soft face in seven when it is quiet, one wild grin when it is loud
/** Somebody's face at a bar: a new one every two, crossed in half a bar, and worn at MOOD of its strength. */
const MOOD = 0.62, CALM = mood({ smile: -0.15, tilt: 0.12, brow: [-0.4, -0.4], eyes: 0.8 });
export function moodAt(id, bar, loud) {
  const k = floor(bar / 2), list = loud ? UP : QUIET, at = (n) => list[(((floor(hash(id, 4) * 7) + n * (id % 2 ? 3 : 5)) % 7) + 7) % 7], a = at(k - 1), b = at(k), w = soft((bar - k * 2) / 0.5), worn = (n, v, i) => (n === 'brow' ? lerp(CALM.brow[i], v, MOOD) : lerp(CALM[n], v, MOOD));
  return Object.fromEntries(Object.keys(b).map((n) => [n, n === 'brow' ? b.brow.map((v, i) => worn(n, lerp(a.brow[i], v, w), i)) : worn(n, lerp(a[n], b[n], w))]));
}

// ---- hands, one arm at a time: upper arm and forearm as directions, x away from the body
const G = { hang: [[0.36, -0.93, 0.05], [0.10, -0.92, 0.36]], hip: [[0.72, -0.66, -0.16], [-0.62, -0.74, 0.26]], pocket: [[0.46, -0.87, -0.14], [-0.22, -0.92, 0.32]], bent: [[0.42, -0.86, 0.16], [-0.12, 0.22, 0.94]], up: [[0.72, -0.30, 0.52], [0.08, 0.95, 0.26]], out: [[0.80, -0.52, 0.28], [0.72, 0.30, 0.60]], heart: [[0.45, -0.80, 0.34], [-0.66, 0.34, 0.66]] };
const SOFT = ['hang', 'hip', 'pocket', 'heart', 'bent', 'hang'], BIG = ['bent', 'up', 'hip', 'out', 'bent', 'heart'], TIGHT = ['heart', 'pocket', 'hang', 'heart']; // TIGHT: the arm on a neighbour's side
/** `taken`: is somebody standing on the left, on the right. */
export function gestureAt(id, bar, loud, taken) {
  const k = floor(bar / 2), w = soft((bar - k * 2) / 0.3), of = (n, side) => { const list = taken[side] ? TIGHT : loud ? BIG : SOFT; return G[list[floor(hash(id * 3.1 + side * 17, n) * list.length)]]; }, go = (part) => [0, 1].map((side) => { const a = of(k - 1, side)[part], b = of(k, side)[part]; return a.map((v, i) => lerp(v, b[i], w)); });
  return { arm: go(0), fore: go(1) };
}
