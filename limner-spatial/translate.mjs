// From written words to a person: what a translation (TRANSLATE.md) comes to. An entry is { text, from, near, no, want }:
// `from` [[phrase, settings]], `near` [[phrase, how it is only close, settings]], `no` [[phrase, why]], `want` for verify.mjs.
// WHOLE are the words about all of somebody at once: they are settled first, together, into plain settings, and everything
// a phrase asks for by name is laid over that. An entry is data; what is here is the same for whoever it describes.
import { params, ITEMS } from './schema.mjs';
import { PLAIN, stateOf, wordsOf, says } from './described.mjs';
import { asBody, BODIES } from './folk.mjs';
import { aged } from './age.mjs';
import { shaped } from './shape.mjs';
import { personOf } from './person.mjs';

export const WHOLE = { body: `one of ${BODIES.join(', ')}`, age: 'years, 3 to 95: height and shape for the young, folds, stoop and gray for the old; 30 changes nothing', frame: '-1 slight to 1 heavy-boned: shoulders, chest, hips, wrists', muscle: '-1 none to 1 a strongman', fat: '-1 skin and bone to 1 very fat, the face as well' };
/** One unremarkable adult, awake: PLAIN with a face at rest, so that nobody is tired or cross unless a text says so. */
export const PLAIN2 = { ...Object.fromEntries(Object.entries(PLAIN).filter(([k]) => !k.startsWith('pose.'))), 'pose.face': 'neutral', 'prop.color': '#6b4a30', 'hat.color': '#3a3a40', 'hat.trim': '#2a2a2d' };

const SHAPE = Object.keys(ITEMS).filter((k) => !/^(pose|view|paint)\.|^(age|seed)$/.test(k)), at = (o, k) => k.split('.').reduce((v, q) => v?.[q], o), asked = (e) => [...e.from, ...e.near.map(([w, , o]) => [w, o])];
/** An entry with its WHOLE words settled: `plain` is every setting they come to, and `whole` what they were. */
export const settle = (e) => settleIn({ params, asBody, aged, ranges: {} }, e);
/** The same with the people of a theme: `B` is `{ params, asBody, aged }` as `limnerSpatial(theme)` returns them and `ranges` the theme's, for everybody; `plain` is kept inside those. */
export function settleIn({ params, asBody, aged, ranges }, e) {
  const whole = Object.assign({}, ...asked(e).map(([, o]) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => k in WHOLE)))), rest = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => !(k in WHOLE)));
  const { body = 'masculine', age = 30, ...build } = whole; if (!BODIES.includes(body)) throw new Error(`no such body: ${body}`);
  const base = params(stateOf({ from: [], near: [], plain: PLAIN2 })).person, person = personOf(aged(shaped(body === base.body ? base : asBody(base, body), build, ranges), age)), plain = { ...PLAIN2 }; for (const k of SHAPE) { const v = at(person, k); if (v !== undefined) plain[k] = v; } plain.body = body;
  for (const [k, [a, b]] of Object.entries(ranges)) if (typeof plain[k] === 'number') plain[k] = Math.min(b, Math.max(a, plain[k]));
  return { ...e, whole, plain, from: e.from.map(([w, o]) => [w, rest(o), o]), near: e.near.map(([w, why, o]) => [w, why, rest(o), o]) };
}
/** Settings as they read beside a phrase, the WHOLE words by their own names. */
export const asksFor = (ov) => Object.entries(ov).map(([k, v]) => (k in WHOLE ? `${k} ${v}` : says({ [k]: v })[0]));
/** What is wrong with an entry, in words: nothing, or it cannot be used. */
export function faults(e) {
  const out = [], by = {}; for (const k of 'want from near no'.split(' ')) if (!Array.isArray(e[k])) out.push(`"${k}" is missing or not a list`); if (out.length) return out;
  try { wordsOf({ ...e, from: e.from.map(([w, o]) => [w, o]) }); } catch (x) { out.push(x.message); }
  for (const [w, o] of asked(e)) { if (!o || typeof o !== 'object') { out.push(`"${w}": no settings`); continue; } for (const [k, v] of Object.entries(o)) {
    if (k in by) out.push(`"${w}": ${k} was already asked for by "${by[k]}"`); by[k] = w; const c = Object.hasOwn(ITEMS, k) ? ITEMS[k] : null;
    if (k in WHOLE) { if (k === 'body' ? !BODIES.includes(v) : !(Number.isFinite(v) && (k === 'age' ? v >= 3 && v <= 95 : Math.abs(v) <= 1))) out.push(`"${w}": ${k} ${v} (${WHOLE[k]})`); } else if (!c) out.push(`"${w}": no such setting: ${k}`);
    else if (c.kind === 'num' && !(Number.isFinite(v) && v >= c.min && v <= c.max)) out.push(`"${w}": ${k} ${v} is not from ${c.min} to ${c.max}`); else if (c.kind === 'pick' && !c.options.includes(v)) out.push(`"${w}": ${k} ${v} is not one of ${c.options.join(', ')}`); else if (c.kind === 'flag' && typeof v !== 'boolean') out.push(`"${w}": ${k} ${v} is not true or false`); else if (c.kind === 'color' && !(v === null && c.auto) && !/^#[0-9a-f]{6}$/i.test(v)) out.push(`"${w}": ${k} ${v} is not a colour`); } }
  for (const [w, why] of [...e.near, ...e.no]) if (typeof why !== 'string' || !why) out.push(`"${w}": say why`);
  return out;
}
