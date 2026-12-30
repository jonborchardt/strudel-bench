// Decoration: single drawings and shapes put in a place on somebody, on the skin or on the cloth over it: a tattoo, a scar, a
// birthmark, freckles, an embroidered badge, a stripe round a sleeve are all the same thing with other numbers. A person has
// six (`decor.one` to `decor.six`); each is a shape from ink.mjs, and `count` strews copies of it. Nothing is cut for any of it.
import { hex, rng, clamp } from './solids.mjs'; import { NAMES } from './ink.mjs';
const { sin, cos, PI, max, min, round } = Math;
export const SHAPES = ['none', ...NAMES], PLACES = ['face', 'left arm', 'right arm', 'left leg', 'right leg', 'trunk', 'hat'], SPREADS = ['scatter', 'row', 'column', 'ring', 'band'], SLOTS = ['one', 'two', 'three', 'four', 'five', 'six'], MOST = 48;
/** One decoration as it is before anything is asked of it. */
export const PLAIN = { shape: 'none', place: 'trunk', on: 'skin', x: 0, y: 0.3, size: 6, turn: 0, color: '#1b1f28', alpha: 1, weight: 0, edge: 0, relief: 0, wrap: 1, count: 1, spread: 8, order: 'scatter', vary: 0, mirror: false, seed: 1 };
/**
 * Every single drawing a person wears, ready for the shader: place, angle round it, height (cm), size, turn, shape, weight,
 * colour, strength, softness, relief, how far it follows the surface round, and whether it is on skin or cloth. Heights go
 * from 0 at the top of a place to 1 at its end, so that a badge sits on the same spot of a child and of a giant.
 */
export function stampsOf(person, rig) {
  const out = [], sides = (d) => (d.mirror ? 2 : 1), many = (d) => clamp(round(d.count), 1, 24), fair = {}; let left = MOST; // when they want more than there is, those that want little get it all and the rest share what is left
  SLOTS.filter((k) => person.decor[k].shape !== 'none' && person.decor[k].alpha).sort((a, b) => many(person.decor[a]) * sides(person.decor[a]) - many(person.decor[b]) * sides(person.decor[b])).forEach((k, i, all) => { const d = person.decor[k]; fair[k] = min(many(d), Math.floor(left / (all.length - i) / sides(d))); left -= fair[k] * sides(d); });
  for (const name of SLOTS) { const d = person.decor[name]; if (!fair[name]) continue; const shape = NAMES.indexOf(d.shape), place = PLACES.indexOf(d.place); if (shape < 0 || place < 0) throw new Error(`no such ${shape < 0 ? 'shape' : 'place'}: ${shape < 0 ? d.shape : d.place}`);
    const b = person.build, [top, end, R] = [[14 * person.head.height, -19 * person.head.jawLength, 15 * person.head.width], ...[1, 1].map(() => [0, -(rig.UA + rig.FA + 8 * b.hands), b.armR]), ...[1, 1].map(() => [rig.hipY, 4, b.thigh]), [rig.shoulderY, rig.hipY, 0.5 * (b.chest + b.chestDepth)], [34 * person.head.height, 8 * person.head.height, 17 * person.head.width]][place], r = rng(d.seed * 7919 + 13), n = fair[name]; for (let i = 0; i < 4; i++) r();
    for (const s of d.mirror ? [1, -1] : [1]) for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : i / (n - 1) - 0.5, a = i / n * 2 * PI, k = d.spread * Math.sqrt((i + 0.5) / n), g = i * 2.39996 + d.seed; // a sunflower's order: strewn, and no two in one place
      let [dx, dy] = n === 1 ? [0, 0] : d.order === 'row' ? [2 * u * d.spread, 0] : d.order === 'column' ? [0, 2 * u * d.spread] : d.order === 'ring' ? [d.spread * cos(a), d.spread * sin(a)] : [k * cos(g), k * sin(g)]; const j = d.vary; dx += j * (r() - 0.5) * d.spread * 0.5; dy += j * (r() - 0.5) * d.spread * 0.5; const size = max(0.1, d.size * (1 + j * 1.1 * (r() - 0.6))), turn = d.turn + j * (r() - 0.5) * 2.4 + (d.order === 'ring' && n > 1 ? a : 0);
      const band = d.order === 'band' && n > 1; // all the way round, each as wide as its share, so that a border meets itself
      out.push({ place, angle: s * (d.x + (band ? a : dx / R)), at: mix2(top, end, d.y) + (band ? 0 : dy), size: band ? 2 * PI * R / n / 0.88 : size, turn: s * turn, flip: s, shape, weight: d.weight, color: hex(d.color), alpha: min(1, d.alpha * (1 - 0.4 * j * r())), edge: d.edge, relief: d.relief, wrap: d.wrap, R, cloth: d.on === 'cloth' ? 1 : d.on === 'both' ? 0.5 : 0 }); } }
  return out;
}
const mix2 = (a, b, t) => a + (b - a) * t;
/** The same as four numbers each, four lists of them. */
export const packed = (stamps) => { const o = [0, 1, 2, 3].map(() => new Float32Array(MOST * 4)); stamps.forEach((s, i) => { o[0].set([s.place, s.angle, s.at, s.size], i * 4); o[1].set([cos(s.turn), sin(s.turn), s.shape, s.weight], i * 4); o[2].set([...s.color, s.alpha], i * 4); o[3].set([s.edge, s.relief, s.wrap * s.flip + (s.wrap ? 0 : 1e-4 * s.flip), s.cloth * 1000 + s.R], i * 4); }); return o; };
