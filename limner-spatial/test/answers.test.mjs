// The answers the page shows: each is only settings there are, asked for by words in the text, and every claim can be measured.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto';
import { PLAIN, stateOf, linkOf, wordsOf } from '../described.mjs'; import { DESCRIBED, NAMES, MORE, MORE_NAMES } from '../described-final.mjs'; import { ORDINARY } from '../ordinary.mjs'; import { MORE4 } from '../described-v4.mjs'; import { faults, asksFor } from '../translate.mjs'; import { verify } from '../verify.mjs'; import { ITEMS, params, decode } from '../schema.mjs'; import { poseOf } from '../index.mjs';

for (const [name, list, size] of [['the described', DESCRIBED, 16], ['ordinary people', ORDINARY, 16], ['two more', MORE, 2], ['the two singers', MORE4, 2]]) test(`${name}: every setting is asked for once, by words in the text, and every claim runs`, () => {
  assert.equal(list.length, size); list.forEach((d, i) => {
    const n = `${name} ${i + 1}`; assert.deepEqual(faults(d.raw), [], n); assert.equal(wordsOf(d.raw).map((w) => w.text).join(''), d.text, n); assert.ok(d.want.length, `${n} claims nothing`);
    const p = params(decode(linkOf(d))); assert.deepEqual(p.person, params(stateOf(d)).person, `${n}: the link loses or clamps something`); assert.ok(poseOf(p.rig, p.pose).every(Number.isFinite), n); for (const [, , o] of d.from) assert.ok(asksFor(o).every((s) => typeof s === 'string' && !s.includes('undefined')), n); assert.equal(verify(d).length, d.want.length, n);
  });
});
test('the plain adult is made of settings there are, and everybody told of has a name put to them, which no text says', () => { assert.deepEqual(Object.keys(PLAIN).filter((k) => !ITEMS[k]), []); assert.equal(NAMES.length, DESCRIBED.length); assert.equal(MORE_NAMES.length, MORE.length); for (const { text } of MORE) assert.ok(!/visser|landi|ninja|watkin|tudor/i.test(text), 'a name in a text'); });
// the names were told after the figures were done: a moved hash here means an answer was changed by hand, knowing who it is
test('no answer has been touched since it was given', () => assert.equal(createHash('sha256').update(JSON.stringify([DESCRIBED, MORE, ORDINARY].map((l) => l.map((d) => d.raw)))).digest('hex'), '417578e7af2d31f45d5db11ebd7dc7780a9131ab3b7eb2b7a135f2e86d21f5cb'));
