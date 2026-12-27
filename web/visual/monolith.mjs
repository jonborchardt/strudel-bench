// monolith: a film the song directs. One black slab, 4 by 9 by 1, that never moves, pulses or bends, photographed in
// one world after another. The picture is ray-traced in WebGL (web/visual/monolith/: gl.mjs the context, glsl.mjs and
// its neighbours the scenes), each frame a pure function of this state, so the stage, a seek and an export agree;
// where there is no WebGL (Node) draw() paints a plain 2D stand-in. The music is the editor, not the animator:
//   the plan (init)   the song's sections as acts of one story (the world before, the slab found, the machines built,
//                     the machine watching, the worlds visited, the gate, the passage, stillness), each act as shots
//                     measured in bars: a function of the score and its seed alone, so a seek lays out the same film
//   a shot            a camera move that is a function of how far through it the song is; long and unbroken
//   a montage         one camera move held across many worlds: the slab stays exactly where it is in the frame and
//                     the universe changes behind it, on every bar line and on every kick (and low boom)
//   the onsets        cut (kick), turn the view (snare), and lean on the picture very slightly (bass); they never
//                     move the slab. What the kicks cut is lost on a seek; what the bars cut is not.
import { clamp, lerp, decay, seed } from './kit.mjs';
import { createGL } from './monolith/gl.mjs';
import { SCENES } from './monolith/glsl.mjs';
import { posesOf } from './monolith/apes.mjs';

const TAU = Math.PI * 2;
const DEFAULT_SLOT = { drums: 'impulse', pitched: 'line', hit: 'grain', bass: 'ground', melody: 'line', pad: 'field', perc: 'grain', sample: 'impulse', fx: 'transition' };
/** A number in [0, 1) from integers: the plan's only randomness, so a seek and a play lay out the same film. */
export const hash = (...n) => { let h = 0x9e3779b9; for (const x of n) { h = Math.imul(h ^ (x | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; } return (h >>> 0) / 4294967296; };
const smooth = (u) => u * u * (3 - 2 * u);

// ---- the camera: every way of photographing the slab, as a function of progress u through the shot. Lenses in mm
// (full frame); `k` is the shot's own constants: sx the side it is taken from, a0 an angle, r a number in 0..1.
// Every position is inside the level ground round the slab (150 units), where all the worlds agree.
export const CAMS = {
  far: (u, k) => ({ ro: [k.sx * 60, 6 + 2 * u, 165 - 25 * u], ta: [k.sx * -12, 9, 0], mm: 16 }), // the slab well under 2% of the frame
  wide: (u, k) => ({ ro: [k.sx * (62 - 14 * u), 4.2, 150 - 46 * u], ta: [0, 10, 0], mm: 20 }),
  frontal: (u, k) => ({ ro: [0, 4.5, 64 - 34 * u], ta: [0, 4.5, 0], mm: 24 }), // symmetrical, tracking in
  low: (u, k) => ({ ro: [k.sx * 2.4, .5, 7.5 - 2.5 * u], ta: [0, 8 + 3 * u, 0], mm: 14 }), // up its face
  side: (u, k) => ({ ro: [k.sx * (58 - 12 * u), 3, 2 * u - 1], ta: [0, 4.6, 0], mm: 35 }), // edge on: impossibly thin
  orbit: (u, k) => { const a = k.a0 + k.sx * u * .9; return { ro: [Math.sin(a) * 40, 5.5 + 4 * u, Math.cos(a) * 40], ta: [0, 5, 0], mm: 24 }; },
  ground: (u, k) => ({ ro: [k.sx * (15 - 4 * u), 1, 36 - 3 * u], ta: [0, 5.2, 0], mm: 28 }), // stones in the foreground
  over: (u, k) => ({ ro: [k.sx * 3, 78 - 16 * u, 7], ta: [0, 0, 0], mm: 28 }), // its footprint from above
  tele: (u, k) => ({ ro: [k.sx * (44 - 8 * u), 5, 150 - 10 * u], ta: [0, 5.6, 0], mm: 85 }), // the ranges stacked up behind it
  approach: (u, k) => { const d = 150 * Math.pow(.07, u); return { ro: [k.sx * d * .12, 4.5 + d * .01, d], ta: [0, 4.5 + d * .03, 0], mm: 24 }; }, // one move from the horizon to the surface
  retreat: (u, k) => CAMS.approach(1 - u, k),
  // the creatures are photographed the way a film hides a suit: against the light, far off, past something nearer. No close-ups.
  aRocks: (u, k) => ({ ro: [-46 + 2 * u, 1.5, 42], ta: [0, 4.2, 0], mm: 50, f: .04 }), // watched from behind the stones
  aSil: (u, k) => ({ ro: [k.sx * (9 - 2 * u), 1.2, 52 - 3 * u], ta: [0, 4.4, 0], mm: 35 }), // dark shapes against the sunrise, the slab darker
  touch: (u, k) => ({ ro: [k.sx * (27 - 2 * u), 2., 8], ta: [0, 3.6, 1.2], mm: 35 }), // side on and well back: an arm goes out to it
  // the benchmark frames: each a composition with its own light (sun: bearing off the lens's heading, and height; f: how far the lens is open)
  mHero: (u, k) => ({ ro: [-7 - 2 * u, .9, 50 - 3 * u], ta: [4.5, 5.3, 1.3], mm: 24, sun: [-1.4, .24], f: .008 }), // the moon: raking light, the slab beside the home world
  dHero: (u, k) => ({ ro: [-9 - u, .75, 29 - 3 * u], ta: [1.6, 5.1, 0], mm: 20, sun: [.3, .125], f: .006 }), // the desert at sunrise: from the ground, the slab towering against the first light, its shadow coming at the lens
  iHero: (u, k) => ({ ro: [11 + u, 1., 34 - 3 * u], ta: [-3, 6.2, 0], mm: 20, sun: [-1.35, .2], f: .006 }), // the frozen moon: the giant and its rings over the slab, both of them in the ice
  gHero: (u, k) => ({ ro: [-24 + 2 * u, 9, 48 - 4 * u], ta: [-1, 5, 0], mm: 35, sun: [-1.2, .3] }), // deep space: a moon crossing in front of it, the galaxy behind
  gEdge: (u, k) => ({ ro: [k.sx * 3.4, 1 + 2.5 * u, 2.2], ta: [k.sx * 1.9, 4 + 2.5 * u, 0], mm: 20 }), // along one edge, and it does not end
  p: () => ({ ro: [0, 0, 0], ta: [0, 0, -1], mm: 18 }), // the passage has no camera but its heading
};
// the cameras of the scenes that are not about the slab, in those scenes' own units, and what else each scene is told (uP)
const SCENE_CAMS = {
  station: { // the station is 21 across and 26 long, its axis along z
    sFar: (u, k) => ({ ro: [k.sx * 80, 30, 150 - 24 * u], ta: [0, -6, 0], mm: 28 }), // dwarfed by what it orbits
    sFixed: (u, k) => ({ ro: [k.sx * -26, 9, 17], ta: [0, 0, -1], mm: 35 }), // the camera still, the station turning through it
  },
  eye: { // the lens is 2 across, facing +z, in a plate 4 by 6
    eWide: (u, k) => ({ ro: [k.sx * 1.5 * (1 - u), .4 * (1 - u), 30 - 9 * u], ta: [0, 0, 0], mm: 50 }),
    eFront: (u, k) => ({ ro: [0, 0, 10.5 - 3 * u], ta: [0, 0, 0], mm: 50 }), // dead centre
    eArc: (u, k) => { const a = k.sx * (.08 + .22 * u); return { ro: [Math.sin(a) * 9.5, .9 - .5 * u, Math.cos(a) * 9.5], ta: [0, 0, -.2], mm: 50 }; }, // a few degrees round it, never so far that the red is lost behind the barrel
  },
};
const PASSAGE = ['lines', 'frames', 'stars', 'aerial', 'fluid', 'halls'];
// the passage is one journey: g is how far through it (the gate's section is its first third), and everything follows g: it starts sparse, slow and dark, gathers speed and density, is at its fullest just before the end and lets go
const gOf = (sec, s) => (sec.act === 'passage' ? lerp(sec.g0 ?? 0, sec.g1 ?? 1, clamp(s.local / sec.bars)) : 0); // g0..g1: this section's share of the run of passage sections
// uP for a passage system: intensity, distance travelled, colour (white to red to violet to cyan to amber as it goes), layout
const passing = (shot, u, s, sec) => [(g => (.8 + .45 * smooth(clamp(g / .8))) * (1 - .5 * smooth(clamp((g - .93) / .07))))(gOf(sec, s)) * (.9 + .25 * s.kick), s.t * (1.3 + 1.6 * gOf(sec, s)) + countIn(sec.kicks, 0, s.local) * .4, 1 + gOf(sec, s) * 4.5 + countIn(sec.snares, 0, s.local) * .5, shot.seed % 7 + (shot.scene === 'lines' ? countIn(sec.kicks, 0, s.local) : Math.floor(countIn(sec.kicks, 0, s.local) / 4))];
const PARAMS = {
  ...Object.fromEntries(PASSAGE.map((n) => [n, passing])),
  gate: (shot, u, s) => shot.cam === 'approach' ? [clamp(u * u + .15 * s.kick), 1 + u + .5 * s.bass, u < .5 ? 1 : 0] : [0, (shot.cam === 'gEdge' ? 1 : .6) + .5 * s.bass, 1, 0],
  eye: (shot, u, s) => [1.15 + .05 * Math.sin(s.t * .37) + .5 * s.kick, .66 + .1 * Math.sin(s.t * .11 + shot.seed), .03 + .03 * Math.sin(s.t * .19), shot.seed % 2],
  station: (shot, u) => [shot.seed % 3, 1, 12.2 + 46 * (1 - u) * (1 - u), (shot.seed >> 3) % 3 === 0 ? 1 : 0],
};
// what a world needs set: the slab's size there (the camera scales with it, so its silhouette is the same in every
// world), how far it goes on below its base, the sun's height (radians, low to high), the exposure
const ENV = {
  desert: { el: [.1, .4] }, dawn: { el: [.1, .22] }, moon: { el: [.12, .35] }, ice: { el: [.15, .4], sink: 1 }, lava: { el: [.1, .3] },
  ocean: { el: [.25, .5], sink: 6 }, grass: { el: [.08, .22] }, giant: { el: [.15, .45], scale: 300 }, space: { el: [.1, .6] }, gate: { el: [.1, .6] },
};
// the print each scene gets: exposure, how much of the bright spreads in the lens, saturation
const LOOK = { moon: { expo: 1.1, bloom: .5 }, eye: { bloom: .9, expo: 1.2 }, station: { bloom: .3, expo: .6 }, lines: { bloom: .8 }, frames: { bloom: .8 }, halls: { bloom: .7 }, fluid: { bloom: .5 }, stars: { bloom: .6 }, gate: { bloom: .5 }, lava: { bloom: .5, expo: .8 } };
const WORLDS_ORDER = ['moon', 'ice', 'desert', 'lava', 'ocean', 'grass', 'giant', 'space'];
const sunOf = (el, az) => [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];

// ---- the plan. The film is about the slab: where it stands, who finds it, what it opens on. A section is an act of
// that; the sensor and the station are not acts but motifs, cut in for a moment where the music marks one.
/** The act each section plays: the world before it and its arrival, its finding, the worlds it stands on, the gate (the section before the last climax), the passage (the last climax: a song with two drops goes through at the second), stillness (the last, when the song lets go). */
export function actsOf(sections) {
  const n = sections.length;
  const peak = sections.findLastIndex((s) => s.role === 'climax'), top = peak >= 0 ? peak : sections.reduce((b, s, i) => (s.energy > sections[b].energy ? i : b), 0);
  let from = top; while (from > 2 && (sections[from - 1].energy ?? 0) >= .85 * (sections[top].energy ?? 1)) from--; // the passage is the whole loud run that ends in the climax: it begins on that run's first bar, not part way in
  return sections.map((s, i) => (i === 0 && n > 1 ? 'nature' : i >= from && i <= top && n > 2 ? 'passage' : i === n - 1 && i > top && n > 2 ? 'stillness' : i === from - 1 && i > 1 ? 'gateway' : i === 1 && from > 2 ? 'discovery' : 'worlds'));
}
/**
 * How a section is cut, from its act and how loud it is against the song's loudest (the score's energy is already
 * that ratio). The same onset means different things in each:
 *   stillness, contemplative   long shots, no cut but the shot's own end; a kick is only a breath in the exposure
 *   observational              the creatures' scene: the camera changes on phrases, never on a drum
 *   mechanical                 a new world every four bars, on the bar line
 *   montage                    match cuts on the bar and on every kick the score predicts
 *   acceleration               the gate: velocity grows through the section, kicks lean on it
 *   overwhelming               the passage: kicks change its layout, snares its colour
 */
export const modeOf = (act, energy, role) => (act === 'passage' ? 'overwhelming' : act === 'gateway' ? 'acceleration' : act === 'stillness' ? 'stillness' : act === 'discovery' ? 'observational' : act === 'nature' ? 'contemplative'
  : energy < .22 || role === 'release' ? 'contemplative' : energy < .56 ? 'mechanical' : 'montage');
/** The onsets a section's score predicts in its first two bars (they repeat): the hits that cut (a kick, a low boom) and the ones that turn (a snare). Bars from the section's start. */
function beatsOf(sec, slotOf) {
  const kicks = [], snares = [];
  for (const [name, p] of Object.entries(sec.parts ?? {})) for (const a of p.ahead ?? []) {
    if (a.role === 'pulse' || (slotOf[name] !== 'ground' && slotOf[name] !== 'line' && a.note !== undefined && a.note < 40)) kicks.push(a.at); else if (a.role === 'impact') snares.push(a.at);
  }
  const tidy = (x) => [...new Set(x.map((v) => Math.round(v * 1e3) / 1e3))].sort((a, b) => a - b);
  let k = tidy(kicks); while (k.length > 8) k = k.filter((_, i) => i % 2 === 0); // never more than four cuts a bar
  return { kicks: k, snares: tidy(snares) };
}
/** How many of a two-bar pattern's onsets fall in (from, to], the pattern repeating: the same answer on a seek as on a play. */
/** Bars since the last onset of a two-bar pattern at x (a long time when there is none). */
export const sinceIn = (list, x) => { if (!list.length) return 99; const r = x % 2; let best = 99; for (const v of list) { const d = r >= v ? r - v : r + 2 - v; if (d < best) best = d; } return best; };
export const countIn = (list, from, to) => { const n = (x) => Math.floor(x / 2) * list.length + list.filter((v) => v <= x % 2 + 1e-9).length; return list.length ? Math.max(0, n(to) - n(from)) : 0; };

const CONTEMPLATE = ['far', 'tele', 'wide', 'side', 'low', 'frontal'], SURVEY = ['wide', 'orbit', 'low', 'side', 'tele', 'over', 'frontal', 'ground'], MATCH = ['approach', 'orbit', 'low', 'side', 'frontal', 'retreat'];
const STILL = ['ice', 'ocean', 'lava', 'moon', 'desert', 'space'];
const HERO = { moon: 'mHero', desert: 'dHero', ice: 'iHero' }; // a world's composed shot, when it has one and there is time to hold it
// the first half of the gate's section: match cuts through the worlds
const mode0 = (w, bars, mk, seedN, index) => { const n = Math.max(1, Math.round(bars / 8)); return Array.from({ length: n }, (_, i) => mk(i, (i * bars) / n, bars / n, null, MATCH[(w.n + i) % MATCH.length], { montage: true })); };
/** A section's shots in bars. `w` counts the worlds visited so far, so the film does not go back to one until it has seen them all. */
function shotsOf(act, mode, bars, seedN, index, w) {
  const mk = (i, at, len, scene, cam, x = {}) => ({ at, bars: len, scene, cam, montage: false, mono: true, k: { sx: hash(seedN, index, i, 3) < .5 ? -1 : 1, a0: hash(seedN, index, i, 1) * TAU, r: hash(seedN, index, i, 1) }, seed: Math.floor(hash(seedN, index, i, 4) * 1e6), ...x });
  const whole = (seq) => { const W = seq.reduce((t, x) => t + x[2], 0); let at = 0; return seq.map(([scene, cam, wt, x], i) => { const shot = mk(i, at, (wt / W) * bars, scene, cam, x); at += shot.bars; return shot; }); };
  const each = (len, f) => { const n = Math.max(1, Math.round(bars / len)); return Array.from({ length: n }, (_, i) => f(i, (i * bars) / n, bars / n, n)); };
  if (act === 'nature') return each(8, (i, at, len, n) => mk(i, at, len, 'desert', i >= n / 2 ? ['dHero', 'wide', 'tele'][(i - Math.ceil(n / 2)) % 3] : ['far', 'ground'][i % 2], { mono: i >= n / 2 })); // the world before: the slab is not there, and then it is
  if (act === 'discovery') return whole([['dawn', 'wide', 3], ['dawn', 'aRocks', 3], ['dawn', 'orbit', 3], ['dawn', 'aSil', 3], ['dawn', 'touch', 4]]).map((x) => ({ ...x, sunW: [Math.PI + .4, .1] })); // one unbroken piece of behaviour, seen from five places
  if (act === 'gateway') { // the section before the passage: the worlds still, cut as its own loudness asks, then the gate for its second half, the approach ending as the slab fills the frame, on the last bar
    const half = bars / 2, first = mode0(w, half, mk, seedN, index), gate = [['gate', 'far', 2], ['gate', 'gHero', 3], ['gate', 'approach', 3]];
    let at = half; return [...first, ...gate.map(([scene, cam, wt], i) => { const shot = mk(20 + i, at, (wt / 8) * half, scene, cam); at += shot.bars; return shot; })];
  }
  if (act === 'passage') return each(2, (i, at, len) => mk(i, at, len, ['lines', 'frames', 'fluid', 'halls', 'lines', 'aerial', 'frames', 'stars'][(i + (w.p ?? 0)) % 8], 'p', { black: i === 0 && !w.p })).map((x, i, a) => (i === a.length - 1 ? (w.p = (w.p ?? 0) + a.length, x) : x)); // straight in: a breath of black, then light
  if (act === 'stillness') return each(12, (i, at, len) => mk(i, at, len, 'moon', ['mHero', 'far'][i % 2], { k: { sx: 1, a0: 1, r: .5 } })); // home is over the horizon from this side
  if (mode === 'montage') return each(8, (i, at, len) => mk(i, at, len, null, MATCH[(w.n + i) % MATCH.length], { montage: true }));
  return each(mode === 'mechanical' ? 4 : 8, (i, at, len) => { // the worlds, one at a time
    const still = mode !== 'mechanical'; // a long look goes to the worlds that can bear one
    const scene = still ? STILL[w.s++ % STILL.length] : WORLDS_ORDER[(w.n++ * 3 + (seedN % 8)) % WORLDS_ORDER.length];
    const cam = still && HERO[scene] ? HERO[scene] : (still ? CONTEMPLATE : SURVEY)[Math.floor(hash(seedN, index, i, 6) * 97 + i) % (still ? CONTEMPLATE : SURVEY).length];
    return mk(i, at, len, scene, cam, { appear: still && i === 0 && hash(seedN, index, i, 7) < .5 ? len / 2 : 0 }); // now and then it is not there, and then it is
  });
}
/**
 * The motifs: brief hard cuts laid over the shots. The sensor is seen only once a hand has been on the slab (the end
 * of the discovery; the first section's end when the song has none), then for about 3% of what is left, a quarter of
 * a second to two seconds at a time on a hit the score predicts, one longer look where the song is quietest. The
 * station is seen two or three times in all, a bar each, the slab enormous beyond it. All from the seed and the
 * score, so they fall on the same frames on a seek as on a play.
 */
function insertsOf(plan, sections, seedN, cps) {
  const bar = 1 / (cps || .5), total = plan.reduce((t, x) => t + x.bars, 0); // seconds a bar, bars in the song
  const touch = Math.max(0, plan.findIndex((x) => x.act === 'discovery')), after = plan.slice(touch + 1).reduce((t, x) => t + x.bars, 0);
  const EYES = ['eFront', 'eArc', 'eArc', 'eWide'], put = (sec, x) => { if (!sec.inserts.some((y) => x.at < y.at + y.bars + .5 && y.at < x.at + x.bars + .5)) sec.inserts.push(x); };
  const snap = (sec, at) => { const hits = [...sec.kicks, ...sec.snares], base = Math.floor(at / 2) * 2; let best = Math.round(at * 4) / 4; for (const h of hits) if (Math.abs(base + h - at) < Math.abs(best - at) + .2) best = base + h; return best; };
  const eye = (i, j, at, secs) => ({ at, bars: secs / bar, scene: 'eye', cam: EYES[Math.floor(hash(seedN, i, j, 11) * 4)], montage: false, mono: false, insert: true, k: { sx: hash(seedN, i, j, 12) < .5 ? -1 : 1, a0: 1, r: .5 }, seed: Math.floor(hash(seedN, i, j, 13) * 1e6) });
  if (plan.length > 1) put(plan[touch], eye(touch, 0, plan[touch].bars - 1.2 / bar, 1.2)); // the first look: the moment after the touch
  const quiet = plan.reduce((b, x, i) => (i > touch && i < plan.length - 1 && sections[i].energy < (sections[b]?.energy ?? 9) ? i : b), -1);
  plan.forEach((sec, i) => {
    if (i <= touch || !after) return;
    const n = Math.round((sec.bars / after) * (.022 * total * bar) / .9); // about 0.9 s each
    for (let j = 0; j < n; j++) {
      const long = i === quiet && j === 0, secs = long ? 3.4 : .25 + 1.75 * hash(seedN, i, j, 14) ** 2;
      const at = snap(sec, ((j + .25 + .5 * hash(seedN, i, j, 15)) / n) * sec.bars);
      if (at > .5 && at + secs / bar < sec.bars - .25) put(sec, eye(i, j + 1, at, secs));
    }
  });
  const worlds = plan.map((x, i) => i).filter((i) => plan[i].act === 'worlds'), want = Math.min(3, Math.max(worlds.length ? 1 : 0, Math.round((.02 * total * bar) / 2.4)));
  for (let j = 0; j < want; j++) {
    const i = worlds[Math.floor(((j + .5) / want) * worlds.length)], sec = plan[i], at = Math.max(1, Math.round(((j * .37 + .3) % 1) * (sec.bars - 2)));
    put(sec, { at, bars: Math.max(1, Math.round(2.4 / bar)), scene: 'station', cam: j % 2 ? 'sFixed' : 'sFar', montage: false, mono: true, insert: true, beyond: true, k: { sx: j % 2 ? 1 : -1, a0: 1, r: .5 }, seed: 8 + j * 9 });
  }
  for (const sec of plan) sec.inserts.sort((a, b) => a.at - b.at);
}
/** The whole film for a score: per section its act, how it is cut, its shots, its inserts and the hits its score predicts. */
export function planOf(score, seedN) {
  const sections = score.sections.length ? score.sections : [{ bars: 64, energy: .5, role: null, parts: {} }];
  const acts = score.sections.length ? actsOf(sections) : ['worlds'], slotOf = Object.fromEntries(Object.entries(score.cast ?? {}).map(([n, c]) => [n, c.slot])), w = { n: 0, s: 0 };
  const plan = sections.map((x, i) => { const mode = modeOf(acts[i], x.energy ?? .5, x.role); return { act: acts[i], mode, bars: x.bars, ...beatsOf(x, slotOf), shots: shotsOf(acts[i], mode, x.bars, seedN, i, w), inserts: [] }; });
  const run = plan.filter((x) => x.act === 'passage').reduce((t, x) => t + x.bars, 0); let done = 0;
  for (const x of plan) if (x.act === 'passage') { x.g0 = done / run; done += x.bars; x.g1 = done / run; }
  insertsOf(plan, sections, seedN, score.cps);
  return plan;
}

/** What the frame is, from the state: the scene and every uniform it takes. */
export function frameOf(s) {
  const sec = s.plan[s.sec] ?? s.plan[0];
  const shot = sec.inserts?.find((x) => s.local >= x.at && s.local < x.at + x.bars) ?? sec.shots.findLast((x) => x.at <= s.local + 1e-9) ?? sec.shots[0];
  const u = clamp((s.local - shot.at) / shot.bars);
  const cut = shot.montage ? Math.floor(s.local - shot.at) + countIn(sec.kicks ?? [], shot.at, s.local) : 0; // a montage: a new world on every bar line and every kick the score predicts
  let scene = shot.montage ? WORLDS_ORDER[(cut * 3 + shot.seed) % WORLDS_ORDER.length] : shot.scene;
  if (!SCENES[scene]) scene = 'space';
  const env = ENV[scene] ?? {}, k = env.scale ?? 1;
  const camOf = SCENE_CAMS[scene]?.[shot.cam] ?? CAMS[shot.cam] ?? CAMS.frontal;
  const cam = camOf(shot.montage ? u : smooth(u) * .5 + u * .5, shot.k), mid = camOf(.5, shot.k); // mid: where the lens is half way through the shot. The light is placed from there, once, and stays put in the world while the camera moves: a sun that followed the lens round an orbit turned the shadows with it, and the slab came loose from the ground
  // the light: from the side of the lens, or behind the slab, never flat on; each world has its own
  const hs = shot.seed + cut * 7, front = scene === 'station'; // a machine is lit from the lens's side, the slab from beside or behind
  const az = Math.atan2(mid.ro[0] - mid.ta[0], mid.ro[2] - mid.ta[2]) + (hash(hs, 1) < .5 ? -1 : 1) * (front ? lerp(.4, 1.2, hash(hs, 2)) : lerp(1.1, 2.5, hash(hs, 2)));
  const el = env.el ?? [.1, .5];
  const sun = shot.sunW ? sunOf(shot.sunW[1], shot.sunW[0]) : cam.sun ? // one sunrise for the whole of the discovery, low and behind the slab from where they come: its light does not jump from shot to shot
    sunOf(cam.sun[1], Math.atan2(mid.ta[0] - mid.ro[0], mid.ta[2] - mid.ro[2]) + cam.sun[0]) : sunOf(lerp(el[0], el[1], hash(hs, 3)), az); // a composed shot brings its own light
  const last = s.sec === s.plan.length - 1 && s.plan.length > 1, left = sec.bars - s.local;
  const uniforms = scene === 'dawn' ? { uA: posesOf(s.seedN, clamp(s.local / sec.bars), s.t) } : {};
  const look = LOOK[scene] ?? {}, quiet = sec.mode === 'contemplative' || sec.mode === 'stillness';
  // behind the station, far off and enormous: on the lens's own line past it, a little to one side, its foot well below
  const fw = [0, 1, 2].map((i) => mid.ta[i] - mid.ro[i]), fl = Math.hypot(...fw) || 1, beyond = shot.beyond ? [mid.ta[0] + (fw[0] / fl) * 1500 + (fw[2] / fl) * 420, mid.ta[1] + (fw[1] / fl) * 1500 - 150, mid.ta[2] + (fw[2] / fl) * 1500 - (fw[0] / fl) * 420, 30] : null;
  const there = shot.mono && s.local - shot.at >= (shot.appear ?? 0); // it can arrive in the middle of a shot: on a bar line, with no announcement
  return {
    scene, act: sec.act, mode: sec.mode, cam: shot.cam, u, cut, insert: !!shot.insert,
    shot: { // what the lens and the print are told
      pre: !!ENV[scene] && scene !== 'space' && scene !== 'gate', // the ground worlds march far: they get the depth pre-pass
      // exposure: in a quiet section a kick is a breath in it; in the passage every kick the score predicts is a flash
      uExpo: (look.expo ?? 1) * (1 + (quiet ? .05 : 0) * s.kick) * (sec.act === 'passage' ? 1 + .7 * Math.exp(-sinceIn(sec.kicks ?? [], s.local) / (s.cps || .5) * 9) : 1), uBloom: (look.bloom ?? .35) * (1 + .25 * s.bass), uSatur: look.satur ?? 1.06, uBars: 1, // in a quiet section a kick is a breath in the exposure; the bass leans on the bloom
      uFocus: Math.hypot(...cam.ro.map((x, i) => (x - (cam.focus ?? cam.ta)[i]) * k)), uAperture: (cam.f ?? 0) * k, // focus on the subject; f: how wide the lens is open (0: everything sharp)
      uFade: clamp(Math.min(s.t * .5, last ? left / 4 : 1, shot.black ? (s.local - shot.at - .2) * 8 : 1)), // in from black; out at the end; a held breath of dark past the gate
      uFlash: sec.act === 'passage' && (sec.g0 ?? 0) === 0 ? Math.exp(-Math.max(0, s.local - .3) * 5) * .9 * clamp((s.local - .25) * 20) : 0, // the one whiteout: out of the dark at the gate, into the passage
    },
    uniforms: {
      ...uniforms,
      uTime: s.t, uRo: cam.ro.map((x) => x * k), uTa: cam.ta.map((x) => x * k), uFov: cam.mm / 12, uRoll: 0,
      uSun: sun, uMono: beyond ?? [0, 0, 0, there && ENV[scene] ? k : 0], uYaw: 0, uSink: env.sink ?? 0,
      uBars: 1,
      uG: gOf(sec, s), uSince: (s.local - shot.at) / (s.cps || .5),
      uP: PARAMS[scene]?.(shot, u, s, sec) ?? [0, 0, 0, 0], uQ: [s.hat, s.bass, s.kick, s.snare],
    },
  };
}

// ---- the renderer: one per module instance (a page, or a listen worker), made when a world is first mounted
let G, wanted = [], scale = 1, lastDraw = 0, slow = 0, exporting = null, opened = -1;
// quality: how many lines the scene is traced at (never more than the canvas has), how many samples are taken across a
// pixel with an edge in it, and how careful the marches are (uQual). A page setting, kept in localStorage; live play may
// back off from it (adaptive), down to half the lines, when frames run slow. An export is always ultra and never backs off.
export const LEVELS = { low: { lines: 720, samples: 2, q: 0 }, medium: { lines: 1080, samples: 3, q: 1 }, high: { lines: 1440, samples: 9, q: 2 }, ultra: { lines: 2160, samples: 16, q: 3 }, native: { lines: Infinity, samples: 4, q: 2 } };
let level = 'medium', adaptive = true;
try { const l = globalThis.localStorage?.getItem('strudel:monolith-quality'); if (LEVELS[l]) level = l; adaptive = globalThis.localStorage?.getItem('strudel:monolith-adaptive') !== '0'; } catch { /* a worker, Node: the defaults */ }
const quality = {
  levels: Object.keys(LEVELS),
  get level() { return exporting ?? level; },
  set level(l) { if (LEVELS[l] && exporting) exporting = l; else if (LEVELS[l]) { level = l; scale = 1; slow = 0; try { globalThis.localStorage?.setItem('strudel:monolith-quality', l); } catch { /* not kept */ } } },
  get adaptive() { return adaptive; },
  set adaptive(on) { adaptive = !!on; scale = 1; slow = 0; try { globalThis.localStorage?.setItem('strudel:monolith-adaptive', on ? '1' : '0'); } catch { /* not kept */ } },
  /** The lines a frame h pixels tall is traced at, now. */
  lines: (h) => Math.max(2, Math.round(Math.min(LEVELS[quality.level].lines, h) * (exporting || !adaptive ? 1 : scale))),
};
const renderer = () => {
  if (G === undefined || G?.lost) { G = createGL(); if (G) G.start('space', SCENES.space); } // space builds in under a second: the picture while anything else is still building
  return G;
};
/** Scenes in the order the film needs them, two building at a time: the first is not held up by the twentieth. */
const pump = (g) => { while (wanted.length && g.building < 2) { const n = wanted.shift(); if (SCENES[n]) g.start(n, SCENES[n]); } };
const want = (names) => { const g = renderer(); if (!g) return; wanted = [...new Set([...names.flatMap((n) => (SCENES[n + '~'] ? [n + '~', n] : [n])), ...Object.keys(SCENES)])].filter((n) => !g.has(n)); pump(g); }; // a ground world's quick stand-in is built just ahead of it

export default {
  name: 'monolith',
  quality, // the page shows a pick for a world that has one

  /** Every scene built before the first frame, at full quality: an export awaits this, so no frame of a video is a stand-in and none is traced small. */
  async prepare(opts = {}) {
    const g = renderer(); if (!g) return;
    exporting = LEVELS[opts.quality] ? opts.quality : 'ultra'; scale = 1; // an export is ultra whatever the page is playing at, and never backs off
    const full = opts.scenes ?? Object.keys(SCENES).filter((n) => !n.endsWith('~')); // an export needs no stand-ins; a tool may name the few it wants
    for (const n of full) g.start(n, SCENES[n]);
    while (!full.every((n) => g.done(n))) await new Promise((r) => setTimeout(r, 30));
  },

  /** An export is over: back to the page's own quality. */
  release() { exporting = null; },

  init(score, rng, size) {
    const seedN = Math.floor(rng() * 2 ** 31), plan = planOf(score, seedN);
    const s = {
      size: { ...size }, cps: score.cps, seedN, plan,
      slotOf: Object.fromEntries(Object.entries(score.cast).map(([n, c]) => [n, c.slot])),
      t: 0, sec: 0, local: 0, energy: .5, kick: 0, snare: 0, hat: 0, bass: 0, // the four envelopes are all the onsets leave behind: accents, never cuts
    };
    seed(s, rng);
    want(plan.flatMap((x) => [...x.shots, ...x.inserts].map((y) => y.scene ?? 'moon'))); // the scenes start building when the world is mounted, in the order the film uses them
    return s;
  },

  step(s, dt, events, clock) {
    s.t = clock.cycle / s.cps; // the song's own time: the camera is where the song is
    s.sec = clock.index >= 0 ? clock.index : 0;
    s.local = clock.index >= 0 ? clock.bar + clock.barPhase : clock.cycle % 64;
    s.energy = clock.energy;
    s.kick = decay(s.kick, 6, dt); s.snare = decay(s.snare, 8, dt); s.hat = decay(s.hat, 14, dt); s.bass = decay(s.bass, 3, dt);
    for (const e of events) {
      const slot = s.slotOf[e.layer] ?? DEFAULT_SLOT[e.kind] ?? 'grain';
      const boom = slot === 'grain' && e.note !== null && e.note < 40; // a low hit from a part with no role counts as a kick
      if ((slot === 'impulse' && e.role === 'pulse') || boom) s.kick = 1;
      else if (slot === 'impulse' && e.role === 'impact') s.snare = 1;
      else if (slot === 'impulse') s.hat = 1;
      else if (slot === 'ground') s.bass = 1;
    }
  },

  draw(s, ctx, w, h) {
    const f = frameOf(s), g = renderer();
    if (g) {
      pump(g);
      if (adaptive && !exporting && typeof performance !== 'undefined') { // adaptive: a run of slow frames traces fewer lines, a run of quick ones more (never state: the picture is the same picture)
        const now = performance.now(), dt = now - lastDraw; lastDraw = now;
        if (dt < 200) { slow = clamp(slow + (dt > 24 ? 1 : dt < 18 ? -.25 : 0), -30, 30); if (slow > 20) { scale = Math.max(.5, scale - .1); slow = 0; } else if (slow < -20) { scale = Math.min(1, scale + .1); slow = 0; } }
      }
      const gh = quality.lines(h), gw = Math.max(2, Math.round((w * gh) / h));
      f.uniforms.uQual = LEVELS[quality.level].q; f.shot.samples = LEVELS[quality.level].samples;
      // still building (once per browser, then it is cached): the world's own quick variant, the same place from the same camera without its stones and shadows; failing that, the slab among the stars. Never a black frame or a stall
      const use = g.done(f.scene) ? f.scene : g.done(f.scene + '~') ? f.scene + '~' : 'space';
      // the film opens on its opening shot: if that is not built yet when play is pressed, the fade in from black waits for it (a few seconds, once per browser) and no other picture stands in
      if (s.t < opened) opened = -1;
      if (opened < 0 && !exporting) { if (use === 'space' && f.scene !== 'space' && s.t < 20) f.shot.uFade = 0; else opened = s.t; }
      if (opened > 0 && !exporting) f.shot.uFade = Math.min(f.shot.uFade, clamp((s.t - opened) * .5 + (opened < .5 ? 1 : 0)));
      if (g.render(use, gw, gh, f.uniforms, f.shot)) {
        ctx.drawImage(g.canvas, 0, 0, w, h);
        if (use !== f.scene) { const all = Object.keys(SCENES).filter((n) => !n.endsWith('~')); ctx.fillStyle = '#fff8'; ctx.font = `${Math.max(9, Math.round(h * .022))}px sans-serif`; ctx.fillText(`preparing scenes ${all.filter((n) => g.done(n)).length}/${all.length}`, w * .012, h * .975); } // say so, quietly
        return;
      }
    }
    // no WebGL: the composition in flat paint, so a frame is never blank
    const ro = f.uniforms.uRo, space = f.scene === 'space', dist = (Math.hypot(ro[0], ro[2]) || 1) / (f.uniforms.uMono[3] || 1), mh = clamp((9 * f.uniforms.uFov * .5) / dist, .01, 2) * h;
    const sky = ctx.createLinearGradient(0, 0, 0, h * .6);
    sky.addColorStop(0, space ? '#000' : '#2b4a86'); sky.addColorStop(1, space ? '#03040a' : '#d9b98c');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    if (!space) { ctx.fillStyle = '#7a4a26'; ctx.fillRect(0, h * .6, w, h * .4); }
    if (f.uniforms.uMono[3]) { ctx.fillStyle = '#000'; ctx.fillRect(w / 2 - (mh * 4) / 18, h * .6 - mh, (mh * 4) / 9, mh); }
  },
};
