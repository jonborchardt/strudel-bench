// The final version: version 5's answers as they are, but for one phrase. `BACK` names the phrases that version 5 gave up as
// something no setting can say and version 4 had said with a pose; there version 4's own answer stands, word for word. Data only.
import { settle } from './translate.mjs'; import { DESCRIBED4 } from './described-v4.mjs'; import { DESCRIBED5, MORE5 } from './described-v5.mjs'; import { ORDINARY5 } from './ordinary-v5.mjs';
export const BACK = [[3, 'rigid and miserly']];
const restored = (d, i) => { let raw = d.raw; for (const [n, words] of BACK) if (n === i) { const old = DESCRIBED4[i].raw, how = ['from', 'near', 'no'].find((k) => old[k].some((e) => e[0] === words)), rest = (k) => raw[k].filter((e) => !words.includes(e[0])); raw = { ...raw, from: rest('from'), near: rest('near'), no: rest('no') }; raw[how].push(old[how].find((e) => e[0] === words)); } return raw === d.raw ? d : { ...settle(raw), raw }; };
export const FINAL = DESCRIBED5.map(restored), ORDINARY_FINAL = ORDINARY5, MORE_FINAL = MORE5;
