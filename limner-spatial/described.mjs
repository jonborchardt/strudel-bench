// What a described person is made of. An entry is { text, from, near, no }: `from` ties each setting to the words that asked for
// it, `near` to words the settings only come close to (and how), `no` to words no setting can say. Everybody starts as PLAIN,
// one unremarkable adult; what a text leaves unsaid stays as it is there. The people themselves are in described-final.mjs.
import { encode, ITEMS } from './schema.mjs';

export const PLAIN = {
  body: 'masculine', skin: '#e3b493', blush: '#c8685a', lips: '#a8645a',
  'build.legs': 0.96, 'build.trunk': 0.96, 'build.arms': 1, 'build.head': 0.92, 'build.hands': 1.05, 'build.feet': 0.95, 'build.neck': 12, 'build.neckR': 6.4, 'build.shoulders': 20.5, 'build.chest': 19.5, 'build.waist': 17, 'build.hips': 17.5, 'build.belly': 12.5, 'build.chestDepth': 13, 'build.hipDepth': 14.5, 'build.stride': 9, 'build.thigh': 8.2, 'build.shin': 6, 'build.armR': 4.6, 'build.headForward': 3.5, 'build.bust': 0,
  'head.width': 0.92, 'head.height': 1, 'head.jaw': 0.92, 'head.jawLength': 1, 'head.boxy': false, 'head.chin': 1, 'head.cheek': 0.8, 'head.ridge': 0.8, 'head.lines': 0,
  'eyes.size': 1, 'eyes.spacing': 0.95, 'eyes.iris': '#5a5148', 'eyes.bags': 0.3, 'eyes.lash': 0, 'eyes.lid': null, 'brows.thick': 0.6, 'brows.lift': 0.3, 'brows.arch': 0.3, 'brows.color': null, 'pose.browTilt.0': 0, 'pose.browTilt.1': 0,
  'nose.length': 0.95, 'nose.width': 0.85, 'nose.tip': 0.85, 'nose.out': 0.95, 'nose.hook': 0, 'nose.bend': 0, 'mouth.width': 1, 'mouth.full': 0.85, 'ears.size': 0.9, 'ears.out': 1, 'ears.hoops': 0,
  'hair.style': 'crop', 'hair.color': '#4a3426', 'hair.volume': 0.8, 'hair.part': 5, 'beard.style': 'none', 'beard.moustache': false, 'beard.color': null, 'beard.length': 1, 'hat.style': 'none',
  'outfit.style': 'tee', 'outfit.color': '#8c8a84', 'outfit.under': '#e8e4da', 'outfit.trim': '#2a2a2d', 'outfit.legs': '#3a3a40', 'outfit.boots': '#2a2220', 'outfit.soles': '#151210', 'outfit.tie': false, 'outfit.roll': false, 'outfit.chain': false, 'outfit.metal': false,
};

/** Every setting a description came to, as the editor's own state. */
export const stateOf = (d) => ({ who: 'skipper', seed: 11, ov: Object.assign({}, d.plain ?? PLAIN, ...[...d.from, ...d.near.map(([a, , b]) => [a, b])].map(([, o]) => o)) });
export const linkOf = (d) => encode(stateOf(d));
/** The words of a description in order, each run marked by how it fared: [{ text, how: null | 'got' | 'near' | 'no', why, ov }]. */
export function wordsOf(d) {
  const runs = [...d.from.map(([p, ov]) => ({ p, how: 'got', ov })), ...d.near.map(([p, why, ov]) => ({ p, how: 'near', why, ov })), ...d.no.map(([p, why]) => ({ p, how: 'no', why }))].map((r) => ({ ...r, at: d.text.indexOf(r.p) })).sort((a, b) => a.at - b.at), out = []; let i = 0;
  for (const { p, at, ...r } of runs) { if (at < i) throw new Error(`"${p}" is not in the text, or overlaps another phrase`); if (at > i) out.push({ text: d.text.slice(i, at), how: null }); out.push({ text: p, ...r }); i = at + p.length; }
  if (i < d.text.length) out.push({ text: d.text.slice(i), how: null }); return out;
}
/** 'legs 1.11': a setting as the editor labels it. */
export const says = (ov) => Object.entries(ov).map(([k, v]) => `${ITEMS[k].label} ${v}`);
