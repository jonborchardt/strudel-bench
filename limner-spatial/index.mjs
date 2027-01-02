export { PEOPLE, DEFAULTS, personOf } from './person.mjs';
export { rigOf, BONES } from './rig.mjs';
export { partsOf, meshPart, spread, packMesh, repaint, sculpt } from './sculpt.mjs';
export { HAIRS, HATS } from './hair.mjs';
export { CUTS, OUTFITS, wornBy } from './wear.mjs';
export { PROPS, holding, keepHold } from './props.mjs';
export { definePart } from './parts.mjs';
export { REST, FACES, BEARINGS, feel, bear, standing, faceOf, poseOf, walk, restOf } from './pose.mjs';
export { createRenderer, SETS, PAINTS } from './gl.mjs';
export { createBench, sharesOf } from './bench.mjs';
export { KINDS, BODIES, folk, asBody } from './folk.mjs';
export { aged } from './age.mjs';
export { shaped } from './shape.mjs';
export { SHAPES, PLACES, SPREADS, SLOTS, stampsOf } from './decor.mjs';
export { STANCES, stanceOf, idle } from './stances.mjs';
export { parseBvh, clipOf, CMU, DANCES, loadDance, danceOf, travelOf } from './dance.mjs';

// --- themes: THEMES.md is the contract. theme.mjs does the layering and knows none of these keys; they are described here. ---
import { BASE, BODIES as _BODIES, bind, rangesOf } from './folk.mjs';
import { DEFAULTS as _DEFAULTS } from './person.mjs';
import { paramsIn, ITEMS, at } from './schema.mjs';
import { settleIn } from './translate.mjs';
import { crowdOf } from './crowds.mjs';
import { resolveLayers, outOfRange, denied, unknown } from './theme.mjs';

const is = (ok, must) => ({ merge: 'replace', check: (v) => (ok(v) ? null : `must be ${must}`) }), keys = (names, of) => ({ merge: 'keys', keys: Object.fromEntries(names.map((n) => [n, of])) });
const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v), isNum = Number.isFinite, listOf = (ok) => (v) => Array.isArray(v) && v.length > 0 && v.every(ok), isName = (n) => typeof n === 'string' && n !== '';
const HEX = is(isHex, 'a colour, #rrggbb'), COLORS = is(listOf(isHex), 'a list of colours, #rrggbb, and not an empty one'), NAMES = is(listOf(isName), 'a list of names, and not an empty one');
const ODD = is((v) => isNum(v) && v >= 0 && v <= 1, 'a chance from 0 to 1'), RANGE = is((v) => Array.isArray(v) && v.length === 2 && v.every(isNum) && v[0] <= v[1], '[min, max]: two numbers, min <= max'), NUMBER = is(isNum, 'a number'), FACTOR = is((v) => isNum(v) && v > 0, 'a number above 0');
// the numbers a person has in a group, without the four that folk and asBody settle from the body and by chance
const numbers = (g) => Object.keys(_DEFAULTS[g]).filter((k) => typeof _DEFAULTS[g][k] === 'number' && !['bust', 'lines', 'lash', 'hoops'].includes(k)), GROUPS = Object.keys(BASE.hers);
// what a theme may set a range for: a number of the person, but not the four above, nor what a call gives (`age`) or leaves to chance (`seed`)
const RANGED = Object.keys(ITEMS).filter((p) => ITEMS[p].kind === 'num' && !/^(pose|view|paint)\.|^(age|seed|build\.bust|head\.lines|eyes\.lash|ears\.hoops)$/.test(p)), RANGES = keys(RANGED, RANGE);
// a kind's `deny` key and the setting it is about; `none` there is the chance not coming, but for hair, where it is a cut like any
const DENY = { wear: 'outfit.style', hairs: 'hair.style', hats: 'hat.style', beards: 'beard.style', glasses: 'glasses.style', props: 'prop.style' };
const KIND = { merge: 'keys', keys: {
  ranges: RANGES, deny: keys(Object.keys(DENY), { merge: 'union' }),
  about: is((v) => typeof v === 'string', 'a sentence'), ...Object.fromEntries(['build', 'head', 'nose', 'ears', 'mouth'].map((g) => [g, keys(numbers(g), RANGE)])), eyes: { merge: 'keys', keys: { ...keys(numbers('eyes'), RANGE).keys, white: HEX } },
  skin: COLORS, hairColors: COLORS, irises: COLORS, hairs: NAMES, wear: NAMES, hats: NAMES, beards: ODD, beard: RANGE, brows: FACTOR, lips: HEX, blush: HEX,
} };
const THEME = { merge: 'keys', keys: {
  name: { merge: 'replace' }, ranges: RANGES, people: { merge: 'map', of: KIND, key: (k) => (/^\d+$/.test(k) ? 'is a number, and a kind has a name' : null) }, // an object puts number keys first, and a kind's place is part of its seed
  skin: COLORS, hairColors: COLORS, irises: COLORS, grays: is((v) => Array.isArray(v) && v.every(isHex), 'a list of colours, #rrggbb'), gray: HEX,
  looks: is(listOf((l) => Array.isArray(l) && l.length === 4 && l.every(isHex)), 'a list of looks, each four colours, #rrggbb, and not an empty one'), everyday: NAMES, heads: NAMES,
  common: keys(_BODIES, { merge: 'keys', keys: { hair: NAMES, not: is((v) => Array.isArray(v) && v.every(isName), 'a list of names'), wear: NAMES } }),
  hers: { merge: 'keys', keys: Object.fromEntries(GROUPS.map((g) => [g, keys(numbers(g), FACTOR)])) }, least: keys(GROUPS.flatMap(numbers), NUMBER), most: keys(GROUPS.flatMap(numbers), NUMBER), odds: keys(Object.keys(BASE.odds), ODD),
} };

/** A theme resolved: base (everything shipped), each theme in `extends`, then the theme itself, a later layer winning key by key. Frozen. An unknown key or a malformed value throws, naming the theme and the key. */
export function resolveTheme(theme) {
  const T = resolveLayers(THEME, BASE, theme);
  for (const [kind, k] of Object.entries(T.people)) for (const key of Object.keys(k.deny ?? {})) if (key !== 'hairs' && k.deny[key].includes('none')) throw new Error(`theme "${T.name}": people.${kind}.deny.${key} may not hold "none": for always one, give the kind a list or a chance of 1`);
  return T;
}
/** `{ folk, asBody, aged, params, settle, check, crowdOf, kinds }` bound to a theme, resolved once, here; with no theme, what the plain exports are. Nothing global is switched, so two can be used side by side. */
export function limnerSpatial(theme) {
  const T = resolveTheme(theme), bound = { ...bind(T), kinds: T.people };
  const params = (state) => paramsIn(bound, state), settle = (entry) => settleIn({ ...bound, params, ranges: rangesOf(T) }, entry);
  /** What these settings (some, or a whole person) break in this theme, as findings: a number out of its range, a name the kind is denied, a name nobody knows. Nothing is cut. */
  const check = (settings, kind) => {
    const R = rangesOf(T, kind), D = kind === undefined ? {} : T.people[kind].deny ?? {}, out = [];
    for (const p of [...RANGED, 'age']) { const v = at(settings, p); if (typeof v === 'number') out.push(...outOfRange(v, R[p] ?? [ITEMS[p].min, ITEMS[p].max], p)); }
    for (const [key, p] of Object.entries(DENY)) { const n = at(settings, p); if (n !== undefined && n !== null) out.push(...unknown(n, ITEMS[p].options, p), ...denied(n, D[key], p)); }
    return out;
  };
  return { ...bound, params, settle, check, crowdOf }; // a crowd is editor states, which have nothing of a theme in them until `params` makes people of them
}
