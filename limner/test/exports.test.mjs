// The interface is strong because Node enforces it, not because we agreed to be careful. `exports` in package.json is
// the whole mechanism: the two declared entries resolve and everything else is refused, so a consumer cannot quietly
// start depending on an internal module and strand it there.
import { test } from 'node:test';
import assert from 'node:assert/strict';

// The main entry, name by name. index.mjs writes every export out; this is the same list, so a name added to or taken
// from the barrel fails here until somebody decides it on purpose. A name is a promise once the package is on npm.
const PUBLIC = `
  ACCESSORY_STYLES ANATOMY ARCHETYPE_NAMES BROW_STYLES CASTS CAST_MODULES CHIN_Y CLOTHING_COLORS COLORS COSTUMES
  COSTUME_FAMILIES DEFAULTS DETAIL_STYLES EAR_POINT EXPRESSIONS EYE_COLORS EYE_STYLES FACE_SHAPES FACIAL_HAIR
  FACIAL_HAIR_STYLES FAMILIES FAMILY_NAMES FEET_Y GLASSES_STYLES GOLD GRAPHIC_STYLES HAIR HAIR_COLORS HAIR_STYLES HATS
  HAT_CROWN HAT_STYLES HAT_TUCK HEAD_DY HOODED HOOD_MAX_WIDTH JACKETS JACKET_STYLES LEG_STYLES LONG_HAIR LOOKS MAKEUP
  MAKEUP_STYLES MARKS MARK_STYLES METALLIC MOUTH_STYLES MUSTACHE_STYLES NECK_TYPES NOSES NOSE_STYLES PACKS PART_TAGS
  PROPS PROP_STYLES RED REGISTRIES SKIN_COLORS STANCES TEETH TEETH_STYLES TOPS TOP_STYLES WARDROBE WHITE
  archetype arm buildOf characterFrom characterOf clamp drawOn dress ellipse exprVals eyeShape eyeY faceOf facePath
  feetY hatWidth headBox hoodFits identityFrom identityOf lerp line mapXY mix mouthY parts person pick portraitOps prng
  rand renderFigure renderPortrait seed sheen signatureOf stanceNames stanceOf stroke tag tagsOf toSvg tracePath
  wearable
`.trim().split(/\s+/);

test('limner resolves', async () => {
  assert.equal(typeof (await import('limner')).portraitOps, 'function', 'the published entry works');
});

test('the main entry exports exactly the written list', async () => {
  const names = Object.keys(await import('limner')).sort();
  assert.equal(PUBLIC.length, 109);
  assert.deepEqual(names, [...PUBLIC].sort());
});

test('the tuning constants are not public', async () => {
  const limner = await import('limner');
  for (const name of ['EAR_TURN', 'HAT_PUFF_MAX', 'BEARD_PULL']) assert.ok(!(name in limner), `${name} is internal tuning, not an export`);
});

test('the second entry is reachable because it is declared', async () => {
  const p = await import('limner/primitives');
  assert.equal(typeof p.tracePath, 'function');
});

test('the internals stay internal: a deep import is refused', async () => {
  for (const sub of ['limner/portrait.mjs', 'limner/schema.mjs', 'limner/people.mjs', 'limner/registry.mjs', 'limner/rng.mjs', 'limner/stances.mjs']) {
    await assert.rejects(() => import(sub), (e) => {
      assert.equal(e.code, 'ERR_PACKAGE_PATH_NOT_EXPORTED', `${sub} should not be an entry point, got ${e.code}`);
      return true;
    }, sub);
  }
});
