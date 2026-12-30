// Who dances in undead-spatial, as limner-spatial's settings: the flat world's nineteen (limner's undead cast, by their
// names) in what they were buried in, each a person first (folk) and then dead (`rot`); and the steps, as a body does
// them. The lead is one person twice: alive, and as they are by the end.
import { folk, personOf } from '../limner-spatial.mjs';
import { hash, mix3 } from '../troupe.mjs';

const SKINS = ['#8f9b7d', '#9aa38c', '#a7a58d', '#7f8b7a', '#a3a7a0', '#8d9a92', '#b0ab98', '#87907c', '#6f7a66', '#b3b7ae'];
const M = 'masculine', F = 'feminine';
// [body, years, hair, what they wear]
const WHO = {
  varsityJock: [M, 24, { style: 'crop', color: '#a98a52' }, { style: 'jacket', color: '#2a4f8f', under: '#d8d4c8', trim: '#e9e2d0', legs: '#5b6470' }],
  aerobicsInstructor: [F, 30, { style: 'curly', color: '#7a3d24' }, { style: 'tee', color: '#d8408a', trim: '#1fa39a', legs: '#1fa39a', sleeve: 0.12, wide: -0.3 }],
  flashdancer: [F, 26, { style: 'long', wave: 1, color: '#33211a' }, { style: 'sweater', color: '#8d8c87', scoop: 0.8, legs: '#2a282c', leg: 0.75 }],
  tuxGroom: [M, 38, { style: 'part', part: 0, color: '#1f1917' }, { style: 'suit', color: '#1b1a1f', under: '#e6dcc6', trim: '#5a1a2c', legs: '#1b1a1f', neck: 'bow', neckColor: '#5a1a2c' }, { style: 'moustache' }],
  powerExec: [F, 44, { style: 'bob', color: '#ddd3bb' }, { style: 'suit', color: '#6b3f98', under: '#d9b93a', legs: '#6b3f98', bottom: 'skirt', leg: 0.55, puff: 0.8, tie: false }],
  preppy: [M, 27, { style: 'part', part: 6, color: '#8a6a42' }, { style: 'sweater', color: '#c99a90', legs: '#b9a987', neck: 'scarf', neckColor: '#2f5d3a' }],
  jogger: [M, 35, { style: 'afro', color: '#171415' }, { style: 'jacket', color: '#2b62b8', under: '#d9b93a', trim: '#d9b93a', legs: '#2b62b8', front: 'zip' }],
  patient: [M, 74, { style: 'wispy', color: '#b9b6ae' }, { style: 'robe', color: '#b4c9c4', under: '#b4c9c4', legs: '#8d9a92', shoe: 'bare', leg: 0.4 }],
  bride: [F, 29, { style: 'long', length: 8, color: '#e4dcc8' }, { style: 'gown', color: '#d9d2c0', under: '#d9d2c0', trim: '#c2b394' }],
  punk: [M, 25, { style: 'mohawk', color: '#9c2f3a' }, { style: 'jacket', color: '#1d1b1e', under: '#5d5a55', legs: '#7a2a2a', chain: true, polish: 0.4 }],
  metalhead: [M, 32, { style: 'long', length: 6, color: '#3d2a1e' }, { style: 'jacket', color: '#7f95ad', under: '#1a1618', legs: '#7f95ad' }, { style: 'none', stubble: 1 }],
  discoGhoul: [M, 41, { style: 'swept', color: '#271c18' }, { style: 'tee', color: '#c9a53a', chain: true, metal: true, scoop: 0.7, legs: '#e0d8c6', wide: 0.9 }, { style: 'moustache' }],
  undertaker: [M, 63, { style: 'receding', color: '#8d8a86' }, { style: 'overcoat', color: '#1f1d1f', under: '#dcd6c8', legs: '#1f1d1f', trim: '#3a3436' }, { style: 'full', length: 1.2, color: '#8d8a86' }, 'tall'],
  soldier: [M, 28, { style: 'buzz', color: '#5b4030' }, { style: 'jacket', color: '#4a5a38', under: '#5c6b4a', legs: '#4a5a38', pockets: true }],
  newWaver: [M, 24, { style: 'crop', volume: 1.4, color: '#dccb9a' }, { style: 'suit', color: '#1f8f88', under: '#f1eee9', trim: '#c02a70', legs: '#26262c', tie: true }],
  goth: [F, 27, { style: 'bob', color: '#141216' }, { style: 'gown', color: '#1a171d', under: '#1a171d', trim: '#4d2338' }],
  surfer: [M, 23, { style: 'long', length: 4, color: '#d8c07c' }, { style: 'tee', color: '#c96f80', pattern: 'dots', patternColor: '#e8dcb8', legs: '#4f7f96', leg: 0.5, wide: 0.4 }],
  denimDiva: [F, 34, { style: 'curly', color: '#9a4f28' }, { style: 'jacket', color: '#9fb5c8', under: '#c96a92', legs: '#9fb5c8' }],
};
const blend = (a, b, t) => '#' + mix3(...[a, b].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))), t).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** What the grave does to a face and a coat, `seed` saying where. */
function rot(p, seed, skin) {
  const h = (k) => hash(seed, k);
  return { ...p, skin, blush: blend(skin, '#5b3a4a', 0.35), lips: blend(skin, '#3a2030', 0.62),
    build: { ...p.build, belly: Math.min(p.build.belly, 13), stoop: 0.25 + 0.35 * h(1), rolled: 1, bust: 0.7 * (p.build.bust ?? 0) },
    head: { ...p.head, hollow: 0.9 + 0.5 * h(2), sunken: 0.4 * h(3), folds: 0.5 + 0.4 * h(4), temples: -0.6, plump: 0 },
    eyes: { ...p.eyes, white: '#d8d9b8', iris: '#a9b59c', pupil: 0.11, irisSize: 0.9, bags: 1.3, depth: 0.7, socket: 0.9, lid: blend(skin, '#38283a', 0.6), lash: 0 },
    mouth: { ...p.mouth, gaps: 0.9, teeth: '#a08f58' }, hands: { bony: 1 }, uneven: { ...p.uneven, eye: 0.5 * (h(5) - 0.5), lid: 1.2 * (h(6) - 0.5), mouth: 1.2 * (h(7) - 0.5) },
    mark: { ...p.mark, mottle: 1, veins: 0.9, weather: 0.5, freckles: 0, ruddy: 0, flush: 0, ...(h(8) < 0.6 ? { scar: 1, scarX: (h(9) < 0.5 ? -1 : 1) * (5 + 4 * h(10)), scarY: h(11) < 0.5 ? 9 : -8, scarLength: 8 + 7 * h(12), scarTilt: 2 * h(13) - 1, scarColor: '#5a2230' } : {}) },
    hair: { ...p.hair, mess: 0.9, stray: 1, density: 0.8 }, outfit: { ...p.outfit, worn: 0.7, polish: Math.min(0.3, p.outfit.polish ?? 0) } };
}
const plain = (seed, body, years) => folk(seed, 'human', body, years), PLAIN = { hat: { style: 'none' }, glasses: { style: 'none' }, prop: { style: 'none' } };
export const NAMES = Object.keys(WHO);
export function corpseOf(name) {
  const n = NAMES.indexOf(name), [body, years, hair, outfit, beard, hat] = WHO[name], p = plain(700 + n * 3, body, years);
  return personOf(rot({ ...p, ...PLAIN, hair: { ...p.hair, curl: 0, ...hair }, brows: { ...p.brows, color: '#2a2422' }, beard: beard ? { ...p.beard, stubble: 0, ...beard } : { style: 'none', moustache: false, stubble: 0 }, outfit: { style: 'tee', boots: '#2b2422', soles: '#17120f', tie: false, ...outfit }, ...(hat ? { hat: { style: hat, color: '#1c1a1c', trim: '#3a3436' } } : {}) }, n + 1, SKINS[n % SKINS.length]));
}
/** The lead, in a red jacket: a young man the seed draws, and himself dead. */
export function leadOf(dead) {
  const p = plain(1207, M, 27), live = { ...p, ...PLAIN, skin: '#b5805a', blush: '#a8543c', lips: '#8a4a3c', mark: {}, hair: { style: 'crop', volume: 1.2, curls: undefined, color: '#1a1513' }, brows: { ...p.brows, color: '#1a1513' }, beard: { style: 'none', moustache: false, stubble: 0 }, outfit: { style: 'jacket', color: '#b81f28', under: '#1a1618', trim: '#e8e0cc', legs: '#1c191d', boots: '#1b1a1c', soles: '#0e0d0f', collar: 'stand', front: 'open', polish: 0.7 } };
  delete live.hair.curls; return personOf(dead ? rot(live, 3, SKINS[0]) : live);
}

// ---- the steps, by the names the flat world's routines use. Arms are directions with x outward, [their right, their left] as
// they face us; `go` is how far the step carries the body to the side and ahead, in cm; claws are fingers half shut on a bent wrist
const HANG = [0.24, -0.96, 0.06], LOW = [0.08, -0.95, 0.3], swap = (s) => ({ ...s, arm: [s.arm[1], s.arm[0]], fore: [s.fore[1], s.fore[0]], wrist: [s.wrist[1], s.wrist[0]], shrug: [s.shrug[1], s.shrug[0]], go: [-s.go[0], s.go[1]], twist: -s.twist, lean: -s.lean, headYaw: -s.headYaw, headRoll: -s.headRoll, hipRoll: -s.hipRoll });
const step = (o) => ({ arm: [HANG, HANG], fore: [LOW, LOW], wrist: [[0, 0, 0], [0, 0, 0]], shrug: [0, 0], curl: 0.15, go: [0, 0], twist: 0, lean: 0, bow: 0.04, drop: -3, headYaw: 0, headPitch: 0.05, headRoll: 0, hipRoll: 0, round: 1, ...o });
const CLAW = [0, -0.75, 0.75];
const armsRight = step({ arm: [[-0.42, 0.08, 0.9], [0.86, 0.22, 0.36]], fore: [[-0.72, 0.62, 0.3], [0.3, 0.93, 0.22]], wrist: [CLAW, CLAW], go: [24, 0], twist: 0.35, lean: -0.13, hipRoll: 0.09, drop: -9, headYaw: 0.5, headRoll: -0.14, curl: 0.19 });
export const STEPS = {
  rest: step({ curl: 0.06, drop: -1, round: 0 }), deadStill: step({ headRoll: 0.2, headPitch: 0.16, bow: 0.08 }), armsRight, armsLeft: swap(armsRight),
  thrillerClaw: step({ arm: [[0.5, -0.32, 0.8], [0.55, -0.1, 0.83]], fore: [[0.05, 0.62, 0.78], [0, 0.8, 0.6]], wrist: [CLAW, CLAW], go: [0, 20], twist: 0.2, bow: 0.16, drop: -11, headRoll: 0.12, headPitch: 0.02, curl: 0.2 }),
  clawSweep: step({ arm: [[0.5, -0.84, -0.2], [0.42, 0.9, 0.15]], fore: [[0.3, -0.86, 0.4], [-0.1, 0.86, 0.5]], wrist: [[0, 0, 0.4], CLAW], go: [-18, 6], twist: -0.5, lean: 0.16, drop: -8, headYaw: -0.4, headRoll: 0.15, curl: 0.18 }),
  clawsUp: step({ arm: [[0.74, 0.62, 0.25], [0.74, 0.62, 0.25]], fore: [[0.05, 0.96, 0.28], [0.05, 0.96, 0.28]], wrist: [CLAW, CLAW], bow: -0.08, drop: -5, headPitch: -0.16, shrug: [2.5, 2.5], curl: 0.18 }),
  zombieShuffle: step({ arm: [[0.06, -0.22, 0.97], [0.1, -0.08, 0.99]], fore: [[-0.08, -0.05, 1], [-0.02, 0.12, 0.99]], wrist: [[0, -0.7, 0.1], [0, -0.55, 0.1]], go: [8, 16], bow: 0.14, headRoll: 0.26, headPitch: 0.06, twist: 0.12, drop: -5, curl: 0.11 }),
  hunchedLurch: step({ arm: [[0.3, -0.95, 0.1], [0.2, -0.12, 0.97]], fore: [[0.12, -0.96, 0.25], [0, 0.2, 0.98]], wrist: [[0, 0, 0], CLAW], go: [-14, 18], bow: 0.42, round: 3, twist: -0.34, drop: -13, headPitch: -0.2, headRoll: -0.24, curl: 0.18 }),
  headSnapLeft: step({ arm: [[0.5, -0.8, 0.32], [0.5, -0.8, 0.32]], fore: [[0.1, -0.5, 0.86], [0.1, -0.5, 0.86]], wrist: [[0, -0.6, 0], [0, -0.6, 0]], headYaw: -1.05, twist: -0.12, drop: -7, shrug: [1.5, 1.5] }),
  theLean: step({ arm: [[0.4, -0.8, 0.45], [0.55, -0.72, 0.42]], fore: [[0.05, 0.1, 0.99], [0.1, 0.25, 0.96]], wrist: [CLAW, CLAW], lean: 0.24, hipRoll: -0.12, headRoll: -0.22, go: [-10, 0], drop: -5 }),
  shoulderShimmy: step({ arm: [[0.4, -0.9, 0.12], [0.34, -0.93, 0.1]], fore: [[0.05, -0.55, 0.83], [0.05, -0.7, 0.7]], shrug: [5, -1], lean: -0.07, headRoll: 0.1, twist: 0.16, go: [6, 0] }),
};
STEPS.headSnapRight = swap(STEPS.headSnapLeft);
/** From one step to the next, `k` of the way. */
export const between = (a, b, k) => { const f = (x, y) => (Array.isArray(x) ? x.map((v, i) => f(v, y[i])) : x + (y - x) * k); return Object.fromEntries(Object.keys(a).map((n) => [n, f(a[n], b[n])])); };
