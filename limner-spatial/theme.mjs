// The theme layer, one file shared by limner and limner-spatial (THEMES.md rule 9): layering, `extends`, `deny` applied
// last, the duplicate-name guard and the generic checks. It depends on nothing and knows nothing of how a person is drawn or of
// any package's key names: a package hands it a description of its own keys, which exist and how each merges.
//
// limner/theme.mjs is the source. limner-spatial/theme.mjs is a copy made by limner/scripts/sync-theme.mjs and is never
// edited; limner/test/theme-sync.test.mjs fails when the two differ by a byte.
//
// A description is one of:
//   { merge: 'keys', keys: { <key>: description }, deny?: { from, to, via } }   a fixed set of keys, an unknown one throws
//   { merge: 'map', of: description, key?: (k) => message, whole?: [keys] }     any keys, merged key by key; a key no
//                                                                               lower layer has must carry every `whole` key
//   { merge: 'list' }     lists of names, concatenated lowest layer first
//   { merge: 'union' }    lists of names, united
//   { merge: 'replace', check?: (value) => message }    the highest layer's value as it is
// `deny: { from: 'deny', to: 'add', via: { <from key>: <to key> } }` on a 'keys' description says that the names under
// `from.<k>` are removed from the list `to.<via[k]>` once every layer is in; a `from` key that `via` lacks removes nothing.

export const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const fail = (who, path, msg) => { throw new Error(`theme "${who}": ${path} ${msg}`); };
const under = (path, k) => (path ? `${path}.${k}` : k);

/** One layer's value against its description: throws on an unknown key or a malformed value, naming the theme and the key path. */
function validate(d, v, path, who) {
  if (d.merge === 'keys' || d.merge === 'map') {
    if (!isPlain(v)) fail(who, path, 'must be a plain object');
    for (const [k, x] of Object.entries(v)) {
      if (d.merge === 'keys' && !Object.hasOwn(d.keys, k)) fail(who, under(path, k), 'is not a key a theme has there');
      const bad = d.merge === 'map' && d.key?.(k);
      if (bad) fail(who, under(path, k), bad);
      if (x !== undefined) validate(d.merge === 'keys' ? d.keys[k] : d.of, x, under(path, k), who);
    }
  } else if (d.merge === 'list' || d.merge === 'union') {
    if (!Array.isArray(v) || v.some((n) => typeof n !== 'string')) fail(who, path, 'must be a list of names');
  } else { const bad = d.check?.(v); if (bad) fail(who, path, bad); }
}

/** The values the layers give one key, lowest first (`vals`: [{ who, v }], none undefined), as one. What it builds it
 *  freezes; a value only one layer gives is that layer's own object, untouched. */
function merged(d, vals, path) {
  if (d.merge === 'list' || d.merge === 'union') { const all = vals.flatMap((x) => x.v); return Object.freeze(d.merge === 'union' ? [...new Set(all)] : all); }
  if (d.merge !== 'keys' && d.merge !== 'map') return vals.at(-1).v;
  // A lone layer's object is handed on as it is, unfrozen (a cast stays CASTS[name]); never the root, which is always built and frozen.
  if (path && d.merge === 'keys' && vals.length === 1 && !(d.deny && vals[0].v[d.deny.from])) return vals[0].v;
  const out = {};
  for (const k of new Set(vals.flatMap((x) => Object.keys(x.v)))) {
    const given = vals.filter((x) => x.v[k] !== undefined).map((x) => ({ who: x.who, v: x.v[k] }));
    if (!given.length) continue;
    for (const need of d.whole ?? []) if (given[0].v[need] === undefined) fail(given[0].who, under(path, k), `is new and has no "${need}"`);
    out[k] = merged(d.merge === 'keys' ? d.keys[k] : d.of, given, under(path, k));
  }
  if (d.deny && out[d.deny.from] && out[d.deny.to]) { // deny is applied last: nothing a layer added gets past it
    const add = { ...out[d.deny.to] };
    for (const [k, names] of Object.entries(out[d.deny.from])) { const to = d.deny.via?.[k]; if (to && add[to]) add[to] = Object.freeze(add[to].filter((n) => !names.includes(n))); }
    out[d.deny.to] = Object.freeze(add);
  }
  return Object.freeze(out);
}

/** The layers as one frozen theme, lowest first, a later layer winning key by key. `description` is a 'keys'
 *  description of a whole theme; every layer is a plain object with a `name`, which the messages use. */
export function layerThemes(description, layers) {
  for (const t of layers) {
    if (!isPlain(t)) throw new Error('theme: must be a plain object');
    if (typeof t.name !== 'string' || !t.name) throw new Error('theme: name must be a string, and not an empty one');
    validate(description, t, '', t.name);
  }
  return merged(description, layers.map((t) => ({ who: t.name, v: t })), '');
}

/** A theme with everything it stands on, as one: `base`, then each theme in its `extends` in order (an extended theme's own
 *  `extends` first), then the theme itself without its `extends`. With no theme, `base` alone. */
export function resolveLayers(description, base, theme) {
  const layers = [base], seen = new Set();
  const walk = (t, trail) => {
    if (!isPlain(t)) throw new Error('theme: must be a plain object');
    const who = `theme "${t.name}"`;
    if (trail.includes(t)) throw new Error(`${who}: extends reaches the theme itself`);
    if (seen.has(t)) return; // a theme two others extend is one layer, where it first stood
    seen.add(t);
    const { extends: ext, ...own } = t;
    if (ext !== undefined && !(Array.isArray(ext) && ext.every(isPlain))) throw new Error(`${who}: extends must be a list of theme objects`);
    for (const e of ext ?? []) walk(e, [...trail, t]);
    layers.push(own);
  };
  if (theme !== undefined) walk(theme, []);
  return layerThemes(description, layers);
}

/** The duplicate-name guard: throws when `table` (a plain object or a Map, as each package keeps its registries) already holds `name`. */
export function assertNewName(table, name, kind) {
  if (table instanceof Map ? table.has(name) : Object.hasOwn(table, name)) throw new Error(`${kind} "${name}" is already registered`);
}

// The generic checks: each returns its findings as a list, empty when there is nothing to say, and throws nothing.
/** A number outside `[min, max]`. */
export const outOfRange = (value, [min, max], path) => (value < min || value > max ? [{ check: 'range', path, value, min, max }] : []);
/** A name that `deny` (a list) holds. */
export const denied = (name, deny, path) => (deny?.includes(name) ? [{ check: 'denied', path, name }] : []);
/** A name that `known` (a list) lacks. */
export const unknown = (name, known, path) => (known.includes(name) ? [] : [{ check: 'unknown', path, name }]);
