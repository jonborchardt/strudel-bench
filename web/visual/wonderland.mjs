// wonderland: rooms inside rooms, and laws that do not hold. We go through it without a cut: every room ends in something
// that has another room in it (a door, a looking-glass, a keyhole, a cup, a burrow), seen through it from a long way off
// and then gone into. Which rooms, how long in each and when we go through is the song's (wonderland/journey.mjs, from the
// score alone); what the rooms are is wonderland/rooms.mjs. The place has its own physics, and the band decides when it changes:
//   a kick          is weight: everything loose is thrown and is down again on the next beat, a ring runs out through the
//                   floor, and the whole view swings on its plumb-line
//   a snare         turns things into other things: one of four sets of them goes over (doors swing, cards turn, white roses
//                   are red ones, chessmen move, small is large), and the black squares are the white ones
//   a bass note     is the building: walls and ground swell and draw in along our way, by as much as it is loud
//   hats            the clocks tick, one tick each; whatever is falling through the air shivers
//   a melody note   lights and opens what is of its note (a mushroom's gills, a flower, a lamp: the same phrase is the same
//                   ones in the same order), leans all that grows, and turns our head the way the line goes
//   a pad           lightens things until they lift
//   a voice         the light goes out of the place and there is a grin in it
//   a riser         winds space up round our way and folds the ground over us; the next section lets it go
//   silence         everything comes to rest; and after a while we are not alone
// In a loud section gravity itself turns, on the phrase (journey.mjs turns). `strange` grows with the song.
// draw() reads the state and changes nothing. Without WebGL2 (Node, an old browser) a flat picture is drawn.
import { clamp, lerp, decay, ease } from './kit.mjs';
import { createQuality } from './glkit.mjs';
import { jobOf } from './caldera.mjs';
import { planOf, stayAt, rollAt, walk, smooth, vec } from './wonderland/journey.mjs';
import { roomOf } from './wonderland/rooms.mjs';
import { createGL } from './wonderland/gl.mjs';

const { sub, dot, cross, unit, plus } = vec, hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, times = (a, k) => a.map((x) => x * k), F = (a) => new Float32Array(a);
const NEAR = 0.03;

/** A camera carried through a gate: where it is, seen from the other side. `g` the gate, `room` what it opens on. */
export function through(cam, g, room) {
  const E = room.path.at(0), k = room.enter.h / g.h, d = sub(cam.eye, g.p), over = (v, z = 1) => [0, 1, 2].map((i) => z * (dot(v, g.r) * E.r[i] + dot(v, g.u) * E.u[i] + dot(v, g.n) * E.t[i]));
  return { ...cam, eye: plus(E.p, over(d, k)), fwd: over(cam.fwd), up: over(cam.up), right: over(cam.right), axis: over(cam.axis), u: over(cam.u), down: over(cam.down), size: cam.size * k, s: 0 };
}

/** Where we are and how we are held: the way's own camera, and what the band does to it. The same on both sides of a gate. */
export function cameraOf(s, i = s.at, cyc = s.cyc) {
  const { plan } = s, stay = plan.stays[i], room = roomOf(stay, s.look), w = walk(room, stay, plan.stays[i - 1], plan.stays[i + 1], cyc), r0 = unit(cross(w.fwd, w.up)), u0 = cross(r0, w.fwd), t = s.t;
  const yaw = 0.13 * s.lean + 0.035 * Math.sin(t * 0.23 + 1), pitch = 0.05 * Math.sin(t * 0.17) - 0.03 * s.drop + 0.05 * s.rise, fwd = unit(plus(plus(w.fwd, r0, yaw), u0, pitch)), r1 = unit(cross(fwd, u0)), u1 = cross(r1, fwd), ro = rollAt(plan, cyc) + 0.055 * s.sway + 0.04 * Math.sin(t * 0.13) * (0.4 + s.odd), c = Math.cos(ro), q = Math.sin(ro);
  const up = r1.map((x, k) => u1[k] * c + x * q), right = r1.map((x, k) => x * c - u1[k] * q); return { ...w, eye: w.eye, fwd, up, right, down: unit(up.map((x, k) => -x * 0.8 - w.u[k] * 0.2)), room, stay };
}

/** Everything the renderer needs for one frame, read off the state. */
export function viewOf(s) {
  const { plan, t } = s, next = plan.stays[s.at + 1]; let cam = cameraOf(s), room = cam.room, stay = cam.stay; const secs = (stay.until - s.cyc) / plan.cps, open = smooth(4.6, 1.1, secs);
  // ---- through, or nearly: is there anything left to see of this side?
  let g = room.gate, to = sub(g.p, cam.eye), left = dot(to, g.n), beyond = next && Math.hypot(...to) < room.sight * 0.95 && left > 0 ? roomOf(next, s.look) : null;
  if (beyond && left < NEAR * 3.2 * cam.size) { cam = through(cam, g, beyond); room = beyond; stay = next; beyond = null; }
  const str = s.odd, wind = (k) => Math.sin(t * k + s.seed), hush = s.hush, laws = {
    uKick: F(s.kicks.concat(Array(4).fill(null)).slice(0, 4).flatMap((k) => (k ? [t - k.t, k.g, 15, s.beat] : [99, 0, 15, 1]))), uFlip: s.flipE, uBend: [0.55 * s.wind[0] + 0.25 * wind(0.31), 0.55 * s.wind[1] + 0.25 * wind(0.27), clamp(0.55 * s.haze + 1.1 * s.rise + 0.18 * str * (1 - s.still), 0, 1.6), s.low],
    uSpin: [s.tumble, s.cardsE, clamp(0.25 + 0.75 * str), open], uNote: F(s.noteE), uSwap: 0.5 - 0.5 * Math.cos(Math.PI * s.swapE), uTick: [s.tickE, 0.34 * Math.cos(Math.PI * s.beats), str, s.still],
    uWarp: [s.hand * (0.045 * str * wind(0.11) + 0.15 * s.rise), 0.45 * str * str * wind(0.083) + 0.62 * s.rise, clamp(0.03 * str + 0.17 * s.low * (0.45 + 0.75 * str), 0, 0.26), s.breath],
  };
  const spot = s.grin && grinOf(s, cam, room, stay);
  const look = (c, r, st, more = {}) => {
    const L = r.light, dim = (1 - 0.62 * hush) * (1 - 0.30 * s.still) * (s.dark ? 0.35 : 1), D = (p) => (p[0] - c.eye[0]) ** 2 + (p[1] - c.eye[1]) ** 2 + (p[2] - c.eye[2]) ** 2, lamps = r.lamps.map((l) => ({ l, w: l.i / (D(l.p) + 4) })).sort((a, b) => b.w - a.w), last = lamps[10]?.w ?? 0, ls = lamps.slice(0, 10), uL = new Float32Array(40), uLc = new Float32Array(40);
    ls.forEach(({ l, w }, i) => { const n = l.note >= 0 ? s.noteE[l.note] : 0, f = l.i * (0.55 + 1.5 * n) * (0.92 + 0.08 * Math.sin(t * 9 + l.k * 30)) * (1 - (last / w) ** 2) * (1 - 0.5 * hush); uL.set([...l.p, l.r], i * 4); uLc.set([...times(l.c, f), 0], i * 4); });
    const about = plus(c.eye, c.fwd, r.shadow * 0.62 * Math.max(0.7, c.size)), thick = L.fog * (1 + 0.55 * s.haze + 0.9 * hush), hs = r.gate, sh = r.gate.shape;
    return { room: r, eye: c.eye, fwd: c.fwd, up: c.up, right: c.right, s: c.s, uKeyD: L.dir, about, shade: r.shadow * Math.max(0.7, c.size), grin: null, motes: motesOf(s, r, c, st), ...more, u: {
      uSz: c.size, uNear: NEAR * c.size, uKeyC: times(L.key, dim * (1 + 0.45 * s.flash)), uSky: times(L.sky, (0.5 + 0.5 * dim) * (1 + 0.25 * s.flash)), uGnd: times(L.gnd, 0.5 + 0.5 * dim), uZen: times(L.zen, 0.4 + 0.6 * dim), uHor: times(L.hor, (r.inside ? 0.30 : 1) * (0.35 + 0.65 * dim) * (1 - 0.45 * hush)),
      uFog: [thick, r.inside ? 0 : 0.10, r.floor ?? c.eye[1] - 3, L.air * (1 + 0.6 * s.haze)], uSkyK: [L.sun, L.stars ?? 0, r.lone ? 0.75 : 0.9, 0.12 * s.flash], uWe: c.eye, uAx: c.axis, uAu: c.u, uDown: c.down, uL, uLc, uLn: ls.length, uHasR: 0, uGlass: 0, uClip: [0, 0, 0, 1], uGrin: spot ? [...(more.spot ?? spot.p), spot.k] : [0, 0, 0, 0],
      uGp: hs.p, uGr: hs.r, uGu: hs.u, uGn: hs.n, uGs: [hs.w, hs.h / 2, sh + 1, st.hour % 2], uGk: [hs.kind === 'mirror' ? open : 1, hs.kind === 'mirror' ? 1 : 0, 1, s.kicks[0] ? s.kicks[0].g * Math.exp(-(t - s.kicks[0].t) * 5) : 0], ...more.u } };
  };
  const main = look(cam, room, stay, spot ? { grin: spot.u } : {}); let gate = null, glass = null;
  if (beyond) { // it is only worth drawing if it is in the frame
    const z = dot(to, cam.fwd), x = Math.abs(dot(to, cam.right)), y = Math.abs(dot(to, cam.up)), m = g.h * 1.2, seen = z + m > 0 && x - m < (Math.max(z, 0) + m) * (0.9 / foc(s, cam)) && y - m < (Math.max(z, 0) + m) * (0.51 / foc(s, cam)), shut = g.kind === 'door' && open < 0.002;
    if (seen && !shut) { const c = through(cam, g, beyond), E = beyond.path.at(0); gate = look(c, beyond, next, { u: { uClip: [...E.t, -dot(E.t, E.p)] } }); main.u.uGk[2] = g.h / beyond.enter.h; }
  }
  if (!gate) main.u.uGs[2] = beyond || next ? main.u.uGs[2] : 0; // nothing after the last room: its gate is only a thing
  if (room.mirror) { // the gallery in the glass keeps other laws: what is loose there is up, its snare falls on the other beat, its clocks run back
    const { p, n } = room.mirror, back = (v) => plus(v, n, -2 * dot(v, n)), c = { ...cam, eye: plus(cam.eye, n, -2 * dot(sub(cam.eye, p), n)), fwd: back(cam.fwd), up: back(cam.up), right: back(cam.right), axis: back(cam.axis) };
    if (dot(cam.fwd, n) < 0.75) { glass = look(c, room, stay, { u: { uGlass: 1, uClip: [...n, -dot(n, p) - 0.32], uBend: [-laws.uBend[0], -laws.uBend[1], clamp(0.35 + laws.uBend[2] + 0.8 * str, 0, 1.8), laws.uBend[3]], uFlip: s.flipE.map((x) => x + 1), uTick: [-s.tickE * 1.5, -laws.uTick[1], 1, 0], uWarp: [laws.uWarp[0] - 0.05 * str, laws.uWarp[1], laws.uWarp[2] * 1.5, -s.breath], uKeyC: times(main.u.uKeyC, 1.15), uHor: main.u.uHor.map((x, i) => x * [1.5, 0.7, 1.2][i]), uSky: main.u.uSky.map((x, i) => x * [1.5, 0.8, 1.1][i]), uGs: [1, 1, 0, 0] } }); main.u.uHasR = 1; }
  }
  const focus = 4.2 * cam.size, soft = lerp(0.0050, 0.0020, cam.size), ca = 0.010 * str + 0.022 * s.rise + 0.010 * s.flash;
  return { t, foc: foc(s, cam), laws, main, gate, glass, expo: 1.25 * (1 - 0.10 * hush), lens: [focus, soft, ca, clamp(0.15 + 0.55 * hush + 0.3 * s.still)], grade: [1, 1, 1, 1.04 + 0.22 * str - 0.3 * s.still] };
}
/** The lens: wider the faster and the smaller we are; and a drop throws it open. */
const foc = (s, cam) => lerp(0.80, 0.66, s.loud) * lerp(0.90, 1, (cam.size - 0.4) / 0.5) * (1 + 0.14 * s.hush - 0.16 * s.drop - 0.10 * s.rise);

function motesOf(s, r, c, st) {
  const [a, b] = r.motes, k = s.flick, tint = (m) => (m === 1 ? r.pal.rose : m === 4 ? r.pal.lamp : [1, 1, 1]), n = { 0: 260, 1: 90, 2: 240, 3: 34, 4: 220 }; const o = [a, b].filter((x) => x !== undefined).map((m, i) => ({ n: Math.round(n[m] * (i ? 0.35 + 0.65 * st.strange : 1) * (0.35 + 0.65 * s.loud + 0.3 * s.rise)), v: [m, 1, s.gone, k], c: tint(m) })); if (a !== 0) o.push({ n: 120, v: [0, 1, s.gone * 0.5, k], c: [1, 1, 1] }); return o;
}
/** The grin: hung in the room where it was first there, ahead of us and to one side, as long as the voice goes on. */
function grinOf(s, cam, room, stay) {
  const G = s.grin; if (G.at !== s.at || G.k < 0.004) return null; const P = room.path.at(G.s), side = G.side, z = room.inside ? 0.75 : 1, p = plus(plus(P.p, P.r, side * 1.55 * cam.size * z), P.u, (0.62 + 0.25 * G.high) * cam.size), D = Math.hypot(...sub(p, cam.eye)), near = smooth(1.2, 2.6, D / cam.size); if (dot(sub(p, cam.eye), cam.fwd) < 0) return null;
  const size = (0.95 + 0.35 * stay.strange) * cam.size * z, k = G.k * near; return { p, k: 0.55 * k, u: { uAt: [...p, size], uTilt: 0.22 * side + 0.06 * Math.sin(s.t * 0.7), uGr2: [k, clamp(0.25 + 0.5 * s.hush + 0.35 * s.noteE.reduce((a, b) => Math.max(a, b), 0)), smooth(0.45, 1, G.age / 2.2) * (G.age % 3.7 < 0.13 ? 0.1 : 1), Math.sin(s.t * 0.4)], uD: 1 } };
}

const quality = createQuality('wonderland', { low: { lines: 480, steps: 8 }, medium: { lines: 720, steps: 12 }, high: { lines: 1080, steps: 16 }, ultra: { lines: 2160, steps: 24 } }, 'medium');
let G; // undefined: not asked for yet; null: there is no WebGL2 here
const renderer = () => { if (G === undefined || G?.lost) { try { G = createGL(); } catch (e) { console.error(e.message); G = null; } } return G; };

/** Without WebGL, and for the seconds the first build of the shaders takes: doors within doors, turning. */
function flat(s, ctx, w, h) {
  ctx.fillStyle = '#07060b'; ctx.fillRect(0, 0, w, h); for (let i = 9; i > 0; i--) { const z = (i - (s.cyc % 1)) / 9, r = (h * 0.10) / Math.max(z, 0.02); ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(rollAt(s.plan, s.cyc) + z * (0.4 + s.rise) + 0.06 * s.sway); ctx.fillStyle = `hsl(${(s.seed * 40 + i * 47) % 360} 40% ${8 + 22 * (1 - z) + 10 * s.noteE[i]}%)`; ctx.fillRect(-r * 0.6, -r * (1 + 0.2 * s.low), r * 1.2, r * 2); ctx.fillStyle = '#07060b'; ctx.fillRect(-r * 0.45, -r * 0.85, r * 0.9, r * 1.85); ctx.restore(); }
}

const cast = (score) => Object.fromEntries(Object.entries(score.cast).map(([k, c]) => [k, c.slot]));
export default {
  name: 'wonderland',
  quality,
  async prepare() { quality.pin(); const g = renderer(); while (g && !g.built()) await new Promise((r) => setTimeout(r, 60)); }, // an export is drawn at the best there is, whatever the page plays at
  release() { quality.unpin(); },
  // plan: the journey; at: which stay of it. The rest is what the band did: how things stand (flip, swap, tick: counts, and
  // the eased ones the picture uses), levels that sink back, and the last four kicks
  init(score, rng) {
    const plan = planOf(score); return { t: 0, cyc: 0, beats: 0, beat: 0.5, seed: (score.seed ?? 1) % 97, hand: rng() < 0.5 ? -1 : 1, plan, look: { temperature: score.palette?.temperature }, slotOf: cast(score), top: {}, at: 0, loud: plan.stays[0].loud,
      kicks: [], sway: 0, swayTo: 0, side: 1, flip: [0, 0, 0, 0], flipE: [0, 0, 0, 0], group: 0, swap: 0, swapE: 0, tick: 0, tickE: 0, notes: Array(12).fill(0), noteE: Array(12).fill(0), wind: [0, 0], windTo: [0, 0], lean: 0, leanTo: 0, lastNote: null,
      low: 0, lowTo: 0, breath: 0, haze: 0, hazeTo: 0, hush: 0, voiceTo: 0, grin: null, rise: 0, drop: 0, dropTo: 0, fall: 0, odd: plan.stays[0].strange, flash: 0, flick: 0, still: 0, last: 0, tumble: 0, gone: 0, cards: 0.4, cardsE: 0.4, dark: false };
  },
  /** An edit while playing: the sections may have moved, so the journey is laid out again; how things stand stays. */
  rescore(s, score) { s.plan = planOf(score); s.slotOf = cast(score); s.look = { temperature: score.palette?.temperature }; s.at = stayAt(s.plan, s.cyc); s.grin = null; },
  step(s, dt, events, clock) {
    s.t += dt; const { plan, t } = s; s.cyc = clock.cycle % plan.total; const at = stayAt(plan, s.cyc), stay = plan.stays[at]; if (at !== s.at) { s.at = at; if (stay.drop) { s.dropTo = 1; s.fall = 1; } } // the world comes down over the first beat of a drop, not between two frames
    s.beats = clock.bar * clock.beats + clock.beat + clock.beatPhase; s.beat = clamp(1 / (plan.cps * clock.beats), 0.28, 0.72); s.loud = ease(s.loud, stay.loud, 1.2, dt); s.dark = !!clock.dropout;
    const wound = clock.riser ? 1 - clock.riser / Math.max(clock.riserBars, 1e-6) : 0; s.rise = ease(s.rise, wound, wound > s.rise ? 3 : 2.4, dt);
    for (const e of events) {
      const job = jobOf(s, e, plan.cps), g0 = e.gain * e.velocity, top = (s.top[e.layer] = Math.max(g0, (s.top[e.layer] ?? 0) * 0.995)), g = clamp(top ? g0 / top : 0, 0.2, 1); s.last = t;
      if (job === 'kick') { if (!s.kicks.length || t - s.kicks[0].t > 0.07) { s.kicks.unshift({ t, g: 0.45 + 0.55 * g }); s.kicks.length = Math.min(4, s.kicks.length); s.side = -s.side; s.swayTo = s.side * (0.5 + 0.5 * g) * (0.5 + 0.5 * s.loud); } }
      else if (job === 'snare') { s.flip[s.group] += 1; s.group = (s.group + 1) % 4; s.swap += 1; s.flash = Math.max(s.flash, 0.5 * g); s.cards = Math.max(0.1, s.cards - 0.17 * s.loud * g); }
      else if (job === 'hat') { s.tick += 1; s.flick = Math.max(s.flick, 0.4 + 0.6 * g); }
      else if (job === 'ring') { s.notes = s.notes.map((x) => Math.max(x, 0.7 * g)); s.hazeTo = Math.max(s.hazeTo, 0.5 * g); }
      else if (job === 'bass') s.lowTo = Math.max(s.lowTo, 0.55 + 0.45 * g);
      else if (job === 'line') { const n = Math.round(e.note ?? 60); s.notes[((n % 12) + 12) % 12] = 0.6 + 0.4 * g; const a = n * 0.9; s.windTo = [Math.cos(a), Math.sin(a)]; s.leanTo = clamp(((s.lastNote === null ? 0 : (n - s.lastNote) * 0.12)) + (n - 66) / 22, -1, 1); s.lastNote = n; }
      else if (job === 'pad') s.hazeTo = Math.max(s.hazeTo, 0.6 + 0.4 * g);
      else { const until = t + Math.min(e.dur / plan.cps, 4.5); s.voiceTo = Math.max(s.voiceTo, until); }
    }
    s.still = ease(s.still, t - s.last > 1.1 ? 1 : 0, t - s.last > 1.1 ? 0.7 : 5, dt); s.hush = ease(s.hush, t < s.voiceTo ? 1 : 0, t < s.voiceTo ? 3 : 1.4, dt);
    s.swayTo = decay(s.swayTo, 3.2, dt); s.sway = ease(s.sway, s.swayTo, 16, dt); for (let i = 0; i < 4; i++) s.flipE[i] = ease(s.flipE[i], s.flip[i], 13, dt); s.swapE = ease(s.swapE, s.swap, 14, dt); s.tickE = ease(s.tickE, s.tick, 26, dt);
    for (let i = 0; i < 12; i++) { s.notes[i] = decay(s.notes[i], 1.5, dt); s.noteE[i] = ease(s.noteE[i], s.notes[i], s.notes[i] > s.noteE[i] ? 22 : 3, dt); }
    for (const i of [0, 1]) { s.windTo[i] = decay(s.windTo[i], 0.5, dt); s.wind[i] = ease(s.wind[i], s.windTo[i], 2.6, dt); } s.leanTo = decay(s.leanTo, 0.45, dt); s.lean = ease(s.lean, s.leanTo, 1.3, dt);
    s.lowTo = decay(s.lowTo, 1.5, dt); s.low = ease(s.low, s.lowTo, 9, dt); s.breath += dt * (1.1 + 2.2 * s.low); s.hazeTo = decay(s.hazeTo, 0.32, dt); s.haze = ease(s.haze, s.hazeTo, 1.6, dt); s.dropTo = decay(s.dropTo, 1.6, dt); s.drop = ease(s.drop, s.dropTo, 9, dt); s.fall = decay(s.fall, 2.5, dt); s.odd = ease(s.odd, stay.strange, 0.9, dt); s.flash = decay(s.flash, 7, dt); s.flick = decay(s.flick, 5, dt);
    const alive = 1 - 0.9 * s.still; s.tumble += dt * (0.5 + 1.1 * s.loud + 1.6 * s.rise) * alive; s.gone += dt * (0.35 + 0.9 * s.loud + 0.8 * s.flick) * alive; s.cards = ease(s.cards, s.fall > 0.2 ? 0.1 : s.rise > 0.1 ? 1.05 - 0.7 * s.rise : 1.05, s.fall > 0.2 ? 4 : 0.55, dt); s.cardsE = ease(s.cardsE, s.cards, 8, dt);
    // ---- the grin: it comes with a voice (in two rooms of three, or it is no surprise), or a long silence, or in the dark wood of its own accord; and stays where it came
    const call = (t < s.voiceTo && (at + s.seed) % 3 !== 2) || s.still > 0.75 || (stay.kind === 'dark' && hash(Math.floor(s.cyc / 4) + s.seed) < 0.28); if (s.grin && (s.grin.at !== s.at || (!call && s.grin.k < 0.01))) s.grin = null;
    if (!s.grin && call && stay.until - s.cyc > 2.5 * plan.cps) { const room = roomOf(stay, s.look), w = walk(room, stay, plan.stays[at - 1], plan.stays[at + 1], s.cyc), sd = hash(s.cyc * 3.7); s.grin = { at: s.at, s: Math.min(room.path.len - 1, w.s + (room.inside ? 4.5 : 6) * w.size + 0.5 * stay.loud), side: sd < 0.5 ? -1 : 1, high: hash(s.cyc * 9.1), k: 0, age: 0 }; }
    if (s.grin) { s.grin.k = ease(s.grin.k, call ? 1 : 0, call ? 1.6 : 1.1, dt); s.grin.age += dt; }
  },
  draw(s, ctx, w, h) {
    const g = renderer(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; if (!g?.built()) { flat(s, ctx, w, h); return; }
    const q = quality.frame(h, globalThis.performance?.now() ?? 0), gh = q.lines, gw = Math.max(2, Math.round((w * gh) / h)), next = s.plan.stays[s.at + 1]; if (next && (s.cyc - s.plan.stays[s.at].at) / s.plan.cps > 0.6) g.ready(roomOf(next, s.look));
    g.render(viewOf(s), gw, gh, q); ctx.drawImage(g.canvas, 0, 0, w, h);
  },
};
