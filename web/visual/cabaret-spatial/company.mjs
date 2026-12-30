// The company of cabaret-spatial: twelve people between sixty-six and ninety-one, as limner-spatial's settings, in what they
// have been saving for the occasion. Faces, bodies and skins are the seed's (folk, aged); a part gives the body, the years,
// the hair and the costume. `hat` is a top hat and `cane` a cane, both props of the world's own (theatre.mjs), so that a
// hat can leave a head.
import { folk, personOf, rigOf } from '../limner-spatial.mjs';

const M = 'masculine', F = 'feminine', GOLD = '#e0a92a', SILVER = '#d3dae6', INK = '#17151d', CREAM = '#f3e9d2';
const glitter = (color, size = 1.4) => ({ pattern: 'sparkle', patternColor: color, patternSize: size });
/** A short dancing skirt and stockings under any top: a long gown hides the feet, and the feet are the show. */
const flapper = (color, trim, more = {}) => ({ style: 'tee', color, metal: true, under: color, trim, sleeve: 0, scoop: 0.3, legs: trim, bottom: 'skirt', leg: 0.5, wide: 1, tuck: true, belt: trim, socks: '#c9a184', sock: 1.1, boots: trim, soles: INK, shoe: 'shoe', heel: 3, ...more });
const tails = (color, trim, more = {}) => ({ style: 'suit', color, under: CREAM, trim, legs: color, neck: 'bow', neckColor: trim, lapel: 1.3, polish: 1, boots: INK, soles: INK, shoe: 'shoe', ...more });
// [body, years, hair, outfit, the rest]
const PARTS = [
  [M, 84, { style: 'wispy', color: '#ecebe6' }, tails(INK, '#c9202f', { length: 0.6, vest: GOLD }), { hat: true, cane: true, glasses: { style: 'round' } }],
  [F, 79, { style: 'bun', color: '#e9e4da', volume: 1.5 }, flapper('#d3222b', GOLD), { worn: { necklace: 3, rings: 4, color: GOLD }, lips: '#b3152a' }],
  [M, 72, { style: 'none', color: '#d9d6cf' }, tails('#2f5fd0', GOLD, { ...glitter('#bfe0ff'), metal: true }), { cane: true, beard: { style: 'moustache', moustache: true, thick: 1.4, curl: 1, color: '#e6e2d8' } }],
  [F, 88, { style: 'curly', color: '#b9a5e0' }, flapper('#8a4fd0', SILVER, { style: 'sweater', sleeve: 0.5, puff: 0.6 }), { glasses: { style: 'round', color: '#c9202f' }, worn: { necklace: 4, rings: 2, color: '#f4eee0' }, lips: '#a8326a' }],
  [M, 91, { style: 'receding', color: '#e6e3da' }, { style: 'jacket', color: '#18a08c', metal: true, under: CREAM, trim: CREAM, legs: '#18a08c', front: 'zip', collar: 'stand', boots: CREAM, soles: '#e8542a', shoe: 'shoe' }, { glasses: { style: 'rect' }, worn: { necklace: 1, color: GOLD } }],
  [F, 70, { style: 'afro', color: '#dedbd4', volume: 1.2 }, flapper(GOLD, INK, glitter('#fff2b8')), { worn: { necklace: 2, rings: 3, color: GOLD }, hoops: 1, lips: '#8f1f33' }],
  [M, 77, { style: 'crop', color: '#efeeea', volume: 0.8 }, tails('#f0f0f4', '#ff4f9a', { metal: true, vest: '#ff4f9a', legs: '#f0f0f4', boots: '#f0f0f4' }), { hat: true, hatColor: '#f0f0f4' }],
  [F, 83, { style: 'bob', color: '#f0ede6' }, flapper('#ff4f9a', '#ffd0e4'), { worn: { necklace: 3, color: '#f4eee0' }, glasses: { style: 'round' }, lips: '#d02a5a' }],
  [M, 68, { style: 'afro', color: '#cfccc6' }, tails('#e2641e', '#5a1a08', { ...glitter('#ffe08a'), under: '#ffd98a', wide: 1.2 }), { beard: { style: 'goatee', moustache: true, color: '#dedbd4' }, worn: { rings: 5, color: GOLD } }],
  [F, 74, { style: 'long', wave: 1, length: 10, color: '#dfe2ea' }, flapper(SILVER, '#2f5fd0', glitter('#ffffff')), { worn: { necklace: 4, rings: 4, color: '#dfe8ff' }, hoops: 1, lips: '#a51f3c' }],
  [M, 80, { style: 'receding', color: '#e2ded4' }, { style: 'sweater', color: '#c9a54a', under: CREAM, trim: '#7a2a2a', legs: '#c9202f', pattern: 'check', patternColor: '#7a2a2a', patternSize: 1.6, neck: 'bow', neckColor: '#c9202f', boots: CREAM, soles: INK, shoe: 'shoe', wide: 0.6 }, { hat: true, hatColor: '#7a2a2a', cane: true, glasses: { style: 'round' } }],
  [F, 66, { style: 'crop', color: '#e8e6e2', volume: 0.8 }, tails('#1f8a4c', GOLD, { metal: true, vest: GOLD, bottom: 'skirt', leg: 0.5, socks: INK, sock: 1.1, heel: 3 }), { hat: true, hatColor: '#1f8a4c', lips: '#b3152a' }],
];
export const CAST = PARTS.length;
const memo = new Map();
/** Number `n` of the company a song with this seed has: { key, person, rig, hat: its colour or null, cane }. */
export function dancerOf(seedN, n) {
  const key = `cabaret:${seedN}:${n}`; let r = memo.get(key);
  if (!r) {
    if (memo.size > 60) memo.clear();
    const [body, years, hair, outfit, { hat, hatColor = INK, cane, hoops = 0, beard, worn, glasses, lips }] = PARTS[n], p = folk(1300 + seedN * 17 + n * 5, 'human', body, years);
    const person = personOf({ ...p, build: { ...p.build, stoop: 0.35 * p.build.stoop }, /* the dancers whose steps these are bend for themselves */ ...(lips ? { lips } : {}), hair: { ...p.hair, recede: 0, ...hair }, beard: beard ? { ...p.beard, stubble: 0, ...beard } : { style: 'none', moustache: false, stubble: 0 }, outfit: { style: 'tee', tie: false, ...outfit }, ears: { ...p.ears, hoops }, glasses: { style: 'none', ...glasses }, worn: worn ?? {}, hat: { style: 'none' }, prop: { style: 'none' }, mark: { ...p.mark, scar: 0 } });
    memo.set(key, (r = { key, person, rig: rigOf(person), hat: hat ? hatColor : null, cane: !!cane, body }));
  }
  return r;
}
