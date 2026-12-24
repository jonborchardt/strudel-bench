// Shared page bootstrap: initStrudel with the local packs (or the Strudel CDN on GitHub Pages), lib/ loaded into
// the scope, and strudel's own error log routed to the caller. Both index.html and examples.html start here.
import { dump } from '../lib/dump.mjs';
import { packKind, registerSamples } from '../lib/packs.mjs';
import { registerSoundfonts } from './soundfonts.mjs';

/** The local packs this environment has (samples/user/packs.json): `{ name: { sounds, deploy, license } }`; on GitHub Pages only the deployed ones. */
export const localPacks = {};

export function boot({ onError = () => {}, onStatus = () => {} } = {}) {
  const ready = initStrudel({
    sync: true, // worker clock: the only scheduler with setCycle (section jump)
    onEvalError: (e) => onError(e.message),
    prebake: async () => {
      // local packs (npm run samples) when present; otherwise stream from the Strudel CDN like strudel.cc does (github pages)
      const local = await fetch('samples/packs/packs.json').then((r) => (r.ok ? r.json() : null));
      const cdn = local ? null : await fetch('lib/packs.json').then((r) => r.json());
      const packs = local ?? Object.keys(cdn.packs);
      await Promise.all([
        ...packs.map((p) => (local ? strudel.samples(`samples/packs/${p}.json`) : strudel.samples(cdn.packs[p].json, cdn.packs[p].base))),
        strudel.samples('samples/user/strudel.json'),
        fetch('samples/user/packs.json').then((r) => (r.ok ? r.json() : {})).then((idx) => Object.assign(localPacks, idx)),
      ]);
      registerSamples(localPacks); // the packs' named sample definitions, so a part naming one resolves here as it does in the checker
      registerSoundfonts(); // gm_* (the guitars, basses, winds strudel.cc has), streamed on first use
      if (packs.includes('tidal-drum-machines')) strudel.aliasBank(local ? 'samples/packs/tidal-drum-machines-alias.json' : cdn.alias);
      await import('../lib/index.mjs');
      const user = Object.entries(localPacks).map(([n, p]) => `${n} (${packKind(p)})`);
      onStatus(`packs: ${packs.join(', ')}${local ? '' : ' (cdn)'}${user.length ? ` · local packs: ${user.join(', ')}` : ''}`);
    },
  });
  // surface strudel's own error log lines (e.g. "sound not found")
  // the repl's trigger catches a hap that fails to sound (a raw part naming a sound that is not loaded, say) so the rest
  // keeps playing, but it logs that without the error type: match the line too, or the part is just silent
  document.addEventListener('strudel.log', (e) => { if (e.detail.type === 'error' || /^\[(getTrigger|cyclist)\] error/.test(e.detail.message)) onError(e.detail.message); });
  // superdough makes an orbit on its first hap, so a ducking hit (lib/song.mjs `duck`: duckorbit names the ducked part's
  // orbit) whose target has not sounded yet finds none ("duck target orbit n does not exist") and nothing ducks: make the
  // target on demand. On the controller's prototype, so the live scheduler, auditions, the Examples page and the controller
  // Compose rebuilds on its offline render context are all covered. [0, 1] is superdough's default channel pair.
  ready.then((r) => {
    // Hits are scheduled this far ahead of the clock. Strudel's 0.1 s is the gap a main-thread stall has to fit in before
    // the hits due in it are dropped, and querying a 13-part section costs the main thread bursts of 200-400 ms (Fraction
    // math in the pattern engine), so dense sections went silent under load. 0.3 s buys that slack at the price of an edit,
    // a knob or a section jump reaching the ears 0.3 s later.
    r.scheduler.latency = 0.3;
    const C = strudel.getSuperdoughAudioController(), P = Object.getPrototypeOf(C), duck = P.duck;
    if (!P.ducksOnDemand) { P.ducksOnDemand = true; P.duck = function (targets, ...rest) { for (const t of [targets].flat()) this.getOrbit(t, [0, 1]); return duck.call(this, targets, ...rest); }; }
    const getOrbit = P.getOrbit;
    if (!P.saturated) { P.saturated = true; P.getOrbit = function (n, ch) { const fresh = this.nodes[n] == null; const o = getOrbit.call(this, n, ch); if (fresh) saturate(o); return o; }; }
    // The master wall: superdough sums every orbit into one gain straight into the destination, so a downbeat of
    // full-scale 909 samples clips the output. `limit` puts a soft clip between them, on this output and on every one
    // superdough builds later (the offline render context rebuilds the controller), so a render measures what is heard.
    const O = Object.getPrototypeOf(C.output), init = O.initializeAudio;
    if (!O.limited) { O.limited = true; O.initializeAudio = function () { init.call(this); limit(this); }; limit(C.output); }
  });
  return ready;
}

/** Soft clip in the last `1 - knee` of the scale: identity below the knee, a tanh above it, never past ±1. */
export function softClipCurve(n = 8193, knee = 0.8) {
  const c = new Float32Array(n), w = 1 - knee;
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a <= knee ? a : knee + w * Math.tanh((a - knee) / w)); }
  return c;
}

/** The bus saturator's transfer: tanh(k·x)/k, k = 4·amount. A static curve's gain depends on level, so any makeup tuned at one level boosts everything quieter (a whole mix sits near -25 dBFS); normalising the slope at zero to exactly 1 leaves quiet material alone, and the ceiling 1/k only softens peaks. More amount is more harmonics, never more level. Odd, monotonic; 0 is a line.
 *  A WaveShaper clamps its input to ±1, and an orbit's sum goes past that (hence the master wall), which at low amounts would hard-clip a hot bus. So the curve is laid over u = x/R in −1..1 (tanh(k·R·u)/(k·R)) and `saturate` scales by 1/R before the shaper and R after: the end-to-end transfer is tanh(k·x)/k out to ±R. */
export function satCurve(amount, n = 8193, R = 4) {
  const k = 4 * amount * R, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; c[i] = k > 1e-9 ? Math.tanh(k * u) / k : u; }
  return c;
}
const SAT_RANGE = 4;

let satAmount = 0; // the song's `saturate`, read when an orbit is built (live or in an offline render context) and pushed to live orbits on change
/** The bus saturator between an orbit's sum and its output: a unity-slope tanh curve (2x oversampled). Native nodes, one set per orbit, nothing per hit. */
function saturate(orbit) {
  const ac = orbit.audioContext, shaper = new WaveShaperNode(ac, { oversample: '2x' });
  const pre = new GainNode(ac), post = new GainNode(ac); // 1/R and R around the shaper: it clamps at ±1, a hot bus does not
  orbit.summingNode.disconnect(); // was -> output; delay and reverb feed summingNode so they pass through too. setDjf would re-route around this (unused here)
  orbit.summingNode.connect(pre); pre.connect(shaper); shaper.connect(post); post.connect(orbit.output);
  const set = (amount) => { const g = amount ? SAT_RANGE : 1; pre.gain.value = 1 / g; post.gain.value = g; shaper.curve = amount ? satCurve(amount) : null; };
  set(satAmount);
  orbit.saturator = { set };
}
/** Set the amount for every orbit alive and every one built later. */
export function setSaturation(amount) {
  satAmount = amount;
  for (const o of Object.values(strudel.getSuperdoughAudioController()?.nodes ?? {})) o.saturator?.set(amount);
}

/** Re-route a SuperdoughOutput's last gain through a soft clip on its context. */
function limit(output) {
  const ac = output.audioContext, wall = new WaveShaperNode(ac, { curve: softClipCurve(), oversample: '4x' });
  output.destinationGain.disconnect();
  output.destinationGain.connect(wall);
  wall.connect(ac.destination);
  output.limiter = wall;
}

/** Evaluate and start playing `code`; song() files carry their tempo in metadata, bare layer patterns get the default. */
export async function playCode(ready, code) {
  await ready;
  const pat = await strudel.evaluate(code);
  setcps(pat?.strudel?.meta.cps ?? 0.5);
  setSaturation(pat?.strudel?.meta.saturate ?? 0);
  return pat;
}

// build the pattern the way strudel's repl does minus starting it: the transpiler makes the last expression the return value
const evalOnly = (code) => ({ pattern: new Function(`"use strict";return (async () => {${strudel.transpiler(code).output}})()`)() });
/** The pattern `code` evaluates to, without touching the scheduler: sections and total for the transport before play. */
export async function evalCode(ready, code) {
  await ready;
  return evalOnly(code).pattern;
}
/** The plain Strudel `code` reduces to, expanded in the browser (lib/dump.mjs). */
export async function expandCode(ready, code) {
  await ready;
  return dump(code, { modules: [strudel], Pattern: strudel.Pattern, evaluate: evalOnly });
}

/** Nav bar shared by every page; `page` marks the current one. */
/**
 * The header: the three pages a visitor uses, then the tools, then the small print. A local-only tool (it needs the server:
 * the sample workshop writes samples/user/, the catalogue reads every pack's meta) carries `data-local` and stays hidden
 * until a page knows it has the server (Compose reveals them when its /events stream opens); a page that is itself local-only
 * passes `{ local: true }` and shows them at once. Limner ships and is always here, though it is noindex and out of the sitemap.
 */
export function nav(page, { local = false } = {}) {
  const link = (href, name, { minor = false, localOnly = false } = {}) => `<a href="${href}" class="${[page === name ? 'on' : '', minor ? 'minor' : ''].filter(Boolean).join(' ')}"${localOnly ? ` data-local${local ? '' : ' hidden'}` : ''}>${name}</a>`;
  const sep = '<span class="sep" aria-hidden="true"></span>';
  return `<a class="brand" href="./"><img src="web/brand/strudel-bench-horizontal-dark.svg" alt="strudel-bench"></a>${link('./', 'Compose')}${link('examples.html', 'Examples')}${link('listen.html', 'Listen')}${sep}${link('limner.html', 'Limner', { minor: true })}${link('samples.html', 'Samples', { minor: true, localOnly: true })}${link('catalog.html', 'Catalogue', { minor: true, localOnly: true })}${sep}${link('about.html', 'About', { minor: true })}${link('legal.html', 'Legal', { minor: true })}<span class="status" id="status"></span><span class="narrow" role="alert">Made for a desktop browser: this window is too narrow for the mix card and panes.</span>`;
}

/** Site footer shared by every page: author line, links, copyright. */
export function footer() {
  const links = [['GitHub', 'https://github.com/jonborchardt'], ['LinkedIn', 'https://www.linkedin.com/in/borchardt/'], ['YouTube', 'https://www.youtube.com/@JonathanBorchardt'], ['Blog', 'https://jonborchardt.github.io/blog/'], ['RSS', 'https://jonborchardt.github.io/blog/rss.xml']];
  return `<p><strong>Jonathan Borchardt</strong> · Always shippable, always improving</p>
<nav aria-label="links">${links.map(([n, h]) => `<a href="${h}" rel="me noopener">${n}</a>`).join('')}</nav>
<p class="muted">© ${new Date().getFullYear()} Jonathan Borchardt · Always Shippable · Views are my own and do not represent my employer. · <a href="legal.html">Legal &amp; Privacy</a></p>`;
}
