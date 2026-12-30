// A translation can be checked: what it asks for is a setting there is, and what it claims is measured.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { verify } from '../verify.mjs'; import { settle, faults, PLAIN2 } from '../translate.mjs'; import { stateOf, linkOf } from '../described.mjs'; import { DESCRIBED } from '../described-final.mjs'; import { decode, params, ITEMS } from '../schema.mjs'; import { measure } from '../measure.mjs';
const E = (o) => ({ text: 'A tall old woman with a cane, thin as a rail.', from: [], near: [], no: [], want: [], ...o });

test('a claim that holds and one that does not are told apart', () => {
  const r = verify(settle(E({ from: [['tall', { 'build.legs': 1.15 }], ['a cane', { 'prop.style': 'cane' }]], want: [['tall', 'height', '>', 178], ['tall', 'height', '<', 100], ['tall', 'height', '~', 60], ['tall', 'shoulderWidth/hipWidth', '>', 0.5], ['a cane', 'parts', 'has', 'stick'], ['a cane', 'parts', 'hasNot', 'stick']] }))); assert.deepEqual(r.map((x) => x.ok), [true, false, false, true, true, false]); assert.ok(r[0].got > 178); assert.equal(r[0].phrase, 'tall');
  const suit = (tie) => verify(settle(E({ from: [['tall', { 'outfit.style': 'suit', 'outfit.tie': tie }]], want: [['tall', 'parts', 'has', 'tie']] })))[0].ok; assert.deepEqual([suit(true), suit(false)], [true, false]);
});
test('somebody with a hook and a peg can be measured', () => { const r = verify(settle(E({ from: [['tall', { 'limbs.armR': 'hook', 'limbs.legL': 'peg' }]], want: [['tall', 'armReach', '>', 40], ['tall', 'parts', 'has', 'hook'], ['tall', 'parts', 'has', 'peg']] }))); assert.deepEqual(r.map((x) => x.ok), [true, true, true]); });
test('a claim about nothing throws', () => {
  for (const [w, why] of [[['tall', 'girth', '>', 1], /no such measure: girth/], [['fat', 'height', '>', 1], /not in the text/], [['tall', 'height', '=', 1], /no such op/], [['tall', 'height', 'has', 'x'], /cannot be compared/], [['tall', 'height', '>', '170'], /cannot be compared/]]) assert.throws(() => verify(E({ want: [w] })), why);
});
test('words about the whole of somebody are settled first, and what is asked for by name is laid over them', () => {
  const of = (o, more = {}) => measure(params(stateOf(settle(E({ from: [['old woman', { body: 'feminine', ...o }], ['a cane', more]] })))).person), young = of({ age: 30 }), old = of({ age: 85 }), thin = of({ fat: -1 }), fat = of({ fat: 1 });
  assert.ok(old.jowl !== young.jowl); assert.ok(fat.bellyDepth > thin.bellyDepth * 1.3); assert.ok(of({ age: 7 }).height < 135);
  const d = settle(E({ from: [['old woman', { age: 85, body: 'feminine' }], ['thin', { fat: -1, 'head.lines': 0 }]] })), st = stateOf(d); assert.equal(st.ov['head.lines'], 0); assert.equal(st.ov.body, 'feminine'); assert.ok(!('age' in st.ov) && !('fat' in st.ov)); assert.deepEqual(decode(linkOf(d)), st);
  const p = params(st).person; for (const [k, v] of Object.entries(st.ov)) if (!k.startsWith('pose.')) assert.deepEqual(k.split('.').reduce((o, q) => o[q], p), v, k);
});
test('what is wrong with a translation is said', () => {
  assert.deepEqual(faults(E({ from: [['tall', { 'build.legs': 1.1, frame: 0.2 }]], near: [['a cane', 'a staff', { 'prop.style': 'staff' }]], no: [['rail', 'nobody can be one']] })), []);
  const bad = (o) => faults(E(o)).join('\n'); assert.match(bad({ from: [['huge', {}]] }), /not in the text/); assert.match(bad({ from: [['tall', { 'build.leg': 1 }]] }), /no such setting/); assert.match(bad({ from: [['tall', { 'build.legs': 9 }]] }), /is not from/); assert.match(bad({ from: [['tall', { age: 200 }]] }), /age 200/); assert.match(bad({ from: [['tall', { 'build.legs': 1 }], ['thin', { 'build.legs': 1.1 }]] }), /already asked/); assert.match(bad({ no: [['tall']] }), /say why/); assert.match(bad({ want: null }), /"want"/); assert.match(bad({ from: [['tall', { 'prop.style': 'gun' }]] }), /not one of/);
});
test('the plain person is awake and is made of settings there are', () => { assert.deepEqual(Object.keys(PLAIN2).filter((k) => !ITEMS[k]), []); assert.ok(params(stateOf(settle(E({})))).pose.open.every((v) => v > 0.8)); });
test('of the first sixteen, the heights their texts give all hold', () => {
  const tall = { 1: ['over six feet tall', 188], 2: ['five feet four inches tall', 163], 5: ['approximately eight feet tall', 244], 11: ['approximately eleven feet tall', 335], 14: ['approximately five feet tall', 152], 15: ['approximately six feet four inches tall', 193] };
  assert.deepEqual(Object.entries(tall).filter(([n, [w, cm]]) => !verify({ ...DESCRIBED[n - 1], want: [[w, 'height', '~', cm]] })[0].ok).map(([n]) => n), []);
});
