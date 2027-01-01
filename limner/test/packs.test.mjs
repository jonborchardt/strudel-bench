// Every pack in parts/ registers through `definePart`, which throws on a name its kind already has (tested below), and
// no file there writes a registry, a side table or a tag itself (the last test). Before that a later import silently
// replaced the earlier part, for every cast that wears it. Found twice when the future casts landed (a wasteland war
// paint over the fantasy one the orcs wear, steampunk goggles over the gnomes'). Each pack exports one table of its own
// names by kind, named for the pack (`PUNK` in parts/punk.mjs), which is what the first test reads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PACKS } from '../registry.mjs';
import * as portrait from '../portrait.mjs';
import { definePart, tagsOf, REGISTRIES, PART_TAGS, HAT_CROWN, NECKLINES, JACKET_EDGE, HAT_HAIR, LONG_HAIR, HAIR_TEXTURE, ON_SKIN } from '../portrait.mjs';

test('no two packs register the same part name in the same kind', () => {
  const owner = {}, clashes = [];
  for (const [pack, mod] of Object.entries(PACKS)) {
    const table = mod[pack.toUpperCase()];
    assert.ok(table, `${pack} exports a table of its own names by kind`);
    for (const [kind, names] of Object.entries(table)) for (const n of names) {
      const k = `${kind}:${n}`;
      if (owner[k] && owner[k] !== pack) clashes.push(`${k} (${owner[k]} and ${pack})`);
      owner[k] = pack;
    }
  }
  assert.deepEqual(clashes, [], 'a later pack would replace the earlier one\'s part for everyone');
});

// definePart: the registries are process-wide, so every name here is the test's own (`_t_`).
const draw = () => [];
const everything = () => structuredClone({ names: Object.fromEntries(Object.entries(REGISTRIES).map(([k, r]) => [k, Object.keys(r)])), PART_TAGS, HAT_CROWN, NECKLINES, JACKET_EDGE, HAT_HAIR, LONG_HAIR, HAIR_TEXTURE, ON_SKIN });
const refuses = (args, message) => { const before = everything(); assert.throws(() => definePart(...args), message); assert.deepEqual(everything(), before, 'a refused part writes nothing'); };

test('definePart writes the registry, the tags and the side tables of the kind', () => {
  definePart('hat', '_t_hat', { draw, tags: ['a', 'b'], crownY: 130 });
  assert.equal(REGISTRIES.hat._t_hat, draw);
  assert.deepEqual([...tagsOf('hat', '_t_hat')], ['a', 'b']);
  assert.equal(HAT_CROWN._t_hat, 130);
  definePart('top', '_t_top', { draw, neckline: 'M 1 1 L 2 2' });
  assert.equal(NECKLINES._t_top, 'M 1 1 L 2 2');
  const edge = ['M 1 1 L 2 2', 'M 3 3 L 4 4'];
  definePart('jacket', '_t_jacket', { draw, neckline: 'M 5 5 L 6 6', edge });
  assert.equal(NECKLINES._t_jacket, 'M 5 5 L 6 6');
  assert.equal(JACKET_EDGE._t_jacket, edge);
});

test('definePart keeps the four hair tables, and a plain hair is in none of them', () => {
  const at = (n) => [HAT_HAIR.includes(n), LONG_HAIR.includes(n), HAIR_TEXTURE[n], ON_SKIN.includes(n)];
  const hair = { back: draw, front: draw };
  definePart('hair', '_t_plain', { draw: hair });
  definePart('hair', '_t_under', { draw: hair, underHat: true });
  definePart('hair', '_t_long', { draw: hair, long: true });
  definePart('hair', '_t_curls', { draw: hair, texture: 'curls' });
  definePart('hair', '_t_none', { draw: hair, texture: 'none' });
  definePart('hair', '_t_skin', { draw: hair, onSkin: true });
  assert.equal(REGISTRIES.hair._t_plain, hair);
  assert.deepEqual(at('_t_plain'), [false, false, undefined, false]);
  assert.deepEqual(at('_t_under'), [true, false, undefined, false]);
  assert.deepEqual(at('_t_long'), [false, true, undefined, false]);
  assert.deepEqual(at('_t_curls'), [false, false, 'curls', false]);
  assert.deepEqual(at('_t_none'), [false, false, 'none', false]);
  assert.deepEqual(at('_t_skin'), [false, false, undefined, true]);
});

test('definePart refuses a name its kind already has, and leaves the first as it was', () => {
  definePart('hat', '_t_twice', { draw, tags: ['first'], crownY: 120 });
  refuses(['hat', '_t_twice', { draw: () => ['other'], tags: ['second'], crownY: 99 }], /hat "_t_twice"/);
  assert.equal(REGISTRIES.hat._t_twice, draw);
  const beanie = REGISTRIES.hat.beanie;
  refuses(['hat', 'beanie', { draw, tags: ['second'], crownY: 99 }], /hat "beanie"/);
  assert.equal(REGISTRIES.hat.beanie, beanie);
  definePart('top', '_t_twice', { draw }); // another kind is another registry
});

test('definePart refuses a neckline that would replace another part\'s, and takes an equal one', () => {
  refuses(['jacket', 'tunic', { draw, neckline: 'M 1 1 L 2 2' }], /jacket "tunic".*neckline/); // a built-in top's
  refuses(['top', 'bomber', { draw, neckline: 'M 1 1 L 2 2' }], /top "bomber".*neckline/); // a built-in jacket's
  refuses(['jacket', 'hoodie', { draw, neckline: 'M 1 1 L 2 2' }], /jacket "hoodie".*neckline/); // a built-in top that has none
  refuses(['top', 'blazer', { draw, neckline: 'M 1 1 L 2 2' }], /top "blazer".*neckline/); // a built-in jacket that has none
  definePart('jacket', '_t_none', { draw });
  refuses(['top', '_t_none', { draw, neckline: 'M 1 1 L 2 2' }], /top "_t_none".*neckline/);
  definePart('top', '_t_none', { draw }); // neither has one: nothing changes
  definePart('jacket', '_t_shared', { draw, neckline: 'M 1 1 L 2 2' });
  refuses(['top', '_t_shared', { draw, neckline: 'M 3 3 L 4 4' }], /top "_t_shared".*neckline/);
  definePart('top', '_t_shared', { draw, neckline: 'M 1 1 L 2 2' });
  assert.equal(REGISTRIES.top._t_shared, draw);
});

test('definePart refuses what it does not know', () => {
  refuses(['hat', '_t_bad', { draw, tags: 'only:dwarf' }], /hat "_t_bad".*tags/);
  refuses(['hats', '_t_bad', { draw }], /kind "hats"/);
  refuses(['top', '_t_bad', { draw, tags: ['a'], crownY: 130 }], /top "_t_bad".*"crownY"/);
  refuses(['hat', '_t_bad', { draw, tags: ['a'], texture: 'curls' }], /hat "_t_bad".*"texture"/);
  refuses(['marks', '_t_bad', { draw, edge: [] }], /marks "_t_bad".*"edge"/);
  refuses(['hair', '_t_bad', { draw, long: true, texture: 'curl' }], /hair "_t_bad".*"curl"/);
  refuses(['hat', '_t_bad', { crownY: 130 }], /hat "_t_bad" has no draw/);
});

// A pack writes nothing itself: `definePart` is the one way in. This reads the source of every file in parts/, so it is
// a guard, not a proof: a registry imported under another name, or handed to a function, gets past it.
const SIDE_NAMES = ['HAT_CROWN', 'NECKLINES', 'JACKET_EDGE', 'HAT_HAIR', 'LONG_HAIR', 'HAIR_TEXTURE', 'ON_SKIN'];
const REGISTRY_NAMES = Object.keys(portrait).filter((n) => Object.values(REGISTRIES).includes(portrait[n])); // TOPS, JACKETS, ...: each registry under the name portrait.mjs exports it by
const TABLE = `\\b(?:${[...REGISTRY_NAMES, ...SIDE_NAMES, 'PART_TAGS', 'REGISTRIES'].join('|')})\\b`;
const STEP = '(?:\\s*\\.\\s*[\\w$]+|\\s*\\[[^\\]\\n]+\\])'; // .name, ['name'], [name]
const WRITES = [
  new RegExp(`${TABLE}${STEP}+\\s*(?:=(?!=)|\\?\\?=|\\|\\|=|&&=)`, 'g'), // X.name = , X[name] ??= , X.name.prop = , REGISTRIES[kind][name] =
  new RegExp(`\\bObject\\s*\\.\\s*(?:assign|defineProperty|defineProperties)\\s*\\(\\s*${TABLE}`, 'g'),
  new RegExp(`${TABLE}${STEP}*\\s*\\.\\s*(?:push|unshift|splice|pop|shift|sort|reverse|fill|copyWithin)\\s*\\(`, 'g'),
  new RegExp(`\\bdelete\\s+${TABLE}${STEP}+`, 'g'),
  /(?<![\w$.])tag\s*\(/g, // tag() writes PART_TAGS
];
/** Every direct write in `source`, as `{ line, text }`. Comments are blanked first, their line breaks kept. */
function directWrites(source) {
  const code = source.replace(/('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m, string) => string ?? m.replace(/[^\n]/g, ' '));
  const found = [];
  for (const re of WRITES) for (const m of code.matchAll(re)) found.push({ line: code.slice(0, m.index).split('\n').length, text: m[0].trim() });
  return found.sort((a, b) => a.line - b.line);
}

test('no file under parts/ writes a registry, a side table or a tag itself', () => {
  // the detector first: it sees every form, and leaves reads alone
  assert.equal(REGISTRY_NAMES.length, Object.keys(REGISTRIES).length, 'every registry is exported under a name');
  const written = [
    ...REGISTRY_NAMES.map((n) => `${n}.foo = draw;`), ...SIDE_NAMES.map((n) => `${n}.foo = 1;`),
    "TOPS['foo'] = draw;", 'TOPS[name] = draw;', 'REGISTRIES.hat.foo = draw;', 'REGISTRIES[kind][name] = draw;', "REGISTRIES['hat'].foo = draw;", 'REGISTRIES.hat = {};',
    "NECKLINES.foo ??= 'M 1 1';", 'JACKET_EDGE.foo ||= edge;', "HAIR_TEXTURE.foo &&= 'curls';", "PART_TAGS['hat:foo'] = new Set();",
    'TOPS.foo.sleeve = fn;', 'MAKEUP.foo.fit = "face";', 'Object.assign(TOPS, { foo: draw });', 'Object.assign(REGISTRIES.hat, { foo: draw });', 'Object.assign(TOPS.foo, { sleeve });',
    "HAT_HAIR.push('foo');", "LONG_HAIR.push('foo');", "ON_SKIN.unshift('foo');", 'delete HATS.foo;', "tag('hat', 'foo', 'x');",
  ];
  for (const s of written) assert.equal(directWrites(s).length, 1, `a write: ${s}`);
  assert.equal(directWrites('TOPS.a.sleeve = TOPS.b.sleeve = fn;').length, 2, 'both ends of a chained assignment');
  assert.deepEqual(directWrites('/* HATS.a = 1;\n */ const x = 1; // HATS.b = 2;\n\nHATS.c = 3;'), [{ line: 4, text: 'HATS.c =' }], 'the line is the source\'s own');
  const read = [
    "definePart('hat', 'foo', { tags: ['x'], draw });", "definePart('jacket', 'foo', { tags: TAGS, edge: JACKET_EDGE.blazer, draw });", 'const edge = JACKET_EDGE.blazer;', 'const g = [...GLASSES.aeroGoggles()];',
    'const t = TEETH[x] ?? TEETH.even;', 'if (HAIR[x] === y || HAIR.a == y || HAIR.b !== y) go();', 'const up = (PROPS[n]?.lift ?? []).some((v) => v >= NECKLINES.foo.length);', 'const front = (p) => HAIR.shortTextured(p);',
    '// TOPS.foo = draw;', "/* HAT_CROWN.foo = 130;\n   tag('hat', 'foo', 'x'); */", 'const draw = Object.assign((p) => [], { sleeve });', 'Object.assign(local, { foo: draw });',
    "const TAGS = ['only:x'], mine = tagsOf('hat', 'foo');", "for (const n of HAT_HAIR) parts('hair', { any: ['x'] });",
  ];
  for (const s of read) assert.deepEqual(directWrites(s), [], `not a write: ${s}`);

  const dir = new URL('../parts/', import.meta.url), files = readdirSync(dir).filter((f) => f.endsWith('.mjs'));
  assert.ok(files.length > Object.keys(PACKS).length, 'every pack, and pen.mjs');
  assert.deepEqual(files.flatMap((f) => directWrites(readFileSync(new URL(f, dir), 'utf8')).map((w) => `parts/${f}:${w.line}: ${w.text}`)), [], 'a pack registers through definePart (THEMES.md), never by writing a registry, a side table or a tag itself');
});
