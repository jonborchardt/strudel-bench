// The two sets of answers the page shows: each is only settings there are, asked for by words in the text, and every claim can be measured.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { DESCRIBED, stateOf, linkOf, wordsOf } from '../described.mjs'; import { DESCRIBED2 } from '../described-v2.mjs'; import { ORDINARY } from '../ordinary.mjs'; import { faults, asksFor } from '../translate.mjs'; import { verify } from '../verify.mjs'; import { params, decode } from '../schema.mjs'; import { poseOf } from '../index.mjs';

for (const [name, list] of [['version 2', DESCRIBED2], ['ordinary people', ORDINARY]]) test(`${name}: every setting is asked for once, by words in the text, and every claim runs`, () => {
  assert.equal(list.length, 16); list.forEach((d, i) => {
    const n = `${name} ${i + 1}`; assert.deepEqual(faults(d.raw), [], n); assert.equal(wordsOf(d.raw).map((w) => w.text).join(''), d.text, n); assert.ok(d.want.length, `${n} claims nothing`);
    const p = params(decode(linkOf(d))); assert.deepEqual(p.person, params(stateOf(d)).person, `${n}: the link loses or clamps something`); assert.ok(poseOf(p.rig, p.pose).every(Number.isFinite), n); for (const [, , o] of d.from) assert.ok(asksFor(o).every((s) => typeof s === 'string' && !s.includes('undefined')), n); assert.equal(verify(d).length, d.want.length, n);
  });
});
test('version 2 answers the very texts of version 1', () => assert.deepEqual(DESCRIBED2.map((d) => d.text), DESCRIBED.map((d) => d.text)));
