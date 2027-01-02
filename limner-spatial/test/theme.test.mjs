// resolveTheme and limnerSpatial(theme): THEMES.md's contract, and that the base theme is exactly the people there were before there were themes.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as plain from '../index.mjs'; import { limnerSpatial, resolveTheme, KINDS } from '../index.mjs'; import { CROWDS, crowdOf } from '../crowds.mjs'; import { params } from '../schema.mjs';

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
  assert.deepEqual(Object.keys(base).sort(), ['aged', 'asBody', 'crowdOf', 'folk', 'kinds', 'params']); assert.ok(Object.isFrozen(resolveTheme())); assert.ok(!Object.isFrozen(KINDS));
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
  for (const k of ['colour', 'ranges', 'deny', 'add', 'parts', 'costumes', 'anatomy', 'crowds']) bad({ [k]: {} }, k, 'not a key');
  bad({ odds: { glases: 1 } }, 'odds.glases'); bad({ people: { elf: { nose: { widht: [1, 1] } } } }, 'people.elf.nose.widht'); bad({ people: { elf: { head: { lines: [1, 1] } } } }, 'people.elf.head.lines'); bad({ people: { elf: { outfit: {} } } }, 'people.elf.outfit'); bad({ people: { elf: { deny: {} } } }, 'people.elf.deny'); bad({ people: { 7: {} } }, 'people.7'); bad({ people: { elf: [] } }, 'people.elf');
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
