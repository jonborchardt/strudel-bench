// Does a figure do what its text says? `want` on an entry is a list of [phrase, measure, op, value]: a number that measure.mjs
// reads off the solids (or two of them, a/b), or `parts`, against what the phrase asks for. The figure is measured standing straight.
import { measure } from './measure.mjs';
import { params } from './schema.mjs';
import { wornBy } from './wear.mjs';
import { stateOf } from './described.mjs';

const OPS = { '~': (a, b) => Math.abs(a - b) <= 0.03 * Math.abs(b), '>': (a, b) => a > b, '<': (a, b) => a < b, has: (a, b) => a.some((n) => n.startsWith(b)), hasNot: (a, b) => !a.some((n) => n.startsWith(b)) };
const read = (m, name) => { const v = name.split('/').map((k) => { if (!Object.hasOwn(m, k)) throw new Error(`no such measure: ${k} (there are ${Object.keys(m).join(', ')})`); return m[k]; }); return v.length > 1 ? v[0] / v[1] : v[0]; };
/** [{ phrase, measure, want, got, ok }], one for each `want`. */
export function verify(entry) {
  if (!entry.want?.length) return []; const { person } = params(stateOf(entry)), m = measure(person), worn = wornBy(person); m.parts = m.parts.filter((n) => worn(n) !== null); // a tie is cut with every suit and shown when it is worn
  return entry.want.map(([phrase, name, op, value]) => {
    if (!entry.text.includes(phrase)) throw new Error(`"${phrase}" is not in the text`); if (!Object.hasOwn(OPS, op)) throw new Error(`no such op: ${op}`);
    const got = read(m, name), list = Array.isArray(got); if (list !== /^has/.test(op) || typeof value !== (list ? 'string' : 'number')) throw new Error(`"${phrase}": ${name} ${op} ${value} cannot be compared`);
    return { phrase, measure: name, want: `${op} ${value}`, got: list ? got.filter((n) => n.startsWith(value)).join(', ') || 'none' : +got.toFixed(3), ok: OPS[op](got, value) };
  });
}
