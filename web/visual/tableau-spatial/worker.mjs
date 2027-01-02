// One bench: settings in, packed meshes out.
import { personOf, partsOf, meshPart, packMesh, loadTheme } from '../limner-spatial.mjs';
let themed = null; // the theme's module, imported once, before the first cut
onmessage = async ({ data: { person, which, coarse, theme } }) => {
  try { if (theme) await (themed ??= loadTheme(theme)); const { parts } = partsOf(personOf(person), which), meshes = parts.map((q) => packMesh(meshPart(q, parts, coarse))); postMessage({ meshes }, meshes.flatMap((m) => [m.P.buffer, m.I.buffer])); } catch (e) { postMessage({ error: e.message }); }
};
