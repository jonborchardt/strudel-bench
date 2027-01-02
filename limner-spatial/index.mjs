export { PEOPLE, DEFAULTS, personOf } from './person.mjs';
export { rigOf, BONES } from './rig.mjs';
export { partsOf, meshPart, spread, packMesh, repaint, sculpt } from './sculpt.mjs';
export { HAIRS, HATS } from './hair.mjs';
export { CUTS, wornBy } from './wear.mjs';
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
import { BASE, BODIES as _BODIES, bind } from './folk.mjs';
import { DEFAULTS as _DEFAULTS } from './person.mjs';
import { paramsIn } from './schema.mjs';
import { crowdOf } from './crowds.mjs';
import { resolveLayers } from './theme.mjs';

const is = (ok, must) => ({ merge: 'replace', check: (v) => (ok(v) ? null : `must be ${must}`) }), keys = (names, of) => ({ merge: 'keys', keys: Object.fromEntries(names.map((n) => [n, of])) });
const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v), isNum = Number.isFinite, listOf = (ok) => (v) => Array.isArray(v) && v.length > 0 && v.every(ok), isName = (n) => typeof n === 'string' && n !== '';
const HEX = is(isHex, 'a colour, #rrggbb'), COLORS = is(listOf(isHex), 'a list of colours, #rrggbb, and not an empty one'), NAMES = is(listOf(isName), 'a list of names, and not an empty one');
const ODD = is((v) => isNum(v) && v >= 0 && v <= 1, 'a chance from 0 to 1'), RANGE = is((v) => Array.isArray(v) && v.length === 2 && v.every(isNum) && v[0] <= v[1], '[min, max]: two numbers, min <= max'), NUMBER = is(isNum, 'a number'), FACTOR = is((v) => isNum(v) && v > 0, 'a number above 0');
// the numbers a person has in a group, without the four that folk and asBody settle from the body and by chance
const numbers = (g) => Object.keys(_DEFAULTS[g]).filter((k) => typeof _DEFAULTS[g][k] === 'number' && !['bust', 'lines', 'lash', 'hoops'].includes(k)), GROUPS = ['build', 'head', 'brows', 'nose', 'mouth', 'eyes', 'ears'];
const KIND = { merge: 'keys', keys: {
  about: is((v) => typeof v === 'string', 'a sentence'), ...Object.fromEntries(['build', 'head', 'nose', 'ears', 'mouth'].map((g) => [g, keys(numbers(g), RANGE)])), eyes: { merge: 'keys', keys: { ...keys(numbers('eyes'), RANGE).keys, white: HEX } },
  skin: COLORS, hairColors: COLORS, irises: COLORS, hairs: NAMES, wear: NAMES, hats: NAMES, beards: ODD, beard: RANGE, brows: FACTOR, lips: HEX, blush: HEX,
} };
const THEME = { merge: 'keys', keys: {
  name: { merge: 'replace' }, people: { merge: 'map', of: KIND, key: (k) => (/^\d+$/.test(k) ? 'is a number, and a kind has a name' : null) }, // an object puts number keys first, and a kind's place is part of its seed
  skin: COLORS, hairColors: COLORS, irises: COLORS, grays: is((v) => Array.isArray(v) && v.every(isHex), 'a list of colours, #rrggbb'), gray: HEX,
  looks: is(listOf((l) => Array.isArray(l) && l.length === 4 && l.every(isHex)), 'a list of looks, each four colours, #rrggbb, and not an empty one'), everyday: NAMES, heads: NAMES,
  common: keys(_BODIES, { merge: 'keys', keys: { hair: NAMES, not: is((v) => Array.isArray(v) && v.every(isName), 'a list of names'), wear: NAMES } }),
  hers: { merge: 'keys', keys: Object.fromEntries(GROUPS.map((g) => [g, keys(numbers(g), FACTOR)])) }, least: keys(GROUPS.flatMap(numbers), NUMBER), most: keys(GROUPS.flatMap(numbers), NUMBER), odds: keys(Object.keys(BASE.odds), ODD),
} };

/** A theme resolved: base (everything shipped), each theme in `extends`, then the theme itself, a later layer winning key by key. Frozen. An unknown key or a malformed value throws, naming the theme and the key. */
export const resolveTheme = (theme) => resolveLayers(THEME, BASE, theme);
/** `{ folk, asBody, aged, params, crowdOf, kinds }` bound to a theme, resolved once, here; with no theme, what the plain exports are. Nothing global is switched, so two can be used side by side. */
export function limnerSpatial(theme) {
  const T = resolveTheme(theme), bound = { ...bind(T), kinds: T.people };
  return { ...bound, params: (state) => paramsIn(bound, state), crowdOf }; // a crowd is editor states, which have nothing of a theme in them until `params` makes people of them
}
