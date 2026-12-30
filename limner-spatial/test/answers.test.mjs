// The sets of answers the page shows: each is only settings there are, asked for by words in the text, and every claim can be measured.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { DESCRIBED, stateOf, linkOf, wordsOf } from '../described.mjs'; import { DESCRIBED2 } from '../described-v2.mjs'; import { ORDINARY } from '../ordinary.mjs'; import { DESCRIBED3 } from '../described-v3.mjs'; import { ORDINARY3 } from '../ordinary-v3.mjs'; import { MORE, MORE3, MORE_NAMES } from '../described-more.mjs'; import { faults, asksFor } from '../translate.mjs'; import { verify } from '../verify.mjs'; import { params, decode } from '../schema.mjs'; import { poseOf } from '../index.mjs';

for (const [name, list] of [['version 2', DESCRIBED2], ['ordinary people', ORDINARY], ['version 3', DESCRIBED3], ['ordinary people, version 3', ORDINARY3], ['two more', MORE3]]) test(`${name}: every setting is asked for once, by words in the text, and every claim runs`, () => {
  assert.equal(list.length, list === MORE3 ? 2 : 16); list.forEach((d, i) => {
    const n = `${name} ${i + 1}`; assert.deepEqual(faults(d.raw), [], n); assert.equal(wordsOf(d.raw).map((w) => w.text).join(''), d.text, n); assert.ok(d.want.length, `${n} claims nothing`);
    const p = params(decode(linkOf(d))); assert.deepEqual(p.person, params(stateOf(d)).person, `${n}: the link loses or clamps something`); assert.ok(poseOf(p.rig, p.pose).every(Number.isFinite), n); for (const [, , o] of d.from) assert.ok(asksFor(o).every((s) => typeof s === 'string' && !s.includes('undefined')), n); assert.equal(verify(d).length, d.want.length, n);
  });
});
test('every version answers the very same texts', () => { const texts = (l) => l.map((d) => d.text); for (const l of [DESCRIBED2, DESCRIBED3]) assert.deepEqual(texts(l), texts(DESCRIBED)); assert.deepEqual(texts(ORDINARY3), texts(ORDINARY)); assert.deepEqual(texts(MORE3), MORE); assert.equal(MORE_NAMES.length, MORE.length); for (const t of MORE) assert.ok(!/visser|landi|ninja|watkin|tudor/i.test(t), 'a name in a text'); });
