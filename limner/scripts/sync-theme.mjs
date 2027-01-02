// Copies limner/theme.mjs, the source, over limner-spatial/theme.mjs, which is never edited (THEMES.md rule 9).
// test/theme-sync.test.mjs fails when the two differ. The paths are worked out from this file, and only the two
// package folders are touched, so it still runs the day both move to a repository of their own.
//
//   node limner/scripts/sync-theme.mjs
import { copyFileSync } from 'node:fs';

const from = new URL('../theme.mjs', import.meta.url), to = new URL('../../limner-spatial/theme.mjs', import.meta.url);
copyFileSync(from, to);
console.log('limner/theme.mjs -> limner-spatial/theme.mjs');
