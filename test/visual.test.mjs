// lib/visual.mjs: the visual score. Strict about architecture and invariants (determinism, plain data, legal slots, a
// chosen world has a selection row, the score's shape); loose about the aesthetic policy itself (which features favour
// which world, what a mode is called), which lib/visual.json is meant to change freely.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import { AXIS_NAMES } from '../lib/axes.mjs';
import { OVERLAYS } from '../lib/vocab.mjs';
import { POLICY, classifyHap, onsetsOf, meanAxes, moodOf, featuresOf, worldOdds, worldFor, castOf, composeVisual, describeVisual, samplesOf } from '../lib/visual.mjs';

const FEATURES = [...AXIS_NAMES, 'tempo', 'sections', 'repetition', 'complexity', 'melody', 'pad'];

test('visual policy is well-formed data: every selection row is a built world weighing known features, every kind list ends in grain, every palette entry reads an axis', () => {
  assert.ok(POLICY.selection.temperature > 0);
  for (const [w, row] of Object.entries(POLICY.selection.worlds)) {
    assert.ok(POLICY.worlds[w], `selection names unknown world "${w}"`);
    for (const [k, v] of Object.entries(row)) assert.ok((k === 'base' || FEATURES.includes(k)) && typeof v === 'number', `selection.${w}.${k}: a number over a known feature`);
  }
  for (const w of Object.keys(POLICY.worlds)) assert.ok(POLICY.selection.worlds[w], `world "${w}" has no selection row, so nothing ever picks it`);
  for (const [kind, slots] of Object.entries(POLICY.kinds)) assert.equal(slots.at(-1), 'grain', `kinds.${kind} must end in grain`);
  for (const [name, axis] of Object.entries(POLICY.palette)) assert.ok(AXIS_NAMES.includes(axis), `palette.${name} reads unknown axis "${axis}"`);
  assert.ok(POLICY.temperature.default);
  assert.ok(POLICY.moodThreshold > 0 && POLICY.moodThreshold < 1);
  for (const [w, def] of Object.entries(POLICY.worlds)) for (const [slot, n] of Object.entries(def.slots)) assert.ok(Number.isInteger(n) && n >= 0 && slot !== 'grain', `worlds.${w}.slots.${slot}: a whole number, and grain is never capped`);
  for (const [w, def] of Object.entries(POLICY.worlds)) assert.ok(def.about?.length > 20, `worlds.${w} has no "about": one line saying what the world is for, shown on the listen page`);
});

test('classifyHap: kit voices by bare or indexed name, or in full under a known kit; pitched by note; anything else with a sound is a hit; nothing else is none', async () => {
  await ready; // S.noteToMidi is a strudel global once the scope exists
  const drum = (voice) => ({ kind: 'drums', voice, role: POLICY.voices[voice], note: null });
  assert.deepEqual(classifyHap({ s: 'bd', bank: 'RolandTR909' }), drum('bd'));
  assert.deepEqual(classifyHap({ s: 'RolandTR909_hh' }), drum('hh'), 'a kit voice written in full: a kit lib/kits.json knows, then the voice');
  assert.deepEqual(classifyHap({ s: 'sd:2' }), drum('sd'));
  assert.deepEqual(classifyHap({ s: 'cajon' }), { kind: 'hit', voice: null, role: 'hit', note: null });
  assert.deepEqual(classifyHap({ s: 'slitdrum:2', bank: 'RolandTR909' }, undefined, { slitdrum: 'sd' }), drum('sd'), 'a pack sample standing in for a voice, by the drums plan map');
  assert.deepEqual(classifyHap({ s: 'clave:2' }, undefined, { clave: 'clave' }), { kind: 'hit', voice: null, role: 'hit', note: null }, 'a written voice no policy role knows stays a hit');
  assert.deepEqual(samplesOf({ sounds: { bd: 'framedrum:8', rim: 'clave:2', hh: ['shaker:1', 'metal:4'], oh: { bongo: 2 }, cp: '<a:1 b>' } }), { framedrum: 'bd', clave: 'rim', shaker: 'hh', metal: 'hh', bongo: 'oh', a: 'cp', b: 'cp' });
  assert.deepEqual(samplesOf(undefined), {});
  assert.deepEqual(classifyHap({ s: 'psaltery_bow' }), { kind: 'hit', voice: null, role: 'hit', note: null });
  assert.deepEqual(classifyHap({ s: 'mystery_bd' }), { kind: 'hit', voice: null, role: 'hit', note: null }, 'a last word that is a voice under no known kit is still a sample');
  assert.deepEqual(classifyHap({ s: 'piano', note: 48 }), { kind: 'pitched', voice: null, role: null, note: 48 });
  assert.deepEqual(classifyHap({ note: 'c3' }), { kind: 'pitched', voice: null, role: null, note: 48 });
  assert.deepEqual(classifyHap({ s: 'bd', note: 36 }), drum('bd'), 'a voice wins over a note');
  for (const v of [undefined, 7, 'bd', {}, { gain: 1 }]) assert.deepEqual(classifyHap(v), { kind: 'none', voice: null, role: null, note: null });
});

const deepFrozen = (o) => (o && typeof o === 'object' ? Object.isFrozen(o) && Object.values(o).every(deepFrozen) : true);

test('song() keeps each layer\'s structural plan: plain frozen data, after the structural axes', async () => {
  const g = await ready;
  const ir = g.song({ cps: .5, key: 'C:minor', seed: 3 }, [
    g.section('a', 2, {
      drums: { density: .3, sounds: { bd: 'timpani' } },
      bass: { notes: '0 4', density: .9 },
      melody: { notes: '0 2', phrase: 2, follow: true },
      melody2: { follow: 'tones' },
      pad: { arp: 'up', density: .8 },
      fx: { riser: 9, impact: true },
      perc: { sound: 'cajon' },
      sample: { sound: 'loop', bars: 2, slices: 4 },
      raw: {},
    }),
  ]).strudel;
  const L = ir.sections[0].layers;
  assert.deepEqual(L.drums.plan.voices, ['bd', 'sd'], 'density .3: bd and sd sound, hats do not');
  assert.deepEqual(Object.keys(L.drums.plan.grids), ['bd', 'sd']);
  assert.match(L.drums.plan.grids.bd, /^[x.]{16}$/);
  assert.deepEqual(L.drums.plan.bars, { bd: 1, sd: 1 });
  assert.deepEqual(L.bass.plan, { line: '0 4', grid: 'x.x.x.x.x.x.x.x.', bars: 1, octave: 2 }, 'a written line stays; density .9 puts the grid on every half-beat');
  assert.deepEqual(L.melody.plan, { line: '0 2', phrase: 2, follow: 'chords', octave: 4 });
  assert.equal(L.melody2.plan.follow, 'tones');
  assert.equal(typeof L.melody2.plan.line, 'string', 'the seeded line is recorded as text');
  assert.deepEqual(L.pad.plan, { tones: 4, octave: 4, arp: 'up' });
  assert.deepEqual(L.fx.plan, { riser: 2, impact: 'bd' }, 'the riser is clipped to the section');
  assert.deepEqual(L.perc.plan, { grid: 'x...x...x...x...', bars: 1 });
  assert.deepEqual(L.sample.plan, { bars: 2, slices: 4, takes: ['loop'] });
  assert.equal(L.raw.plan, null);
  for (const [name, l] of Object.entries(L)) {
    if (!l.plan) continue;
    assert.ok(deepFrozen(l.plan), `${name}.plan is frozen at every depth`);
    assert.deepEqual(JSON.parse(JSON.stringify(l.plan)), l.plan, `${name}.plan is plain data`);
  }
  assert.throws(() => { L.drums.plan.voices.push('x'); }, TypeError);
  assert.equal(L.drums.pattern.plan, undefined, 'the orbit() wrapper does not carry it: song() copies it before');
});

test('a plan holds no pattern: a bass line written as a pattern is recorded as null', async () => {
  const g = await ready;
  const ir = g.song({}, [g.section('a', 1, { bass: { notes: g.mini('0 4') } })]).strudel;
  assert.equal(ir.sections[0].layers.bass.plan.line, null);
});

test('a layer registered without a plan gets null', async () => {
  const g = await ready;
  g.strudelLib.registerLayer('blip', () => g.s('hh*4'));
  const ir = g.song({}, [g.section('a', 1, { blip: {} })]).strudel;
  assert.equal(ir.sections[0].layers.blip.plan, null);
});

// a small song with a real arc: two develop sections around a climax, one with its own tempo
const arcSong = (g, meta = {}) => g.song({ cps: .5, key: 'C:minor', seed: 3, ...meta }, [
  g.section('intro', 4, { role: 'establish', pad: { space: .8 }, drums: { density: .3 } }),
  g.section('build', 4, { role: 'develop', progression: 'i [VI VII]', drums: { density: .6 }, bass: {}, melody: { brightness: g.ramp(.3, .7) }, fx: { riser: 2 } }),
  g.section('drop', 8, { role: 'climax', bpm: 60, drums: { density: .9, level: 1.5 }, bass: { density: .8 }, melody: { density: .7 }, melody2: {}, melody3: {}, pad: { arp: 'up' }, perc: { sound: 'cajon' }, fx: { impact: true } }),
]).strudel;
const r3 = (x) => +x.toFixed(3);

test('composeVisual is deterministic plain data, with or without onsets handed in', async () => {
  const g = await ready;
  const ir = arcSong(g);
  const a = composeVisual(ir), b = composeVisual(ir, { onsets: onsetsOf(ir) }), c = composeVisual(arcSong(g));
  assert.deepEqual(a, b); assert.deepEqual(a, c);
  assert.deepEqual(JSON.parse(JSON.stringify(a)), a, 'no patterns, closures or NaN inside');
  assert.deepEqual(Object.keys(a), ['seed', 'mood', 'world', 'odds', 'features', 'palette', 'cps', 'total', 'meter', 'key', 'cast', 'sections', 'peak', 'climax', 'composition'], "the score's shape (composition: the policy's default preset when the song writes none)");
});

test('lookahead: each part carries its onsets in the section\'s first two bars as `ahead`, the same from a two-bar query as from the whole, absent when a host hands in bare counts', async () => {
  const g = await ready, ir = arcSong(g);
  const whole = composeVisual(ir), two = composeVisual(ir, { onsets: onsetsOf(ir, 2) });
  const aheads = (s) => s.sections.map((x) => Object.fromEntries(Object.entries(x.parts).map(([k, p]) => [k, p.ahead])));
  assert.deepEqual(aheads(two), aheads(whole), 'live (two bars per section) and listen/export (the whole section) give a world the same field');
  const drums = whole.sections[2].parts.drums.ahead, kicks = drums.filter((a) => a.voice === 'bd');
  assert.ok(kicks.length >= 2 && kicks.every((a) => a.role === 'pulse' && a.at >= 0 && a.at < 2), 'a drums entry names its voice and role, at in bars from the section start');
  assert.deepEqual(drums.map((a) => a.at), drums.map((a) => a.at).sort((a, b) => a - b), 'in order');
  assert.equal(drums.length, Math.round(two.sections[2].parts.drums.onsets * 2), 'every onset of those bars, the ones the count counts');
  const note = whole.sections[1].parts.bass.ahead[0];
  assert.ok(typeof note.note === 'number' && note.voice === undefined, 'a pitched entry carries its midi note');
  const counts = Object.fromEntries(ir.sections.map((s) => [s.name, Object.fromEntries(Object.keys(s.layers).map((k) => [k, 1]))]));
  assert.ok(composeVisual(ir, { onsets: counts }).sections.every((x) => Object.values(x.parts).every((p) => !('ahead' in p))), 'bare counts (the check): no positions, so no key');
});

test('the score reads the song: meta, sections in song cycles, chords per bar, transitions, parts', async () => {
  const g = await ready;
  const s = composeVisual(arcSong(g));
  assert.equal(s.seed, 3); assert.equal(s.cps, .5); assert.equal(s.key, 'C:minor'); assert.equal(s.meter, '4/4');
  assert.deepEqual(s.sections.map((x) => x.name), ['intro', 'build', 'drop']);
  const [intro, build, drop] = s.sections;
  assert.deepEqual([intro.at, intro.until, intro.bars], [0, 4, 4]);
  assert.deepEqual([drop.at, drop.until, drop.bars, drop.cps], [8, 24, 8, .25], 'drop at 60 bpm: 8 bars span 16 song cycles at half the tempo');
  assert.equal(s.total, 24);
  assert.equal(build.chords.length, 4); assert.equal(build.chords[0], 'Cm'); assert.equal(build.chords[1], 'Ab Bb', 'a bracketed bar keeps both chords');
  assert.deepEqual([build.riser, build.impact, drop.riser, drop.impact], [2, null, 0, 'bd']);
  assert.deepEqual([intro.role, intro.dropout, intro.sweep], ['establish', 0, 0]);
  assert.deepEqual(build.parts.melody.attrs, { brightness: 'signal' }, 'a signal is named, not sampled');
  assert.deepEqual(drop.parts.drums.attrs, { density: .9 }, 'axis keys only: level and materials are not attrs');
  assert.equal(drop.parts.drums.level, 1.5); assert.equal(intro.parts.drums.level, 1);
  assert.ok(drop.parts.drums.onsets > intro.parts.drums.onsets);
  assert.deepEqual(drop.parts.drums.plan.voices, ['bd', 'sd', 'hh', 'oh', 'cp']);
});

test('energy is normalised to the loudest section; peak and climax are named separately, never reconciled', async () => {
  const g = await ready;
  const s = composeVisual(arcSong(g));
  assert.equal(Math.max(...s.sections.map((x) => x.energy)), 1);
  assert.equal(s.peak, 'drop'); assert.equal(s.climax, 'drop');
  const quiet = composeVisual(g.song({}, [g.section('a', 2, { role: 'climax', pad: { density: .2 } }), g.section('b', 2, { drums: { density: .9 } })]).strudel);
  assert.equal(quiet.peak, 'b'); assert.equal(quiet.climax, 'a', 'a climax that is not the loudest section is reported as such, not fixed');
  const none = composeVisual(g.song({}, [g.section('a', 1, { drums: {} })]).strudel);
  assert.equal(none.climax, null);
  const empty = composeVisual(g.song({}, []).strudel);
  assert.deepEqual([empty.sections, empty.peak, empty.climax, empty.cast], [[], null, null, {}]);
  const silent = composeVisual(g.song({}, [g.section('a', 1, { raw: {} })]).strudel);
  assert.equal(silent.sections[0].energy, 0, 'no onsets anywhere: 0, not NaN');
});

test("mood: the overlay the song leans toward, neutral at the baseline; the world is always a built one with a selection row", async () => {
  const g = await ready;
  const om = Object.fromEntries(Object.entries(OVERLAYS.ominous).map(([a, d]) => [a, r3(.5 + d)])); // the overlay applied to the baseline
  const ominous = composeVisual(g.song({}, [g.section('a', 4, { drums: om, bass: om, pad: om })]).strudel);
  assert.equal(ominous.mood, 'ominous');
  assert.ok(POLICY.selection.worlds[ominous.world]);
  const flat = composeVisual(g.song({}, [g.section('a', 4, { drums: {}, bass: {} })]).strudel);
  assert.equal(flat.mood, 'neutral');
  assert.ok(POLICY.selection.worlds[flat.world]);
  assert.equal(moodOf(meanAxes(g.song({}, []).strudel)), 'neutral', 'no parts: the baseline');
  assert.equal(moodOf(meanAxes(g.song({}, [g.section('a', 1, { drums: { brightness: .52 } })]).strudel)), 'neutral', 'a lean under the threshold is no mood');
});

test("a song's visual key names its world, over the selection; an unknown one is refused by song()", async () => {
  const g = await ready;
  for (const world of Object.keys(POLICY.worlds)) assert.equal(composeVisual(g.song({ visual: world }, [g.section('a', 1, { drums: {} })]).strudel).world, world);
  assert.throws(() => g.song({ visual: 'nope' }, []), /visual must name a world: tunnel, ink/);
  const plain = composeVisual(g.song({ seed: 5 }, [g.section('a', 1, { drums: {} })]).strudel);
  assert.equal(plain.world, worldFor(plain.odds, 5), 'unwritten: the seed draws from the odds');
  const obj = composeVisual(g.song({ seed: 5, visual: { world: 'ink', seed: 12 } }, [g.section('a', 1, { drums: {} })]).strudel);
  assert.deepEqual([obj.world, obj.seed], ['ink', 12], 'the object form: its own seed for the look, the song keeps its own for the lines');
  assert.equal(composeVisual(g.song({ seed: 5, visual: { seed: 12 } }, [g.section('a', 1, { drums: {} })]).strudel).world, worldFor(plain.odds, 12), 'a seed alone still draws from the odds, by that seed');
  assert.throws(() => g.song({ visual: { world: 'ink', colour: 'red' } }, []), /visual takes world, seed, composition, worlds, every and theme, not colour/);
  assert.throws(() => g.song({ visual: { seed: 'x' } }, []), /visual.seed must be a number/);
  assert.throws(() => g.song({ visual: ['ink'] }, []), /visual must be a world name, /);
});

test('selection: features in -1..1 from the song; odds are a softmax the weights move and the temperature flattens; the seed draws so every world with odds is reached and the same seed draws the same', async () => {
  const g = await ready;
  const ir = g.song({ cps: .85 }, [g.section('a', 2, { drums: { density: .9 }, melody: { notes: '0 2' } }), g.section('b', 2, { drums: { density: .9 }, melody: { notes: '0 2' } }), g.section('c', 2, { bass: {} })]).strudel;
  const f = featuresOf(ir);
  for (const k of FEATURES) assert.ok(typeof f[k] === 'number' && f[k] >= -1 && f[k] <= 1, `${k} in -1..1`);
  assert.ok(f.density > 0 && f.tempo === 1 && f.melody === 1 && f.pad === -1, 'dense, fast, a melody, no pad');
  assert.ok(f.repetition > -1, 'b repeats a');
  assert.equal(featuresOf(g.song({}, []).strudel).repetition, -1, 'no sections: nothing repeats');
  const policy = { selection: { temperature: .3, worlds: { a: { base: 0 }, b: { base: 0, melody: 1 }, c: { base: 0 } } } };
  const even = worldOdds({ melody: 0 }, policy), leaning = worldOdds({ melody: 1 }, policy);
  assert.ok(Math.abs(even.a - 1 / 3) < 1e-9 && Math.abs(even.b - even.c) < 1e-9);
  assert.ok(leaning.b > 0.9 && leaning.a < 0.05, 'a weight over a feature the song has moves the odds');
  assert.ok(worldOdds({ melody: 1 }, { selection: { ...policy.selection, temperature: 3 } }).b < 0.6, 'a hotter temperature flattens them');
  const picks = new Set(Array.from({ length: 64 }, (_, i) => worldFor(even, i + 1)));
  assert.deepEqual([...picks].sort(), ['a', 'b', 'c']);
  assert.equal(worldFor(even, 5), worldFor(even, 5));
  assert.equal(worldFor(leaning, 5), 'b', 'the strong favourite nearly always');
  const odds = worldOdds(f);
  assert.ok(Math.abs(Object.values(odds).reduce((x, y) => x + y, 0) - 1) < 1e-9 && Object.keys(odds).every((w) => POLICY.worlds[w]));
});

test('meanAxes weights by bars and skips signals; the palette is the means renamed by policy plus a temperature the policy names', async () => {
  const g = await ready;
  const ir = g.song({ key: 'D:phrygian' }, [g.section('a', 1, { drums: { brightness: .2 } }), g.section('b', 3, { drums: { brightness: .6, weight: g.ramp(0, 1) } })]).strudel;
  const m = meanAxes(ir);
  assert.ok(Math.abs(m.brightness - .5) < 1e-9, '(.2*1 + .6*3) / 4');
  assert.equal(m.weight, .5, 'a signal does not count; the baseline stands');
  assert.deepEqual(Object.keys(m), AXIS_NAMES);
  const s = composeVisual(ir);
  assert.deepEqual(Object.keys(s.palette), ['temperature', ...Object.keys(POLICY.palette)]);
  assert.ok(Object.values(POLICY.temperature).includes(s.palette.temperature));
  for (const [name, axis] of Object.entries(POLICY.palette)) assert.equal(s.palette[name], r3(m[axis]), `palette.${name} reads the mean ${axis}`);
  assert.equal(composeVisual(g.song({ key: 'C:nosuchmode' }, []).strudel).palette.temperature, POLICY.temperature.default);
});

test('castOf: slots by kind in first-appearance order, capacities per world, overflow to grain, an unknown kind is grain, drum voices by name with roles', async () => {
  const g = await ready;
  const ir = arcSong(g);
  const policy = { voices: { bd: 'thump', sd: 'crack', hh: 'tick', oh: 'tick', cp: 'crack' },
    kinds: { drums: ['impulse', 'grain'], bass: ['ground', 'grain'], melody: ['line', 'counter', 'grain'], pad: ['field', 'grain'], fx: ['transition', 'grain'], perc: ['grain'] },
    worlds: { one: { slots: { impulse: 1, ground: 1, line: 1, counter: 1, field: 1, transition: 1 } }, wide: { slots: { impulse: 1, ground: 1, line: 2, counter: 2, field: 1, transition: 1 } }, tight: { slots: {} } } };
  const one = castOf(ir, 'one', policy);
  assert.deepEqual(Object.entries(one).map(([k, c]) => `${k}:${c.slot}`), ['pad:field', 'drums:impulse', 'bass:ground', 'melody:line', 'fx:transition', 'melody2:counter', 'melody3:grain', 'perc:grain']);
  assert.deepEqual(one.drums, { kind: 'drums', slot: 'impulse', voices: { bd: 'thump', sd: 'crack', hh: 'tick', oh: 'tick', cp: 'crack' } }, 'the union of voices over sections, roles from the table');
  assert.equal(one.melody2.kind, 'melody');
  const wide = castOf(ir, 'wide', policy);
  assert.deepEqual([wide.melody2.slot, wide.melody3.slot], ['line', 'counter'], 'room for two lines: the second melody takes it, the third moves down');
  assert.ok(Object.values(castOf(ir, 'tight', policy)).every((c) => c.slot === 'grain'), 'no capacity anywhere: everything is grain, nothing fails');
  g.strudelLib.registerLayer('probe', () => g.s('hh'));
  assert.equal(castOf(g.song({}, [g.section('a', 1, { probe: {} })]).strudel, 'one', policy).probe.slot, 'grain', 'an unknown kind is grain');
  // the real policy: every part lands on a slot its kind may take, inside the world's capacity
  for (const world of Object.keys(POLICY.worlds)) {
    const cast = castOf(ir, world), used = {};
    for (const [name, c] of Object.entries(cast)) {
      assert.ok((POLICY.kinds[c.kind] ?? ['grain']).includes(c.slot), `${world}: ${name} on ${c.slot}`);
      used[c.slot] = (used[c.slot] ?? 0) + 1;
    }
    for (const [slot, n] of Object.entries(used)) if (slot !== 'grain') assert.ok(n <= POLICY.worlds[world].slots[slot], `${world}: ${n} parts on ${slot}`);
  }
  const timp = castOf(g.song({}, [g.section('a', 1, { drums: { sounds: { bd: 'timpani' } } })]).strudel, Object.keys(POLICY.worlds)[0]);
  assert.deepEqual(Object.keys(timp.drums.voices), ['bd', 'sd', 'hh'], 'a voice keeps its name whatever sample plays it');
  assert.equal(timp.drums.voices.bd, POLICY.voices.bd);
});

test("describeVisual: the world with its mood and temperature, each part's slot (drum voices with roles), and where the peak is against the climax", async () => {
  const g = await ready;
  const score = composeVisual(arcSong(g)), d = describeVisual(score);
  assert.equal(d[0], `${score.world} (${score.mood}, ${score.palette.temperature})`);
  for (const [name, c] of Object.entries(score.cast)) {
    const voices = c.voices ? ` (${Object.entries(c.voices).map(([v, r]) => `${v} ${r}`).join(', ')})` : '';
    assert.ok(d.includes(`${name} → ${c.slot}${voices}`), `${name}: ${d.join(' | ')}`);
  }
  assert.match(d[1], /^overlay: \w+ \+ \w+$/, 'the default composition: the score\'s world with the selection\'s next-best over it');
  assert.match(d[2], /^odds \w+ \d+%, \w+ \d+%, \w+ \d+%$/, 'the selection\'s top three');
  assert.equal(d.length, 4 + Object.keys(score.cast).length, 'one clause per part, between the odds and the peak');
  assert.equal(d.at(-1), 'peak drop (climax)');
  const mk = (peak, climax) => ({ world: 'ink', mood: 'sad', palette: { temperature: 'cool' }, cast: {}, peak, climax });
  assert.deepEqual(describeVisual(mk('build', 'drop')), ['ink (sad, cool)', 'peak build; climax drop'], 'a diagnostic, not a lint');
  assert.deepEqual(describeVisual(mk('drop', null)), ['ink (sad, cool)', 'peak drop; no climax']);
  assert.deepEqual(describeVisual(mk(null, null)), ['ink (sad, cool)'], 'no sections: nothing to say');
});
