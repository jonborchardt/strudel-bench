// A theme with parts of its own, one hat and one garment, as a project would write it: a module whose default export is
// the theme. It imports nothing of limner-spatial, so a worker's copy of the package and the page's each resolve it.
import { ball, round, HEM } from './worn-shapes.mjs';
export default {
  name: 'worn',
  parts: {
    hat: { crown: { solids: ({ hh, C, bone }) => ({ line: 10 * hh, parts: [{ name: 'hat', f: ball([0, 24 * hh, -3], 6), bounds: round([0, 24 * hh, -3], 8), cell: 0.5, color: C, mat: 6, bone }] }) } },
    outfit: { smock: { white: true, solids: ({ b, rig, ZF, trunkOf, armOf, ended, follow, add, AX }) => {
      const tr = trunkOf(3, HEM, b.hips + 4, b.hipDepth + 4), trunk = tr.f(), sleeves = [-1, 1].map((s) => ended(armOf(s, 2.5), s, 0.8)), X = AX(3);
      add('main', (x, y, z) => Math.min(trunk(x, y, z), sleeves[0](x, y, z), sleeves[1](x, y, z)), [-X, HEM - 4, -b.hipDepth - 14, X, rig.shoulderY + 17, ZF + 16], 0.55, '#ffffff', 7, follow(sleeves, trunk));
      return tr;
    } } },
  },
  people: { human: { hats: ['worn/crown'], wear: ['worn/smock'] } },
};
