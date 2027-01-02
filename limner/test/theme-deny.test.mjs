// A people's `deny` and `add`, a theme's own `parts`, and `check` on a bound instance (THEMES.md). Parts registered
// here stay for the life of this process, so every theme below has a name no other test uses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limner, resolveTheme, CASTS, REGISTRIES, PART_TAGS, HAT_CROWN, LONG_HAIR, parts, poolOf, person, tagsOf } from '../index.mjs';
import { NECKLINES, JACKET_EDGE, HAT_HAIR, HAIR_TEXTURE, ON_SKIN } from '../portrait.mjs';

const SEEDS = Array.from({ length: 1000 }, (_, i) => i + 1), ROLES = ['none', 'establish', 'develop', 'climax', 'release'];
const crowd = (L, cast, seeds = SEEDS) => seeds.map((seed) => L.person({ cast, seed, role: ROLES[seed % ROLES.length] }));
const tables = () => JSON.stringify([Object.fromEntries(Object.entries(REGISTRIES).map(([k, r]) => [k, Object.keys(r)])), Object.keys(PART_TAGS), HAT_CROWN, NECKLINES, JACKET_EDGE, HAT_HAIR, LONG_HAIR, HAIR_TEXTURE, ON_SKIN]);
const top = (p) => REGISTRIES.top.crewTshirt(p), hat = (p) => REGISTRIES.hat.beanie(p); // drawings of this file's own
const oldPool = (cast, key) => { const p = cast.pools?.[key]; return p === undefined ? undefined : [p].flat().flatMap((x) => (typeof x === 'string' ? [x] : parts(x.kind, x))); }; // poolOf as it was

// taken before any theme in this file is resolved: what base gives with no theme part registered
const BEFORE = { people: ['editorial', 'dwarves'].map((cast) => crowd(limner(), cast, SEEDS.slice(0, 200))), everyday: parts('top', { all: ['everyday'] }), dwarf: parts('top', { any: ['only:dwarf'] }), tables: tables() };

test('a denied hat is on no dwarf over a thousand seeds, generated or dressed', () => {
  const denied = ['hornlessHelm', 'leatherCap'], worn = (L) => crowd(L, 'dwarves').filter((p) => denied.includes(p.hat.style)).length;
  assert.ok(worn(limner()) > 0, 'without the deny some dwarf wears one: the test can fail');
  const L = limner({ name: 'denyHat', people: { dwarves: { deny: { hat: denied } } } });
  assert.equal(worn(L), 0);
  for (const name of CASTS.dwarves.archetypeNames) for (const seed of [1, 2, 3]) {
    const idn = L.archetype({ cast: 'dwarves', seed, name });
    assert.ok(!denied.includes(L.dress(idn).hat.style), `${name} at home`);
    assert.ok(!denied.includes(L.dress(idn, { hat: 'leatherCap' }).hat.style), `${name} handed the cap`);
  }
});

test('a denied hat with a wardrobe that lacks the role, a denied hat over a high bun, and a deny key that is no kind', () => {
  const L = limner({ name: 'denyNoRole', people: { dwarves: { wardrobe: { climax: ['cowboy'] }, deny: { hat: ['leatherCap'] } } } });
  assert.equal(L.person({ cast: 'dwarves', seed: 1 }).hat.style, 'none', 'no list for the role and no `none` list: bare-headed, as without the deny');
  const B = limner({ name: 'denyBun', people: { editorial: { deny: { hat: ['cowboy'] } } } }), idn = B.archetype({ cast: 'editorial', name: 'turtleneck' });
  assert.equal(limner().dress(limner().archetype({ cast: 'editorial', name: 'turtleneck' }), { hat: 'cowboy' }).hair.style, 'lowBun', 'a hat worn flattens the bun');
  const p = B.dress(idn, { hat: 'cowboy' });
  assert.deepEqual([p.hat.style, p.hair.style], ['none', 'highBun'], 'a hat never worn does not');
  const q = person({ cast: { ...CASTS.dwarves, deny: { tops: ['x'] } }, seed: 1 });
  assert.deepEqual(q, person({ cast: 'dwarves', seed: 1 }), 'a hand-built cast: nothing is worn under that key');
});

test('a denied part named in a costume becomes that kind\'s default, and the rest of the costume stays', () => {
  const plain = limner().dress(limner().archetype({ cast: 'dwarves', name: 'oldForge' }));
  assert.equal(plain.hat.style, 'leatherCap', 'the costume is leatherAndCap');
  const L = limner({ name: 'denyCostume', costumes: { skirted: () => ({ top: { style: 'henley', color: '#111111' }, pants: { style: 'skirt', color: '#222222' }, accessories: ['tie'] }) },
    people: { dwarves: { deny: { hat: ['leatherCap'], top: ['henley'], legs: ['skirt'], accessories: ['tie'] } } } });
  const idn = L.archetype({ cast: 'dwarves', name: 'oldForge' }), p = L.dress(idn);
  assert.equal(p.hat.style, 'none'); assert.equal(p.top.style, 'crewTshirt');
  assert.deepEqual([p.jacket, p.pants, p.hat.color, p.top.color], [plain.jacket, plain.pants, plain.hat.color, plain.top.color], 'what is not denied is as the costume has it');
  const q = L.dress(idn, { costume: 'skirted' });
  assert.equal(q.pants.style, 'trousers'); assert.equal(q.pants.color, '#222222'); assert.deepEqual(q.accessories, []);
  const only = limner({ name: 'denyCapOnly', people: { dwarves: { deny: { hat: ['leatherCap'] } } } });
  assert.deepEqual({ ...only.dress(only.archetype({ cast: 'dwarves', name: 'oldForge' })), hat: null }, { ...plain, hat: null }, 'only the hat moved');
});

test('deny reaches what a signature puts on and the generator\'s own fallbacks', () => {
  const tee = (L) => crowd(L, 'punks').filter((p) => p.top.style === 'rippedBandTee').length;
  assert.ok(tee(limner()) > 0, 'without the deny some punk wears it');
  assert.equal(tee(limner({ name: 'denyTee', people: { punks: { deny: { top: ['rippedBandTee'] } } } })), 0);
  const all = Object.keys(REGISTRIES.glasses), bare = crowd(limner({ name: 'denyGlasses', people: { editorial: { deny: { glasses: all } } } }), 'editorial');
  assert.ok(crowd(limner(), 'editorial').some((p) => p.glasses), 'without the deny some wear glasses');
  assert.ok(bare.every((p) => p.glasses === null), 'every pair denied: nobody has any, the fallback pair included');
  assert.equal(limner().person({ cast: 'dragonborn', seed: 3 }).mouth.teeth, 'fangs');
  assert.equal(limner({ name: 'denyTeeth', people: { dragonborn: { deny: { teeth: ['fangs'] } } } }).person({ cast: 'dragonborn', seed: 3 }).mouth.teeth, 'even');
});

test('add puts a part in a cast\'s pool and on its people, and deny is last', () => {
  const pool = poolOf(CASTS.dwarves, 'tops'), extra = parts('top', { all: ['everyday'] }).find((n) => !pool.includes(n) && n !== 'crewTshirt'); // not the default: a denied default stays, there being nothing else to give
  assert.ok(extra, 'a registered top the dwarves do not have');
  const adds = { name: 'addTop', people: { dwarves: { add: { tops: [extra] } } } }, L = limner(adds);
  assert.deepEqual(poolOf(L.casts.dwarves, 'tops'), [...pool, extra]);
  assert.ok(crowd(L, 'dwarves').some((p) => p.top.style === extra), 'some dwarf wears it');
  const denies = { name: 'denyTop', people: { dwarves: { deny: { top: [extra, pool[0]] } } } };
  for (const ext of [[adds, denies], [denies, adds]]) {
    const M = limner({ name: 'addThenDeny', extends: ext });
    assert.deepEqual(poolOf(M.casts.dwarves, 'tops'), pool.slice(1), 'neither the added nor the queried name is there');
    assert.ok(crowd(M, 'dwarves').every((p) => p.top.style !== extra && p.top.style !== pool[0]));
  }
  assert.deepEqual(poolOf({ ...CASTS.dwarves, add: { tops: [extra] }, deny: { top: [extra] } }, 'tops'), pool, 'on a cast object handed over as it is, too');
});

test('add.accessories for a cast with no such pool adds to the built-in ones', () => {
  assert.equal(poolOf(CASTS.dwarves, 'accessories'), undefined);
  const L = limner({ name: 'addTie', people: { dwarves: { add: { accessories: ['tie'] } } } }), worn = crowd(L, 'dwarves').flatMap((p) => p.accessories);
  assert.ok(worn.includes('tie'), 'some dwarf wears the tie');
  assert.ok(worn.some((n) => /Earring|hoop|earbuds|Headphones/.test(n)), 'and some still an earring or headphones');
  const M = limner({ name: 'addTieDenied', extends: [{ name: 'addTie2', people: { dwarves: { add: { accessories: ['tie'] } } } }], people: { dwarves: { deny: { accessories: ['tie', 'earbuds'] } } } });
  const left = crowd(M, 'dwarves').flatMap((p) => p.accessories);
  assert.ok(left.length && !left.includes('tie') && !left.includes('earbuds'), 'denied: neither the added one nor a built-in one');
  assert.equal(poolOf(M.casts.dwarves, 'accessories'), undefined, 'nothing is added any more: no pool, as before');
});

test('a theme\'s parts are registered under the layer\'s name, once, and a person can wear them', () => {
  const lower = { name: 'tdLower', parts: { top: { robe: { draw: top, tags: ['everyday'], neckline: NECKLINES.crewTshirt } } } };
  const theme = { name: 'tdGame', extends: [lower], parts: { hat: { crown: { draw: hat, tags: ['formal'], crownY: 128 } } }, wardrobe: { climax: ['tdGame/crown'] },
    costumes: { crowned: () => ({ top: { style: 'tdLower/robe', color: '#332211' }, hat: { style: 'tdGame/crown', color: '#ccaa33', accent: '#111111' } }) },
    people: { dwarves: { add: { tops: ['tdLower/robe'] } } } };
  const T = resolveTheme(theme);
  assert.equal(REGISTRIES.hat['tdGame/crown'], hat); assert.equal(REGISTRIES.top['tdLower/robe'], top);
  assert.deepEqual([...tagsOf('hat', 'tdGame/crown')], ['formal']); assert.equal(HAT_CROWN['tdGame/crown'], 128); assert.equal(NECKLINES['tdLower/robe'], NECKLINES.crewTshirt);
  assert.deepEqual(T.declared, { top: ['tdLower/robe'], hat: ['tdGame/crown'] }); assert.ok(!Object.keys(T).includes('declared'), 'unlisted');
  const after = tables();
  assert.equal(resolveTheme(theme).declared.hat[0], 'tdGame/crown'); const L = limner(theme); limner(theme);
  assert.equal(tables(), after, 'the same theme again registers nothing twice');
  assert.throws(() => resolveTheme({ name: 'tdGame', parts: { hat: { crown: { draw: (p) => hat(p) } } } }), /theme "tdGame": parts\.hat\.crown hat "tdGame\/crown" is already registered/);
  const robed = crowd(L, 'dwarves').find((p) => p.top.style === 'tdLower/robe'); assert.ok(robed, 'through add');
  const crowned = L.dress(L.archetype({ cast: 'dwarves', name: 'oldForge' }), { costume: 'crowned' }); assert.equal(crowned.hat.style, 'tdGame/crown');
  const hatted = SEEDS.map((seed) => L.person({ cast: 'editorial', seed, role: 'climax' })).find((p) => p.hat.style === 'tdGame/crown'); assert.ok(hatted, 'through the wardrobe');
  for (const p of [robed, crowned, hatted]) assert.ok(L.portraitOps(p).length > 100, 'it draws');
});

test('a theme that throws registers nothing, its good parts included, and the message names the part', () => {
  const before = tables(), good = { draw: hat, tags: ['formal'], crownY: 120 };
  const bad = (t, re) => { assert.throws(() => resolveTheme({ name: 'tdBad', ...t }), re); assert.equal(tables(), before, String(re)); };
  bad({ parts: { hat: { ok: good }, crowns: { x: good } } }, /theme "tdBad": parts\.crowns is not a kind of part/);
  bad({ parts: { hat: { ok: good, second: { tags: [] } } } }, /theme "tdBad": parts\.hat\.second hat "tdBad\/second" has no draw/);
  bad({ parts: { hat: { ok: good, second: { draw: hat, tags: 'formal' } } } }, /theme "tdBad": parts\.hat\.second .* tags that are not a list/);
  bad({ parts: { hat: { ok: good, second: { draw: hat, neckline: 'M 0 0' } } } }, /theme "tdBad": parts\.hat\.second .* unknown key "neckline"/);
  bad({ parts: { hat: { ok: good, second: 7 } } }, /theme "tdBad": parts\.hat\.second must be a plain object/);
  bad({ parts: { hat: { ok: good } }, extends: [{ name: 'tdBad', parts: { hat: { ok: { draw: (p) => hat(p) } } } }] }, /theme "tdBad": parts\.hat\.ok hat "tdBad\/ok" is already registered/);
  bad({ parts: { top: { ok: { draw: top, neckline: 'M 0 0 L 1 1' } }, jacket: { ok: { draw: top, neckline: 'M 2 2 L 3 3' } } } }, /theme "tdBad": parts\.jacket\.ok .* neckline that would change/);
  bad({ parts: { hat: { ok: good } }, odds: { baerd: 1 } }, /theme "tdBad": odds\.baerd is not a key a theme has there/);
  bad({ parts: { hat: { ok: good } }, people: { dwarves: { deny: { tops: ['x'] } } } }, /is not a kind of part/);
});

test('a theme\'s part reaches nobody outside the theme: base and another theme are who they were', () => {
  const theme = { name: 'tdIso', parts: { top: { smock: { draw: top, tags: ['everyday'] }, apron: { draw: top, tags: ['only:dwarf'] } } } }, T = resolveTheme(theme);
  assert.deepEqual(parts('top', { all: ['everyday'] }), BEFORE.everyday); assert.deepEqual(parts('top', { any: ['only:dwarf'] }), BEFORE.dwarf);
  assert.ok(!parts('top').some((n) => n.includes('/')), 'the plain parts() never returns a theme\'s part');
  const other = limner({ name: 'tdOther', parts: { hat: { lid: { draw: hat } } } });
  for (const L of [limner(), other]) assert.deepEqual(['editorial', 'dwarves'].map((cast) => crowd(L, cast, SEEDS.slice(0, 200))), BEFORE.people);
  assert.deepEqual(['editorial', 'dwarves'].map((cast) => SEEDS.slice(0, 200).map((seed) => person({ cast, seed, role: ROLES[seed % ROLES.length] }))), BEFORE.people, 'the plain person too');
  assert.deepEqual(other.parts('top', { all: ['everyday'] }), BEFORE.everyday);
  const L = limner(theme);
  assert.deepEqual(L.parts('top', { all: ['everyday'] }), [...BEFORE.everyday, 'tdIso/smock']); assert.deepEqual(L.parts('top', { any: ['only:dwarf'] }), [...BEFORE.dwarf, 'tdIso/apron']);
  assert.deepEqual(poolOf(T.people.editorial, 'tops', T), [...BEFORE.everyday, 'tdIso/smock']); assert.ok(poolOf(T.people.dwarves, 'tops', T).includes('tdIso/apron'));
  assert.deepEqual(poolOf(T.people.editorial, 'tops'), BEFORE.everyday, 'with no theme handed over, base\'s');
  for (const [name, cast] of Object.entries(CASTS)) for (const key of ['tops', 'jackets', 'beards', 'hair', 'glasses', 'details', 'graphics', 'accessories']) assert.deepEqual(poolOf(cast, key), oldPool(cast, key), `${name}.${key}`);
});

test('a theme\'s parts are found in its own layer order, whatever was resolved before', () => {
  const make = (s) => { const f = { name: `tdF${s}`, parts: { top: { a: { draw: top, tags: ['everyday'] } } } }, g = { name: `tdG${s}`, parts: { top: { b: { draw: top, tags: ['everyday'] } } } }; return { f, g, mine: { name: `tdMine${s}`, extends: [f, g] } }; };
  const one = make(''), two = make('2');
  resolveTheme(one.g); // before `mine`: the registry now holds g's part ahead of f's
  const L = limner(one.mine), keys = Object.keys(REGISTRIES.top);
  assert.ok(keys.indexOf('tdG/b') < keys.indexOf('tdF/a'), 'the registry\'s own order is the other way round');
  assert.deepEqual(L.parts('top', { all: ['everyday'] }), [...parts('top', { all: ['everyday'] }), 'tdF/a', 'tdG/b']);
  assert.deepEqual(poolOf(L.casts.editorial, 'tops', resolveTheme(one.mine)), [...parts('top', { all: ['everyday'] }), 'tdF/a', 'tdG/b']);
  resolveTheme(two.f); resolveTheme(two.g); const M = limner(two.mine); // lowest layer first
  // the two sets are written alike under other names (a part cannot be unregistered), so M's names are put back to L's before comparing
  const a = crowd(L, 'editorial', SEEDS.slice(0, 200)), b = JSON.parse(JSON.stringify(crowd(M, 'editorial', SEEDS.slice(0, 200))).replaceAll('tdF2/', 'tdF/').replaceAll('tdG2/', 'tdG/'));
  assert.ok(a.some((p) => p.top.style === 'tdF/a') && a.some((p) => p.top.style === 'tdG/b'), 'both are worn');
  assert.deepEqual(JSON.parse(JSON.stringify(a)), b, 'the same people');
});

test('check says what parameters break in a theme, and neither throws nor changes them', () => {
  const L = limner({ name: 'tdCheck', parts: { hat: { tiara: { draw: hat } } }, people: { dwarves: { ranges: { 'nose.width': [30, 70] }, deny: { hat: ['leatherCap'], legs: ['skirt'], teeth: ['fangs'], accessories: ['tie'] } } } });
  const p = { nose: { width: 20 }, ears: { pointed: 0.5 }, eyes: { y: 300 }, hat: { style: 'leatherCap' }, pants: { style: 'skirt' }, mouth: { teeth: 'fangs' }, accessories: ['earbuds', 'tie', 'nope'], jacket: { style: 'none' }, glasses: null, top: { style: 'tdCheck/tiara', graphic: null } };
  const was = JSON.stringify(p);
  assert.deepEqual(L.check(p, 'dwarves'), [
    { check: 'range', path: 'ears.pointed', value: 0.5, min: 0, max: 0.15 }, // the cast's limit inside everybody's range
    { check: 'range', path: 'eyes.y', value: 300, min: 176, max: 216 }, // everybody's
    { check: 'range', path: 'nose.width', value: 20, min: 30, max: 70 }, // the cast's own
    { check: 'unknown', path: 'top.style', name: 'tdCheck/tiara' }, // a hat, not a top
    { check: 'denied', path: 'hat.style', name: 'leatherCap' },
    { check: 'denied', path: 'pants.style', name: 'skirt' },
    { check: 'denied', path: 'mouth.teeth', name: 'fangs' },
    { check: 'denied', path: 'accessories.1', name: 'tie' },
    { check: 'unknown', path: 'accessories.2', name: 'nope' },
  ]);
  assert.equal(JSON.stringify(p), was, 'the parameters are as they were');
  assert.deepEqual(L.check(p, L.casts.dwarves), L.check(p, 'dwarves'), 'a cast object or its name');
  const all = L.check(p); // nobody: everybody's ranges, no denial
  assert.deepEqual(all.map((f) => `${f.check} ${f.path}`), ['range eyes.y', 'unknown top.style', 'unknown accessories.2']);
  assert.deepEqual(L.check(p, 'nobody'), all, 'a cast the theme lacks is nobody');
  assert.deepEqual(L.check({ hat: { style: 'tdCheck/tiara' } }), []); assert.deepEqual(limner().check({ hat: { style: 'tdCheck/tiara' } }), [{ check: 'unknown', path: 'hat.style', name: 'tdCheck/tiara' }], 'a theme\'s part is unknown outside it');
  for (const v of [undefined, null, {}, 7, 'x', []]) assert.deepEqual(L.check(v), []);
  assert.deepEqual(L.check({}, 'nobody'), []); assert.deepEqual(L.check(undefined, {}), []);
  const base = limner();
  for (const seed of SEEDS) assert.deepEqual(base.check(base.person({ seed })), [], `editorial ${seed}`);
});
