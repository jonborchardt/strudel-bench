// One bench: settings in, packed meshes out.
import { personOf, partsOf, meshPart, packMesh } from '../limner-spatial.mjs';
onmessage = ({ data: { person, which, coarse } }) => {
  try { const { parts } = partsOf(personOf(person), which), meshes = parts.map((q) => packMesh(meshPart(q, parts, coarse))); postMessage({ meshes }, meshes.flatMap((m) => [m.P.buffer, m.I.buffer])); } catch (e) { postMessage({ error: e.message }); }
};
