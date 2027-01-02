// A cast's numeric `limits`, enforced: the generators and `dress` clamp into them with a theme or without one, no draw
// is consumed, a people's own `ranges` go over them, and the editor's sliders and its `base()` agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limner, resolveTheme, CASTS, EXPRESSIONS, FAMILY_NAMES, characterFrom, identityFrom, dress, seed, rand, prng } from '../index.mjs';
import { at, base, blank, controlsFor, params, presetMatch } from '../schema.mjs';

const seeds = (n) => Array.from({ length: n }, (_, i) => i + 1);
const state = (n) => { const s = {}; seed(s, prng(n)); return s; };
const inside = (v, [lo, hi]) => typeof v === 'number' && v >= lo && v <= hi;
const numeric = (cast) => Object.entries(cast.limits).filter(([, v]) => typeof v[0] === 'number');
const LIMITED = Object.keys(CASTS).filter((c) => CASTS[c].limits);
/** Every numeric limit of the cast holds on `p`; a dial `p` lacks is the portrait's default, and is not written. */
const holds = (cast, p, what) => { for (const [path, r] of numeric(cast)) { const v = at(p, path); if (v !== undefined) assert.ok(inside(v, r), `${what}: ${path} ${v}`); } };

test('everybody of a cast with limits is inside them, with no theme argument and through the base binding', () => {
  assert.equal(LIMITED.length, 9);
  const L = limner(); let round = 0;
  for (const c of LIMITED) {
    const cast = CASTS[c];
    for (const sd of seeds(120)) {
      const p = characterFrom(cast, state(sd)); holds(cast, p, `${c} ${sd}`);
      if (c === 'dwarves' && p.ears.pointed === 0.15) round++;
      holds(cast, L.person({ cast: c, seed: sd }), `${c} person ${sd}`);
    }
    for (const sd of seeds(20)) for (const name of cast.archetypeNames) {
      const idn = identityFrom(cast, state(sd), name), bound = L.archetype({ cast: c, seed: sd, name });
      holds(cast, idn.base, `${c} ${name} ${sd}`); holds(cast, bound.base, `${c} archetype ${name} ${sd}`);
      for (const expression of Object.keys(EXPRESSIONS)) for (const costume of cast.costumes) {
        holds(cast, dress(idn, { expression, costume }), `${c} ${name} ${expression} ${costume}`);
        if (sd === 1) holds(cast, L.dress(bound, { expression, costume }), `${c} bound ${name} ${expression} ${costume}`);
      }
    }
  }
  assert.ok(round > 0, 'a dwarf whose signature drew past the limit stands on it');
});

test('a limit only clamps: nobody inside it moves, no draw is consumed, and only dwarves\' ears were outside', () => {
  for (const c of LIMITED) {
    const cast = CASTS[c], free = { ...cast, limits: undefined };
    const same = (a, b, what) => {
      const moved = numeric(cast).filter(([path, r]) => at(b, path) !== undefined && !inside(at(b, path), r)).map(([path]) => path);
      if (!moved.length) return assert.deepEqual(a, b, what);
      assert.deepEqual([c, moved], ['dwarves', ['ears.pointed']], what);
      assert.deepEqual(a, { ...b, ears: { ...b.ears, pointed: 0.15 } }, what);
    };
    for (const sd of seeds(100)) {
      const a = state(sd), b = state(sd), name = cast.archetypeNames[sd % cast.archetypeNames.length];
      same(characterFrom(cast, a), characterFrom(free, b), `${c} ${sd}`);
      assert.equal(rand(a), rand(b), 'characterFrom took the same draws');
      same(identityFrom(cast, a, name).base, identityFrom(free, b, name).base, `${c} ${name} ${sd}`);
      assert.equal(rand(a), rand(b), 'identityFrom took the same draws');
    }
  }
});

test('the order is the editor\'s: a people\'s own range, the limit inside everybody\'s range, everybody\'s range', () => {
  const EARS = 'ears.pointed', free = { ...CASTS.dwarves, limits: undefined };
  const check = (theme, range, each) => {
    const T = resolveTheme({ name: 't', ...theme }), L = limner({ name: 't', ...theme }), seen = [];
    const c = controlsFor({ ...blank(), theme: 'dwarves' }, T).find((x) => x.path === EARS);
    assert.deepEqual([c.min, c.max], range, 'the slider');
    for (const sd of seeds(60)) {
      const name = CASTS.dwarves.archetypeNames[sd % 8], p = L.person({ cast: 'dwarves', seed: sd }), idn = L.archetype({ cast: 'dwarves', seed: sd, name });
      for (const q of [p, idn.base, L.dress(idn, { expression: 'grin' })]) assert.ok(inside(q.ears.pointed, range), `${sd}: ${q.ears.pointed}`);
      each?.(p, idn, sd, name); seen.push(p.ears.pointed);
    }
    return seen;
  };
  const own = check({ people: { dwarves: { ranges: { [EARS]: [0, 0.6] } } } }, [0, 0.6], (p, idn, sd, name) => {
    assert.equal(p.ears.pointed, characterFrom(free, state(sd)).ears.pointed);
    assert.equal(idn.base.ears.pointed, identityFrom(free, state(sd), name).base.ears.pointed);
  });
  assert.ok(Math.max(...own) > 0.15, 'its own range goes over the limit');
  check({ ranges: { [EARS]: [0, 0.1] } }, [0, 0.1]);
  check({ ranges: { [EARS]: [0.6, 1] } }, [0.6, 1]); // no overlap: the limit is ignored
  check({ ranges: { 'nose.width': [7, 60] } }, [0, 0.15]);
  check({ people: { dwarves: { limits: { [EARS]: [0.5, 1] } } } }, [0.5, 1]); // a theme's limits are that people's, for the slider too
  const dropped = controlsFor({ ...blank(), theme: 'dwarves' }, resolveTheme({ name: 't', people: { dwarves: { limits: { [EARS]: [0.5, 1] } } } })).find((x) => x.path === 'build.legs');
  assert.deepEqual([dropped.min, dropped.max], [0.3, 1.5], 'the map is replaced whole: a dial it leaves out has no limit');
});

test('the mouth follows a limited dial, and keeps to everybody\'s range for it', () => {
  const people = { dwarves: { limits: { 'eyes.y': [176, 180] } } }, gap = (p) => p.mouth.y - p.eyes.y - p.nose.length;
  const L = limner({ name: 't', people }), held = limner({ name: 'u', people, ranges: { 'mouth.y': [250, 255] } }), plain = limner();
  for (const sd of seeds(30)) {
    const p = L.person({ cast: 'dwarves', seed: sd });
    assert.ok(inside(p.eyes.y, [176, 180]));
    assert.ok(Math.abs(gap(p) - gap(plain.person({ cast: 'dwarves', seed: sd }))) < 1e-9, `seed ${sd}`);
    assert.ok(inside(held.person({ cast: 'dwarves', seed: sd }).mouth.y, [250, 255]));
  }
});

test('a limit that lists names is the editor\'s, and a malformed one is ignored by the generators', () => {
  const cast = CASTS.dragonborn, free = { ...cast, limits: undefined };
  assert.deepEqual(cast.limits['mouth.teeth'], ['fangs']);
  for (const sd of seeds(40)) {
    assert.equal(characterFrom(cast, state(sd)).mouth.teeth, characterFrom(free, state(sd)).mouth.teeth);
    const name = cast.archetypeNames[sd % cast.archetypeNames.length];
    assert.equal(identityFrom(cast, state(sd), name).base.mouth.teeth, identityFrom(free, state(sd), name).base.mouth.teeth);
    for (const bad of ['round', [0.1], [0.1, 0], [0, NaN], null]) {
      const odd = { ...CASTS.dwarves, limits: { 'ears.pointed': bad } };
      assert.deepEqual(characterFrom(odd, state(sd)), characterFrom({ ...odd, limits: undefined }, state(sd)));
    }
  }
});

test('the editor\'s characters stay inside their own sliders, a chosen family\'s too', () => {
  for (const family of ['any', ...FAMILY_NAMES]) {
    let round = 0;
    for (const c of LIMITED) for (const sd of seeds(100)) {
      const p = base(sd, family, c); holds(CASTS[c], p, `${c} ${family} ${sd}`);
      if (c === 'dwarves' && p.ears.pointed === 0.15) round++;
    }
    assert.ok(round > 0, family);
  }
});

test('a cast\'s presets stay inside the sliders its limits narrow, and a limit writes no dial a preset leaves alone', () => {
  const menu = (c) => { const cs = controlsFor({ ...blank(), theme: c }); return { cs, preset: cs.find((x) => x.kind === 'preset' && x.path === c) }; };
  const wearing = (c, name) => params({ ...blank(), theme: c, ov: menu(c).preset.apply(name) });
  for (const c of LIMITED) {
    const { cs, preset } = menu(c);
    for (const name of preset.options) for (const [path] of numeric(CASTS[c])) {
      const v = preset.apply(name)[path], { min, max } = cs.find((x) => x.path === path);
      if (v !== undefined) assert.ok(inside(v, [min, max]), `${c} ${name}: ${path} ${v}`);
    }
  }
  const dwarf = menu('dwarves').preset, dragon = menu('dragonborn').preset;
  for (const name of ['redBraid', 'copperBard']) {
    const ov = dwarf.apply(name);
    assert.equal(ov['ears.pointed'], 0.15, name);
    assert.deepEqual(dwarf.apply(name), ov, 'the same twice');
    assert.equal(presetMatch(dwarf, wearing('dwarves', name)), name);
  }
  for (const name of dragon.options) for (const path of ['ears.size', 'nose.muzzle']) assert.ok(!(path in dragon.apply(name)), `${name}: ${path}`);
  const p = wearing('dragonborn', 'bronzemaw');
  assert.deepEqual([p.ears.size, p.nose.muzzle], [0.6, 1], 'the base\'s own stay');
});
