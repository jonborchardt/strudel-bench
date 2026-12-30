// The one place web/ crosses into limner-spatial, by path and to its entry, for the reason limner.mjs gives: this runs
// in module workers, which cannot be handed an import map.
export * from '../../limner-spatial/index.mjs';
export { MORE } from '../../limner-spatial/described-final.mjs';
export { params } from '../../limner-spatial/schema.mjs';
export { stateOf } from '../../limner-spatial/described.mjs';
