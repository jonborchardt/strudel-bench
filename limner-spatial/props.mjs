// Things to hold, sculpted against the body that holds them: a flower through the right fist, an orb before the chest
// that both hands come to (pose.mjs `reach`).
import { cone, ell, un, hex } from './solids.mjs';
const { cos, sin, max, min, PI } = Math;
export const PROPS = ['none', 'flower', 'orb'];
export function propParts(p, rig) {
  const b = p.build, style = p.prop.style;
  if (style === 'orb') { const y = rig.shoulderY - 19, z = max(b.belly, b.chestDepth) + 19, r = 8; return [{ name: 'orb', f: ell(0, y, z, r, r, r), bounds: [-r - 1, y - r - 1, z - r - 1, r + 1, y + r + 1, z + r + 1], cell: 0.5, color: hex(p.prop.color), mat: 6, bone: 'chest' }]; }
  const W = rig.wrist(1), k = b.hands, x = W[0] + (0.643 * 9.8 - 0.766 * 3.4) * k, y = W[1] + (-0.766 * 9.8 - 0.643 * 3.4) * k, T = 24, petals = Array.from({ length: 6 }, (_, i) => { const a = (i * PI) / 3; return ell(x + 3.3 * cos(a) * 0.766 + 0.96, y + 3.3 * cos(a) * 0.643 - 1.15, T + 3.3 * sin(a), 2.1, 2.1, 2.1); }); // it faces the way the forearm points
  return [{ name: 'stem', f: un(0.6, cone([x, y, -9], [x, y, T], 0.6, 0.5), cone([x, y, 9], [x + 4.5, y + 1, 14.5], 0.5, 1.1)), bounds: [x - 2, y - 2, -11, x + 7, y + 4, T + 2], cell: 0.26, color: hex('#2f5d34'), mat: 6, bone: 'handR' },
    { name: 'bloom', f: un(0.5, ...petals), bounds: [x - 7, y - 8, T - 7, x + 8, y + 7, T + 7], cell: 0.3, color: hex(p.prop.color), mat: 6, bone: 'handR' }, { name: 'eye0', f: ell(x + 2, y - 2.4, T, 1.9, 1.9, 1.9), bounds: [x - 1, y - 5, T - 3, x + 5, y + 1, T + 3], cell: 0.26, color: hex('#e2b13c'), mat: 6, bone: 'handR' }];
}
