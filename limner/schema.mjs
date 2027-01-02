// The portrait editor's data (portrait.html is the DOM around it): one CONTROLS spec naming every parameter of
// portrait.mjs with the control that fits it (slider, dropdown, colour, toggle, multi-select), grouped in the order
// the face is built — base, head, features, hair, clothing, then pose and light last — plus the presets that write
// several parameters at once (a face shape, a neck type, a costume family, an expression).
// The state is small and total: `{ seed, family, ov }`. `base(seed, family)` is a random character from the seeded
// generator (constrained to one FAMILIES entry unless family is 'any'), `ov` the edits as flat dotted paths over it,
// so one edit changes one option and nothing else, and `encode`/`decode` put the whole state in the URL hash: the
// same hash is the same face every time, and every commit is a history entry, so Back steps through the edits.
import { DEFAULTS, COLORS, EYE_MODES, MOUTH_MODES, EAR_MODES, NOSE_MODES, LEG_STYLES, FACE_SHAPES, NECK_TYPES, EYE_STYLES, BROW_STYLES, NOSE_STYLES, MOUTH_STYLES, TEETH_STYLES, HAIR_STYLES, FACIAL_HAIR_STYLES, MUSTACHE_STYLES, GLASSES_STYLES, HAT_STYLES, TOP_STYLES, JACKET_STYLES, ACCESSORY_STYLES, DETAIL_STYLES, MAKEUP_STYLES, MARK_STYLES, PROP_STYLES, GRAPHIC_STYLES, LONG_HAIR, merge, parts, tagsOf, REGISTRIES } from './portrait.mjs';
import { STANCES, stanceOf } from './stances.mjs';
import { FAMILY_NAMES, characterFrom, faceOf, EXPRESSIONS, EDITORIAL_EXPRESSIONS, COSTUME_FAMILIES, WARDROBE, signatureOf, poolOf, POOL_KIND, RANGES, statedOf, obey, limitIn } from './people.mjs';
import { CASTS, COSTUMES } from './registry.mjs'; // every cast's parts register by name on import; the editor offers them only when the state's theme is on (groupsFor)
import { seed as seedState, rand, prng, clamp } from './rng.mjs';
const EXPRESSION_NAMES = EDITORIAL_EXPRESSIONS; // people.mjs's own snapshot, taken before any cast adds to the registry: a cast that pools an editorial expression beside its own no longer deletes it from this menu

const num = (path, step = 0.01, o = {}, range = RANGES[path]) => { if (!range) throw new Error(`no base range for ${path}`); return { kind: 'num', path, min: range[0], max: range[1], step, ...o }; }; // a dial's range is the base theme's (people.mjs RANGES), the one copy
const int = (path, o = {}, range) => num(path, 1, o, range);
const en = (path, options, o = {}) => ({ kind: 'enum', path, options, ...o });
const col = (path, palette, o = {}) => ({ kind: 'color', path, palette, ...o });
const multi = (path, options) => ({ kind: 'multi', path, options });
const bool = (path) => ({ kind: 'bool', path });
const preset = (path, options, apply) => ({ kind: 'preset', path, options, apply });

/** A nested object as flat dotted paths (the leaves: numbers, strings, booleans, arrays and nulls). */
export function flat(o, at = '', out = {}) {
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, at + k + '.', out);
    else out[at + k] = v;
  }
  return out;
}
/** The reverse: flat dotted paths back to a nested object. */
export function expand(ov) {
  const out = {};
  for (const [k, v] of Object.entries(ov)) {
    const seg = k.split('.');
    let o = out;
    for (const s of seg.slice(0, -1)) o = o[s] && typeof o[s] === 'object' ? o[s] : (o[s] = {});
    o[seg.at(-1)] = v;
  }
  return out;
}
export const at = (o, path) => path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), o);
/** Write one path into the overrides, dropping the entries it would contradict (a parent set to null, or children of the path). */
export function setOv(ov, path, value) {
  for (const k of Object.keys(ov)) if (k.startsWith(path + '.') || (path.startsWith(k + '.') && ov[k] === null)) delete ov[k];
  ov[path] = value;
  return ov;
}

const FAMILIES_PLUS = ['any', ...FAMILY_NAMES];
export const CAST_NAMES = ['none', ...Object.keys(CASTS).filter((n) => n !== 'editorial')]; // the themes the editor
// offers (CAST_MENUS below says what each adds). 'editorial' is not among them: it is what 'none' already means, and
// offering it put the editorial stances on the pose menu twice and took openJacket off the jacket menu.
/** The cast a theme draws its people from, else the editorial one: with a theme on, a random character is a random one
 *  of that cast, in its clothes and with its signature. A theme here IS a cast -- it used to read lib/visual.json to
 *  learn which cast a theme row named, which is a fact about a song's world and not about a face. */
/** A theme name as it is spelled now. These were keyed by theme ('thriller') before they were keyed by the cast that
 *  wears the parts ('undead'), and the hash IS the face, so the old spellings go on resolving -- at every entry, not
 *  only in `decode`: `scripts/portrait.mjs` takes a `{json}` state straight from the command line and never decodes,
 *  and before this it silently drew an editorial face instead of a zombie. */
const THEME_ALIAS = { thriller: 'undead' };
export const themeName = (t) => THEME_ALIAS[t] ?? t;
const castFor = (theme) => (on(theme) && CASTS[themeName(theme)]) || CASTS.editorial;
const pickOf = (r, a) => (a.length ? a[Math.floor(r() * a.length)] : null);
const castTags = (cast) => (cast === CASTS.editorial ? [] : themeTags(cast));
/** The layers a random one of this cast may wear: its own pack's with a theme on, else exactly what the editorial menu lists, so a pack that registers a part without tagging it never turns up on an editorial face. */
const layerPool = (kind, listed, cast) => { const tags = castTags(cast); return tags.length ? parts(kind, { any: tags }) : parts(kind).filter((n) => listed.includes(n)); };
/** What randomize draws that no generator sets. A cast's character leaves most of the panel on the portrait's own
 *  default for ever (the whole body, the lips, the lids, the light's contrast, what is worn under the clothes), so a
 *  reroll moved half the sliders and left the rest. Each entry draws inside its control's range from the state's own
 *  generator, and only where the cast does not decide it, so an elf's build and a zombie's teeth are the cast's and
 *  the rest is the seed's. Order is the draw order: deterministic, the seed is still the whole face. */
export const JITTER = {
  'mouth.smile': (r) => -0.25 + r() * 0.8, 'mouth.open': (r) => (r() < 0.22 ? 0.06 + r() * 0.36 : 0),
  'mouth.teeth': (r) => (r() < 0.3 ? pickOf(r, ['gapped', 'crooked', 'even']) : 'even'),
  'mouth.color': (r) => (r() < 0.22 ? pickOf(r, ['#8a4a46', '#a05a52', '#6e3a38', '#b07068']) : null),
  'eyes.lidWeight': (r) => (r() < 0.35 ? 0.2 + r() * 0.75 : null), 'eyes.corner': (r) => (r() < 0.3 ? 0.2 + r() * 0.75 : null),
  'eyes.look.x': (r) => (r() - 0.5) * 0.7, 'eyes.look.y': (r) => (r() - 0.5) * 0.5,
  'light.contrast': (r) => 0.85 + r() * 0.6, 'pose.bodyX': (r) => (r() - 0.5) * 12,
  'body.width': (r) => 0.82 + r() * 0.46, // the figure: a crowd of one width is a crowd of paper dolls
  'build.trunk': (r) => 0.94 + r() * 0.12, 'build.legs': (r) => 0.92 + r() * 0.16, 'build.shoulders': (r) => 0.9 + r() * 0.2, 'build.arms': (r) => 0.94 + r() * 0.12, 'build.head': (r) => 0.95 + r() * 0.1,
  'pants.style': (r) => (r() < 0.25 ? 'skirt' : 'trousers'), 'shoes.color': (r) => pickOf(r, ['#1f1d1b', '#2b2622', '#3a2f26', '#4a4038']),
  'top.accent': (r) => (r() < 0.3 ? pickOf(r, Object.values(COLORS.clothing)) : null),
  'facialHair.mustacheStyle': (r) => (r() < 0.3 ? pickOf(r, MUSTACHE_STYLES) : null),
  'top.metal': (r) => (r() < 0.06 ? 1 : 0), 'jacket.metal': (r) => (r() < 0.06 ? 1 : 0), 'hat.metal': (r) => (r() < 0.06 ? 1 : 0),
  seed: (r) => Math.floor(r() * 100), // the portrait's own seed: where the metallic sheen's folds fall
  makeup: (r, cast) => (r() < 0.16 ? [pickOf(r, layerPool('makeup', MAKEUP_STYLES, cast).filter((n) => !REGISTRIES.makeup[n]?.mask))].filter(Boolean) : []), // never a mask: a rigid shell over the face is a choice, not something a reroll hands you
  marks: (r, cast) => (r() < 0.12 ? [pickOf(r, layerPool('marks', MARK_STYLES, cast).filter((n) => n !== 'none'))].filter(Boolean) : []),
  props: (r, cast) => (r() < 0.1 ? [pickOf(r, layerPool('props', PROP_STYLES, cast).filter((n) => !['none', 'handsAtSides', 'gloves'].includes(n)))].filter(Boolean) : []),
};
/** Which parameters a cast decides for everyone in it: its build and its signature's keys (the values are a throwaway draw; only the shape is read, so this costs the character's own stream nothing). */
const pinnedBy = (cast) => { const t = {}; seedState(t, prng(1)); return merge(cast.build && cast.build !== 'default' ? { build: cast.build } : {}, signatureOf(cast, t)); };
/** The character the edits sit on: a random one from the seed, of the theme's cast, its face constrained to one structural family when asked, and everything the cast leaves at the portrait's default drawn by JITTER. */
export function base(seed = 1, family = 'any', theme = 'none') {
  const s = {}, r = () => rand(s);
  seedState(s, prng(seed));
  const cast = castFor(theme);
  const c = characterFrom(cast, s, 'none', 0.5);
  if (family !== 'any' && FAMILY_NAMES.includes(family)) {
    const { shape, ...f } = faceOf(s, family, {}, cast.irises?.length ? cast.irises : undefined); // an empty palette is the portrait's own, as characterFrom and identityFrom read it
    Object.assign(c, f);
    if (cast.base) Object.assign(c, merge(c, signatureOf(cast, s))); // the cast's signature back over the chosen skull: a zombie keeps its milky eyes and its teeth
    obey(c, statedOf(cast)); // and inside the cast's limits again, as characterFrom left it
    if (shape === FACE_SHAPES.longOval && LONG_HAIR.includes(c.hair.style)) c.hair = { style: 'sidePart' }; // long hair never on a long oval head
  }
  const theirs = pinnedBy(cast), drawn = {};
  for (const [path, draw] of Object.entries(JITTER)) if (at(theirs, path) === undefined) drawn[path] = draw(r, cast);
  delete c.cheeks; delete c.frame; // the faces world's own keys, not the portrait's
  return merge(c, expand(drawn));
}
/** The portrait options a state draws: the defaults, the seed's character of its theme's cast, then the edits. */
export const params = (st) => merge(merge(DEFAULTS, base(st.seed, st.family, st.theme)), expand(st.ov ?? {}));

/** A blank state. A function, not a constant: its `ov` is written in place, so a shared one would alias every reset. */
export const blank = () => ({ seed: 1, family: 'any', theme: 'none', ov: { background: '#c8102e' } }); // red behind the sitter by default: an edge against the page's beige is invisible
export const encode = (st) => btoa(JSON.stringify(st)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function decode(hash) {
  try {
    const st = JSON.parse(atob(String(hash).replace(/^#/, '').replace(/-/g, '+').replace(/_/g, '/')));
    if (st.theme) st.theme = themeName(st.theme); // normalised here too, so a decoded state reads back as what it is
    return { ...blank(), ...st, ov: { ...(st.ov ?? {}) } };
  } catch { return blank(); }
}

const shapePreset = (v) => ({ 'face.width': FACE_SHAPES[v].width, 'face.height': FACE_SHAPES[v].height, 'face.jaw': FACE_SHAPES[v].jaw, 'face.chin': FACE_SHAPES[v].chin, 'face.corner': FACE_SHAPES[v].corner ?? 32 });
const neckPreset = (v) => ({ 'neck.width': NECK_TYPES[v].width, 'neck.height': NECK_TYPES[v].height });
const costumePreset = (v) => flat(COSTUMES[v](0));
// The poses are limner's single-figure stances (STANCES), and with a theme on, its cast's pack as well (themeEntry
// adds those names to this menu). A pose is the whole stance — the head's tilt and lean, the turn, the dropped
// shoulder and the hands it puts up — so it writes the pose keys and the props together, and nothing else.
//
// A dance's own poses are not offered here and never meant anything on this page: they are blocking, where several
// figures stand relative to each other, and this editor draws one face. It used to list them and quietly draw a line's
// first figure.
export const POSE_NAMES = Object.keys(STANCES.editorial);
/** Which stance pack a name came from, so a themed pose resolves without the caller naming its theme. */
const STANCE_PACK_OF = Object.fromEntries(Object.entries(STANCES).flatMap(([pack, set]) => Object.keys(set).map((n) => [n, pack])));
export const posePreset = (v) => {
  const l = { headX: 0, headY: 0, tilt: 0, bodyTilt: 0, turn: 0, shoulder: 0, props: [], ...(stanceOf(v, STANCE_PACK_OF[v]) ?? {}) };
  return { 'pose.headX': l.headX, 'pose.headY': l.headY, 'pose.headTilt': l.tilt, 'pose.bodyTilt': l.bodyTilt, 'pose.turn': l.turn, 'pose.shoulder': l.shoulder, props: l.props };
};
const exprPreset = (v) => { const e = EXPRESSIONS[v]; return { 'mouth.smile': e.mouth.smile, 'mouth.open': e.mouth.open ?? 0, 'mouth.skew': e.mouth.skew ?? 0, 'mouth.press': e.mouth.press ?? 0, 'eyes.openness': e.eyes.openness ?? 1, 'eyes.browLift': e.eyes.browLift ?? 0, 'eyes.browSkew': e.eyes.browSkew ?? 0, 'eyes.browInner': e.eyes.browInner ?? 0, 'eyes.squint': e.eyes.squint ?? 0 }; }; // an expression is the face's movement, never its mouth style

/** Every parameter, grouped in build order: what the face is, then the head it is on (hair and beard included), its features, what it wears (glasses among the clothes), and how it stands. */
export const GROUPS = [
  { name: 'base', items: [
    en('$family', FAMILIES_PLUS, { state: 'family' }),
    int('$seed', { state: 'seed' }, [0, 999999]),
    en('$theme', CAST_NAMES, { state: 'theme' }), // a theme widens the menus below with its own parts and adds its presets (groupsFor); none is the editorial editor
  ] },
  { name: 'head', items: [
    preset('shape', Object.keys(FACE_SHAPES), shapePreset),
    int('face.width'), int('face.height'), num('face.jaw'), num('face.chin'), int('face.corner'),
    num('face.skew', 0.02), num('face.fullness', 0.02),
    num('face.asym.cheek', 0.05), num('face.asym.jaw', 0.05), num('face.asym.temple', 0.05), num('face.asym.chin', 0.05),
    num('ears.size', 0.02), num('ears.pointed', 0.02), en('ears.mode', EAR_MODES),
    preset('neck', Object.keys(NECK_TYPES), neckPreset), int('neck.width'), int('neck.height'),
    num('body.width'), col('skin', 'skin'),
    col('hairColor', 'hair'), en('hair.style', HAIR_STYLES), num('hair.hairline', 0.02), num('hair.recession', 0.02),
    en('facialHair.style', FACIAL_HAIR_STYLES), col('facialHair.color', 'hair', { nullable: true }), num('facialHair.density', 0.02, { nullable: true }), num('facialHair.cheekLine', 0.02, { nullable: true }), num('facialHair.mustache', 1, { nullable: true }), en('facialHair.mustacheStyle', MUSTACHE_STYLES, { nullable: true }),
  ] },
  { name: 'features', items: [
    preset('expression', EXPRESSION_NAMES, exprPreset),
    en('eyes.style', EYE_STYLES), en('eyes.mode', EYE_MODES), en('eyes.browStyle', BROW_STYLES), col('eyes.browColor', null, { nullable: true }),
    int('eyes.y'), num('eyes.spacing', 0.5), num('eyes.openness', 0.02), num('eyes.asym', 0.02), num('eyes.dy', 0.1),
    num('eyes.depth', 0.02), num('eyes.sclera', 0.02, { nullable: true }), num('eyes.lidWeight', 0.02, { nullable: true }), num('eyes.corner', 0.02, { nullable: true }), num('eyes.bags', 0.02), num('eyes.squint', 0.02),
    col('eyes.iris', 'eyes'), col('eyes.pupil'),
    num('eyes.browLift', 0.1), num('eyes.browSkew', 0.02), num('eyes.browInner', 0.1), num('eyes.size', 0.02), col('eyes.white', null, { nullable: true }), num('eyes.slit', 0.02), num('eyes.tilt', 0.02),
    num('eyes.look.x', 0.02), num('eyes.look.y', 0.02),
    en('nose.style', NOSE_STYLES), en('nose.mode', NOSE_MODES), num('nose.length', 0.5), num('nose.width', 0.5), int('nose.muzzle'), // a muzzle is either the face's nose or it is not: `nose` in portrait.mjs swaps the whole drawing at any value over 0, so the in-between was a face with no nose on it. Still a number, so a cast's `limits` narrow it
    en('mouth.style', MOUTH_STYLES), en('mouth.mode', MOUTH_MODES), en('mouth.teeth', TEETH_STYLES), int('mouth.y'), num('mouth.width', 0.5), num('mouth.smile', 0.02), num('mouth.fullness', 0.02), num('mouth.open', 0.02), num('mouth.skew', 0.02), num('mouth.press', 0.02), col('mouth.color', null, { nullable: true }),
    num('blush', 0.02),
    multi('details', DETAIL_STYLES), multi('makeup', MAKEUP_STYLES), multi('marks', MARK_STYLES),
  ] },
  { name: 'clothing', items: [
    preset('costume', COSTUME_FAMILIES, costumePreset),
    en('top.style', TOP_STYLES), col('top.color', 'clothing'), col('top.accent', 'clothing', { nullable: true }), en('top.graphic', ['none', ...GRAPHIC_STYLES], { nullable: true }), col('top.graphicColor', null, { nullable: true }), num('top.graphicScale', 0.05), int('top.graphicY'), bool('top.metal'),
    en('jacket.style', JACKET_STYLES), col('jacket.color', 'clothing'), bool('jacket.metal'),
    en('pants.style', LEG_STYLES), col('pants.color', 'clothing'), col('shoes.color'),
    en('hat.style', HAT_STYLES), col('hat.color', 'clothing'), col('hat.accent', 'clothing'), bool('hat.metal'),
    en('glasses.style', ['none', ...GLASSES_STYLES], { nullable: true, clears: 'glasses' }), col('glasses.color'),
    multi('accessories', ACCESSORY_STYLES), multi('props', PROP_STYLES),
  ] },
  { name: 'build', items: [ // the body's proportions, 1 the figure as drawn: a cast's build (a dwarf is a different skeleton, not a scaled pose)
    num('build.trunk', 0.01), num('build.legs', 0.01), num('build.shoulders', 0.01), num('build.arms', 0.01), num('build.hands', 0.01), num('build.feet', 0.01), num('build.head', 0.01),
  ] },
  { name: 'pose & light', items: [
    preset('pose', POSE_NAMES, posePreset),
    num('pose.headX', 0.5), num('pose.headY', 0.5), num('pose.headTilt', 0.01),
    num('pose.bodyX', 0.5), num('pose.bodyTilt', 0.005),
    num('pose.turn', 0.02), num('pose.shoulder', 0.02), en('pose.gaze', ['none', 'camera'], { nullable: true }),
    en('light.side', [-1, 1], { labels: ['left', 'right'] }), num('light.amount', 0.02), num('light.contrast', 0.05), num('figure.opacity', 0.02), num('figure.saturation', 0.02),
    int('seed'), col('background'), // the portrait's own seed: where the metallic sheen's folds fall
  ] },
];
export const CONTROLS = GROUPS.flatMap((g) => g.items);

// Themes in the editor: a theme is a set of extra options on the menus that already exist (by control path) plus a
// preset that writes one of its characters over the base. GROUPS and CONTROLS stay the editorial editor, so a test or
// a page that reads them sees no theme; groupsFor(state) is what a page builds its panel from.
const on = (x) => x && x !== 'none';
/** One of a cast's archetypes as edits over the base: the cast's signature (its ears, a dead eye), its pins (skin, eyes,
 *  teeth, face, neck, body, stance), its hair, beard, home makeup and marks, the cast's build and contrast, and its home
 *  costume. The build and the ears are always written, the cast's own or the portrait's defaults, so picking a person of
 *  one cast sets back what a person of the last one left on the face; a signature that is a rule is drawn once per
 *  archetype, so the preset is the same person every time and reads back as itself. Every number it writes is held to
 *  the cast's numeric limits, as the generators' are. */
const castPreset = (cast, name) => {
  const a = cast.archetypes[name], { props = [], accessories = [], ...garments } = COSTUMES[a.costume](0);
  const s = {}; seedState(s, prng(1 + cast.archetypeNames.indexOf(name)));
  const sig = signatureOf(cast, s);
  const p = { ...sig, ...a.set, hairColor: COLORS.hair[a.hairColors?.[0]] ?? '#30231e', hair: { style: a.hair }, facialHair: { style: a.beard ?? 'none' }, makeup: [a.makeup ?? 'none'].flat().filter(on), marks: [a.marks ?? 'none'].flat().filter(on), props, accessories, glasses: a.glasses ? { style: a.glasses, color: '#1d1b1a' } : null, blush: 0, light: { contrast: cast.contrast }, mouth: { ...(sig.mouth ?? {}), ...(a.set?.mouth ?? {}), smile: -0.05 }, hat: a.hat ?? { style: 'none' }, jacket: { style: 'none' },
    ears: { pointed: a.set?.ears?.pointed ?? sig.ears?.pointed ?? DEFAULTS.ears.pointed }, build: cast.build && cast.build !== 'default' ? cast.build : DEFAULTS.build, ...garments };
  return flat(obey(p, statedOf(cast)?.filter(([path]) => at(p, path) !== undefined))); // only the dials it writes: obey would also fill in one it leaves to the base (a dragonborn's ears.size)
}; // the base's own hat, glasses, smile and blush go, as identityFrom and dress leave them: the costume says what is worn, the cast's contrast lights it
// the menu each kind of part lands on (the pools' keys as kinds are people.mjs's POOL_KIND)
const MENU = { top: 'top.style', jacket: 'jacket.style', hat: 'hat.style', hair: 'hair.style', facialHair: 'facialHair.style', glasses: 'glasses.style', teeth: 'mouth.teeth', makeup: 'makeup', marks: 'marks', props: 'props' };
/** A theme's tags: `only:<cast>` and every tag (but `everyday`) on a part in the cast's pools, which is how its packs' shared parts (`era:80s`) reach the menus without a hand-written list. */
const themeTags = (cast) => [...new Set([`only:${cast.name}`, ...Object.keys(cast.pools ?? {}).flatMap((k) => (poolOf(cast, k) ?? []).flatMap((n) => [...tagsOf(POOL_KIND[k], n)]))])].filter((t) => t !== 'everyday');
const editorial = Object.fromEntries(CONTROLS.filter((c) => c.options).map((c) => [c.path, new Set(c.options)]));
/** What a theme takes away. Adding options was never enough: with every editorial part still on the menu and every
 *  slider still at its full range, a theme was a suggestion rather than a kind of person, and the editor would hand a
 *  dragonborn a bob and straight human legs. A cast already says what its people may be — its `pools` are the menus,
 *  its `wardrobe` the hats, its `costumes` and `expressions` the presets — and `cast.limits` (an optional map of
 *  control path to [min, max] for a number or a list of names for a menu) says the rest, the few dials that are the
 *  race rather than the wardrobe: an ear's point, a muzzle, the legs' length. Every garment a costume of the cast puts
 *  on is allowed too, so a preset can never write a value its own menu refuses. Menus only: the generators obey the
 *  numeric limits, and groupsFor narrows the sliders by them. */
function limitsOf(cast) {
  const l = {}, pool = (k) => poolOf(cast, k) ?? [], worn = { top: [], jacket: [], hat: [], pants: [] };
  for (const c of cast.costumes ?? []) { const g = COSTUMES[c]?.(0) ?? {}; for (const k of Object.keys(worn)) if (g[k]?.style) worn[k].push(g[k].style); }
  const put = (path, names, none) => { const v = [...new Set([...(none ? ['none'] : []), ...names])].filter(Boolean); if (v.length) l[path] = { options: v }; };
  put('top.style', [...pool('tops'), ...worn.top]);
  put('jacket.style', [...pool('jackets'), ...worn.jacket], true);
  put('hat.style', [...new Set(Object.values(cast.wardrobe ?? WARDROBE).flat()), ...worn.hat], true);
  put('hair.style', pool('hair')); put('facialHair.style', pool('beards'), true); put('glasses.style', pool('glasses'), true);
  if (worn.pants.length) put('pants.style', worn.pants);
  if (cast.costumes?.length) l.costume = { options: [...cast.costumes] };
  if (cast.expressions?.length) l.expression = { options: [...new Set(cast.expressions)] };
  for (const [path, v] of Object.entries(cast.limits ?? {})) if (Array.isArray(v) && typeof v[0] === 'string') l[path] = { options: [...v] };
  return l;
}
/** What a theme adds to the editor: every part its tags reach that the editorial menus lack, by control path, its dance's poses, plus the cast's costumes and expressions, one preset of its archetypes named by the cast, and the limits above. */
function themeEntry(cast) {
  const tags = themeTags(cast), extras = {};
  const poses = Object.keys(STANCES[cast.name] ?? {}); if (poses.length) extras.pose = poses; // the cast's own stances, keyed by its name; a dance's poses are blocking, which belongs to a world and not to a one-face editor
  for (const [kind, path] of Object.entries(MENU)) { const add = parts(kind, { any: tags }).filter((n) => !editorial[path]?.has(n)); if (add.length) extras[path] = add; }
  const costumes = (cast.costumes ?? []).filter((c) => !editorial.costume.has(c)), expressions = [...new Set(cast.expressions ?? [])].filter((e) => !editorial.expression.has(e));
  if (costumes.length) extras.costume = costumes; if (expressions.length) extras.expression = expressions;
  return { extras, limits: limitsOf(cast), presets: cast.archetypeNames?.length ? [preset(cast.name, cast.archetypeNames, (n) => castPreset(cast, n))] : [] };
}
// One entry per cast. These were keyed by theme name while the editor still read a bound theme; it does not any more --
// the only thing it wanted from one was the name of a stance pack, and a pack belongs to the cast that wears it. So the
// key is the cast, which is also what the control writes, and `decode` keeps the old spellings opening (THEME_ALIAS).
export const CAST_MENUS = Object.fromEntries(Object.keys(CASTS).map((name) => [name, themeEntry(CASTS[name])]));
/** One control under a theme: the theme's own options added to its menu, then the theme's limits taken off it — the
 *  menu narrowed to what this cast may wear (a slider's range is groupsFor's). A limit that would
 *  empty a menu is ignored, since a control with nothing in it is worse than one that offers too much. */
function themed(c, t) {
  let out = t.extras[c.path] ? { ...c, options: [...c.options, ...t.extras[c.path]] } : c;
  const lim = t.limits?.[c.path]; if (!lim) return out; // a theme entry may carry no limits at all
  if (lim.options && out.options) { const keep = out.options.filter((o) => lim.options.includes(o)); if (keep.length) out = { ...out, options: keep }; }
  return out;
}
/** The groups a page builds its panel from: GROUPS, and with a theme on, its options added, its limits applied and
 *  its presets after the base group's. A slider's range is the one the generators hold that cast to, the first of: the
 *  range the cast that is on states itself (its own `ranges`, whatever the value), its numeric `limits` inside the
 *  range for everybody (ignored when the two do not overlap), the range for everybody. That cast is the resolved
 *  `theme`'s (`theme.people[<the state's theme>]`, the editorial people under 'none'), the shipped one with no theme. */
export function groupsFor(st, theme) {
  const name = themeName(st?.theme), t = CAST_MENUS[name]; if (!t && !theme) return GROUPS;
  const cast = (theme?.people ?? CASTS)[on(name) ? name : 'editorial'];
  const one = (c) => {
    if (c.kind !== 'num') return t ? themed(c, t) : c;
    const all = theme?.ranges[c.path] ?? [c.min, c.max], [min, max] = cast?.ranges?.[c.path] ?? limitIn(cast?.limits?.[c.path], all) ?? all;
    return { ...c, min, max };
  };
  return GROUPS.map((g, i) => ({ ...g, items: [...g.items.map(one), ...(i === 0 ? t?.presets ?? [] : [])] }));
}
export const controlsFor = (st, theme) => groupsFor(st, theme).flatMap((g) => g.items);

/** The label a control shows: its path in words. */
export const labelOf = (c) => (c.kind === 'preset' ? c.path : c.path.replace(/^\$/, '').split('.').join(' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase());
/** Which preset option (if any) the current portrait matches. */
export const presetMatch = (c, p) => c.options.find((v) => Object.entries(c.apply(v)).every(([k, x]) => JSON.stringify(at(p, k)) === JSON.stringify(x))) ?? '';

const styles = (p) => `${p.face.width}x${p.face.height} jaw ${p.face.jaw.toFixed(2)} chin ${p.face.chin} corner ${p.face.corner ?? 32} · neck ${p.neck.width}x${p.neck.height} · body ${p.body.width}`;
/** A bug report: what to paste back when a face looks wrong. The link reproduces it exactly. */
export function report(st, note, url) {
  const p = params(st);
  return [
    `portrait issue: ${note || '(say what looks wrong)'}`,
    `link: ${url}`,
    `seed ${st.seed} · family ${st.family}${on(st.theme) ? ` · theme ${st.theme}` : ''}`,
    `head: ${styles(p)}`,
    `features: eyes ${p.eyes.style}/${p.eyes.browStyle} spacing ${p.eyes.spacing.toFixed(1)} · nose ${p.nose.style} ${p.nose.length.toFixed(1)}x${p.nose.width.toFixed(1)} · mouth ${p.mouth.style} w${p.mouth.width.toFixed(1)}`,
    `hair: ${p.hair.style} (${p.hairColor}) hairline ${p.hair.hairline ?? 0}/${p.hair.recession ?? 0} · beard ${p.facialHair.style} (${p.facialHair.color ?? 'hair'}) density ${p.facialHair.density ?? 'style'} cheek ${p.facialHair.cheekLine ?? 'style'} stache ${p.facialHair.mustache ?? 'style'} · glasses ${p.glasses?.style ?? 'none'} · hat ${p.hat.style} (${p.hat.color})`,
    `worn: top ${p.top.style} (${p.top.color})${p.top.graphic ? ' graphic ' + p.top.graphic : ''} · jacket ${p.jacket.style} (${p.jacket.color}) · accessories [${p.accessories}] · props [${p.props}] · makeup [${p.makeup}] · marks [${p.marks}] · details [${p.details}]`,
    `pose: ${Object.entries(p.pose).map(([k, v]) => `${k} ${v}`).join(' ')} · light side ${p.light.side} amount ${p.light.amount} contrast ${p.light.contrast}`,
    `edits: ${Object.entries(st.ov ?? {}).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(', ') || '(none)'}`,
    `params: ${JSON.stringify(p)}`,
  ].join('\n');
}

// --- idle animation (the animate toggle): the sitter waiting, on top of whatever the controls say ---
const wave = (t, period, phase) => Math.sin((t / period + phase) * Math.PI * 2);
const fract = (n) => { const x = Math.sin(n * 127.1) * 43758.5; return x - Math.floor(x); }; // a deterministic 0..1 per saccade/blink index
const SACCADE = 2.4, BLINK = 4.3; // seconds between a look somewhere else, and between blinks (both jittered)
/** The portrait's params with the pose, the gaze, the lids and the expression drifting as if the sitter were bored at
 *  time `t` seconds: two slow moods (one for the mouth, one for the brows) carry the face through mild boredom,
 *  a flicker of interest and a wry half-smile, on top of whatever the controls say.
 *  Pure and deterministic: the same t gives the same face, and nothing is written back to the state. */
export function idle(p, t) {
  const k = Math.floor(t / SACCADE), e = Math.min(1, (t - k * SACCADE) / 0.12); // the flick itself is fast, the hold long
  const gaze = (i) => (fract(k * 2 + i) - 0.5) * 1.3, was = (i) => (fract((k - 1) * 2 + i) - 0.5) * 1.3;
  const b = Math.floor(t / BLINK), bt = t - (b * BLINK + fract(b) * 3); // one blink per window, somewhere in it
  const lid = bt >= 0 && bt < 0.16 ? Math.abs(Math.cos(bt / 0.16 * Math.PI)) : 1;
  const mood = wave(t, 37, 0.15), brow = wave(t, 26, 0.55); // the two slow swings the expression rides on
  const sigh = Math.max(0, wave(t, 13.7, 0.8)) ** 3; // now and then the lips part
  return merge(p, {
    pose: {
      // the stance drifts, not just the head: on the whole figure a 0.1 shoulder was invisible, so the slow swings are
      // wide enough to read as the sitter shifting their weight and changing pose, over half a minute
      headX: p.pose.headX + 10 * wave(t, 11, 0.1), headY: p.pose.headY + 5 * wave(t, 17, 0.4), headTilt: p.pose.headTilt + 0.09 * wave(t, 13, 0.7),
      bodyX: p.pose.bodyX + 7 * wave(t, 23, 0.2), bodyTilt: clamp(p.pose.bodyTilt + 0.05 * wave(t, 19, 0.9), -0.15, 0.15),
      turn: clamp(p.pose.turn + 0.45 * wave(t, 29, 0.3) + 0.1 * wave(t, 8.5, 0), -1, 1), shoulder: clamp(p.pose.shoulder + 0.5 * wave(t, 31, 0.6), -1, 1),
    },
    eyes: {
      openness: clamp((p.eyes.openness + 0.1 * Math.max(0, brow)) * lid, 0, 1.6), // interest opens them a little, and the blink still shuts them all the way
      look: { x: clamp(was(0) + (gaze(0) - was(0)) * e, -1, 1), y: clamp((was(1) + (gaze(1) - was(1)) * e) * 0.6, -1, 1) },
      browLift: clamp(p.eyes.browLift + 2 * brow, -6, 12), browSkew: clamp(p.eyes.browSkew + 0.14 * wave(t, 21, 0.25), -0.6, 0.6), // one brow up: the wry half of the expression
    },
    mouth: {
      smile: clamp(p.mouth.smile + 0.22 * mood + 0.06 * wave(t, 7.3, 0.5), -1, 1),
      open: clamp(p.mouth.open + 0.12 * sigh, 0, 1),
      fullness: clamp(p.mouth.fullness + 0.06 * wave(t, 18, 0.35), 0, 1),
    },
  });
}
