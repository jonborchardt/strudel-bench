// One bench of the shop (bench.mjs): settings and a part's number in, one packed mesh out.
import { personOf } from './person.mjs';
import { partsOf, meshPart, packMesh } from './sculpt.mjs';
const known = new Map(); // the last few people taken apart: every part of a person comes through here
onmessage = ({ data: { person, which, i, coarse, slice } }) => {
  try {
    const key = JSON.stringify([person, which]); let parts = known.get(key);
    if (!parts) { parts = partsOf(personOf(person), which).parts; if (known.size > 5) known.delete(known.keys().next().value); known.set(key, parts); }
    const m = packMesh(meshPart(parts[i], parts, coarse, slice)); postMessage({ mesh: m }, [m.P.buffer, m.I.buffer]);
  } catch (e) { postMessage({ error: e.message }); }
};
