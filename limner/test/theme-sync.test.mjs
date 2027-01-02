// limner/theme.mjs is the source and limner-spatial/theme.mjs its copy (THEMES.md rule 9). This reads the two package
// folders and nothing else of the repository they happen to sit in, so it moves with them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('limner-spatial/theme.mjs is limner/theme.mjs, byte for byte (node limner/scripts/sync-theme.mjs makes it so)', () => {
  const source = readFileSync(new URL('../theme.mjs', import.meta.url)), copy = readFileSync(new URL('../../limner-spatial/theme.mjs', import.meta.url));
  assert.ok(source.equals(copy), 'the copy differs from the source: edit limner/theme.mjs only, then run node limner/scripts/sync-theme.mjs');
});

test('both packages ship it', () => {
  for (const pkg of ['../package.json', '../../limner-spatial/package.json']) assert.ok(JSON.parse(readFileSync(new URL(pkg, import.meta.url), 'utf8')).files.includes('theme.mjs'), `${pkg} lists theme.mjs in files`);
});
