// The stage's DOM-free core: what a hap becomes as a visual event, what the world is told about the musical moment,
// and the fixed-step performance that drives a world from a stream of events. The canvas, the frame loop and the
// transport hooks are the page's (index.html); this file runs in Node too, so the tests and, later, an offline
// render can drive a world exactly as the live page does.
// A world is { name, init(score, rng, size) -> state, step(state, dt, events, clock), draw(state, ctx, w, h) }.
// The canvas persists between draws: the host never clears it while a performance runs, so a world paints over its
// last frame (tunnel fades it a little for trails; ink and sediment repaint their whole sheet from state); a fresh
// state's first draw, and a draw at a new size, must paint the whole frame itself. State is plain data and randomness comes
// only from the injected rng (or a generator kept in the state), so the same score and stream give the same state.
import { classifyHap, AHEAD } from '../../lib/visual.mjs';
import { prng } from '../../lib/random.mjs';

export const STEP = 1 / 60; // the simulation's fixed step, live and offline alike
export const MAX_CATCHUP = 0.5; // seconds a stalled frame may replay at once (a hidden tab does not simulate an hour)

const num = (x, d) => (typeof x === 'number' && Number.isFinite(x) ? x : d);

/**
 * A hap as a visual event: its part (`layer`, from the tap the page put on that layer; null for a plain pattern), its
 * kind (the layer's, else what classifyHap reads from the value), the voice and note classifyHap finds, the controls
 * a world reads, and its time: `t` on the audio clock (the scheduler's targetTime, when it sounds), `cycle` the
 * pattern's own position (song cycles, or a pinned section's bars).
 */
export function eventOf(hap, layer, kind, targetTime, samples = null) {
  const v = hap.value && typeof hap.value === 'object' ? hap.value : {};
  const c = classifyHap(hap.value, undefined, samples);
  return {
    t: targetTime, cycle: hap.whole ? hap.whole.begin.valueOf() : hap.part.begin.valueOf(), dur: hap.duration.valueOf(),
    layer: layer ?? null, kind: kind ?? c.kind, voice: c.voice, role: c.role, note: c.note,
    sound: typeof v.s === 'string' ? v.s.split(':')[0] : null, // the sample or instrument by name: all that tells a raw part's drum from its voice
    gain: num(v.gain, 1), velocity: num(v.velocity, 1), pan: num(v.pan, 0.5), cutoff: num(v.cutoff, null), room: num(v.room, 0),
  };
}

/** A score for a pattern with no song() behind it: one neutral tunnel, no sections, so the world still has an identity. */
export const fallbackScore = (cps = 0.5) => ({
  seed: 1, mood: 'neutral', world: 'tunnel',
  palette: { temperature: 'cool', luminance: 0.5, mass: 0.5, edge: 0.5, jitter: 0.5, persistence: 0.5, spread: 0.5, motion: 0.5 },
  cps, total: 0, meter: '4/4', key: 'C:minor', cast: {}, sections: [], peak: null, climax: null,
});

/**
 * The musical moment at song cycle `cycle` (wrapped into the song, which loops): the section and where in it (bar,
 * beat, phases in 0..1), its energy, how many bars of riser tail remain (0 outside one), whether the dropout tail is
 * on, and whether this is the first moment of a new section (`prev` is the last clock). No sections: bars from the
 * cycle alone, energy .5.
 */
export function clockOf(score, cycle, prev = null) {
  const beats = +String(score.meter ?? '4/4').split('/')[0] || 4;
  const c = cycle < 0 ? 0 : score.total > 0 ? cycle % score.total : cycle; // before the start (the live clock's first lookahead, an export's title lead) is the start, never the song's end
  const i = score.sections.findLastIndex((s) => s.at <= c);
  const s = i >= 0 ? score.sections[i] : null;
  const local = s ? ((c - s.at) * s.bars) / (s.until - s.at) : c; // bars into the section (its own tempo)
  const bar = Math.floor(local), barPhase = local - bar, beat = Math.floor(barPhase * beats), beatPhase = (barPhase * beats) % 1;
  const left = s ? s.bars - local : Infinity;
  return {
    cycle: c, section: s?.name ?? null, index: i, bar, barPhase, beat, beatPhase, beats,
    energy: s ? s.energy : 0.5,
    riser: s?.riser && left <= s.riser ? left : 0, riserBars: s?.riser ?? 0,
    dropout: !!(s?.dropout && left <= s.dropout),
    boundary: prev !== null && prev.section !== (s?.name ?? null),
  };
}

/**
 * Lookahead: the onsets the score predicts in the song cycles (from, to], as { cycle, part, section, ...entry } (the entry is
 * the part's `ahead` row: at, and voice + role or note). Each section's first AHEAD bars are repeated over its
 * length, so it is right where a part loops every two bars and wrong on a fill: show the cause from this, fire the
 * effect from the real event. A dropout tail predicts nothing (the parts are masked there). A function of the score
 * alone, so a seek and a play agree; a score without `ahead` (the check's, the fallback) predicts nothing.
 * ponytail: does not look across the song's loop point; the first bars after a wrap are only reacted to.
 */
export function comingOf(score, from, to) {
  const out = [];
  for (const s of score.sections) {
    if (s.until <= from || s.at > to) continue;
    const scale = (s.until - s.at) / s.bars, span = Math.min(s.bars, AHEAD), end = s.bars - (s.dropout || 0);
    for (const [part, p] of Object.entries(s.parts)) for (const a of p.ahead ?? []) {
      for (let n = Math.max(0, Math.floor(((from - s.at) / scale - a.at) / span)); ; n++) {
        const local = a.at + n * span, cycle = s.at + local * scale;
        if (local >= end || cycle > to) break;
        if (cycle > from) out.push({ ...a, cycle, part, section: s.name });
      }
    }
  }
  return out;
}

/**
 * A world run at a fixed step from an event stream. `push` queues events (any order; they are due at their audio
 * time `t`); `advance(now, cycle)` (audio seconds and the song cycle sounding at that instant, both from the page's
 * clock) replays the fixed steps since the last call, giving each step the events due by then and the clock at that
 * step; `draw` hands the state to the world; `reset` starts the world again from the score's seed, the
 * discontinuity path (stop, seek, pin). `rebase` after a pause so the pause is not simulated as a stall.
 */
export function createPerformance(world, score, size = { w: 16, h: 9 }) {
  let state, queue, acc, last, clock;
  const init = () => { state = world.init(score, prng(score.seed ?? 1), size); queue = []; acc = 0; last = null; clock = null; };
  init();
  return {
    get state() { return state; },
    get clock() { return clock; },
    get pending() { return queue.length; },
    push(ev) { queue.push(ev); },
    flush() { queue.length = 0; }, // on a pause: the scheduler re-queries from the paused cycle on resume, so what was queued ahead would sound twice
    rebase() { last = null; },
    reset: init,
    setScore(next) { score = next; world.rescore?.(state, next); }, // a re-evaluation with the same identity: the sections may have moved, the world keeps its state; one that laid the song out at init lays it out again in `rescore`
    advance(now, cycle) {
      if (last === null) last = now;
      acc += Math.min(Math.max(0, now - last), MAX_CATCHUP); last = now;
      const steps = Math.floor(acc / STEP + 1e-9); acc = Math.max(0, acc - steps * STEP); // the epsilon: 0.1 / (1/60) floors to 5 without it
      if (!steps) return 0;
      queue.sort((a, b) => a.t - b.t);
      let fired = 0;
      for (let k = 0; k < steps; k++) {
        const ahead = acc + (steps - 1 - k) * STEP; // how far this step sits before `now`
        const at = now - ahead;
        let n = 0; while (n < queue.length && queue[n].t <= at) n++;
        const due = queue.splice(0, n); fired += n;
        clock = clockOf(score, cycle - ahead * score.cps, clock);
        world.step(state, STEP, due, clock);
      }
      return fired;
    },
    draw(ctx, w, h) { world.draw(state, ctx, w, h); },
  };
}
