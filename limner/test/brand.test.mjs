// The brand masters (brand/limner-logo.svg, brand/limner-favicon.svg) draw in `currentColor`, which an <img>, a
// Markdown image or a favicon link cannot set, so each has a black and a white copy that differs from it by the fill
// alone (BRAND.md, "byte-for-byte identical apart from the fill value"). Nobody edits a copy: this test writes them
// (UPDATE_BRAND=1 node --test test/brand.test.mjs) and otherwise fails the moment either side drifts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const at = (f) => new URL(`../brand/${f}`, import.meta.url);
const COLORS = { black: '#000000', white: '#FFFFFF' };

for (const master of ['limner-logo', 'limner-favicon']) {
  test(`${master}: the black and white copies are the master with currentColor replaced, and nothing else`, () => {
    const src = readFileSync(at(`${master}.svg`), 'utf8');
    assert.equal(src.split('currentColor').length, 2, 'the master carries exactly one currentColor, the root fill');
    assert.match(src, /^<svg [^>]*fill="currentColor"/, 'and it is the root fill');
    for (const [name, hex] of Object.entries(COLORS)) {
      const want = src.replace('currentColor', hex), file = at(`${master}-${name}.svg`);
      if (process.env.UPDATE_BRAND) writeFileSync(file, want);
      assert.equal(readFileSync(file, 'utf8'), want, `${master}-${name}.svg is generated from ${master}.svg (UPDATE_BRAND=1)`);
    }
  });
}
