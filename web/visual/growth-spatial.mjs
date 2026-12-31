// growth-spatial: growth in true 3D. One tree, from a sprout in the grass to a whole crown in blossom, in a clearing in
// an old forest, from one dusk to the next dawn; the song is what grows it and the last frame is the tree. The wind, the
// phases of the arrangement and the tune's light are growth.mjs's own (its init and step run here unchanged); the tree is
// not: the flat one is often hardly more than a stalk, so here the whole of it is planned from the seed
// (growth-spatial/tree.mjs) and the song decides how much of it is there. How much has been earned is a function of the
// cycle, by the sections' energy (earnedAt), and a kick is what spends it, so a seek and a play meet and every song ends
// on a whole tree:
//   a kick                the whole crown lifts and opens, and a soft pulse of light runs up the wood to the last twig; the
//                         tree shoots on; in the climax it blossoms by it
//   a snare               the crown is shaken to one side and swings back, and a few leaves come down
//   hats                  a third of the fireflies flare at once, the next third on the next one
//   a bass note           the same pulse goes out along the roots, which heave, and the grass goes down before it in a ring
//   a melody note         the crown leans to it, and the light in the sky with it: shadows and shafts sweep the clearing,
//                         pan the side and pitch the height
//   a pad                 the wind: gusts cross the grass and go through the crown; the mist thickens and the shafts stand
//   a boundary            a ring of wind goes out over the grass, and the camera travels to its next place
//   climax, release       blossom; then petals and leaves coming down
//   riser, dropout        the fireflies rise and the light swells; the light goes and only they are left
// Light on the plant comes as a soft pulse, never as a flash, and nothing on it bursts: both were tried and not wanted.
// The camera (cameraOf) is a function of the cycle and of a slow reading of how tall the tree is (stand), so no kick moves it. draw() reads the state
// and changes nothing: viewOf turns it into what the renderer is handed. Where there is no WebGL2 (Node, an old browser)
// the flat world's own picture is drawn instead.
import { clamp, ease, lerp, rgb, DEFAULT_SLOT } from './kit.mjs';
import flat from './growth.mjs';
import { hash } from './kaiju.mjs';
import { add, sub, times, mix, cross, unit } from './kaiju-spatial/scene.mjs';
import { placeOf, sizeAt, height } from './growth-spatial/tree.mjs';
import { createGL } from './growth-spatial/gl.mjs';
import { createQuality } from './glkit.mjs';

const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TRAVEL = 9, TAKE = 24, KEEP = 6, START = 0.004; // seconds a move of the camera takes, and a shot; how many of each blow are kept; what stands there at the first bar

/** What the song has earned, from the score alone: { at, until, from, to } in cycles and shares; loud sections grow more. */
export function earningOf(score) {
  const rows = score.sections.map((s) => ({ at: s.at, until: s.until, w: (s.until - s.at) * (0.55 + 0.9 * s.energy) })), all = rows.reduce((n, r) => n + r.w, 0); let sum = 0;
  if (!(all > 0) || !Number.isFinite(all)) return [];
  return rows.map(({ at, until, w }) => { const from = sum / all; sum += w; return { at, until, from, to: sum / all }; });
}
export function earnedAt(rows, cyc, cps) {
  if (!rows.length) return lerp(START, 1, 1 - Math.exp(-Math.max(0, cyc) / cps / 60)); // a pattern with no song behind it
  const r = rows.findLast((x) => x.at <= cyc) ?? rows[0], p = lerp(r.from, r.to, (cyc - r.at) / (r.until - r.at)); const q = clamp(p / 0.96); return lerp(START, 1, 0.25 * smooth(0, 1, q) + 0.75 * q ** 0.55 * smooth(-0.004, 0.06, q)); // a sprout for the first bars, then up
}

// ---------- the camera: how far off, how high, what height it looks at, all in tree heights; and the lens ----------
const VIEWS = [
  { d: 1.22, h: 0.13, at: 0.52, foc: 0.98 }, // from the grass
  { d: 0.52, h: 0.11, at: 0.74, foc: 0.62 }, // under it, looking up
  { d: 1.12, h: 0.84, at: 0.56, foc: 1.02 }, // level with the crown
  { d: 1.42, h: 0.36, at: 0.49, foc: 1.12 }, // the whole of it
  { d: 0.92, h: 1.26, at: 0.52, foc: 0.92 }, // from above
  { d: 0.80, h: 0.60, at: 0.66, foc: 1.25 }, // close to the branches
];
/** The film from the score alone: { at, until, view }. The first shot is from the grass, the last is the whole tree. */
export function shotsOf(score) {
  const out = []; let was = 0;
  score.sections.forEach((sec, i) => { const n = Math.max(1, Math.round((sec.until - sec.at) / score.cps / TAKE)); for (let j = 0; j < n; j++) { let v = out.length ? Math.floor(hash((score.seed ?? 1) * 7 + i, j + 5) * VIEWS.length) : 0; if (sec.role === 'climax' && j === 0 && out.length) v = 1; if (v === was && out.length) v = (v + 1) % VIEWS.length; was = v; out.push({ at: lerp(sec.at, sec.until, j / n), until: lerp(sec.at, sec.until, (j + 1) / n), view: v }); } });
  if (out.length > 1) out.at(-1).view = 3; return out;
}
export function cameraOf(s, cyc) {
  const tall = s.stand, sec = cyc / s.cps, i = Math.max(0, s.shots.findLastIndex((x) => x.at <= cyc)), view = (k) => VIEWS[s.shots[k]?.view ?? 0], span = (k) => (s.shots[k].until - s.shots[k].at) / s.cps, x = s.shots[i]; let p = view(i);
  const go = (a, b, k) => Object.fromEntries(Object.keys(a).map((n) => [n, lerp(a[n], b[n], k)])), T = (a, b) => Math.min(TRAVEL, span(a), span(b));
  if (x) { const since = (cyc - x.at) / s.cps, left = (x.until - cyc) / s.cps; if (i && since < T(i, i - 1) / 2) p = go(view(i - 1), p, smooth(-0.5, 0.5, since / T(i, i - 1))); else if (s.shots[i + 1] && left < T(i, i + 1) / 2) p = go(p, view(i + 1), smooth(-0.5, 0.5, -left / T(i, i + 1))); }
  const az = 3.75 + s.turn * sec + 0.10 * Math.sin(sec * 0.11), d = p.d * tall + 0.55, X = Math.sin(az) * d, Z = Math.cos(az) * d; // never quite still
  return { eye: [X, height(X, Z) + Math.max(0.20 + 0.03 * tall, p.h * tall) + 0.02 * tall * Math.sin(sec * 0.17), Z], at: [0, height(0, 0) + p.at * tall, 0], foc: p.foc };
}

// ---------- one night: [share of the song, bearing and height of the light, its colour, what the shade has, the mist, the sky low and high, stars, moon, cloud] ----------
const NIGHT = [
  [0.00, 0.55, 0.36, [3.3, 1.62, 0.66], [0.155, 0.150, 0.215], [0.126, 0.078, 0.063], [0.484, 0.223, 0.105], [0.10, 0.13, 0.28], 0.10, 0, 0.9],
  [0.17, 0.70, 0.16, [2.7, 0.92, 0.32], [0.110, 0.110, 0.190], [0.088, 0.046, 0.048], [0.341, 0.124, 0.081], [0.05, 0.07, 0.19], 0.45, 0, 0.8],
  [0.25, 0.75, 0.10, [0, 0, 0], [0.060, 0.080, 0.150], [0.023, 0.025, 0.042], [0.074, 0.056, 0.087], [0.020, 0.032, 0.090], 0.9, 0, 0.5],
  [0.25, 5.10, 0.70, [0, 0, 0], [0.060, 0.080, 0.150], [0.023, 0.025, 0.042], [0.074, 0.056, 0.087], [0.020, 0.032, 0.090], 0.9, 1, 0.5],
  [0.34, 5.25, 0.80, [1.35, 1.80, 2.75], [0.036, 0.056, 0.108], [0.017, 0.026, 0.044], [0.037, 0.056, 0.099], [0.010, 0.018, 0.052], 1.2, 1, 0.35],
  [0.70, 5.85, 0.62, [1.40, 1.84, 2.70], [0.038, 0.058, 0.110], [0.018, 0.027, 0.045], [0.040, 0.059, 0.102], [0.011, 0.020, 0.056], 1.2, 1, 0.4],
  [0.77, 5.95, 0.55, [0, 0, 0], [0.075, 0.095, 0.160], [0.032, 0.036, 0.055], [0.105, 0.087, 0.112], [0.035, 0.055, 0.130], 0.8, 1, 0.6],
  [0.77, 2.45, 0.10, [0, 0, 0], [0.075, 0.095, 0.160], [0.032, 0.036, 0.055], [0.105, 0.087, 0.112], [0.035, 0.055, 0.130], 0.8, 0, 0.6],
  [0.87, 2.60, 0.24, [3.2, 1.45, 0.62], [0.135, 0.145, 0.215], [0.113, 0.080, 0.071], [0.508, 0.273, 0.167], [0.12, 0.20, 0.40], 0.2, 0, 0.9],
  [1.00, 2.75, 0.46, [4.1, 2.75, 1.55], [0.200, 0.225, 0.290], [0.100, 0.098, 0.100], [0.52, 0.42, 0.36], [0.13, 0.27, 0.60], 0, 0, 0.8],
];
/** The hour at share `p` of the song. The sun is out of the sky, not only low, when the moon takes its place. */
export function hourOf(p) { let i = NIGHT.findLastIndex((n) => n[0] <= p); i = Math.min(Math.max(0, i), NIGHT.length - 2); const a = NIGHT[i], b = NIGHT[i + 1], u = a[0] === b[0] ? 0 : clamp((p - a[0]) / (b[0] - a[0])), k = u * u * (3 - 2 * u); return a.map((x, j) => (Array.isArray(x) ? mix(x, b[j], k) : j === 9 ? x : lerp(x, b[j], k))); }

/** Everything the renderer needs for one frame, read off the state: plain numbers and arrays. */
export function viewOf(s) {
  const place = placeOf(s.tree), [tall, wide] = sizeAt(place, s.grown), { eye, at, foc } = cameraOf(s, s.cyc), fwd = unit(sub(at, eye)), right = unit(cross(fwd, [0, 1, 0])), up = cross(right, fwd), F = (a) => new Float32Array(a);
  const hour = hourOf(s.part), [, az, el, keyC, amb, fogC, low, top, stars, moon, cloud] = hour, lit = (1 - 0.62 * s.dark) * (1 + 0.35 * s.riser), b = az + 0.55 * s.pull[0], e = clamp(el + 0.22 * s.pull[1], 0.09, 1.25), key = [Math.sin(b) * Math.cos(e), Math.sin(e), Math.cos(b) * Math.cos(e)];
  const sap = mix([1, 0.62, 0.16], rgb(s.pal.field, 0.95, 0.55), 0.22), bud = mix(rgb(s.pal.line, 0.90, 0.68), [1, 0.62, 0.74], 0.35), green = mix([0.062, 0.120, 0.026], times(rgb(s.pal.field, 0.5, 0.45), 0.5), 0.14);
  const beats = F(KEEP * 4), bass = F(KEEP * 4), hits = F(KEEP * 4), hitK = F(KEEP), foot = height(0, 0);
  s.beats.forEach((x, i) => { const a = s.t - x.t; beats.set([a, x.g * Math.exp(-a * 0.9) * smooth(3, 2, a)], i * 4); });
  s.lows.forEach((x, i) => { const a = s.t - x.t; bass.set([a, x.g * smooth(2.6, 1.6, a)], i * 4); });
  s.hits.forEach((x, i) => { const a = s.t - x.t; hits.set([...x.p, a], i * 4); hitK[i] = x.g * smooth(4, 3, a); });
  const wave = s.t - s.wave, wind = clamp(0.10 + 0.8 * s.breath) * (1 - 0.85 * s.dark), size2 = Math.max(tall * 0.56, wide) + 1.2;
  return {
    t: s.t, place, eye, right, up, fwd, foc, g: s.grown, tall, key, keyC: times(keyC, lit), amb: times(amb, lit), fogC: times(fogC, lit), fog: 0.0085 + 0.006 * s.breath, low: times(low, lit), top: times(top, lit), sky: [stars, moon, cloud, 0], haze: (moon ? 0.0030 : 0.0022) * (1 + 0.9 * s.breath),
    sap, bud, green, bloom: s.open, fall: s.shed, wind: [Math.sin(s.from), Math.cos(s.from), wind, s.blown], lean: [s.lean[0], s.lean[1], 0, 0], beats, bass, hits, hitK, wave: [wave * 13, wave < 2.4 ? smooth(2.4, 1, wave) : 0, 0, 0],
    hats: [s.flare[0], s.flare[1], s.riser, s.flare[2]], shade: [size2, foot + tall * 0.52], expo: 1.25,
  };
}

const quality = createQuality('growth', { low: { lines: 480, steps: 10, grass: 0.5 }, medium: { lines: 720, steps: 16, grass: 1 }, high: { lines: 1080, steps: 22, grass: 1 }, ultra: { lines: 2160, steps: 40, grass: 1 } }, 'high');
let G; // undefined: not asked for yet; null: there is no WebGL2 here
const renderer = () => { if (G === undefined || G?.lost) { try { G = createGL(); } catch (e) { console.error(e.message); G = null; } } return G; };
const laidOut = (score) => ({ shots: shotsOf(score), earning: earningOf(score), loudest: Math.max(...score.sections.map((x) => x.energy)), energies: score.sections.map((x) => x.energy) });

export default {
  name: 'growth-spatial',
  quality, // the page shows a pick for a world that has one
  async prepare() { quality.pin(); renderer(); }, // an export is drawn at the best there is, whatever the page plays at
  release() { quality.unpin(); },
  // tree: the seed of the place; grown, due: how much of it is there and how much a kick has asked for; part: how far the song is; beats, lows, hits: the last kicks, bass notes and forks that gave;
  // flare: the fireflies' three thirds; pull, lean: where the tune has the light and the crown; shine: a note just now; breath, blown, from: how hard the wind is, how far it has gone and where to; budding, open: how much blossom the climax has called for and how much there is; shed: how many leaves are coming down; stand: the height the camera goes by; fresh: nothing has been stepped yet
  init(score, rng, size) {
    const tree = Math.abs(Math.floor(score.seed ?? 0)) % 1000;
    return { ...flat.init(score, rng, size), ...laidOut(score), tree, turn: (hash(score.seed ?? 1, 3) < 0.5 ? -1 : 1) * 0.026, cyc: 0, part: 0, fresh: true, stand: sizeAt(placeOf(tree), START)[0], grown: START, due: START, beats: [], lows: [], hits: [], flare: [0, 0, 0], next: 0, count: 0, pull: [0, 0], lean: [0, 0], shine: 0, breath: 0, blown: 0, from: 6.28 * hash(score.seed ?? 1, 4), wave: -9, open: 0, budding: 0, shed: 0 };
  },
  rescore(s, score) { Object.assign(s, laidOut(score), { cps: score.cps, total: score.total, roles: score.sections.map((x) => x.role ?? 'none'), slotOf: Object.fromEntries(Object.entries(score.cast).map(([n, c]) => [n, c.slot])) }); },
  step(s, dt, events, clock) {
    flat.step(s, dt, events, clock); s.cyc = clock.cycle; s.part = s.earning.length ? clamp(clock.cycle / s.earning.at(-1).until) : (clock.cycle / s.cps / 240) % 1;
    const earned = earnedAt(s.earning, s.cyc, s.cps), role = s.roles[clock.index] ?? 'none', full = role === 'climax' || (s.energies.length > 1 && s.energies[clock.index] === s.loudest);
    if (s.fresh) { s.fresh = false; s.grown = s.due = earned; s.stand = sizeAt(placeOf(s.tree), earned)[0]; if (s.part > 0) s.open = s.budding = s.roles.slice(0, Math.max(0, clock.index)).includes('climax') ? 0.6 : 0; } // where a seek lands, the tree is as far along as if it had been played
    const spend = () => { s.due = Math.max(s.due, earned); };
    for (const e of events) {
      const slot = s.slotOf[e.layer] ?? DEFAULT_SLOT[e.kind] ?? 'grain', g = clamp(0.45 + 0.6 * e.gain * e.velocity, 0.45, 1.25);
      if (slot === 'impulse' && e.role === 'impact') {
        const { forks } = placeOf(s.tree), n = forks.filter((f) => f.b < s.grown).length, f = n ? forks[Math.floor(hash(s.count++, s.tree + 17) * n)] : null, [tall] = sizeAt(placeOf(s.tree), s.grown);
        s.hits.push({ t: s.t, g, p: f ? [...f.p] : [0, height(0, 0) + tall * 0.8, 0] }); spend();
      } else if (slot === 'grain' || e.role === 'grain') { s.flare[s.next] = 1; s.next = (s.next + 1) % 3; } else if (slot === 'impulse') { s.beats.push({ t: s.t, g }); spend(); if (full) s.budding = Math.min(1, s.budding + 0.07); } else if (slot === 'ground') s.lows.push({ t: s.t, g });
      else if ((slot === 'line' || slot === 'counter') && e.note !== null) s.shine = Math.max(s.shine, slot === 'line' ? 1 : 0.5);
    }
    for (const k of ['beats', 'lows', 'hits']) if (s[k].length > KEEP) s[k] = s[k].slice(-KEEP);
    if (clock.boundary) s.wave = s.t;
    if (earned - s.due > 0.02) s.due = earned - 0.02; // with no kick to spend it, it still grows, a little behind
    s.grown = Math.max(s.grown, ease(s.grown, s.due, 5, dt)); s.stand = ease(s.stand, sizeAt(placeOf(s.tree), s.grown)[0], 0.8, dt);
    if (full) s.budding = Math.min(1, s.budding + dt * 0.02); else if (role === 'release') s.budding = Math.max(0.4 * Math.min(1, s.budding * 2.5), s.budding - dt * 0.03);
    s.open = ease(s.open, s.budding, 1.6, dt); s.shed = ease(s.shed, role === 'release' ? 0.55 : 0, 0.25, dt);
    for (let i = 0; i < 3; i++) s.flare[i] = ease(s.flare[i], 0, 7, dt); s.shine = ease(s.shine, 0, 1.8, dt); s.breath = ease(s.breath, s.wind.level, 1.6, dt); s.blown += dt * (0.8 + 1.4 * s.breath);
    const x = clamp((s.light.tx / s.aspect - 0.5) / 0.35, -1, 1), y = clamp(1 - (s.light.ty - 0.1) / 0.25 - 0, -1, 1) , a = 3.75 + s.turn * s.cyc / s.cps, k = 0.35 + 0.65 * s.shine, side = x * k + 0.7 * y * (1 - Math.abs(x)) * k; // which way is right depends on where we stand
    s.pull[0] = ease(s.pull[0], x * 0.6 + 0.4 * y, 1.8, dt); s.pull[1] = ease(s.pull[1], y, 1.8, dt); s.lean[0] = ease(s.lean[0], -Math.cos(a) * side, 3, dt); s.lean[1] = ease(s.lean[1], Math.sin(a) * side, 3, dt);
  },
  draw(s, ctx, w, h) {
    const g = renderer(); if (!g) { flat.draw(s, ctx, w, h); return; }
    const q = quality.frame(h, globalThis.performance?.now() ?? 0), gh = q.lines, gw = Math.max(2, Math.round((w * gh) / h));
    g.render(viewOf(s), gw, gh, q);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(g.canvas, 0, 0, w, h);
  },
};
