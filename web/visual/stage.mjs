// The stage on the Compose page: a canvas sized to its box, a frame loop that advances the performance from the
// page's clock and draws it, the tap the page puts on each playing part, a debug overlay (?vdebug) and fullscreen.
// Everything musical is in host.mjs and the world; this file is the only one that touches the DOM.
import { createPerformance, eventOf, fallbackScore } from './host.mjs';
import { createDirector, PRESETS } from './director.mjs';
import { compositionOf } from '../../lib/visual.mjs';
import tunnel from './tunnel.mjs';
import ink from './ink.mjs';
import sediment from './sediment.mjs';
import signal from './signal.mjs';
import swarm from './swarm.mjs';
import orrery from './orrery.mjs';
import loom from './loom.mjs';
import growth from './growth.mjs';
import rave from './rave.mjs';
import combo from './combo.mjs';
import train from './train.mjs';
import parlor from './parlor.mjs';
import outrun from './outrun.mjs';
import cabaret from './cabaret.mjs';
import cabaretSpatial from './cabaret-spatial.mjs';
import dish from './dish.mjs';
import faces from './faces.mjs';
import facesSpatial from './faces-spatial.mjs';
import tableau from './tableau.mjs';
import undead from './undead.mjs';
import undeadSpatial from './undead-spatial.mjs';
import coder from './coder.mjs';
import coder2 from './coder2.mjs';
import family from './family.mjs';
import familywheel from './familywheel.mjs';
import wallpaper from './wallpaper.mjs';
import caseboard from './caseboard.mjs';
import crawl from './crawl.mjs';
import kookoo from './kookoo.mjs';
import accretion from './accretion.mjs';
import accretionSpatial from './accretion-spatial.mjs';
import tunnelSpatial from './tunnel-spatial.mjs';
import kaijuSpatial from './kaiju-spatial.mjs';
import fireworksSpatial from './fireworks-spatial.mjs';
import growthSpatial from './growth-spatial.mjs';
import tableauSpatial from './tableau-spatial.mjs';
import boxingSpatial from './boxing-spatial.mjs';
import permafrost from './permafrost.mjs';
import permafrostSpatial from './permafrost-spatial.mjs';
import boxing from './boxing.mjs';
import fireworks from './fireworks.mjs';
import ducks from './ducks.mjs';
import marbles from './marbles.mjs';
import kitchen from './kitchen.mjs';
import kaiju from './kaiju.mjs';
import monolith from './monolith.mjs';
import caldera from './caldera.mjs';
import wonderland from './wonderland.mjs';

export const WORLDS = { tunnel, ink, sediment, signal, swarm, orrery, loom, growth, rave, combo, train, parlor, outrun, cabaret, dish, faces, tableau, undead, coder, coder2, family, familywheel, wallpaper, caseboard, crawl, kookoo, accretion, permafrost, boxing, fireworks, marbles, kitchen, kaiju, ducks, monolith, caldera, wonderland, 'permafrost-spatial': permafrostSpatial, 'accretion-spatial': accretionSpatial, 'tunnel-spatial': tunnelSpatial, 'kaiju-spatial': kaijuSpatial, 'fireworks-spatial': fireworksSpatial, 'growth-spatial': growthSpatial, 'tableau-spatial': tableauSpatial, 'boxing-spatial': boxingSpatial, 'undead-spatial': undeadSpatial, 'faces-spatial': facesSpatial, 'cabaret-spatial': cabaretSpatial };
export { PRESETS };
/** What the score plays: its world, bare (tunnel when it names one that is not built), or the director when it composes two or more worlds. The bare path is exactly the stage before the director existed. */
export const worldOf = (score, opts = {}) => {
  const c = score.composition;
  if (c && c.preset !== 'single' && c.worlds.length > 1) return createDirector(WORLDS, opts);
  return WORLDS[score.world] ?? tunnel;
};
/** The score with the page's pick over its own: a world name plays that world alone, a preset composes it over the score's world and the selection's next-best; null gives the score back. */
export const withPick = (score, pick) => {
  if (!pick) return score;
  if (WORLDS[pick]) { const { composition, ...rest } = score; return { ...rest, world: pick }; }
  if (PRESETS.includes(pick)) { // the song's own cast and visit rate stay: its written worlds (when it wrote two) and its `every`
    const own = score.composition, worlds = own?.worlds?.length > 1 ? own.worlds : null;
    return { ...score, composition: { ...compositionOf(pick, score.world, score.odds ?? {}, worlds), ...(own?.every ? { every: own.every } : {}) } };
  }
  return score;
};

/**
 * `clock()` is the page's: `{ now }` on the audio clock in seconds and `{ cycle }`, the song cycle sounding at that
 * instant (the scheduler's position minus its lookahead, in song cycles even when a section is pinned). Returns the
 * stage: `setScore` (composed at every play; the same identity keeps the world's state, a new one starts it over),
 * `tap(layer, kind)` (the per-part trigger callback), `start`/`pause`/`stop`, `reset` (a discontinuity: seek, pin),
 * `setWorld(name | null)` (the page's pick over the score's, a world or a composition preset, a view setting never
 * written to the song; `world` says which is playing), `fullscreen`, and `debug`.
 */
export function mountStage(box, canvas, { clock, debug = false, solo = null }) { // solo: a layer kind (drums, bass, melody, pad, ...): only its events reach the world, for tuning one job at a time
  const ctx = canvas.getContext('2d');
  let perf = null, score = null, identity = '', running = false, fired = 0, override = null; // override: a world or preset picked on the page, over the score's, never written to the song
  const shown = (sc) => withPick(sc, override);
  const label = (sc) => { const p = shown(sc), c = p.composition; return c && c.preset !== 'single' && c.worlds.length > 1 ? `${c.preset} (${c.worlds.join(' + ')})` : WORLDS[p.world] ? p.world : 'tunnel'; };
  const idOf = (sc) => JSON.stringify([label(sc), sc.seed, sc.palette]);
  const lastAt = {}; // part -> audio time of its last event, for the overlay's "active" list
  // visible: the box is on screen (the stage card open); closed, it has no size and nothing is worth drawing. Measured
  // by the ResizeObserver, never per frame: getBoundingClientRect forces a layout, and at sixty a second it was 17% of
  // the main thread while a song played (profiled 2026-10-09), more than Strudel itself.
  let visible = false;
  const size = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1), r = box.getBoundingClientRect();
    const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    visible = r.width > 0 && r.height > 0;
    return visible;
  };
  new ResizeObserver(() => (running ? size() : idle())).observe(box); // a resize (the stage card opening, fullscreen) clears the canvas, so a still frame is redrawn from state

  size();
  const idle = () => { size(); ctx.clearRect(0, 0, canvas.width, canvas.height); perf?.draw(ctx, canvas.width, canvas.height); };
  const build = (sc) => createPerformance(worldOf(shown(sc)), shown(sc), { w: 16, h: 9 });
  function setScore(next) {
    const id = idOf(next);
    if (perf && id === identity) perf.setScore(shown(next));
    else perf = build(next);
    score = next; identity = id;
    if (!running) idle();
  }
  function setWorld(name) { // null: the score's own pick again; a change starts the chosen world from now, the song playing on
    override = name && (WORLDS[name] || PRESETS.includes(name)) ? name : null;
    if (score) { const id = idOf(score); if (id !== identity) { perf = build(score); identity = id; if (!running) idle(); } }
  }
  function overlay(c) {
    const cl = perf.clock, active = Object.entries(lastAt).filter(([, t]) => c.now - t < 0.4).map(([l]) => l);
    const st = perf.state, scene = st?.children ? `  breath ${(st.breath * st.peak).toFixed(2)}` : '';
    const lines = [`world: ${label(score)}${override ? ` (picked; the song's is ${score.world})` : WORLDS[score.world] ? '' : ` (${score.world} not built)`} (${score.mood})${solo ? `  solo: ${solo}` : ''}${scene}`, `section: ${cl?.section ?? '-'}  bar ${cl ? cl.bar + 1 : '-'}`, `cycle: ${c.cycle.toFixed(2)}`, `events this frame: ${fired}`, `energy: ${cl ? cl.energy.toFixed(2) : '-'}${cl?.riser ? `  riser ${cl.riser.toFixed(1)}` : ''}${cl?.dropout ? '  dropout' : ''}`, `active: ${active.join(' ') || '-'}`];
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.font = `${Math.round(canvas.height / 40)}px ui-monospace, monospace`; ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0 0 0 / .55)'; ctx.fillRect(0, 0, canvas.height * 0.42, lines.length * canvas.height / 32 + 8);
    ctx.fillStyle = '#9f9'; lines.forEach((l, i) => ctx.fillText(l, 6, 6 + i * canvas.height / 32));
    ctx.restore();
  }
  function frame() {
    if (!running) return;
    const shown = visible, c = clock();
    fired = perf.advance(c.now, c.cycle); // the state always advances, so opening the card later shows the song where it is
    if (shown) { perf.draw(ctx, canvas.width, canvas.height); if (stage.debug) overlay(c); }
    requestAnimationFrame(frame);
  }
  const stage = {
    debug,
    get perf() { return perf; }, // for headless checks
    get score() { return score; },
    get world() { return score ? label(score) : null; }, // what is actually playing: the page's pick, else the score's world or composition
    setScore, setWorld,
    tap: (layer, kind, samples) => (hap, now, cps, t) => { if (!perf) return; const e = eventOf(hap, layer, kind, t, samples); if (solo && e.kind !== solo) return; perf.push(e); if (layer) lastAt[layer] = t; },
    start() { if (!perf) setScore(fallbackScore()); perf.rebase(); if (!running) { running = true; requestAnimationFrame(frame); } },
    pause() { running = false; perf?.flush(); },
    stop() { running = false; perf?.reset(); idle(); },
    reset() { perf?.reset(); if (!running) idle(); },
    fullscreen() { return document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen?.(); },
  };
  return stage;
}
