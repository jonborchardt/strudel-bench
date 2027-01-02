// What can be grown, worn or held by name: hair and hats (hair.mjs), beards (head.mjs), props and pendants (props.mjs) and
// outfits (wear.mjs), each registered with what makes its solids. It imports none of them, so all can fill it.
import { assertNewName } from './theme.mjs';
const PARTS = { hair: new Map(), beard: new Map(), hat: new Map(), prop: new Map(), pendant: new Map(), outfit: new Map() };
/** The names of each kind, in the order they were defined: these arrays grow. */
export const NAMES = { hair: [], beard: [], hat: [], prop: [], pendant: [], outfit: [] };
/** Adds a hair, a beard, a hat, a prop, a pendant or an outfit; `solids` is called with what the built-in ones of that kind are called with (README.md). An outfit's hands back its trunk. */
export function definePart(kind, name, part) {
  if (!Object.hasOwn(PARTS, kind)) throw new Error(`no such kind of part: ${kind} (${Object.keys(PARTS).join(', ')})`);
  if (typeof part?.solids !== 'function') throw new Error(`the ${kind} ${name} needs a function called solids`);
  assertNewName(PARTS[kind], name, kind); PARTS[kind].set(name, part); NAMES[kind].push(name);
}
/** What was registered under a name, with whatever it says beside its `solids`. */
export function partOf(kind, name) { const part = PARTS[kind].get(name); if (!part) throw new Error(`no such ${kind}: ${name}`); return part; }
/** The same, or undefined when nobody registered the name. */
export const findPart = (kind, name) => PARTS[kind]?.get(name);
export const solidsOf = (kind, name) => partOf(kind, name).solids;
