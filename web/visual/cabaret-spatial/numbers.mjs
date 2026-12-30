// The programme of cabaret-spatial: which motion capture clips it dances and where their beats are, the numbers (who stands
// where, doing what), and the film of them (planOf), all from the score, so a seek, a play and an export agree.
import { clamp, lerp } from '../kit.mjs';
import { hash } from '../troupe.mjs';
import { DANCES, parseBvh, clipOf, loadDance } from '../limner-spatial.mjs';
const { sin, cos, PI, floor, round, log, abs, max, min } = Math;

// ---- the clips. [pulses in the loop, the second at which the hips are lowest on one of them], measured from the files:
// the strongest regular up and down of the hips. That moment is put on the song's beat
export const CLIPS = {
  charleston: [8, 0.22], 'charleston-side': [4, 0.18], 'charleston-fancy': [4, 0.03], salsa: [14, 0.54], 'salsa-basic': [8, 0.47], lambada: [12, 0.29], whirl: [6, 0.25],
  'chicken-dance': [10, 0.30], indian: [7, 0.07], 'indian-steps': [4, 0.42], ballerina: [4, 1.06], 'bear-dance': [21, 0.06], 'animal-dance': [4, 0.40], 'cartoon-dance': [17, 0.24], 'party-steps': [20, 0.18], party: [21, 0.11],
  'jumping-jacks': [4, 0.36], hops: [12, 0.37], 'front-kicks': [4, 0.85], happy: [8, 0.24], laughing: [4, 0.56], conducting: [6, 0.37], bird: [8, 0.23], gorilla: [14, 0], monkey: [11, 0.44], 't-rex': [2, 0.85], swimming: [2, 0.17], teapot: [9, 0.31],
  moonwalk: [4, 0.09], strut: [4, 0.76], attitude: [2, 0.35], 'cartoon-walk': [4, 0.03], bouncy: [2, 0.70], 'wild-legs': [2, 0.44], 'wild-arms': [2, 0.64],
  'old-man': [2, 0.10], limp: [4, 0.29], shy: [2, 0.57], lady: [2, 0.18], 'wait-old': [6, 0.63], bow: [0, 1.35], curtsey: [0, 1.75],
};
/** name -> clip, once it is here. The page fetches them (`fetchClips`); a test reads the files and puts them in. */
export const clips = new Map();
export const clipFrom = (name, text) => clips.set(name, clipOf(parseBvh(text), DANCES[name]));
let asked = null;
export const fetchClips = () => (asked ??= Promise.all(Object.keys(CLIPS).map((n) => loadDance(n).then((c) => clips.set(n, c)))).catch((e) => { asked = null; throw e; }));
/** The second of a clip `beats` into a dance at `spb` seconds a beat: as many of its pulses to a beat (or beats to a pulse) as keep it nearest the speed it was danced at, each landing on the beat and held there a little. */
export function secondOf(name, beats, spb) {
  const c = clips.get(name), [n, low] = CLIPS[name], p = c.duration / n; let m = 1; for (const q of [0.25, 0.5, 2, 4]) if (abs(log((p * q) / spb)) < abs(log((p * m) / spb))) m = q;
  return low + (beats - (0.35 / (2 * PI)) * sin(2 * PI * beats)) * m * p;
}

// ---- the numbers. `at(i, n, o)` is where the i-th of n stands, o = { b: beats into it, t: seconds, h: a hash of this number,
// go(clip): how far those legs have walked } -> { x, z, yaw, y?, pitch?, lag? in beats, wire? }; `clip(i, k, h)` what they
// dance in its k-th shot; `n` how many; `loud` the energy it is for; `shots` the ways it is filmed (cameraOf)
const pick = (l, x) => l[floor(clamp(x, 0, 0.9999) * l.length)], rows = (i, n, wide, z = 60, deep = 120) => { const f = Math.ceil(n / 2), back = i >= f, m = back ? n - f : f, j = back ? i - f : i; return { x: (j - (m - 1) / 2 + (back ? 0.5 : 0) - 0.25) * wide, z: back ? z - deep : z, yaw: 0 }; };
/** The lanes they walk in, the cloth of the wings hanging between them (LEGS): as far apart as an arm swings (a cane swings further: it stays in the wings), and none before the last, where the limp goes. */
const LANES = [135, 33, -69, -195];
const lane = (i, n, o, clip, dir, lanes = 4) => { const L = i % lanes, d = dir(L), W = 1500, x = (floor(i / lanes) + 0.21 * L) * (W / Math.ceil(n / lanes)) + d * o.go(clip); return { x: ((((x + W / 2) % W) + W) % W) - W / 2, z: LANES[L], yaw: d * PI / 2, lane: true }; };
const WALKS = ['cartoon-walk', 'wild-legs', 'strut', 'moonwalk', 'bouncy', 'attitude', 'lady'], ZOO = ['gorilla', 'chicken-dance', 't-rex', 'monkey', 'bird', 'bear-dance', 'animal-dance', 'teapot'];
const SHUFFLE = ['shy', 'lady', 'old-man', 'limp'];
const walkIn = (L, h) => WALKS[(L * 3 + floor(h * 10)) % WALKS.length];
export const NUMBERS = {
  // they come on, at their own pace: the last time tonight anybody acts their age
  entrance: { n: 8, loud: 0.1, once: true, shots: ['house', 'track', 'solo', 'wide'], clip: (i) => SHUFFLE[i % 4], at: (i, n, o) => lane(i, n, o, SHUFFLE[i % 4], (L) => (L % 2 ? -1 : 1)), face: ['neutral', 'tired', 'skeptical', 'smile'] },
  charleston: { n: 8, loud: 0.65, shots: ['wide', 'low', 'track', 'solo', 'wing'], clip: (i, k) => ['charleston', 'charleston-side', 'charleston-fancy'][k % 3], at: (i, n) => rows(i, n, 135) },
  salsa: { n: 6, loud: 0.5, shots: ['mid', 'solo', 'close', 'low'], clip: (i, k) => (k % 2 ? 'salsa-basic' : 'salsa'), at: (i, n) => rows(i, n, 200, 40, 150) },
  // every walk there is, across the stage, a lane each, both ways, some of them backwards
  parade: { n: 10, loud: 0.45, shots: ['wide', 'track', 'low', 'mid'], clip: (i, k, h) => walkIn(i % 4, h), at: (i, n, o) => lane(i, n, o, walkIn(i % 4, o.h), (L) => (L % 2 ? -1 : 1)) },
  zoo: { n: 8, loud: 0.6, shots: ['wide', 'solo', 'close', 'solo', 'low'], clip: (i) => ZOO[i], at: (i, n) => rows(i, n, 175, 60, 150) },
  // seen from the flies: a wheel of them, turning
  wheel: { n: 8, loud: 0.7, shots: ['top', 'low', 'top', 'wing'], clip: (i, k) => ['jumping-jacks', 'swimming', 'whirl'][k % 3], at: (i, n, o) => { const a = (i / n) * 2 * PI + 0.09 * o.b, r = 150 + 20 * sin(o.b * PI / 8); return { x: sin(a) * r, z: 10 + cos(a) * r, yaw: a }; } },
  // one behind another, each an eighth of a beat late, so that it is all one person with sixteen arms
  arms: { n: 8, loud: 0.4, shots: ['front', 'front', 'wing', 'close'], clip: (i, k) => ['jumping-jacks', 'wild-arms'][k % 2], at: (i) => ({ x: 0, z: 125 - 46 * i, yaw: 0, lag: 0.125 * i }) },
  // some of them on wires, and some of them glad they are not
  wires: { n: 9, loud: 0.55, shots: ['wide', 'mid', 'flight', 'wide'], clip: (i, k) => (i < 4 ? (i === 3 ? 'ballerina' : i === 1 ? 'bird' : 'swimming') : k % 2 ? 'party' : 'happy'), at: (i, n, o) => (i < 4 ? { x: (i - 1.5) * 185 + 70 * sin(o.b * PI / 8 + i), z: -40 - 30 * (i % 2), y: 178 + 26 * sin(o.b * PI / 4 + i * 1.7), yaw: (i % 2 ? -1 : 1) * 0.75 * cos(o.b * PI / 8 + i), pitch: i === 0 || i === 2 ? 1.05 : 0.25, wire: true } : { x: (i - 6) * 140, z: 85, yaw: 0, lag: i }) },
  // one in front, the rest beside themselves
  star: { n: 9, loud: 0.35, shots: ['mid', 'star', 'close', 'star'], clip: (i, k, h) => (i ? ['happy', 'party-steps', 'laughing', 'conducting'][i % 4] : pick(['cartoon-dance', 'moonwalk', 'party', 'gorilla', 'whirl'], (h + k * 0.21) % 1)), at: (i, n) => { if (!i) return { x: 0, z: 110, yaw: 0 }; const a = ((i - 1) / (n - 2) - 0.5) * 2.5; return { x: 380 * sin(a), z: 130 - 270 * cos(a), yaw: -0.5 * a, lag: i * 0.5 }; } },
  couples: { n: 8, loud: 0.3, shots: ['mid', 'duo', 'wide', 'duo'], clip: (i, k) => (k % 2 ? 'charleston-side' : 'lambada'), at: (i, n, o) => { const p = floor(i / 2), s = i % 2 ? -1 : 1, a = 0.10 * o.b * (p % 2 ? -1 : 1) + p, c = [(p - 1.5) * 235, p % 2 ? -70 : 50]; return { x: c[0] + s * 46 * sin(a), z: c[1] + s * 46 * cos(a), yaw: a + (s > 0 ? PI : 0) }; } },
  gym: { n: 8, loud: 0.8, shots: ['wide', 'low', 'solo', 'mid'], clip: (i, k) => ['jumping-jacks', 'front-kicks', 'hops'][k % 3], at: (i, n) => ({ ...rows(i, n, 170, 60, 150), lag: 0 }) },
  // the walking frames. Not from a clip: hands have to stay on what they hold (framed in the world)
  frames: { n: 7, loud: 0.5, frames: true, shots: ['wide', 'low', 'track', 'solo'], clip: () => null, at: (i, n) => ({ x: (i - (n - 1) / 2) * 128, z: 40, yaw: 0 }) },
  finale: { n: 12, loud: 1, shots: ['house', 'mid', 'low', 'wide', 'track', 'close'], clip: (i, k) => ['cartoon-dance', 'chicken-dance', 'jumping-jacks', 'party-steps'][k % 4], at: (i) => { const r = floor(i / 4); return { x: ((i % 4) - 1.5 + (r % 2 ? 0.5 : 0) - 0.25) * 165, z: 115 - 112 * r, yaw: 0 }; } },
};

/** The film: [{ at, bars (within its section), i (section), name, h, first (of the company), loud, shots: [{ at, len, kind, side, who }] }] in order, times in bars of the section. */
export function planOf(score) {
  const seed = (score.seed ?? 1) % 997, cps = score.cps || 0.5, src = score.sections.length ? score.sections : Array.from({ length: 24 }, (_, i) => ({ at: i * 8, until: i * 8 + 8, bars: 8, energy: 0.3 + 0.6 * hash(i, 5) })), used = {}, plan = [];
  src.forEach((s, i) => {
    const bar = (s.until - s.at) / s.bars / cps, big = s.role === 'climax'; let len = 8; while (len * bar > 24 && len > 2) len /= 2; while (len * bar < 9 && len < 64) len *= 2;
    for (let at = 0; at < s.bars - 1e-6;) {
      let bars = min(len, s.bars - at); if (s.bars - at - bars < len / 2) bars = s.bars - at;
      const o = plan.length, end = i === src.length - 1 && at + bars > s.bars - 1e-6, loud = clamp(big ? max(0.85, s.energy) : s.energy), h = hash(seed + o * 3.1, 7); let name = !o ? 'entrance' : end || (big && !at) ? 'finale' : null;
      if (!name) { let best = -99; for (const [k, N] of Object.entries(NUMBERS)) { if (N.once || k === plan[o - 1].name) continue; const v = -0.6 * abs(N.loud - loud) - 0.9 * (used[k] ?? 0) + 0.9 * hash(seed + o * 7.7, k.length * 5 + k.charCodeAt(0)); if (v > best) { best = v; name = k; } } }
      used[name] = (used[name] ?? 0) + 1;
      const N = NUMBERS[name], want = lerp(6.5, 3.2, loud) / bar, step = max(bars / 16, 2 ** round(Math.log2(want))), count = max(1, round(bars / step)), shots = Array.from({ length: count }, (_, k) => ({ at: (k * bars) / count, len: bars / count, kind: N.shots[k % N.shots.length], side: hash(seed + o * 5.3, k + 20) < 0.5 ? -1 : 1, who: hash(seed + o * 2.9, k + 60) }));
      plan.push({ at, bars, i, name, h, first: (o * 5) % 12, loud, shots }); at += bars;
    }
  });
  return plan;
}
