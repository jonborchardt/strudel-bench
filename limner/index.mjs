// limner: draws one person. Parameters in, ops out, SVG or canvas from the ops.
//
//   portraitOps(params) -> ops        the one computation
//   toSvg(ops, background)            a string
//   drawOn(ctx, ops, alpha)           a canvas
//   renderPortrait(params)            the one-liner: toSvg(portraitOps(p))
//
// It knows anatomy, faces, wardrobe and stances, and it can invent a plausible person of a given people. It does not know
// that music, video, frames or multiple figures exist: where a figure stands in a scene, how big it is drawn and whether
// it puts an arm around a neighbour are the host's business, because those are facts about a composition and not about a
// body. A host draws a group by calling limner once per person and placing the boxes.
//
// Ops, not SVG, are the published output type. A video export pushes 1920x1080 at thirty frames a second through a
// canvas, and rasterising an SVG string per frame would not keep up.
//
// Every public name is written out below, and test/exports.test.mjs pins the list: a name is a promise, so adding or
// withdrawing one is a decision made here, never a side effect of exporting something from portrait.mjs or people.mjs
// for another internal module to use. The tuning constants (EAR_TURN, HAT_PUFF_MAX, BEARD_PULL, ...) are not public.
// `path`, `rect`, `soft`, `shade` and `merge` are reached through `limner/primitives`.

// the figure: draw it, measure it
export {
  portraitOps, toSvg, drawOn, renderPortrait, renderFigure,
  eyeY, mouthY, feetY, headBox, CHIN_Y, FEET_Y, DEFAULTS,
} from './portrait.mjs';

// the parts: the registries by kind, the tags, the catalogues of names and colours
export {
  REGISTRIES, PART_TAGS, parts, tag, tagsOf,
  FACIAL_HAIR, HAIR, HATS, JACKETS, MAKEUP, MARKS, NOSES, PROPS, TEETH, TOPS,
  FACE_SHAPES, NECK_TYPES, EYE_STYLES, BROW_STYLES, NOSE_STYLES, MOUTH_STYLES, TEETH_STYLES, HAIR_STYLES,
  FACIAL_HAIR_STYLES, MUSTACHE_STYLES, GLASSES_STYLES, HAT_STYLES, TOP_STYLES, JACKET_STYLES, LEG_STYLES,
  ACCESSORY_STYLES, DETAIL_STYLES, MAKEUP_STYLES, MARK_STYLES, PROP_STYLES, GRAPHIC_STYLES,
  SKIN_COLORS, HAIR_COLORS, EYE_COLORS, CLOTHING_COLORS, COLORS,
} from './portrait.mjs';

// what a part pack or a host posing its own limbs draws with, and the geometry the tests hold still
export {
  arm, ellipse, line, stroke, mix, sheen, tracePath, eyeShape, facePath, hatWidth, mapXY,
  EAR_POINT, HAT_CROWN, HAT_TUCK, HEAD_DY, LONG_HAIR,
} from './portrait.mjs';

// who a person is: the generators, the wardrobe, expressions, anatomy
export {
  characterFrom, identityFrom, characterOf, identityOf, faceOf, signatureOf, poolOf,
  COSTUME_FAMILIES, EXPRESSIONS, exprVals, WARDROBE, wearable, hoodFits, LOOKS,
  ANATOMY, buildOf, FAMILIES, FAMILY_NAMES, ARCHETYPE_NAMES,
  HOODED, HOOD_MAX_WIDTH, METALLIC, GOLD, RED, WHITE,
} from './people.mjs';

export { CASTS, PACKS, CAST_MODULES, COSTUMES } from './registry.mjs'; // COSTUMES: every shipped cast's, the base theme's
export { STANCES, stanceOf, stanceNames } from './stances.mjs';
export { seed, rand, prng, pick, clamp, lerp } from './rng.mjs';

// --- themes, and the seeded-person sugar ---
//
// THEMES.md is the contract. theme.mjs does the layering and knows none of limner's keys; the description of them is
// here. All of it lives here rather than in people.mjs because the base theme is the cast registry, and registry.mjs
// imports the casts, which import people.mjs.
import { characterFrom as _characterFrom, identityFrom as _identityFrom, dress as _dress, ANATOMY as _ANATOMY, FAMILIES as _FAMILIES, EXPRESSIONS as _EXPRESSIONS, WARDROBE as _WARDROBE, POOL_KIND as _POOL_KIND, ODDS as _ODDS, RANGES as _RANGES } from './people.mjs';
import { portraitOps as _portraitOps, parts as _parts, REGISTRIES as _REGISTRIES } from './portrait.mjs';
import { CASTS as _CASTS, COSTUMES as _COSTUMES } from './registry.mjs';
import { seed as _seed, prng as _prng } from './rng.mjs';
import { resolveLayers, isPlain } from './theme.mjs';

const POOL_KEYS = Object.keys(_POOL_KIND), ANY = { merge: 'replace' }, MAP = { merge: 'map', of: ANY };
const finitePair = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);
const isRange = (v) => finitePair(v) && v[0] <= v[1];
const RANGES = { merge: 'map', of: { merge: 'replace', check: (v) => (isRange(v) ? null : 'must be [min, max]: two finite numbers, min <= max') } };
// An odds value has the shape of base's entry of that name: a number for a number, two numbers for a pair. A name base lacks is refused by 'keys'.
const ODDS_KEYS = { merge: 'keys', keys: Object.fromEntries(Object.entries(_ODDS).map(([k, b]) => [k, { merge: 'replace', check: Array.isArray(b)
  ? (v) => (finitePair(v) ? null : 'must be a list of two numbers, as base has it')
  : (v) => (Number.isFinite(v) ? null : 'must be a number') }])) };
const isQuery = (q) => isPlain(q) && Object.hasOwn(_REGISTRIES, q.kind) && Object.keys(q).every((k) => k === 'kind' || (['any', 'all', 'not'].includes(k) && Array.isArray(q[k]) && q[k].every((t) => typeof t === 'string')));
const isPool = (p) => isQuery(p) || (Array.isArray(p) && p.every((x) => typeof x === 'string' || isQuery(x)));
// A people's `pools` is replaced whole, so it is checked whole: the generators read every pool but `accessories`
// without asking whether it is there, and a bad one should stop here and not inside a generator.
const poolsProblem = (v) => {
  if (!isPlain(v)) return 'must be a plain object';
  for (const k of Object.keys(v)) { if (!POOL_KEYS.includes(k)) return `has "${k}", which is not a pool key`; if (!isPool(v[k])) return `has a "${k}" that is not a query ({ kind, any, all, not }), a list of names, or a list of both`; }
  const lacks = POOL_KEYS.find((k) => k !== 'accessories' && v[k] === undefined);
  return lacks ? `has no "${lacks}"` : null;
};
// A people takes every key a shipped cast object has (read off the casts), plus ranges, add and deny.
const PEOPLE = { merge: 'keys',
  keys: { ...Object.fromEntries(Object.values(_CASTS).flatMap(Object.keys).map((k) => [k, ANY])), pools: { merge: 'replace', check: poolsProblem }, ranges: RANGES,
    add: { merge: 'map', of: { merge: 'list' }, key: (k) => (POOL_KEYS.includes(k) ? null : 'is not a pool key') }, // by pool key: add: { tops: [...] }
    deny: { merge: 'map', of: { merge: 'union' }, key: (k) => (Object.hasOwn(_REGISTRIES, k) ? null : 'is not a kind of part') } }, // by kind: deny: { top: [...] }
  deny: { from: 'deny', to: 'add', via: Object.fromEntries(Object.entries(_POOL_KIND).map(([key, kind]) => [kind, key])) } }; // a kind with no pool (hat) is carried and removes nothing
// The five tables the generators and `dress` read from the theme: a map by name, each entry replaced whole and checked.
const table = (check) => ({ merge: 'map', of: { merge: 'replace', check } });
const COLUMNS = ['totalHeight', 'shoulderWidth', 'torsoLength', 'armLength', 'legLength', 'handSize', 'footLength'];
const rowProblem = (v) => { if (!isPlain(v) || !Number.isFinite(v.height)) return 'must be a row with a numeric height'; const bad = COLUMNS.find((c) => !isRange(v[c])); return bad ? `has a "${bad}" that is not [min, max]` : null; };
const THEME = { merge: 'keys', keys: {
  name: ANY, ranges: RANGES, odds: ODDS_KEYS,
  parts: { merge: 'map', of: MAP },
  costumes: table((v) => (typeof v === 'function' ? null : 'must be a function of the variant, returning garments')),
  anatomy: table(rowProblem),
  families: table((v) => (isPlain(v) ? null : 'must be a plain object')),
  expressions: table((v) => (Number.isFinite(v?.eyes?.openness) && Number.isFinite(v?.mouth?.smile) ? null : 'must have eyes.openness and mouth.smile as numbers')),
  wardrobe: table((v) => (Array.isArray(v) && v.every((n) => typeof n === 'string') ? null : 'must be a list of names')),
  people: { merge: 'map', of: PEOPLE, whole: ['families', 'pools', 'archetypes', 'archetypeNames'] },
} };
const BASE = { name: 'base', ranges: _RANGES, odds: _ODDS, costumes: _COSTUMES, people: _CASTS, anatomy: _ANATOMY, families: _FAMILIES, expressions: _EXPRESSIONS, wardrobe: _WARDROBE }; // everything limner ships

/** The identity dressed for a shot (people.mjs has the styling keys). With no theme it is base's: every shipped cast's costumes. */
export const dress = (idn, styling, theme) => _dress(idn, styling, theme ?? BASE);

/** A theme resolved: the base theme, then each theme in `extends` in order (its own `extends` first), then the theme
 *  itself, a later layer winning key by key, and `deny` taken out of what every layer added. The result is frozen,
 *  as is everything the resolver built; a cast, a costume or a drawing it only carries is the object it was given.
 *  An unknown key or a malformed value throws, naming the theme and the key. With no argument, the base theme.
 *
 *  The resolved theme is obeyed for `people` (which casts a bound instance has), for `odds` (the chances and spreads
 *  `faceOf` and `characterFrom` draw with), for `ranges` (a range that differs from base's is obeyed by the
 *  generators and `dress`, and the editor's sliders read them) and for its five tables: `costumes` and `expressions`
 *  (`dress`), `families` (what a family a cast names means, to `faceOf` and the generators), `wardrobe` (the hats of
 *  a cast without its own) and `anatomy` (`buildOf(row, theme)`, and a cast whose `build` is a row's name);
 *  `deny`/`add` and `parts` are checked and carried. THEMES.md has the rules and says what is still to come. */
export const resolveTheme = (theme) => resolveLayers(THEME, BASE, theme);

const stateFor = (n) => { const s = {}; _seed(s, _prng(n)); return s; };

/** limner bound to a theme: `{ person, archetype, dress, portraitOps, casts, parts }`. The theme is resolved once,
 *  here (`resolveTheme`), and nothing global is switched, so two bound instances can be used on one page. With no
 *  argument it is bound to the base theme, which is what the plain exports are.
 *
 *    const { person } = limner({ name: 'myGame', people: { ratfolk: { ...a whole cast... } } });
 *    renderPortrait(person({ cast: 'ratfolk', seed: 7 })) */
export function limner(theme) {
  const T = resolveTheme(theme), casts = T.people;
  const castOf = (cast) => (typeof cast === 'string' ? casts[cast] ?? casts.editorial : cast ?? casts.editorial);
  return {
    person: ({ cast = 'editorial', seed: sd = 1, role = 'none', energy = 0.5 } = {}) => _characterFrom(castOf(cast), stateFor(sd), role, energy, T),
    archetype: ({ cast = 'editorial', seed: sd = 1, name, id = 0 } = {}) => _identityFrom(castOf(cast), stateFor(sd), name ?? castOf(cast).archetypeNames[0], id, T),
    dress: (idn, styling) => _dress(idn, styling, T), portraitOps: _portraitOps, casts, parts: _parts,
  };
}

// `characterFrom` and `identityFrom` take a caller-owned PRNG state, because a whole scene of people has to come out of
// one stream: that is what makes a crowd reproducible, and it is a contract, not an implementation detail. These two are
// for a caller with no stream of its own, and are the base theme's.
const base = limner();

/** A random person of a cast, from a seed: portrait parameters, ready to draw.
 *
 *    renderPortrait(person({ cast: 'dwarves', seed: 7 }))
 *
 *  Note the asymmetry with `archetype`, which is in the generators underneath and not introduced here: a *character* is
 *  already a drawable set of parameters, while an *identity* is a person plus the wardrobe they own, and has to be
 *  dressed for an occasion before it can be drawn. A crowd is characters; a recurring cast is identities.
 *
 *  Inside a scene, pass your own state to `characterFrom` instead, so every draw comes from one stream and the whole
 *  crowd is reproducible together. */
export const person = base.person;

/** A named archetype of a cast, from a seed: an identity, which `dress` turns into parameters.
 *
 *    renderPortrait(dress(archetype({ cast: 'elves', seed: 3, name: 'moonsinger' }), { expression: 'deadpan' }))
 *
 *  Same seeding contract as `person`. */
export const archetype = base.archetype;
