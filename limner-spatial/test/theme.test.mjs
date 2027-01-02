// resolveTheme and limnerSpatial(theme): THEMES.md's contract, and that the base theme is exactly the people there were before there were themes.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as plain from '../index.mjs'; import { limnerSpatial, resolveTheme, KINDS } from '../index.mjs'; import { CROWDS, crowdOf } from '../crowds.mjs'; import { params, OUTFITS } from '../schema.mjs'; import { settle } from '../translate.mjs'; import { DESCRIBED, MORE } from '../described-final.mjs'; import { ORDINARY } from '../ordinary.mjs';

// Recorded from folk.mjs and age.mjs at c9a1ff4, before a theme was read anywhere. It is never written anew to make this pass: another digest means somebody moved.
const BEFORE = '0e6292a422c56487840a4cc6f16e95ddb7146eefcf50b58fb1f32f2532f818c2';
/** Everybody: every kind, 200 seeds, either body and the seed's own; some of them with the other body, and at six ages. */
function digest({ folk, asBody, aged }, kinds) {
  const h = createHash('sha256'), put = (p) => h.update(JSON.stringify(p));
  for (const kind of Object.keys(kinds)) for (let seed = 0; seed < 200; seed++) for (const body of [null, 'feminine', 'masculine']) {
    const p = folk(seed, kind, body); put(p); if (seed % 10) continue;
    put(asBody(p, 'feminine')); put(asBody(p, 'masculine')); for (const y of [5, 12, 16, 30, 50, 82]) { put(folk(seed, kind, body, y)); put(aged(folk(seed, kind, body, 30), y)); }
  }
  return h.digest('hex');
}
test('nobody has moved: the plain exports', () => assert.equal(digest(plain, plain.KINDS), BEFORE));
test('nobody has moved: bound to nothing and to an empty theme, and the kinds are the ones there were', () => {
  const base = limnerSpatial(); assert.equal(digest(base, base.kinds), BEFORE); assert.equal(digest(limnerSpatial({ name: 'empty' }), base.kinds), BEFORE);
  assert.deepEqual(Object.keys(base.kinds), Object.keys(KINDS)); assert.deepEqual(base.kinds, KINDS); for (const k of Object.keys(KINDS)) assert.equal(base.kinds[k], KINDS[k]);
  assert.deepEqual(Object.keys(base).sort(), ['aged', 'asBody', 'check', 'crowdOf', 'folk', 'kinds', 'params', 'settle']); assert.ok(Object.isFrozen(resolveTheme())); assert.ok(!Object.isFrozen(KINDS));
});

const SEEDS = Array.from({ length: 200 }, (_, i) => i), bound = (t) => limnerSpatial({ name: 't', ...t }), all = (L, kind = 'human', years = 30, body = null) => SEEDS.map((s) => L.folk(s, kind, body, years));
const defined = (o, path = '') => { for (const [k, v] of Object.entries(o)) { assert.ok(v !== undefined && !Number.isNaN(v), `${path}.${k} is ${v}`); if (v && typeof v === 'object') defined(v, `${path}.${k}`); } };

test('extends: each theme in order and the theme itself on top, a whole list at a time', () => {
  const a = { name: 'a', skin: ['#111111'], heads: ['bun'], people: { elf: { ears: { size: [1, 1] } } } }, b = { name: 'b', skin: ['#222222', '#333333'] }, t = resolveTheme({ name: 't', extends: [a, b], people: { elf: { ears: { point: [2, 2] } } } });
  assert.deepEqual([t.name, t.skin, t.heads, t.people.elf.ears], ['t', ['#222222', '#333333'], ['bun'], { point: [2, 2], size: [1, 1] }]);
});
test('the palettes and the lists are obeyed', () => {
  for (const p of all(bound({ skin: ['#123456'] }))) assert.equal(p.skin, '#123456');
  for (const p of all(bound({ hairColors: ['#123456'] }))) assert.equal(p.hair.color, '#123456');
  for (const p of all(bound({ irises: ['#123456'] }))) assert.equal(p.eyes.iris, '#123456');
  for (const p of all(bound({ looks: [['#111111', '#222222', '#333333', '#444444']] }))) assert.deepEqual([p.outfit.color, p.outfit.under, p.outfit.trim, p.outfit.legs, p.hat.color], ['#111111', '#222222', '#333333', '#444444', '#111111']);
  for (const p of all(bound({ heads: ['mohawk'], odds: { free: 1 } }))) assert.equal(p.hair.style, 'mohawk');
  const common = bound({ odds: { free: 0 }, common: { feminine: { hair: ['bun'], wear: ['robe'] }, masculine: { hair: ['afro'] } } });
  for (const p of all(common, 'human', 30, 'feminine')) assert.deepEqual([p.hair.style, p.outfit.style], ['bun', 'robe']);
  for (const p of all(common, 'human', 30, 'masculine')) assert.equal(p.hair.style, 'afro');
  const shunned = bound({ odds: { free: 0 }, common: { masculine: { not: ['suit'] }, feminine: { not: [] } } }); // a kind's own list loses what is not common for the body
  for (const p of all(shunned, 'visitor', 30, 'masculine')) assert.notEqual(p.outfit.style, 'suit');
  const daily = bound({ everyday: ['tee'], people: { newt: {} } });
  for (const kind of ['human', 'newt']) for (const p of all(daily, kind)) assert.equal(p.outfit.style, 'tee', `${kind} wears the theme's everyday clothes`);
  assert.ok(all(daily, 'orc').every((p) => p.outfit.style !== 'tee'), 'a kind with clothes of its own keeps them');
});
test('a kind\'s own list wins over the theme\'s', () => { const L = bound({ skin: ['#123456'], people: { elf: { skin: ['#654321'] } } }); assert.ok(all(L, 'elf').every((p) => p.skin === '#654321')); assert.ok(all(L, 'dwarf').every((p) => p.skin === '#123456')); assert.ok(all(L, 'orc').every((p) => KINDS.orc.skin.includes(p.skin))); });
test('hers, least, most and gray are obeyed', () => {
  const man = plain.folk(3, 'human', 'masculine', 30), at = (t, body = 'feminine') => bound(t).asBody(man, body);
  assert.equal(at({ hers: { build: { thigh: 0.5 } } }).build.thigh, +(man.build.thigh * 0.5).toFixed(3)); assert.equal(at({ hers: { build: { thigh: 0.5 } } }).build.hips, plain.asBody(man, 'feminine').build.hips, 'and nothing else');
  assert.equal(at({ least: { neckR: 30 } }).build.neckR, 30); assert.equal(at({ most: { hips: 5 } }).build.hips, 5);
  assert.equal(bound({ gray: '#00ff00' }).aged(man, 85).hair.color, '#00ff00'); assert.equal(bound({ gray: '#00ff00' }).folk(3, 'human', 'masculine', 85).hair.color, '#00ff00');
});
test('a chance of 0 never comes and one of 1 always does, and what comes is whole', () => {
  // [the chance, whether it came, the kind, the age, the body]
  const ODDS = {
    feminine: [(p) => p.body === 'feminine'], hat: [(p) => p.hat.style !== 'none'], glasses: [(p) => p.glasses.style !== 'none'], boxy: [(p) => p.head.boxy, 'human', 30, 'masculine'], lines: [(p) => p.head.lines === 2, 'human', 30, 'masculine'],
    lidPaint: [(p) => p.eyes.lid !== null, 'human', 30, 'feminine'], hoopsFeminine: [(p) => p.ears.hoops === 1, 'human', 30, 'feminine'], hoopsMasculine: [(p) => p.ears.hoops === 1, 'human', 30, 'masculine'], wave: [(p) => p.hair.wave === 1],
    hood: [(p) => p.eyes.hood > 0], nosePoint: [(p) => p.nose.point > 0], cleft: [(p) => p.head.cleft > 0], almond: [(p) => p.eyes.almond > 0], curl: [(p) => p.hair.curl > 0], cutBeard: [(p) => p.beard.style !== 'full', 'dad', 30, 'masculine'],
    frecklesPale: [(p) => p.mark.freckles > 0, 'pale'], frecklesDark: [(p) => p.mark.freckles > 0, 'dark'], ruddy: [(p) => p.mark.ruddy > 0], weather: [(p) => p.mark.weather > 0], weatherOld: [(p) => p.mark.weather > 0.2, 'human', 41], veinsOld: [(p) => p.mark.veins > 0, 'human', 56], mottle: [(p) => p.mark.mottle > 0], mottleOld: [(p) => p.mark.mottle > 0.15, 'human', 66],
    wart: [(p) => p.mark.wart > 0], scar: [(p) => p.mark.scar > 0], pattern: [(p) => p.outfit.pattern !== undefined], neckwear: [(p) => p.outfit.neck !== undefined], shoe: [(p) => p.outfit.shoe === 'shoe'], bentOld: [(p) => ['frail', 'hunched'].includes(p.stance.bearing), 'human', 80],
  }, SOME = { free: 0, hollow: (p) => p.head.hollow, folds: (p) => p.head.folds, underchin: (p) => p.head.underchin, lashCurl: (p) => p.eyes.lashCurl, stray: (p) => p.hair.stray, fringe: (p) => p.hair.fringe, lock: (p) => p.hair.lock, thinCheeks: (p) => 1 - p.beard.cheeks, beardPoint: (p) => p.beard.point, loose: (p) => p.outfit.loose }; // from nothing upwards, so nearly nothing may be 0
  assert.deepEqual([...Object.keys(ODDS), ...Object.keys(SOME)].sort(), Object.keys(resolveTheme().odds).sort(), 'every chance is tried here');
  const people = { pale: { skin: ['#f0c8ae'] }, dark: { skin: ['#4e2f22'] } };
  for (const [name, [came, who = 'human', years = 30, body = null]] of Object.entries(ODDS)) for (const p of [0, 1]) {
    const dad = who === 'dad', L = bound({ odds: { [name]: p }, people: dad ? { human: { beards: 1 } } : people }), list = all(L, dad ? 'human' : who, years, body); list.forEach((x) => defined(x));
    if (name === 'bentOld' && !p) assert.ok(list.every((x) => x.stance.bearing !== 'frail')); else assert.ok(list.every((x) => came(x) === !!p), `${name} at ${p}: ${list.filter(came).length} of ${list.length}`);
  }
  for (const [name, how] of Object.entries(SOME)) { if (!how) continue; const n = (p) => all(bound({ odds: { [name]: p } }), 'human', 30, 'masculine').filter((x) => how(x) > 0).length; const [never, always] = [n(0), n(1)]; assert.ok(always > (name === 'underchin' ? 40 : 150) && never < always && (name === 'hollow' || !never), `${name}: ${never}, ${always}`); }
  for (const p of [0.01, 0.5, 1]) { const L = bound({ odds: { pattern: p, cutBeard: p }, people: { human: { beards: 1 } } }); for (const x of all(L)) { assert.ok([undefined, 'stripe', 'check', 'dots'].includes(x.outfit.pattern)); defined(x); } }
  const some = new Set(all(bound({ odds: { pattern: 1 } })).map((x) => x.outfit.pattern)); assert.deepEqual([...some].sort(), ['check', 'dots', 'stripe']);
});
test('one setting of a kind leaves the rest of it, and everybody else, alone', () => {
  const L = bound({ people: { elf: { nose: { width: [1.5, 1.5] } } } });
  assert.deepEqual(L.kinds, { ...KINDS, elf: { ...KINDS.elf, nose: { ...KINDS.elf.nose, width: [1.5, 1.5] } } }); assert.ok(all(L, 'elf').every((p) => p.nose.width > 1.1));
  for (const kind of Object.keys(KINDS)) if (kind !== 'elf') assert.deepEqual(all(L, kind), all(plain, kind), kind);
});
test('a kind of a theme\'s own is a person, whoever it leaves out, and moves nobody', () => {
  const L = bound({ people: { newt: {}, rat: { ...KINDS.elf, build: { ...KINDS.elf.build, legs: undefined }, head: { muzzle: [1, 1] }, eyes: { almond: [0.5, 0.5] }, skin: ['#886655'] } } });
  for (const kind of ['newt', 'rat']) for (const body of plain.BODIES) for (const s of [1, 2, 3]) { const p = L.folk(s, kind, body); assert.equal(p.body, body); defined(p); const { parts } = plain.partsOf(plain.personOf(p)); assert.ok(parts.length > 5); }
  assert.ok(all(L, 'rat').every((p) => p.head.muzzle === 1 && p.eyes.almond === 0.5)); assert.ok(all(L, 'newt', 30, 'masculine').some((p) => p.beard.style === 'full'), 'the ordinary chance of a beard');
  for (const kind of Object.keys(KINDS)) assert.deepEqual(all(L, kind), all(plain, kind), kind);
  const human = bound({ people: { human: { head: { muzzle: [1, 1] }, eyes: { almond: [0.5, 0.5] } } } }); assert.ok(all(human).every((p) => p.head.muzzle === 1 && p.eyes.almond === 0.5), 'what a kind names is not settled again, a human\'s either');
});
test('a kind that names no beards has the chance the theme gives a human', () => {
  for (const beards of [0, 1]) { const L = bound({ people: { human: { beards }, newt: {} } }); assert.ok(all(L, 'newt', 30, 'masculine').every((p) => (p.beard.style === 'full') === !!beards), `beards ${beards}`); }
});
test('a skin is a colour and nothing else', () => {
  const L = bound({ people: { human: { skin: ['#7f9a5a'] }, newt: { skin: ['#7f9a5a'] } }, odds: { glasses: 1 } }), skinned = bound({ people: { human: { skin: ['#7f9a5a'] } } }), rest = (p) => [p.glasses, p.hat, p.eyes.lid, p.beard.stubble];
  assert.deepEqual(all(skinned).map(rest), all(plain).map(rest)); for (const kind of ['human', 'newt']) assert.ok(all(L, kind).every((p) => p.glasses.style !== 'none' && p.skin === '#7f9a5a'), kind);
  for (const kind of ['orc', 'goblin', 'ghoul', 'visitor']) assert.ok(all(L, kind).every((p) => p.glasses.style === 'none'), `${kind} never has them`);
});
test('a young human is not gray, out of the list they have', () => {
  const L = bound({ people: { human: { hairColors: ['#e6e0d2', '#4a2c1c'] } } }); assert.ok(all(L).every((p) => p.hair.color === '#4a2c1c'));
  const older = new Set(all(L, 'human', 39).map((p) => p.hair.color)); assert.deepEqual([...older].sort(), ['#4a2c1c', '#e6e0d2']);
  for (const hairColors of [['#8d8a86'], ['#8d8a86', '#e6e0d2']]) for (const p of all(bound({ hairColors }))) { assert.ok(hairColors.includes(p.hair.color)); defined(p); }
  assert.ok(all(bound({ grays: [] })).some((p) => p.hair.color === '#8d8a86'), 'no grays: any colour at any age'); assert.ok(all(bound({ hairColors: ['#1c1716', '#c99a55'], grays: ['#1c1716'] })).every((p) => p.hair.color === '#c99a55'));
});
test('two bound side by side, and the plain ones, know nothing of each other', () => {
  const A = bound({ people: { newt: {} }, skin: ['#111111'] }), B = bound({ skin: ['#222222'] }), was = all(plain);
  for (const s of SEEDS) { assert.equal(A.folk(s).skin, '#111111'); assert.equal(B.folk(s).skin, '#222222'); assert.deepEqual(plain.folk(s, 'human', null, 30), was[s]); }
  for (const L of [B, plain]) assert.throws(() => L.folk(1, 'newt'), /no such kind of people: newt/); assert.ok(!('newt' in KINDS) && !('newt' in B.kinds));
});
test('a bound crowd is the theme\'s people', () => {
  const name = Object.keys(CROWDS)[0], L = bound({ skin: ['#123456'], people: { newt: { skin: ['#654321'] } } }), states = L.crowdOf(name, 5); assert.deepEqual(states, crowdOf(name, 5));
  const free = states.filter(({ state }) => !('skin' in state.ov) && !KINDS[state.who]?.skin && KINDS[state.who]); assert.ok(free.length > 2);
  for (const { state, role } of free) { assert.equal(L.params(state).person.skin, '#123456', role); assert.notEqual(params(state).person.skin, '#123456'); }
  assert.equal(L.params({ who: 'newt', seed: 1, ov: {} }).person.skin, '#654321'); assert.deepEqual(L.params({ who: 'skipper', seed: 1, ov: { body: 'feminine', age: 60 } }).person, params({ who: 'skipper', seed: 1, ov: { body: 'feminine', age: 60 } }).person);
  const same = ({ person, pose }) => ({ person, pose }); assert.deepEqual(same(limnerSpatial().params(states[0].state)), same(params(states[0].state))); assert.deepEqual(same([states[0].state].map(params)[0]), same(params(states[0].state)), 'and it may be mapped over');
});
test('a bad theme throws, naming the theme and the key', () => {
  const bad = (t, path, must = '') => assert.throws(() => resolveTheme({ name: 'mine', ...t }), (e) => e.message.startsWith(`theme "mine": ${path} `) && e.message.includes(must), `${path}: ${JSON.stringify(t)}`);
  for (const k of ['colour', 'deny', 'add', 'costumes', 'anatomy', 'crowds']) bad({ [k]: {} }, k, 'not a key'); // `parts` is covered by theme-parts.test.mjs
  bad({ odds: { glases: 1 } }, 'odds.glases'); bad({ people: { elf: { nose: { widht: [1, 1] } } } }, 'people.elf.nose.widht'); bad({ people: { elf: { head: { lines: [1, 1] } } } }, 'people.elf.head.lines'); bad({ people: { elf: { outfit: {} } } }, 'people.elf.outfit'); bad({ people: { elf: { add: {} } } }, 'people.elf.add'); bad({ people: { 7: {} } }, 'people.7'); bad({ people: { elf: [] } }, 'people.elf');
  bad({ hers: { build: { bust: 2 } } }, 'hers.build.bust'); bad({ hers: { hat: {} } }, 'hers.hat'); bad({ least: { nose: 1 } }, 'least.nose'); bad({ common: { nobody: {} } }, 'common.nobody'); bad({ common: { feminine: { shoes: [] } } }, 'common.feminine.shoes');
  for (const r of [[2, 1], [1], 5, ['a', 'b'], [1, NaN], [0, Infinity], null]) { bad({ people: { elf: { nose: { width: r } } } }, 'people.elf.nose.width', '[min, max]'); bad({ people: { elf: { beard: r } } }, 'people.elf.beard', '[min, max]'); }
  for (const c of ['#abc', 'red', '123456', '#12345g', 7, null]) { bad({ gray: c }, 'gray', '#rrggbb'); for (const k of ['skin', 'hairColors', 'irises', 'grays']) bad({ [k]: ['#123456', c] }, k, '#rrggbb'); for (const k of ['lips', 'blush']) bad({ people: { elf: { [k]: c } } }, `people.elf.${k}`); bad({ people: { elf: { eyes: { white: c } } } }, 'people.elf.eyes.white'); }
  for (const k of ['skin', 'hairColors', 'irises', 'looks', 'heads', 'everyday']) { bad({ [k]: [] }, k); bad({ [k]: 'suit' }, k); }
  for (const k of ['skin', 'hairColors', 'irises', 'hairs', 'wear', 'hats']) bad({ people: { elf: { [k]: [] } } }, `people.elf.${k}`); for (const k of ['hair', 'wear']) bad({ common: { feminine: { [k]: [] } } }, `common.feminine.${k}`);
  resolveTheme({ name: 'mine', grays: [], common: { feminine: { not: [] } } });
  for (const l of [['#111111'], ['#111111', '#111111', '#111111', '#111'], '#111111']) bad({ looks: [l] }, 'looks', 'four colours'); for (const o of [-0.1, 1.1, '1', NaN]) { bad({ odds: { glasses: o } }, 'odds.glasses', '0 to 1'); bad({ people: { elf: { beards: o } } }, 'people.elf.beards', '0 to 1'); } for (const f of [0, -1, 'x']) bad({ hers: { build: { hips: f } } }, 'hers.build.hips', 'above 0');
  assert.throws(() => resolveTheme({ skin: ['#123456'] }), /name must be a string/); assert.throws(() => limnerSpatial('mine'), /must be a plain object/);
});
test('THEMES.md ships, names every key and every chance, and needs no other package\'s file', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')), text = readFileSync(new URL('../THEMES.md', import.meta.url), 'utf8'); assert.ok(pkg.files.includes('THEMES.md') && pkg.files.includes('theme.mjs'));
  for (const k of [...Object.keys(resolveTheme()), ...Object.keys(resolveTheme().odds), ...Object.values(KINDS).flatMap(Object.keys)]) assert.ok(text.includes(`\`${k}\``), `${k} is not in THEMES.md`); assert.ok(!/\.\.\/|limner\/THEMES|limner\/theme/.test(text));
});

// --- ranges, deny and check ---
const HUNDRED = SEEDS.slice(0, 100), THOUSAND = Array.from({ length: 1000 }, (_, i) => i), LONG = { 'nose.length': [0.35, 2.5] }, noses = (L, kind, years = 82) => HUNDRED.map((s) => L.folk(s, kind, null, years).nose.length);
test('a theme widens nose.length and a hundred seeds include noses past base\'s range', () => {
  const wide = noses(bound({ ranges: LONG }), 'goblin'); assert.ok(wide.some((v) => v > 1.7)); assert.ok(wide.every((v) => v <= 2.5)); assert.ok(noses(limnerSpatial(), 'goblin').every((v) => v <= 1.7));
  const elf = { people: { elf: { nose: { length: [1.8, 2.4] } } } }, long = noses(bound({ ranges: LONG, ...elf }), 'elf'); assert.ok(long.some((v) => v > 1.7)); assert.ok(long.every((v) => v <= 2.5)); assert.ok(noses(bound(elf), 'elf').every((v) => v <= 1.7), 'without ranges the cut stays');
});
test('a narrowed range holds for folk, asBody and aged, a kind\'s own over everybody\'s', () => {
  const L = bound({ ranges: { 'nose.length': [0.9, 1] } }), E = bound({ ranges: { 'nose.length': [0.9, 1] }, people: { elf: { ranges: { 'nose.length': [1.1, 1.2] } } } }), inside = (p, a, b, why) => assert.ok(p.nose.length >= a && p.nose.length <= b, `${why}: ${p.nose.length}`);
  for (const kind of Object.keys(KINDS)) for (const s of HUNDRED) {
    const p = L.folk(s, kind); for (const q of [p, L.asBody(p, 'feminine'), L.asBody(p, 'masculine'), L.aged(p, 5), L.aged(p, 50), L.aged(p, 82)]) inside(q, 0.9, 1, `${kind} ${s}`);
    const e = E.folk(s, kind), [a, b] = kind === 'elf' ? [1.1, 1.2] : [0.9, 1]; for (const q of [e, E.asBody(e, 'feminine', kind), E.asBody(e, 'masculine', kind), E.aged(e, 82, kind)]) inside(q, a, b, `${kind} ${s} of its kind`); inside(E.aged(e, 82), 0.9, 1, 'without a kind, everybody\'s');
  }
  assert.throws(() => E.aged(E.folk(1), 50, 'nokind'), /no such kind of people: nokind/);
});
test('a range that leaves a default out has folk write the nearest end, and auto stays auto', () => {
  const L = bound({ ranges: { 'build.arch': [0.5, 1], 'outfit.heel': [3, 6], 'hat.crown': [10, 12] } }), here = (f) => f.filter((x) => ['build.arch', 'outfit.heel', 'hat.crown'].includes(x.path));
  for (const kind of ['human', 'gnome']) for (const s of HUNDRED) { const p = L.folk(s, kind), whole = plain.personOf(p); assert.deepEqual([whole.build.arch, whole.outfit.heel, whole.hat.crown ?? null], [0.5, 3, null]); assert.deepEqual(here(L.check(p, kind)), []); assert.deepEqual(here(L.check(whole, kind)), []); }
});
test('a bound settle keeps the WHOLE words inside the theme\'s ranges, and with no theme is settle', () => {
  const fat = { text: '', from: [['very fat', { fat: 1 }]], near: [], no: [], want: [] }, was = settle(fat).plain['build.waist']; assert.ok(was > 20, 'the entry would pass the range');
  assert.equal(bound({ ranges: { 'build.waist': [9.5, 20] } }).settle(fat).plain['build.waist'], 20); assert.equal(bound({ ranges: { 'build.waist': [9.5, 40] } }).settle(fat).plain['build.waist'], was);
  const base = limnerSpatial(); for (const { raw } of [...DESCRIBED, ...MORE, ...ORDINARY]) assert.deepEqual(base.settle(raw), settle(raw));
});
test('a denied hat never appears on that kind over a thousand seeds', () => {
  const hats = (L, kind) => new Set(THOUSAND.map((s) => L.folk(s, kind).hat.style)), deny = { people: { gnome: { deny: { hats: ['cone'] } } } };
  assert.ok(hats(limnerSpatial(), 'gnome').has('cone')); assert.deepEqual([...hats(bound(deny), 'gnome')], ['brim']);
  assert.ok(!hats(bound({ extends: [{ name: 'under', people: { gnome: { hats: ['cone', 'tall'] } } }], ...deny }), 'gnome').has('cone'), 'from a lower layer\'s list');
  assert.ok(!hats(bound({ extends: [{ name: 'under', ...deny }], people: { gnome: { hats: ['cone', 'tall'], deny: { hats: ['brim'] } } } }), 'gnome').has('cone'), 'denials of every layer unite, whatever a later one adds');
  const caps = hats(bound({ odds: { hat: 1 }, people: { human: { deny: { hats: ['cap'] } } } }), 'human'); assert.ok(!caps.has('cap') && caps.has('beanie') && !caps.has('none'), 'from the list in code');
  assert.deepEqual([...hats(bound({ people: { gnome: { deny: { hats: ['cone', 'brim'] } } } }), 'gnome')], ['none']); assert.deepEqual([...hats(bound({ odds: { hat: 1 }, people: { human: { deny: { hats: ['beanie', 'cap', 'bucket', 'brim', 'hood'] } } } }), 'human')], ['none'], 'every hat denied is no hat');
});
test('denied clothes, hair, beards and glasses stay off the kind, free spirits and other bodies and ages too', () => {
  const D = { wear: ['suit', 'tee', 'gown'], hairs: ['bob', 'crop', 'long'], beards: ['full', 'goatee'], glasses: ['round'] }, got = { wear: new Set(), hairs: new Set(), beards: new Set(), glasses: new Set() };
  for (const free of [0, 0.125, 1]) { const L = bound({ odds: { free, glasses: 1 }, people: { human: { beards: 1, deny: D } } }); for (const s of THOUSAND) { const p = L.folk(s, 'human'); for (const q of s % 20 ? [p] : [p, L.asBody(p, 'feminine', 'human'), L.asBody(p, 'masculine', 'human'), L.aged(p, 12, 'human'), L.aged(p, 82, 'human')]) {
    for (const [k, n] of [['wear', q.outfit.style], ['hairs', q.hair.style], ['beards', q.beard.style], ['glasses', q.glasses.style]]) { assert.ok(!D[k].includes(n), `${k} ${n}, seed ${s}, free ${free}`); got[k].add(n); } assert.deepEqual(L.check(q, 'human').filter((f) => f.check === 'denied'), []); } } }
  assert.ok(got.beards.has('moustache') && got.glasses.has('rect') && got.wear.size > 2 && got.hairs.size > 2, 'and the rest still comes');
  const shaven = bound({ people: { dwarf: { deny: { beards: ['full'] } } } }); assert.ok(THOUSAND.every((s) => shaven.folk(s, 'dwarf').beard.style === 'none'), 'no beard left is none');
  const elf = bound({ odds: { free: 1 }, people: { elf: { deny: { wear: ['gown', 'robe', 'tunic', 'overcoat'], hairs: ['long', 'bun', 'braids', 'ponytail', 'swept'] } } } }); // a free spirit whose own lists are gone goes on to the theme's and the body's
  for (const s of HUNDRED) { const p = elf.folk(s, 'elf'); assert.ok(!['gown', 'robe', 'tunic', 'overcoat'].includes(p.outfit.style) && !['long', 'bun', 'braids', 'ponytail', 'swept'].includes(p.hair.style)); }
  assert.throws(() => bound({ people: { gnome: { deny: { wear: OUTFITS } } } }).folk(1, 'gnome'), (e) => /theme "t"/.test(e.message) && /gnome/.test(e.message) && /deny\.wear/.test(e.message));
});
test('check says what settings break in the theme, and cuts nothing', () => {
  const base = limnerSpatial(), wide = bound({ ranges: LONG }), hatless = bound({ people: { gnome: { deny: { hats: ['cone'] } } } });
  assert.deepEqual(base.check({ nose: { length: 2 } }), [{ check: 'range', path: 'nose.length', value: 2, min: 0.35, max: 1.7 }]); assert.deepEqual(wide.check({ nose: { length: 2 } }), []);
  assert.deepEqual(hatless.check({ hat: { style: 'cone' } }, 'gnome'), [{ check: 'denied', path: 'hat.style', name: 'cone' }]); assert.deepEqual(hatless.check({ hat: { style: 'cone' } }), []); assert.deepEqual(hatless.check({ hat: { style: 'cone' } }, 'elf'), []);
  assert.deepEqual(base.check({ hat: { style: 'nope' } }), [{ check: 'unknown', path: 'hat.style', name: 'nope' }]); assert.deepEqual(base.check({ age: 120 }), [{ check: 'range', path: 'age', value: 120, min: 3, max: 95 }]);
  assert.throws(() => base.check({}, 'nokind'), /no such kind of people: nokind/); assert.ok(base.check(base.folk(100, 'human')).every((f) => f.path !== 'seed')); assert.deepEqual(base.check({ hat: { crown: null } }), []);
  // whoever folk makes breaks nothing the theme names; what the generator leaves outside the schema elsewhere is reported and not asserted away
  for (const [L, named] of [[wide, ['nose.length']], [bound({ ranges: { 'nose.length': [0.9, 1] } }), ['nose.length']], [hatless, []]]) for (const kind of Object.keys(KINDS)) for (const s of HUNDRED) for (const y of [null, 82]) { const f = L.check(L.folk(s, kind, null, y), kind); assert.deepEqual(f.filter((x) => x.check === 'denied' || named.includes(x.path)), [], `${kind} ${s}`); }
  const whole = plain.personOf(base.folk(7, 'elf')), copy = structuredClone(whole), first = base.check(whole), t = performance.now(); for (let i = 0; i < 1000; i++) base.check(whole);
  assert.ok(performance.now() - t < 1000, 'a thousand checks in under a second'); assert.deepEqual(whole, copy); assert.deepEqual(base.check(whole), first);
});
test('bad ranges and denials throw, naming the theme and the key', () => {
  const bad = (t, path, must = '') => assert.throws(() => resolveTheme({ name: 'mine', ...t }), (e) => e.message.startsWith(`theme "mine": ${path} `) && e.message.includes(must), `${path}: ${JSON.stringify(t)}`);
  for (const p of ['nose.lenght', 'pose.jaw', 'age', 'seed', 'build.bust', 'head.lines', 'view.zoom']) { bad({ ranges: { [p]: [0, 1] } }, `ranges.${p}`, 'not a key'); bad({ people: { elf: { ranges: { [p]: [0, 1] } } } }, `people.elf.ranges.${p}`, 'not a key'); }
  for (const r of [[2, 1], [1], 5, null]) { bad({ ranges: { 'nose.length': r } }, 'ranges.nose.length', '[min, max]'); bad({ people: { elf: { ranges: { 'nose.length': r } } } }, 'people.elf.ranges.nose.length', '[min, max]'); }
  bad({ people: { elf: { deny: { shoes: ['boot'] } } } }, 'people.elf.deny.shoes', 'not a key'); for (const v of ['cone', [7], { cone: true }]) bad({ people: { elf: { deny: { hats: v } } } }, 'people.elf.deny.hats', 'list of names');
  for (const k of ['hats', 'beards', 'glasses', 'props']) bad({ people: { elf: { deny: { [k]: ['none'] } } } }, `people.elf.deny.${k}`, '"none"');
  resolveTheme({ name: 'mine', ranges: {}, people: { elf: { ranges: {}, deny: { hairs: ['none'], props: ['staff'] } } } });
});
test('nobody has moved: after a theme has brought parts of its own', () => {
  const L = limnerSpatial({ name: 'partsMoveNobody', parts: { hat: { lid: { solids: () => ({ line: null, parts: [] }) } }, outfit: { sack: { solids: () => null } } } });
  assert.ok(plain.HATS.includes('partsMoveNobody/lid') && OUTFITS.includes('partsMoveNobody/sack')); assert.equal(digest(plain, plain.KINDS), BEFORE); assert.equal(digest(L, L.kinds), BEFORE);
});
