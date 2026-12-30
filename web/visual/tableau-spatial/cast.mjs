// The tableau's twenty-four people as sculptures. Who they are is limner's (identityOf) and what they wear in a shot is
// dress()'s; this file only reads those numbers into limner-spatial's settings, so the two tableaux cast the same people
// in the same clothes. A garment is sculpted once for each of five builds and coloured by whoever wears it.
import { dress } from '../limner.mjs';
import { PAINTS, MORE, params, stateOf } from '../limner-spatial.mjs';
import { clamp, lerp } from '../kit.mjs';

const at = (a, b, x) => clamp((x - a) / (b - a)), rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), hexOf = (c) => '#' + c.map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join(''), mix = (a, b, t) => hexOf(rgb(a).map((v, i) => lerp(v, rgb(b)[i], t)));

/** Five bodies between them wear everything: a cast of twenty-four with a body each would be twenty-four suits to cut. */
export const BUILDS = {
  thin: { legs: 1.12, trunk: 0.98, arms: 1.06, head: 0.88, hands: 0.94, feet: 0.84, neckR: 5.4, shoulders: 17.5, chest: 16, waist: 12.5, hips: 15.5, belly: 9.5, chestDepth: 11.5, hipDepth: 12.5, stride: 8, thigh: 7.4, shin: 5.3, armR: 3.9, headForward: 3 },
  lean: { legs: 1.08, trunk: 1, arms: 1.05, head: 0.92, hands: 1.04, feet: 0.93, neckR: 6.6, shoulders: 21, chest: 20, waist: 16.5, hips: 18, belly: 11.5, chestDepth: 13.2, hipDepth: 14.5, stride: 9, thigh: 8.4, shin: 6.1, armR: 4.8, headForward: 3.5 },
  broad: { legs: 1.04, trunk: 1.02, arms: 1.04, head: 0.95, hands: 1.12, feet: 1, neckR: 8.4, shoulders: 24.5, chest: 24.5, waist: 22, hips: 22, belly: 15.5, chestDepth: 15.2, hipDepth: 17, stride: 10.3, thigh: 9.4, shin: 7, armR: 5.7, headForward: 4 },
  heavy: { legs: 1, trunk: 1.02, arms: 1.02, head: 0.98, hands: 1.2, feet: 1.04, neckR: 10.2, shoulders: 27, chest: 28, waist: 29, hips: 27.5, belly: 22, chestDepth: 17.5, hipDepth: 21, stride: 11.5, thigh: 10.8, shin: 8, armR: 6.6, headForward: 5 },
  her: { legs: 1.1, trunk: 0.97, arms: 1.03, head: 0.9, hands: 0.92, feet: 0.84, neckR: 5.2, shoulders: 18, chest: 17, waist: 13, hips: 18.5, belly: 9.8, chestDepth: 12, hipDepth: 14.5, stride: 8, thigh: 8.2, shin: 5.4, armR: 3.9, headForward: 3, bust: 4 },
};
export const buildOf = ({ name, base: { body: { width } } }) => (LASHES.has(name) ? 'her' : width < 0.91 ? 'thin' : width < 1.12 ? 'lean' : width < 1.38 ? 'broad' : 'heavy');

const HAIR = { bald: ['none'], buzz: ['buzz'], crewCut: ['crop', { volume: 0.45 }], shortTextured: ['crop', { volume: 1 }], pixie: ['crop', { volume: 1.25 }], receding: ['receding'], middlePart: ['part', { part: 0 }], sidePart: ['part', { part: 6 }], sweptBack: ['swept'], highBun: ['bun'], ponytailLow: ['ponytail'], bluntBob: ['bob'], curlyMedium: ['curly'], afroMedium: ['afro'], wavyMedium: ['long', { wave: 1, length: 2 }], longStraight: ['long', { length: 16 }], boxBraids: ['braids'], locsShort: ['locs'] };
const BROWS = { thickStraight: [1, 0], straight: [0.7, 0], tapered: [0.72, 0.3], angled: [0.75, 0.8], thin: [0.42, 0.4], softArch: [0.52, 0.8], highArch: [0.45, 1.4] };
const NOSE = { broad: { tip: 1.1 }, roundedTip: { tip: 1.25 }, long: { hook: 0.35, tip: 0.85 }, aquiline: { hook: 1, tip: 0.8 }, narrow: { hook: 0.2, tip: 0.65 }, upturned: { out: 0.95, tip: 0.8 }, short: { out: 0.85, tip: 0.75 }, straight: { tip: 0.85 } };
const SLANT = { upturned: 0.16, almond: 0.06, monolid: 0.05, downturned: -0.18, hooded: -0.14, narrow: 0.02, round: 0 }, GLASSES = { round: 'round', aviator: 'aviator', rectangularBold: 'rect' };
const LASHES = new Set(['turtleneck', 'ponytailSevere', 'sportPop', 'bluntBob', 'glamAccessorized', 'platinumLong']);

/** The two who sing a song that plays their voices (lib/sung.json): as limner-spatial's Described page has them, answers untouched, in clothes made for them (WARDROBE) whatever a shot is styled as (`tint` null: every part in the colour it was made in). Only what their faces and heads do at rest is taken from their pose; the rest of it is the shot's. */
export const SINGERS = Object.fromEntries(['yolandi', 'ninja'].map((name, i) => { const { person, pose: { open, slant, browTilt }, paint, marks } = params(stateOf(MORE[i])); return [name, { person: { ...person, stance: { open, slant, browTilt } }, paint, marks }]; }));

/** What a singer changes into between shots, by name: `outfit` over their own, `worn` jewellery, `shine` the parts that are metal (tinted so when they are drawn, for the garments that have no setting for it), `gloves` and `paint`. `own` is what they are described in: Ninja never leaves it, Yolandi is never in it, she is always in a stage costume. Each is a body cut for them alone, on the soles of their own shoes, because the head is cut once and has to sit on all of them. */
const INK = '#101014', GOLD = '#e0a92a', CHROME = '#d3dae6';
export const WARDROBE = {
  ninja: { own: {} },
  yolandi: {
    chrome: { outfit: { style: 'gown', color: CHROME, trim: INK, legs: INK, puff: 1, collar: 'high', flare: 1, boots: CHROME, soles: '#8fe8ff' }, shine: /^(gown|neckline|boot)/, gloves: INK, paint: PAINTS.bars },
    hotpuff: { outfit: { style: 'puffer', color: '#ff2f92', metal: true, under: INK, trim: INK, legs: CHROME, length: 0.8, loose: 1.4, collar: 'high', front: 'zip', wide: 1.2, boots: '#ff2f92', soles: '#ffffff' }, shine: /^(trousers|boot)/, paint: PAINTS.liner },
    midas: { outfit: { style: 'overcoat', color: GOLD, under: INK, trim: INK, legs: GOLD, length: 1, lapel: 1.6, puff: 1, flare: 1, front: 'open', boots: GOLD, soles: INK }, worn: { necklace: 3, rings: 8, watch: true }, shine: /^(coat|trousers|boot)/, paint: PAINTS.gold },
    latex: { outfit: { style: 'jacket', color: '#1b1b24', metal: true, under: '#d6001c', trim: '#d6001c', legs: '#d6001c', puff: 1, collar: 'high', front: 'zip', bottom: 'skirt', wide: 1.2, leg: 0.8, belt: '#d6001c', socks: INK, sock: 1.1, boots: '#1b1b24', soles: '#d6001c' }, shine: /^(skirt|boot|socks)/, gloves: '#d6001c', paint: PAINTS.liner },
    acid: { outfit: { style: 'suit', color: '#c6ff1a', metal: true, under: INK, trim: INK, legs: '#c6ff1a', roll: true, lapel: 1.6, puff: 1, loose: 0.6, wide: 1.6, pattern: 'graphic', patternOn: 'legs', patternColor: INK, patternSize: 2, boots: INK, soles: '#c6ff1a' }, worn: { necklace: 1, pendant: 'disc' }, shine: /^(trousers|boot)/, gloves: INK, paint: PAINTS.half },
    galaxy: { outfit: { style: 'overcoat', color: '#3a22a8', under: CHROME, trim: CHROME, legs: CHROME, length: 1, lapel: 1.6, puff: 1, flare: 1, collar: 'high', front: 'open', pattern: 'sparkle', patternColor: '#7df3ff', patternSize: 1.6, boots: CHROME, soles: '#7df3ff' }, shine: /^(coat|under|trousers|boot|neckline)/, gloves: CHROME, paint: PAINTS.bars },
    leopard: { outfit: { style: 'overcoat', color: '#e2a24a', under: INK, trim: '#2a1508', legs: GOLD, length: 0.7, loose: 1.5, lapel: 1.6, collar: 'high', front: 'open', pattern: 'dots', patternColor: '#2a1508', patternSize: 0.8, boots: GOLD, soles: INK }, worn: { necklace: 4, rings: 8 }, shine: /^(trousers|boot|under)/, paint: PAINTS.gold },
    sequin: { outfit: { style: 'suit', color: '#7a1fd0', under: INK, trim: '#ffd24a', legs: '#ff4fd0', lapel: 1.6, puff: 1, wide: 1.4, neck: 'bow', neckColor: '#ffd24a', pattern: 'sparkle', patternColor: '#ff9df2', patternSize: 1.6, boots: '#ffd24a', soles: INK }, worn: { rings: 8 }, shine: /^(main|trousers|boot|bowtie)/, paint: PAINTS.liner },
    ice: { outfit: { style: 'sweater', color: '#a8e6ff', metal: true, under: '#ffffff', trim: '#ffffff', legs: CHROME, collar: 'high', puff: 1, bottom: 'skirt', wide: 1.6, leg: 0.55, cuff: 'frill', tuck: true, belt: '#ffffff', socks: '#a8e6ff', sock: 0.95, pattern: 'sparkle', patternOn: 'legs', patternColor: '#58c8ff', boots: '#ffffff', soles: '#a8e6ff' }, worn: { necklace: 2, color: '#eef4ff' }, shine: /^(skirt|boot|socks|belt)/, gloves: CHROME, paint: PAINTS.liner | PAINTS.contour },
    emperor: { outfit: { style: 'overcoat', color: '#a3071f', under: '#f5e6c0', trim: '#f0b429', vest: GOLD, legs: GOLD, length: 1, lapel: 1.4, puff: 0.9, flare: 1, front: 'double', cuff: 'frill', neck: 'cravat', neckColor: '#ffffff', pattern: 'dots', patternColor: '#f0b429', boots: GOLD, soles: INK }, worn: { rings: 8 }, shine: /^(coat|vest|trousers|boot|buttons)/, paint: PAINTS.gold },
  },
};
/** A singer dressed in one of them. */
export const singerIn = (name, wears) => { const { person } = SINGERS[name], { shoe, sole, heel } = person.outfit, w = WARDROBE[name][wears]; return !w?.outfit ? person : { ...person, outfit: { shoe, sole, heel, ...w.outfit }, worn: { ...person.worn, ...w.worn } }; };
/** The same parts with what the costume makes of metal, and with its gloves on. */
const gilded = ({ shine, gloves }) => !shine ? null : (parts) => parts.map((q) => (gloves && /^hand/.test(q.name) ? { ...q, tint: [...rgb(gloves), 1] } : shine.test(q.name) && q.tint ? { ...q, tint: [q.tint[0], q.tint[1], q.tint[2], 1] } : q));

/** One of the twenty-four (limner's identity) as limner-spatial's settings: the head is theirs, the body one of the five. */
export function personOfIdentity(idn) {
  if (SINGERS[idn.name]) return SINGERS[idn.name].person;
  const b = idn.base, f = b.face, W = at(138, 192, f.width), H = at(176, 236, f.height), build = buildOf(idn), dark = 1 - rgb(b.skin).reduce((a, v) => a + v, 0) / 3, boxy = f.width > 176, [style, more] = HAIR[b.hair.style] ?? ['crop'], hair = b.hairColor, fh = b.facialHair.style, [thick, arch] = BROWS[b.eyes.browStyle] ?? [0.7, 0], n = NOSE[b.nose.style] ?? {}, full = clamp(b.mouth.fullness), width = lerp(0.84, 1.04, W), lash = LASHES.has(idn.name) ? 1 : 0;
  return {
    body: lash ? 'feminine' : 'masculine', seed: idn.id * 7 + 3, skin: b.skin, blush: mix(b.skin, '#b5342c', 0.45 - 0.2 * dark), lips: mix(b.skin, lash ? '#a01c34' : '#7a3034', lash ? 0.7 : 0.42),
    build: { ...BUILDS[build], neck: lerp(12, 21, at(44, 104, b.neck.height)) },
    head: { width, height: lerp(0.94, 1.09, H), jaw: width * lerp(0.93, 1.05, at(0.62, 0.96, f.jaw)), jawLength: lerp(0.94, 1.08, H), boxy, chin: boxy ? 1.05 : lerp(0.92, 1.08, W) * (lash ? 0.9 : 1), ridge: lerp(0.35, 1.2, at(0, 1, (b.eyes.depth ?? 0) * 0.6 + W * 0.4)) * (lash ? 0.5 : 1), cheek: lerp(0.45, 0.66, W), lines: b.details.includes('foreheadLines') ? 2 : 0 },
    eyes: { spacing: lerp(0.86, 1, at(40, 54, b.eyes.spacing)), size: lerp(1.02, 1.18, at(0.75, 1.25, b.eyes.openness)), iris: b.eyes.iris, lash, bags: b.details.includes('underEyeLines') ? 0.75 : b.eyes.bags ? 0.45 : 0 },
    brows: { thick, arch, lift: lash * 1.2 + clamp(b.eyes.browLift ?? 0, -5, 5) * 0.1, color: dark > 0.5 ? '#1a1312' : mix(hair, '#1c1412', 0.45) },
    nose: { length: lerp(0.72, 1.2, at(26, 54, b.nose.length)), width: lerp(0.56, 1.1, at(13, 34, b.nose.width)), tip: 1, out: 1, hook: 0, bend: (f.skew ?? 0) * 3, ...n, ...(lash ? { width: lerp(0.52, 0.85, at(13, 34, b.nose.width)), tip: 0.62 } : {}) },
    ears: { size: clamp(b.ears?.size ?? 0.9, 0.75, 1.1), hoops: b.accessories.some((a) => a.startsWith('hoop')) ? 1 : 0 }, mouth: { width: lerp(0.98, 1.38, at(30, 56, b.mouth.width)), full: lerp(0.68, 1.3, full) },
    hair: { style, color: hair, ...more }, glasses: { style: b.glasses ? GLASSES[b.glasses.style ?? b.glasses] ?? 'rect' : 'none', color: '#17161a' },
    beard: fh === 'fullBeard' ? { style: 'full', length: 0.95, color: hair } : /Beard/.test(fh) ? { style: 'full', length: 0.62, color: hair } : fh === 'mustache' ? { style: 'moustache', color: hair } : { style: 'none', stubble: fh === 'heavyStubble' ? 1 : fh === 'lightStubble' ? 0.5 : 0, moustache: false },
    stance: { open: [1, 1].map((_, i) => clamp(lerp(0.4, 0.86, at(0.72, 1.25, b.eyes.openness)) * (i ? 1 : b.eyes.asym ?? 1), 0.3, 1)), slant: SLANT[b.eyes.style] ?? 0, browTilt: [-1, 1].map((k) => -0.2 + k * 0.1 * (b.eyes.browSkew ?? 0)) },
  };
}

const CUT = { blazer: 'suit', puffer: 'puffer', bomber: 'jacket', denimJacket: 'jacket', fieldJacket: 'jacket', leatherJacket: 'jacket', openJacket: 'jacket' }, TOP = { hoodieBig: 'hoodie', tunic: 'robe', turtleneck: 'sweater', trackTop: 'jacket', bare: 'bare' };
const HAT = { beanie: 'beanie', cuffedBeanie: 'beanie', fishermanBeanie: 'beanie', baseballCap: 'cap', snapback: 'cap', dadCap: 'cap', flatCap: 'cap', truckerCap: 'cap', bucketHat: 'bucket', sunHat: 'brim', wideBrimFelt: 'brim', cowboy: 'brim', beret: 'beanie', hood: 'hood' };
const LEGS = ['#23252c', '#2f3440', '#3a332e', '#1c1c20', '#46423c'], SHOES = [['#1b1a1c', '#0e0d0f'], ['#e8e4dc', '#c9c3b6'], ['#4a2c1f', '#241510']];
const MAKEUP = { severeContour: PAINTS.contour, darkEyeSockets: PAINTS.dark, heavyUnderEye: PAINTS.dark, sharpEditorialEyes: PAINTS.liner, geometricEyePaint: PAINTS.bars, asymmetricGraphicPaint: PAINTS.half, whiteMaskBase: PAINTS.mask, clownGraphic: PAINTS.clown, smearedClown: PAINTS.clown | PAINTS.dark, metallicEyeAccent: PAINTS.gold, foreheadMark: PAINTS.forehead, cheekMark: PAINTS.cheek };

/** What a person wears for a shot's styling: the cut and build to fetch, the hat, the colour of each part by its name (null: not worn), and the paint. */
export function wearOf(idn, styling) {
  const own = SINGERS[idn.name]; if (own) { const cut = styling.wears ?? Object.keys(WARDROBE[idn.name])[0], w = WARDROBE[idn.name][cut]; return { cut, build: idn.name, hat: null, tint: null, gild: gilded(w), hatTint: null, paint: own.paint | (w.paint ?? 0), blackLips: false, marks: own.marks, props: styling.props ?? [], glasses: true }; }
  const p = dress(idn, styling), top = p.top.style === 'bare' && LASHES.has(idn.name) ? { ...p.top, style: 'crewTshirt', color: '#1a1a1c' } : p.top, jk = p.jacket, bare = top.style === 'bare', jacketed = !!CUT[jk.style], cut = CUT[jk.style] ?? TOP[top.style] ?? 'tee', hat = HAT[p.hat?.style] ?? null;
  const skin = rgb(p.skin), main = rgb(jacketed ? jk.color : bare ? p.skin : top.color), metal = (jacketed ? jk.metal : top.metal) ? 1 : 0, under = jacketed ? (bare ? skin : rgb(top.color)) : rgb(top.accent ?? '#e8e4dc'), white = cut === 'robe' && main.every((v) => v > 0.75), trim = main.map((v) => v * 0.72);
  const legs = rgb(white ? '#d9d4ca' : /Suit$|Blazer$/.test(styling.costume ?? '') ? jk.color ?? LEGS[0] : LEGS[idn.id % LEGS.length]), [shoe, sole] = (/uit|lazer/.test(styling.costume ?? '') ? SHOES[0] : SHOES[(idn.id * 3 + 1) % 3]).map(rgb), rollneck = jacketed && top.style === 'turtleneck', worn = new Set([...(p.props ?? []), ...(p.accessories ?? [])]), gold = [0.85, 0.62, 0.2, 1];
  const tint = { main: [...main, metal], under: [...under, 0], mainroll: main, roll: rollneck ? under : null, collar: cut === 'suit' && !rollneck && !bare ? under : null, tie: worn.has('tie') ? rgb(top.accent ?? '#b3202a') : null, chain: worn.has('chain') ? gold : null, buttons: trim, hooddown: hat === 'hood' ? null : [...main, metal], strings: rgb('#e8e4dc'), ribbing: main.map((v) => v * 0.85), band: trim, belt: rgb('#1d1512'), trousers: legs, boot: shoe, sole, skin, hand: worn.has('gloves') ? rgb('#161517') : skin };
  const hats = hat && { hat: [...rgb(p.hat.color ?? '#1a1a1c'), p.hat.metal ? 1 : 0], cuff: rgb(p.hat.accent ?? p.hat.color), visor: rgb(p.hat.accent ?? p.hat.color), band: rgb(p.hat.accent ?? '#2a2a2d') };
  return { cut, build: buildOf(idn), hat, tint: (n) => { const k = n.replace(/[LR]$/, '').replace(/^skin.*/, 'skin'); return tint[k] === undefined ? [1, 1, 1] : tint[k]; }, hatTint: hats && ((n) => hats[n] ?? [1, 1, 1]), paint: (p.makeup ?? []).reduce((a, m) => a | (MAKEUP[m] ?? 0), 0), blackLips: (p.makeup ?? []).includes('blackLipLine'), marks: (p.marks ?? []).some((m) => /chest|Body|ceremonial|script|abstract|redGraphic/.test(m)) ? 1 : 0, props: p.props ?? [], glasses: true };
}

/** What has to be sculpted for a look: { key, person, which }. `heads` and bodies are apart, so a body serves everyone of its build. */
export const headItem = (idn) => ({ key: 'head:' + idn.name, person: personOfIdentity(idn), which: 'head' });
export const hatItem = (idn, hat) => ({ key: `hat:${idn.name}:${hat}`, person: { ...personOfIdentity(idn), hat: { style: hat, color: '#ffffff', trim: '#ffffff' } }, which: 'hat' });
const W = '#ffffff'; // sculpted white and coloured when drawn
export const bodyItem = (build, cut) => (SINGERS[build] ? { key: `body:${build}:${cut}`, person: singerIn(build, cut), which: 'body' } : { key: `body:${build}:${cut}`, person: { skin: W, blush: W, build: { ...BUILDS[build], neck: 15 }, outfit: { style: cut, color: W, under: W, trim: W, legs: W, boots: W, soles: W } }, which: 'body' });
export const propItem = (build, style) => ({ key: `prop:${build}:${style}`, person: { build: BUILDS[build] ?? SINGERS[build].person.build, prop: { style, color: style === 'orb' ? '#d6a02c' : '#d3222b' } }, which: 'prop' });
