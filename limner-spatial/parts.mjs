// What can be worn or held by name: hats (hair.mjs), props and pendants (props.mjs), each registered with what makes its
// solids. It imports neither of them, so both can fill it.
import { assertNewName } from './theme.mjs';
const PARTS = { hat: new Map(), prop: new Map(), pendant: new Map() };
/** The names of each kind, in the order they were defined: these arrays grow. */
export const NAMES = { hat: [], prop: [], pendant: [] };
/** Adds a hat, a prop or a pendant; `solids` is called with what the built-in ones of that kind are called with (README.md). */
export function definePart(kind, name, part) {
  if (!Object.hasOwn(PARTS, kind)) throw new Error(`no such kind of part: ${kind} (${Object.keys(PARTS).join(', ')})`);
  if (typeof part?.solids !== 'function') throw new Error(`the ${kind} ${name} needs a function called solids`);
  assertNewName(PARTS[kind], name, kind); PARTS[kind].set(name, part); NAMES[kind].push(name);
}
export function solidsOf(kind, name) { const part = PARTS[kind].get(name); if (!part) throw new Error(`no such ${kind}: ${name}`); return part.solids; }
