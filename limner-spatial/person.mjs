// A person is this object and nothing else. Most numbers are multiples of the first man sculpted (1 = as on him);
// widths, radii and lengths marked cm are centimetres. `personOf` lays a partial one over the defaults.
import { SLOTS, PLAIN } from './decor.mjs';
export const DEFAULTS = {
  body: 'masculine', // or 'feminine': what `folk` and `asBody` shape the numbers below for; nothing is sculpted from the word
  age: 30, // the same: what `aged` made the numbers below of
  seed: 11, skin: '#e7b99a', blush: '#cc5140', lips: '#a4534a',
  build: { legs: 1, trunk: 1, arms: 1, head: 1, hands: 1.2, feet: 1, neck: 15, neckR: 10, shoulders: 25, chest: 27.5, waist: 27.5, hips: 27.5, belly: 20, chestDepth: 16, hipDepth: 21, stride: 11, thigh: 10.4, shin: 8, armR: 6.2, headForward: 5, bust: 0, stoop: 0, slope: 0, delts: 0, biceps: 0, forearm: 1, pecs: 0, lats: 0, calf: 0, sides: 0, seat: 0, definition: 0, arch: 0, rolled: 0, hump: 0, humpX: 0, scale: 1 }, // neck and widths in cm
  head: { width: 0.97, height: 1, jaw: 0.97, jawLength: 1, boxy: true, chin: 1, ridge: 1, cheek: 1, lines: 2, depth: 1, crown: 0, forehead: 0, cheekY: 0, cheekOut: 1, hollow: 0, plump: 0, jowl: 0, jawAngle: 0, chinWidth: 1, chinOut: 0, folds: 0, neckFolds: 0, temples: 0, midface: 0, muzzle: 0, cleft: 0, underchin: 0, sag: 0, sunken: 0 },
  eyes: { spacing: 0.97, size: 1, white: '#f1e7d6', iris: '#548c85', irisSize: 1, pupil: 0.25, lid: null, lash: 0, bags: 1, depth: 0, tilt: 0, hood: 0, lidded: 1, shade: 0, wide: 1, almond: 0, peak: 0, inner: 0, outer: 0, lower: 0, crease: 0, socket: 0, lashes: 0, lashCurl: 0 },
  brows: { thick: 1, lift: 0, arch: 0, color: null, length: 1, tilt: 0, gap: 0 },
  nose: { length: 1, width: 1, tip: 1, out: 1, hook: 0, bend: 0.7, point: 0, angle: 0, bridge: 1, nostril: 1, root: 0 },
  ears: { size: 1, point: 0, out: 1, hoops: 0, length: 1, width: 1, tilt: 0, rim: 1, fold: 1, lobe: 1, attached: 0, top: 0, peak: 0, peakBack: 0 }, // `point` draws it out sideways, `peak` brings its own top to a point where it stands
  mouth: { width: 1, full: 1, tusks: 0, gaps: 0, teeth: '#e6dcc6', cap: 0, capColor: '#c9973a', lower: 0, bow: 0 },
  mark: { scar: 0, scarX: 7, scarY: -4, scarLength: 9, scarTilt: 0.3, scarColor: '#d98a7c', wart: 0, wartX: 5, wartY: -7, freckles: 0, ruddy: 0, weather: 0, veins: 0, mottle: 0, flush: 1 }, // places are in the head's own centimetres: the eyes' line is 0
  hands: { bony: 0, fist: 0 },
  uneven: { eye: 0, lid: 0, cheek: 0, ear: 0, mouth: 0, jaw: 0, shoulder: 0, arm: 0, spine: 0 }, // left against right: above 0 it is the side at +x that is higher, longer or wider open
  limbs: { legL: 'whole', legR: 'whole', armL: 'whole', armR: 'whole', color: '#6b4a2e' }, // a leg may be a peg from below the knee, an arm a hook from the wrist, and either 'none'
  hair: { style: 'swept', color: '#7c3b22', volume: 1, length: undefined, top: undefined, side: undefined, back: undefined, flat: 0, crown: 0, part: 5, fringe: 0, wave: 0, line: 0, recede: 0, sides: 1, lock: 0, curl: 0, curlSize: 1, stray: 0, density: 1, thick: 1, bend: 0.5, mess: 0, gray: 0, shine: 0, ribbon: false, ribbonColor: '#7d1d22' }, // hair.mjs HAIRS; from `line` on they go on any of them
  beard: { style: 'full', length: 1, color: null, moustache: true, stubble: 0, cheeks: 1, wide: 1, point: 0, curl: 0, thick: 1, span: 1, density: 1, mess: 0, burns: 0, curls: 0 }, // full | curtain | goatee | sideburns | moustache | none; `curl`, `thick` and `span` are the moustache's
  hat: { style: 'none', color: '#3b3f7a', trim: '#2a2a2d', crown: undefined, brim: undefined }, // hair.mjs HATS
  glasses: { style: 'none', color: '#1a1a1c' },
  prop: { style: 'none', color: '#d3222b', hand: 'right', length: undefined, rough: 0, tilt: 0 }, // props.mjs PROPS: held, with a pose whose hands go to it
  worn: { watch: false, necklace: 0, length: 1, pendant: 'none', fob: false, rings: 0, eyepatch: 'none', color: '#d9a93a', patchColor: '#1c1a1c' }, // rows of beads, and rings on so many fingers
  outfit: { style: 'overcoat', color: '#1f5a5c', under: '#e0a02c', trim: '#e8d9b8', legs: '#4b2a44', boots: '#2b2224', soles: '#c98a3c', tie: true, roll: false, chain: false, metal: false, vest: null, apron: null, neck: 'own', neckColor: '#8a2430', length: 0, loose: 0, puff: 0, pockets: undefined, pattern: 'none', patternColor: '#f0e6d0', patternSize: 1, heel: 0, shoe: 'boot', sleeve: undefined, cuff: 'own', collar: 'own', front: 'own', lapel: 1, scoop: 0, flare: 0, fold: 1, tuck: false, belt: null, bottom: 'trousers', leg: 1, wide: 0, socks: null, sock: 0.86, sole: 0, patternOn: 'main', worn: 0, polish: 0 }, // overcoat | gown | hides | tunic, or one of wear.mjs CUTS; the last four are for the CUTS that have them
  tattoo: { trunk: 0, arms: 0, legs: 0, size: 1, dark: 0.85, seed: 1, color: '#14181f' }, // many small drawings (ink.mjs), scattered over what skin the clothes leave bare
  decor: Object.fromEntries(SLOTS.map((n) => [n, { ...PLAIN }])), // six decorations, each a shape somewhere on the skin or the cloth (decor.mjs)
  stance: {}, // laid over REST: how this one stands when nothing is asked
};
const merge = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b ?? {})) { if (!(k in a) && a !== DEFAULTS.stance) throw new Error(`no such setting: ${k}`); o[k] = v && a[k] && typeof v === 'object' && !Array.isArray(v) && k !== 'stance' ? merge(a[k], v) : v; } return o; };
export const personOf = (p = {}) => merge(DEFAULTS, p);

export const PEOPLE = {
  skipper: {},
  countess: {
    body: 'feminine', seed: 4, skin: '#d9a184', blush: '#b8443c', lips: '#9c1f2b',
    build: { legs: 1.18, trunk: 0.96, arms: 1.1, head: 0.88, hands: 0.92, feet: 0.78, neck: 23, neckR: 5, shoulders: 16.5, chest: 14.5, waist: 10.5, hips: 15.5, belly: 9, chestDepth: 11, hipDepth: 12, stride: 7.5, thigh: 7, shin: 5, armR: 3.4, headForward: 3, bust: 3 },
    head: { width: 0.8, height: 1.1, jaw: 0.74, jawLength: 1.16, boxy: false, chin: 0.8, ridge: 0.35, cheek: 0.72, lines: 0 },
    eyes: { spacing: 0.84, size: 1.06, iris: '#6a7f3a', lid: '#8d5a78', lash: 1, bags: 0 }, brows: { thick: 0.42, lift: 2.6, arch: 1.1, color: '#1d1a22' },
    nose: { length: 1.25, width: 0.55, tip: 0.6, out: 1.15, hook: 0.9, bend: 0 }, ears: { size: 0.75, out: 0.8 }, mouth: { width: 0.8, full: 1.15 },
    hair: { style: 'bun', color: '#24202c' }, beard: { style: 'none' }, outfit: { style: 'gown', color: '#e6dcc6', under: '#e6dcc6', trim: '#1f5a5c', legs: '#24202c', boots: '#7d1d22', soles: '#3a1417' },
    stance: { headPitch: -0.07, headYaw: 0.06, open: [0.42, 0.42], slant: 0.14, browTilt: [0.02, 0.10], bow: -0.02 },
  },
  warlord: {
    seed: 9, skin: '#7f9a5a', blush: '#5d7038', lips: '#5f5a3a',
    build: { legs: 0.98, trunk: 1.12, arms: 1.22, head: 1.02, hands: 1.65, feet: 1.25, neck: 7, neckR: 13.5, shoulders: 35, chest: 34, waist: 26, hips: 24, belly: 20, chestDepth: 22, hipDepth: 19, stride: 13.5, thigh: 12.5, shin: 9.5, armR: 9.6, headForward: 15 },
    head: { width: 1.02, height: 0.86, jaw: 1.24, jawLength: 1.08, boxy: true, chin: 1.35, ridge: 1.6, cheek: 1.1, lines: 1 },
    eyes: { spacing: 0.98, size: 0.8, white: '#f0dfa0', iris: '#b5541c', pupil: 0.2, bags: 1.2 }, brows: { thick: 0.75, lift: -0.4, color: '#20251c' },
    nose: { length: 0.72, width: 1.35, tip: 0.85, out: 0.62, hook: 0, bend: -0.9 }, ears: { size: 1.05, point: 1, out: 1.15 }, mouth: { width: 1.55, full: 0.8, tusks: 1 },
    hair: { style: 'mohawk', color: '#20251c' }, beard: { style: 'none' }, outfit: { style: 'hides', color: '#5a3d28', under: '#8a7356', trim: '#d9c9a0', legs: '#4a3226', boots: '#33261f', soles: '#1d1613' },
    stance: { bow: 0.13, headPitch: -0.08, slant: 0.22, browTilt: [0.2, 0.16], brow: [-0.7, -0.4], open: [0.66, 0.7], arm: [[0.52, -0.85, 0.06], [0.52, -0.85, 0.06]], fore: [[0.02, -0.93, 0.36], [0.02, -0.93, 0.36]] },
  },
  tinker: {
    seed: 21, skin: '#e2a07c', blush: '#c8402f', lips: '#a04a40',
    build: { legs: 0.4, trunk: 0.62, arms: 0.66, head: 0.94, hands: 1.05, feet: 1.05, neck: 8, neckR: 8, shoulders: 17.5, chest: 19.5, waist: 22, hips: 21, belly: 21, chestDepth: 14, hipDepth: 18, stride: 9.5, thigh: 8.5, shin: 7, armR: 5.2, headForward: 3 },
    head: { width: 1.06, height: 0.92, jaw: 1, jawLength: 0.85, chin: 0.9, ridge: 0.7, cheek: 1.3, lines: 1 },
    eyes: { spacing: 0.98, size: 1.18, iris: '#3f6fa0', bags: 1.2 }, brows: { thick: 1.25, lift: 1.2, arch: 0.8, color: '#e9e4d8' },
    nose: { length: 0.62, width: 1.45, tip: 1.4, out: 1.35, bend: -0.5 }, ears: { size: 1.5, point: 0.45, out: 1.5 },
    hair: { style: 'none', color: '#e9e4d8' }, beard: { style: 'full', length: 1.55, color: '#e9e4d8' }, hat: { style: 'cone', color: '#3d4f9c' }, outfit: { style: 'tunic', color: '#4f7a3a', under: '#e0a02c', trim: '#e0a02c', legs: '#6b3f2a', boots: '#4a2a1c', soles: '#2b1a12' },
    stance: { open: [0.85, 0.85], browTilt: [-0.1, -0.12], smile: 0.35, headPitch: -0.06 },
  },
};
