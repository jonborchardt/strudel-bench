// The visual score of a song: what a renderer composes from, derived from the built song (pat.strudel) and its onset
// counts and nothing else, so the check, the tests and the page see one composition. Every aesthetic choice (which
// world a mood gets, what a key's mode looks like, which drum voice is a pulse) is a table in lib/visual.json, not code.
// Imports nothing that registers layers: this module only reads what song() built.
import { S } from './strudel.mjs';
import { AXIS_NAMES } from './axes.mjs';
import { OVERLAYS } from './vocab.mjs';
import { layerBase } from './song.mjs';
import { parseProgression, chordName, modeOf } from './harmony.mjs';
import { prng } from './random.mjs';
import POLICY from './visual.json' with { type: 'json' };
import KITS from './kits.json' with { type: 'json' };
import SUNG from './sung.json' with { type: 'json' };
export { POLICY };

const NONE = Object.freeze({ kind: 'none', voice: null, role: null, note: null });
/**
 * What one hap is, from its value alone: the fallback for patterns with no song() behind them (plain files, textures
 * stacked around a song, auditions), and the voice/note reading the tagged path uses too, so both share one table.
 * A kit voice arrives bare (bd, with a bank), indexed (sd:2) or written in full (RolandTR909_hh: superdough's
 * <kit>_<voice>, read only under a kit lib/kits.json knows, so a sample whose last word happens to be a voice name
 * stays a sample).
 */
export function classifyHap(v, policy = POLICY, samples = null) {
  if (!v || typeof v !== 'object') return NONE;
  const s = v.s === undefined ? null : String(v.s).split(':')[0].split(',')[0].trim();
  const cut = s ? s.lastIndexOf('_') : -1;
  const cand = !s ? null : cut < 0 ? s : KITS[s.slice(0, cut)] ? s.slice(cut + 1) : null;
  const voice = cand && policy.voices[cand] ? cand : samples?.[s] ?? null; // a kit voice by name, else a pack sample the drums plan maps to a voice (slitdrum as sd)
  if (voice && policy.voices[voice]) return { kind: 'drums', voice, role: policy.voices[voice], note: null };
  let note = typeof v.note === 'number' ? v.note : null;
  if (typeof v.note === 'string') { try { note = S.noteToMidi?.(v.note) ?? null; } catch { note = null; } }
  if (note !== null) return { kind: 'pitched', voice: null, role: null, note };
  if (s) return { kind: 'hit', voice: null, role: 'hit', note: null };
  return NONE;
}

const num = (x) => (typeof x === 'number' ? x : null);
const r3 = (x) => +x.toFixed(3);

/** Onsets per cycle of every part in every section, by querying each layer over its bars (at most `bars` of them: the page composes a 300-bar song on the main thread): what the check computes; a host that has the numbers passes them to composeVisual instead. */
export const onsetsOf = (ir, bars = Infinity) => {
  const ahead = {};
  const out = Object.fromEntries(ir.sections.map((s) => {
    const n = Math.min(s.cycles, bars);
    return [s.name, Object.fromEntries(Object.entries(s.layers).map(([k, l]) => {
      const haps = l.pattern.queryArc(0, n).filter((h) => h.hasOnset());
      (ahead[s.name] ??= {})[k] = aheadOf(haps, samplesOf(l.plan));
      return [k, haps.length / n];
    }))];
  }));
  AHEADS.set(out, ahead); // the positions ride the same query as the counts: composeVisual finds them by the map it is handed
  return out;
};

/**
 * Lookahead: how many bars at the start of each section the score carries onset positions for (a part's `ahead`,
 * next to its `onsets` count). A world repeats them over the section to see a hit before it sounds
 * (web/visual/host.mjs comingOf); a prediction, right where a part loops every AHEAD bars and wrong on a fill.
 */
export const AHEAD = 2;
const AHEADS = new WeakMap(); // an onsetsOf() result → { section: { part: ahead } }
/** One part's onsets in the first AHEAD bars: `at` in bars from the section's start, with what classifyHap reads (a drum voice and its role, else a note). */
const aheadOf = (haps, samples) => haps.filter((h) => h.whole.begin.valueOf() < AHEAD).map((h) => {
  const c = classifyHap(h.value, POLICY, samples);
  return { at: Math.round(h.whole.begin.valueOf() * 1e4) / 1e4, ...(c.voice ? { voice: c.voice, role: c.role } : c.note !== null ? { note: c.note } : {}) };
}).sort((a, b) => a.at - b.at);

/** The song's mean axis values, each part's number weighted by its section's bars; a signal does not count, an axis nobody writes is the .5 baseline. */
export function meanAxes(ir) {
  const sum = {}, w = {};
  for (const s of ir.sections) for (const l of Object.values(s.layers)) for (const a of AXIS_NAMES) {
    const v = num(l.attrs[a]);
    if (v === null) continue;
    sum[a] = (sum[a] ?? 0) + v * s.cycles; w[a] = (w[a] ?? 0) + s.cycles;
  }
  return Object.fromEntries(AXIS_NAMES.map((a) => [a, w[a] ? sum[a] / w[a] : 0.5]));
}

/**
 * The overlay word (lib/overlays.json) the song leans toward: the projection of its mean axes' lean from the baseline
 * onto each overlay's direction, in axis units (how much of that mood is in the song, direction and size together),
 * the largest wins when it reaches policy.moodThreshold; else 'neutral'. A faint lean in a mood's exact direction is
 * still no mood, which a cosine alone would miss.
 */
export function moodOf(mean, policy = POLICY) {
  const d = AXIS_NAMES.map((a) => mean[a] - 0.5);
  let best = 'neutral', top = policy.moodThreshold;
  for (const [word, vec] of Object.entries(OVERLAYS)) {
    const v = AXIS_NAMES.map((a) => vec[a] ?? 0), nv = Math.hypot(...v);
    const along = nv ? d.reduce((acc, x, i) => acc + x * v[i], 0) / nv : 0;
    if (along > top) { best = word; top = along; }
  }
  return best;
}

/**
 * The song's features for the world selection, each in -1..1: every axis as its mean lean from the baseline, tempo
 * (a cps of .5 is 0, ±.35 the ends), sections (5 is 0, ±4 the ends), repetition (how many sections repeat an earlier
 * one's set of sounding parts), complexity (drum onsets per cycle, 12 the top), melody and pad (a line or field part
 * that sounds anywhere: 1, else -1).
 */
export function featuresOf(ir, mean = meanAxes(ir), onsets = onsetsOf(ir), policy = POLICY) {
  const f = Object.fromEntries(AXIS_NAMES.map((a) => [a, r3((mean[a] - 0.5) * 2)]));
  const n = ir.sections.length, sets = new Set(ir.sections.map((s) => Object.keys(s.layers).filter((k) => (onsets[s.name]?.[k] ?? 0) > 0).sort().join(',')));
  const sounding = (kinds) => ir.sections.some((s) => Object.keys(s.layers).some((k) => kinds.includes(layerBase(k)) && (onsets[s.name]?.[k] ?? 0) > 0));
  const drums = n ? ir.sections.reduce((t, s) => t + Object.keys(s.layers).filter((k) => layerBase(k) === 'drums').reduce((m, k) => m + (onsets[s.name]?.[k] ?? 0), 0), 0) / n : 0;
  f.tempo = r3(clamp1((ir.meta.cps - 0.5) / 0.35));
  f.sections = r3(clamp1((n - 5) / 4));
  f.repetition = r3(n ? 2 * (1 - sets.size / n) - 1 : -1);
  f.complexity = r3(clamp1(drums / 6 - 1));
  f.melody = sounding(['melody']) ? 1 : -1;
  f.pad = sounding(['pad']) ? 1 : -1;
  return f;
}
const clamp1 = (x) => Math.max(-1, Math.min(1, x));

/** Each world's odds for a song: its policy row's base plus its weights over the features, through a softmax at the policy's temperature; a world with no row is never picked. */
export function worldOdds(features, policy = POLICY) {
  const sel = policy.selection, rows = Object.entries(sel.worlds);
  const score = rows.map(([, row]) => Object.entries(row).reduce((n, [k, w]) => n + (k === 'base' ? w : w * (features[k] ?? 0)), 0));
  const top = Math.max(...score), e = score.map((x) => Math.exp((x - top) / sel.temperature)), sum = e.reduce((a, b) => a + b, 0);
  return Object.fromEntries(rows.map(([w], i) => [w, e[i] / sum]));
}

/** The world the seed draws from the odds: the same song always gets the same world, and a world that fits moderately still has its chance. */
export function worldFor(odds, seed) {
  let u = prng(seed)();
  const names = Object.keys(odds);
  for (const w of names) { u -= odds[w]; if (u <= 0) return w; }
  return names[names.length - 1];
}

/** A drums plan's sample name → voice (`plan.sounds`, lib/layers.mjs), what a tap hands classifyHap so a hit on a pack sample standing in for a voice takes that voice's role; a kit's own voices need no entry. */
export function samplesOf(plan) {
  const out = {};
  for (const [voice, snd] of Object.entries(plan?.sounds ?? {})) for (const n of typeof snd === 'string' ? snd.split(/[\s<>]+/) : Array.isArray(snd) ? snd : Object.keys(snd ?? {})) if (n) out[String(n).split(':')[0]] = voice;
  return out;
}

/**
 * Parts in order of first appearance, each with its kind and the world slot it takes: the first of its kind's
 * preferences (policy.kinds) with capacity left in policy.worlds[world].slots; grain is unbounded and every kind ends
 * there. A drums part lists the union of the voices that sound in any section, each with its role (policy.voices).
 */
export function castOf(ir, world, policy = POLICY) {
  const left = { ...policy.worlds[world].slots }, cast = {};
  for (const s of ir.sections) for (const [name, l] of Object.entries(s.layers)) {
    const kind = layerBase(name);
    if (!cast[name]) {
      const slot = (policy.kinds[kind] ?? ['grain']).find((k) => k === 'grain' || left[k] > 0) ?? 'grain';
      if (slot !== 'grain') left[slot]--;
      cast[name] = kind === 'drums' ? { kind, slot, voices: {} } : { kind, slot };
    }
    if (kind === 'drums') for (const v of l.plan?.voices ?? []) cast[name].voices[v] = policy.voices[v] ?? 'hit';
  }
  return cast;
}

/** Chord names per bar: the progression's cycles cycled over the section's bars, a bracketed bar as 'Cm Ab'. */
const chordsOf = (key, progression, bars) => {
  const prog = parseProgression(progression);
  return Array.from({ length: Math.ceil(bars) }, (_, b) => prog[b % prog.length].map((c) => chordName(key, c)).join(' '));
};

/**
 * Who sings when, for a song that plays a voice pack lib/sung.json has listened to (scripts/sung.mjs): every clip of it as
 * { at, clip, begin, end, speed, until? }, `at` in song cycles, in order (`until` where a hit is cut short of its clip); undefined for any other song. The whole song is read, not
 * AHEAD bars of it, so the parts that open with other sounds are passed over after two bars.
 */
export function sungOf(ir, table = SUNG) {
  const clips = Object.assign({}, ...(ir.meta.packs ?? []).map((p) => table.packs[p]?.clips)), known = (h) => Object.hasOwn(clips, String(h.value?.s ?? '').split(':')[0]), out = [];
  if (!Object.keys(clips).length) return undefined;
  for (const s of ir.sections) for (const l of Object.values(s.layers)) {
    const first = l.pattern.queryArc(0, Math.min(AHEAD, s.cycles)); if (first.length && !first.some(known)) continue;
    for (const h of l.pattern.queryArc(0, s.cycles)) if (h.hasOnset() && known(h)) {
      const v = h.value, clip = v.s.split(':')[0], inSong = (c) => s.offset + (c.valueOf() * s.span) / s.cycles, long = v.unit === 'c' ? clips[clip].length / table.fps : 1; // in that unit superdough multiplies the speed by the file's length
      out.push({ at: inSong(h.whole.begin), clip, begin: num(v.begin) ?? 0, end: num(v.end) ?? 1, speed: Math.abs(num(v.speed) ?? 1) * long || 1, ...(typeof v.clip === 'number' ? { until: inSong(h.endClipped) } : {}) });
    }
  }
  out.sort((a, b) => a.at - b.at);
  return out.filter((e, i) => !out.slice(0, i).some((o) => o.clip === e.clip && !e.begin && !o.begin && e.at - o.at < 0.5)); // a line doubled a moment later is an echo, not another mouth
}

const sectionOf = (s, onsets) => {
  const ahead = AHEADS.get(onsets)?.[s.name]; // absent when a host hands in bare counts (the check): a world then only reacts
  const parts = Object.fromEntries(Object.entries(s.layers).map(([k, l]) => [k, {
    level: num(l.attrs.level) ?? 1,
    onsets: onsets[s.name]?.[k] ?? 0,
    ...(ahead?.[k] ? { ahead: ahead[k] } : {}),
    attrs: Object.fromEntries(AXIS_NAMES.filter((a) => l.attrs[a] !== undefined).map((a) => [a, num(l.attrs[a]) ?? 'signal'])),
    plan: l.plan,
  }]));
  const fx = Object.entries(s.layers).find(([k]) => layerBase(k) === 'fx')?.[1].plan;
  return {
    name: s.name, role: s.role ?? null, at: s.offset, until: s.offset + s.span, bars: s.cycles, cps: s.cps, key: s.key,
    chords: chordsOf(s.key, s.progression, s.cycles),
    riser: fx?.riser ?? 0, impact: fx?.impact ?? null, dropout: s.dropout, sweep: s.sweep,
    energy: Object.values(parts).reduce((n, p) => n + p.onsets * p.level, 0),
    parts,
  };
};

/**
 * The score: mood and world from the song as a whole, the palette from its mean axes, the cast from its parts, one
 * entry per section in song cycles with its energy against the loudest section, and the two names a renderer (and
 * the check's description) compare, the loudest section and the written climax. Plain data, the same on every call.
 */
export function composeVisual(ir, { onsets = onsetsOf(ir), policy = POLICY } = {}) {
  const asked = typeof ir.meta.visual === 'string' ? { world: ir.meta.visual } : ir.meta.visual ?? {}; // the song's own choice: a world name, { world, seed }, or { composition, worlds, seed }
  const mean = meanAxes(ir), mood = moodOf(mean, policy), seed = asked.seed ?? ir.meta.seed ?? 1;
  const features = featuresOf(ir, mean, onsets, policy), odds = Object.fromEntries(Object.entries(worldOdds(features, policy)).map(([w, p]) => [w, r3(p)]));
  const named = asked.world ?? asked.worlds?.[0], world = named && policy.worlds[named] ? named : worldFor(odds, seed);
  const preset = asked.composition ?? policy.defaultComposition; // unwritten, the policy's default: the director over the selection's next-best
  const composition = preset ? { ...compositionOf(preset, world, odds, asked.worlds, policy), ...(asked.every ? { every: asked.every } : {}) } : undefined; // every: how often the second world visits (the director)
  const raw = ir.sections.map((s) => sectionOf(s, onsets));
  const max = Math.max(0, ...raw.map((s) => s.energy));
  const sections = raw.map((s) => ({ ...s, energy: max ? r3(s.energy / max) : 0 }));
  const peak = sections.reduce((p, s) => (p === null || s.energy > p.energy ? s : p), null)?.name ?? null;
  const climax = sections.find((s) => s.role === 'climax')?.name ?? null;
  const palette = { temperature: policy.temperature[modeOf(ir.meta.key)] ?? policy.temperature.default, ...Object.fromEntries(Object.entries(policy.palette).map(([k, a]) => [k, r3(mean[a])])) };
  const theme = asked.theme && policy.themes?.[asked.theme]?.world === world ? asked.theme : undefined; // the world's alternative cast (the tableau's zombies): carried only when the song asks and the world is the theme's
  const sung = sungOf(ir);
  return { seed, mood, world, odds, features, palette, cps: ir.meta.cps, total: ir.total, meter: ir.meta.meter, key: ir.meta.key, cast: castOf(ir, world, policy), sections, peak, climax, ...(composition ? { composition } : {}), ...(theme ? { theme } : {}), ...(sung?.length ? { sung } : {}) };
}

/**
 * A composition for the director (web/visual/director.mjs): the preset and its worlds, the primary first. The song's
 * own list when it writes one; else the score's world and then the selection's next-best worlds up to the preset's
 * count, so `visual: { composition: 'overlay' }` alone gets a sensible cast. Also the page's view override.
 */
export function compositionOf(preset, world, odds = {}, worlds = null, policy = POLICY) {
  const count = policy.compositions[preset]?.count ?? 1;
  const list = worlds?.length ? worlds.slice() : [world];
  if (!worlds?.length) for (const [w] of Object.entries(odds).sort((a, b) => b[1] - a[1])) { if (list.length >= count) break; if (!list.includes(w)) list.push(w); }
  return { preset, worlds: list };
}

/**
 * The score as words for the check table, one clause per entry (the CLI joins them with ' · '): world (mood,
 * temperature), part → slot (drum voices with their roles), and the loudest section against the written climax,
 * a description of the arc as it is, not a rule about how it should be.
 */
export function describeVisual(score) {
  const out = [`${score.world} (${score.mood}, ${score.palette.temperature})${score.theme ? `, theme ${score.theme}` : ''}`];
  if (score.composition) out.push(`${score.composition.preset}: ${score.composition.worlds.join(' + ')}${score.composition.every ? ` every ${score.composition.every} bars` : ''}`); // the director's preset and its cast, the primary first, and how often the second visits when the song says
  if (score.odds) out.push(`odds ${Object.entries(score.odds).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, p]) => `${w} ${Math.round(p * 100)}%`).join(', ')}`); // the selection's top three, so "why this world" reads off the table
  for (const [name, c] of Object.entries(score.cast)) {
    const voices = c.voices && Object.keys(c.voices).length ? ` (${Object.entries(c.voices).map(([v, r]) => `${v} ${r}`).join(', ')})` : '';
    out.push(`${name} → ${c.slot}${voices}`);
  }
  if (score.peak) out.push(score.climax === null ? `peak ${score.peak}; no climax` : score.peak === score.climax ? `peak ${score.peak} (climax)` : `peak ${score.peak}; climax ${score.climax}`);
  return out;
}
