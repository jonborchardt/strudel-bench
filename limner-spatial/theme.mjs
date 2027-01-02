// A stand-in: the one theme layer both packages are to share (limner/THEMES.md, rule 9) is not written yet, and this file
// is overwritten by the copy of limner/theme.mjs when it is. Until then it holds the duplicate-name guard alone.
/** Throws if `registry` (a Map) already has something of this kind under this name. */
export function unique(registry, kind, name) { if (registry.has(name)) throw new Error(`there is already a ${kind} called ${name}`); }
