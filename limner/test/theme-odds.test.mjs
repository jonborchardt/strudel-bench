// A theme's `odds` and `ranges`, obeyed: the generators draw with the theme's chances and spreads, a range a theme
// states is mapped or clamped into with no draw consumed, `dress` clamps, and the editor's sliders read the theme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { limner, resolveTheme, CASTS, LONG_HAIR, characterFrom, identityFrom, faceOf, seed, rand, prng } from '../index.mjs';
import { ODDS, RANGES } from '../people.mjs';
import { groupsFor, controlsFor, GROUPS, blank } from '../schema.mjs';

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
const state = (n) => { const s = {}; seed(s, prng(n)); return s; };
const inside = (v, [lo, hi]) => typeof v === 'number' && v >= lo && v <= hi;
const control = (st, theme, path) => controlsFor(st, theme).find((c) => c.path === path);

test('the chances and spreads of faceOf and characterFrom are the base theme\'s odds table', () => {
  const base = resolveTheme();
  assert.equal(base.odds.beard, 0.35);
  assert.equal(base.odds, ODDS, 'the table itself');
  assert.deepEqual(base.ranges, RANGES);
  assert.deepEqual(base.ranges['nose.width'], [7, 36]);
  const src = readFileSync(new URL('../people.mjs', import.meta.url), 'utf8');
  for (const fn of ['function faceDrawn(', 'export function characterFrom(']) {
    const body = src.slice(src.indexOf(fn)).split('\n}\n')[0];
    assert.ok(body.length > 500, fn);
    for (const bare of [/r\(\) [<*] -?[\d.]/, /[\d.] \+ r\(\)/, /\(r\(\) - 0\.5\)/, /between\(s, [^)]*\?\? \[/]) assert.doesNotMatch(body, bare, `${fn} draws against a bare literal`);
  }
});

test('odds.beard 1 beards everyone whose hair allows one, 0 nobody, and the draws stay in step', () => {
  const all = limner({ name: 'bearded', odds: { beard: 1 } }), none = limner({ name: 'shaven', odds: { beard: 0 } }), base = limner();
  let bearded = 0;
  for (const sd of SEEDS) for (const cast of ['editorial', 'dwarves']) {
    const p = all.person({ cast, seed: sd });
    if (!LONG_HAIR.includes(p.hair.style)) { assert.notEqual(p.facialHair.style, 'none', `${cast} ${sd}`); bearded++; } else assert.equal(p.facialHair.style, 'none', 'no beard under long hair: a rule, not a chance');
    assert.equal(none.person({ cast, seed: sd }).facialHair.style, 'none');
    assert.equal(p.hair.style, base.person({ cast, seed: sd }).hair.style, 'the same head as base, up to the beard');
  }
  assert.ok(bearded >= 50);
});

test('a spread is the theme\'s too', () => {
  const big = limner({ name: 'ears', odds: { earSize: [1.4, 0.1] } });
  for (const sd of SEEDS) assert.ok(inside(big.person({ seed: sd }).ears.size, [1.4, 1.5]));
});

test('an odds value has the shape of base\'s entry, and a name base lacks is refused', () => {
  const pair = Object.keys(ODDS).find((k) => Array.isArray(ODDS[k]));
  assert.throws(() => resolveTheme({ name: 't', odds: { baerd: 1 } }), /odds\.baerd/);
  assert.throws(() => resolveTheme({ name: 't', odds: { beard: [0.3, 0.6] } }), /odds\.beard must be a number/);
  assert.throws(() => resolveTheme({ name: 't', odds: { [pair]: 1 } }), new RegExp(`odds\\.${pair} must be a list of two numbers`));
  assert.throws(() => resolveTheme({ name: 't', odds: { [pair]: [1, 2, 3] } }), new RegExp(`odds\\.${pair}`));
  assert.throws(() => resolveTheme({ name: 't', odds: { beard: Infinity } }), /odds\.beard must be a number/);
  assert.throws(() => resolveTheme({ name: 't', odds: { beard: 'often' } }), /odds\.beard must be a number/);
  assert.throws(() => resolveTheme({ name: 't', odds: [] }), /odds must be a plain object/);
  assert.equal(resolveTheme({ name: 't', odds: { beard: 0.6 } }).odds.jacket, ODDS.jacket, 'the rest stays base\'s');
});

test('a range is two finite numbers', () => {
  for (const r of [[14, Infinity], [-Infinity, 30], [NaN, 30]]) {
    assert.throws(() => resolveTheme({ name: 't', ranges: { 'nose.width': r } }), /ranges\.nose\.width must be \[min, max\]: two finite numbers/);
    assert.throws(() => resolveTheme({ name: 't', people: { dwarves: { ranges: { 'nose.width': r } } } }), /must be \[min, max\]/);
  }
});

test('a widened nose.width gives noses past base\'s range, and changes nothing else', () => {
  const wide = limner({ name: 'noses', ranges: { 'nose.width': [7, 60] } }), base = limner();
  let past = 0;
  for (const sd of SEEDS) {
    const p = wide.person({ seed: sd }), b = base.person({ seed: sd });
    assert.ok(inside(p.nose.width, [7, 60]));
    if (p.nose.width > 36) past++;
    assert.ok(b.nose.width <= 36);
    assert.deepEqual({ ...p, nose: { ...p.nose, width: b.nose.width } }, b, `seed ${sd}: only the nose's width moved`);
  }
  assert.ok(past > 0, 'at least one nose wider than base allows');
});

test('a range consumes no draw', () => {
  const t = resolveTheme({ name: 'r', ranges: { 'nose.width': [7, 60], 'ears.pointed': [0.6, 1], 'mouth.y': [240, 280] }, people: { dwarves: { ranges: { 'eyes.y': [180, 190] } } } });
  for (const sd of [1, 2, 3]) for (const cast of ['editorial', 'dwarves']) {
    const a = state(sd), b = state(sd);
    characterFrom(t.people[cast], a, 'none', 0.5, t); characterFrom(CASTS[cast], b);
    assert.equal(rand(a), rand(b), 'characterFrom');
    const c = state(sd), d = state(sd), name = CASTS[cast].archetypeNames[0];
    const idn = identityFrom(t.people[cast], c, name, 0, t); identityFrom(CASTS[cast], d, name, 0);
    assert.equal(rand(c), rand(d), 'identityFrom');
    const e = state(sd), f = state(sd);
    limner(t).dress(idn, { expression: 'grin' }); faceOf(e, 'heavyBrow', {}, undefined, t); faceOf(f, 'heavyBrow');
    assert.equal(rand(e), rand(f), 'faceOf');
  }
});

test('a people\'s ranges go over everybody\'s, and they are the cast object\'s own', () => {
  const own = { 'nose.width': [30, 70] }, everybody = { 'nose.width': [7, 20] };
  const nameless = { ...CASTS.dwarves, ranges: own }; delete nameless.name;
  const themes = {
    dwarves: { name: 'a', ranges: everybody, people: { dwarves: { ranges: own } } },
    ratfolk: { name: 'b', ranges: everybody, people: { ratfolk: { ...CASTS.dwarves, ranges: own } } }, // its name is still 'dwarves'
    moles: { name: 'c', ranges: everybody, people: { moles: nameless } },
  };
  for (const [key, theme] of Object.entries(themes)) {
    const L = limner(theme), T = resolveTheme(theme), arch = CASTS.dwarves.archetypeNames;
    for (const sd of SEEDS) {
      assert.ok(inside(L.person({ cast: key, seed: sd }).nose.width, [30, 70]), `${key} person ${sd}`);
      assert.ok(inside(L.person({ cast: 'elves', seed: sd }).nose.width, [7, 20]), 'elves keep everybody\'s');
      if (key !== 'dwarves') assert.ok(inside(L.person({ cast: 'dwarves', seed: sd }).nose.width, [7, 20]), 'the shipped dwarves are not looked up by name');
      const name = arch[sd % arch.length], idn = L.archetype({ cast: key, seed: sd, name });
      assert.ok(inside(idn.base.nose.width, [30, 70]), `${key} archetype ${name}`);
      assert.ok(inside(L.dress(idn, { expression: 'grin' }).nose.width, [30, 70]));
      const mine = identityFrom(T.people[key], state(sd), name, 3, T); // a caller's own stream
      assert.deepEqual(Object.keys(mine), ['id', 'name', 'torso', 'base', 'home']);
      assert.ok(inside(mine.base.nose.width, [30, 70]));
      assert.ok(inside(L.dress(mine, {}).nose.width, [30, 70]), 'dress reads the cast the identity was made of');
      assert.ok(inside(L.dress({ ...mine }, {}).nose.width, [7, 20]), 'a copy loses the cast and gets everybody\'s');
    }
  }
  const plain = characterFrom(CASTS.dwarves, state(1), 'none', 0.5, resolveTheme(themes.dwarves));
  assert.ok(inside(plain.nose.width, [7, 20]), 'a shipped cast passed beside a theme gets everybody\'s');
});

test('dress clamps what an expression or a pose pushes past a stated range', () => {
  const L = limner({ name: 'calm', ranges: { 'eyes.openness': [0.5, 1], 'pose.headTilt': [-0.05, 0.05], 'eyes.browLift': [-2, 2] } });
  for (const sd of [1, 2, 3, 4]) {
    const idn = L.archetype({ seed: sd, name: 'severeShaved' });
    const p = L.dress(idn, { expression: 'wideEyed', pose: { headTilt: 0.4 } });
    assert.ok(inside(p.eyes.openness, [0.5, 1]) && inside(p.pose.headTilt, [-0.05, 0.05]) && inside(p.eyes.browLift, [-2, 2]), JSON.stringify([p.eyes.openness, p.pose.headTilt, p.eyes.browLift]));
    assert.equal(L.dress(idn, { expression: 'shut' }).eyes.openness, 0.5);
    assert.ok(limner().dress(limner().archetype({ seed: sd, name: 'severeShaved' }), { expression: 'wideEyed' }).eyes.openness > 1, 'base does not clamp');
  }
});

test('a pin is clamped, never mapped', () => {
  const at = (ranges) => limner({ name: 'p', ranges }).archetype({ seed: 5, name: 'severeShaved' }).base.nose.width;
  assert.equal(at({ 'nose.width': [7, 60] }), 32, 'inside: kept');
  assert.equal(at({ 'nose.width': [7, 20] }), 20, 'outside: the nearest end');
  const dwarf = limner({ name: 'b', people: { dwarves: { ranges: { 'build.legs': [0.8, 1.5] } } } }).person({ cast: 'dwarves', seed: 2 });
  assert.equal(dwarf.build.legs, 0.8, 'a cast\'s build is a pin');
});

test('the mouth follows the eyes and the nose', () => {
  const long = limner({ name: 'long', ranges: { 'nose.length': [22, 90] } }), base = limner();
  const gap = (p) => p.mouth.y - p.eyes.y - p.nose.length;
  let moved = 0;
  for (const sd of SEEDS) {
    const p = long.person({ seed: sd }), b = base.person({ seed: sd });
    assert.ok(Math.abs(gap(p) - gap(b)) < 1e-9, `seed ${sd}`);
    if (p.nose.length !== b.nose.length) moved++;
    for (const name of ['plainContrast', 'goldHood']) assert.ok(Math.abs(gap(long.archetype({ seed: sd, name }).base) - gap(base.archetype({ seed: sd, name }).base)) < 1e-9, name);
  }
  assert.ok(moved > 50);
  const short = limner({ name: 'short', ranges: { 'nose.length': [22, 40] } });
  const a = short.archetype({ seed: 1, name: 'goldHood' }).base, b = base.archetype({ seed: 1, name: 'goldHood' }).base; // pins 54
  assert.deepEqual([a.nose.length, b.nose.length], [40, 54]);
  assert.ok(Math.abs(gap(a) - gap(b)) < 1e-9, 'a clamped pin takes the mouth with it');
  const held = limner({ name: 'held', ranges: { 'nose.length': [22, 90], 'mouth.y': [250, 262] } });
  for (const sd of SEEDS) assert.ok(inside(held.person({ seed: sd }).mouth.y, [250, 262]), 'and then takes its own range');
  const own = limner({ name: 'own', ranges: { 'mouth.y': [240, 290] } }); // nobody draws the mouth: its own range clamps it and never maps it
  let free = 0;
  for (const sd of SEEDS) {
    const p = own.person({ seed: sd }), b = base.person({ seed: sd });
    assert.ok(inside(p.mouth.y, [240, 290]));
    if (inside(b.mouth.y, [240, 290])) { free++; assert.ok(Math.abs(gap(p) - gap(b)) < 1e-9, `seed ${sd}: the mouth stays under its nose`); }
    const f = faceOf(state(sd), 'fineBoned', {}, undefined, resolveTheme({ name: 'own', ranges: { 'mouth.y': [240, 290] } })), g = faceOf(state(sd), 'fineBoned');
    if (inside(g.mouth.y, [240, 290])) assert.equal(f.mouth.y, g.mouth.y, 'faceOf alone too');
  }
  assert.ok(free > 30);
});

test('a dial the person lacks is written only when the default is outside the range', () => {
  const elfin = limner({ name: 'elfin', ranges: { 'ears.pointed': [0.6, 1], 'eyes.tilt': [-0.5, 0.5], 'eyes.lidWeight': [0.2, 0.4] } }), base = limner();
  for (const sd of SEEDS) {
    const p = elfin.person({ seed: sd }), b = base.person({ seed: sd });
    assert.ok(inside(p.ears.pointed, [0.6, 1]));
    assert.ok(!('pointed' in b.ears) && !('tilt' in p.eyes) && !('lidWeight' in p.eyes), 'a default inside the range, or a null one, stays absent');
    assert.ok(inside(elfin.archetype({ seed: sd, name: 'turtleneck' }).base.ears.pointed, [0.6, 1]));
  }
});

test('faceOf alone obeys everybody\'s ranges for the face', () => {
  const t = resolveTheme({ name: 'f', ranges: { 'nose.width': [40, 60], 'ears.pointed': [0.6, 1] } });
  for (const sd of [1, 2, 3]) {
    const f = faceOf(state(sd), 'fineBoned', {}, undefined, t);
    assert.ok(inside(f.nose.width, [40, 60]));
    assert.deepEqual(Object.keys(f), ['shape', 'face', 'eyes', 'nose', 'mouth']);
  }
});

test('the editor reads its sliders\' ranges from the resolved theme', () => {
  const st = (theme = 'none') => ({ ...blank(), theme });
  assert.equal(groupsFor(st()), GROUPS);
  assert.deepEqual(groupsFor(st(), resolveTheme()), GROUPS, 'the base theme is the editor as it was');
  assert.equal(control(st(), resolveTheme({ name: 'w', ranges: { 'nose.width': [7, 60] } }), 'nose.width').max, 60);
  assert.equal(control(st(), undefined, 'nose.width').max, 36);
  const dwarves = (ranges) => resolveTheme({ name: 'd', people: { dwarves: { ranges } } });
  assert.equal(control(st('dwarves'), undefined, 'ears.pointed').max, 0.15, 'the cast\'s limits, with no theme');
  assert.equal(control(st('dwarves'), resolveTheme(), 'ears.pointed').max, 0.15, 'and under the base theme');
  const d = controlsFor(st('dwarves'), dwarves({ 'ears.pointed': [0, 0.6] }));
  assert.equal(d.find((c) => c.path === 'ears.pointed').max, 0.6, 'a people\'s range goes over its cast\'s limits');
  assert.deepEqual([d.find((c) => c.path === 'build.legs').min, d.find((c) => c.path === 'build.legs').max], [0.55, 0.85], 'the limits it does not speak of stand');
  assert.ok(d.some((c) => c.kind === 'preset' && c.path === 'dwarves'), 'the cast\'s presets are still there');
  assert.equal(control(st('dwarves'), dwarves({ 'ears.pointed': [0, 1] }), 'ears.pointed').max, 1, 'stated is stated, equal to base\'s or not');
  const elves = resolveTheme({ name: 'e', ranges: { 'nose.width': [7, 60] }, people: { elves: { ranges: { 'nose.width': [7, 36] } } } });
  assert.equal(control(st('elves'), elves, 'nose.width').max, 36);
  assert.equal(control(st('dwarves'), elves, 'nose.width').max, 60, 'everybody\'s, for a cast that states none');
  assert.equal(control(st('dwarves'), elves, 'ears.pointed').max, 0.15, 'limits inside everybody\'s range');
  assert.equal(control(st(), resolveTheme({ name: 'n', people: { editorial: { ranges: { 'nose.width': [7, 50] } } } }), 'nose.width').max, 50, 'none is the editorial people');
  assert.equal(control(st(), elves, '$seed').max, 999999, 'the editor\'s own state is not a dial');
});
