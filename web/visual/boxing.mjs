// boxing: a ring in side view, fixed camera, the song as the fight. Two fighters (limner figures, bare-chested, the
// red corner on the left and the blue on the right, heads turned to each other) stand in a roped ring under a light
// rig, a crowd in silhouette rows behind them and the front row's heads along the bottom edge.
//   kick (impulse, pulse)     red lands a body shot: the glove is at blue's belly on the hit frame, blue folds after
//   snare/clap (impact)       blue lands a head shot: the glove is on red's cheek on the hit frame, the head snaps after
//   hats (grain)              footwork: every hat a step along the ropes, the two taking the hop in turn
//   lead (line, counter)      a flashbulb in the crowd, the pitch its place from left to right
//   bass (ground)             the crowd's sway: every note throws the whole stand the other way
//   pad, fx (field, transition)  the light rig flares
//   riser (the clock's)       both wind up: the rear glove cocked back further every bar, the crowd on its feet
//   boundary                  the bell under the round card rings; a low-energy section opens with two bars on their stools
//   dropout                   a clinch
//   the last bar              the knockout: one goes down and stays down, the other's arms go up, the bulbs go off
// The world only learns of a hit when it sounds, so a punch has no anticipation: the arm is out on the frame of the
// onset and what plays afterwards is the recoil (`fold` follows `hurt` a few frames behind) and the arm coming home.
// What is scripted (who wins, which way a round walks, the knockout's bulbs) is a hash of the seed and the section
// or frame, never the running generator, so a seek and a play agree.
//
// The figures: limner draws the body, the head and the legs, and `arm` (limner's own) draws the arms, but where the
// arms go is posed here every frame: limner's props are fixed poses and a punch is a moving target. `figureOps` takes
// the two hanging arms limner ends every figure with off the op list and returns the posed pair beside it (this leans
// on limner's op order: the test holds it). A seated fighter is the same figure with `build.legs` short (a sitter seen from the front).
import { clamp, lerp, decay, ease, hsla, seed, rand, paletteOf, DEFAULT_SLOT } from './kit.mjs';
import { portraitOps, drawOn, characterOf, arm, feetY, ellipse, line, stroke } from './limner.mjs';

const TALL = 0.6, FLOOR = 0.84, UNITS = 966; // a fighter's height and the ring floor (of the canvas height); a standing figure in sheet units, the world's unit: x from the ring's centre, heights above the floor
const GAP = 560, CLINCH = 250, CORNER = 1000, WALK = 520, PACE = 60; // feet apart when boxing and in a clinch; the stools; how far the pair's centre may walk, and a step
const BELLY = [75, 538], CHEEK = [55, 843]; // where a glove lands on the other: short of their centre line, above the floor
const SIT = 0.68; // a seated figure's legs
const RED = '#b3202a', BLUE = '#2b4b8f';
const GUARD = { 1: { e: [318, 520], w: [352, 392] }, [-1]: { e: [120, 530], w: [236, 404] } }; // the lead (+1, the opponent's side) and rear arm at rest: elbow and wrist on the sheet, the figure facing +x
const COCKED = { e: [40, 470], w: [-40, 400] }, UP = (sd) => ({ e: [200 + 130 * sd, 300], w: [200 + 118 * sd, 170] });
const ROWS = [0.27, 0.35, 0.44, 0.54, 0.65]; // the crowd's rows: each one's shoulder line, back to front

const hash = (a, b) => { let t = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35); t ^= t >>> 15; t = Math.imul(t, 0x2c1b3c6d); return ((t ^ (t >>> 12)) >>> 0) / 4294967296; };
const gapOf = (s) => lerp(GAP, CLINCH, s.clinch); // feet apart
const mixP = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

const fighter = (who, dir, glove, takes) => ({ who, dir, glove, takes, punch: 0, hand: 1, aim: takes === 'head' ? 'body' : 'head', hurt: 0, fold: 0, hop: 0 });
/** A boxer out of a limner character: stripped to the waist, the corner's colour on the trunks. */
const boxer = (s, col) => ({ ...characterOf(s, 'none', 0.5), top: { style: 'bare' }, jacket: { style: 'none' }, hat: { style: 'none' }, glasses: null, accessories: [], details: [], props: [], body: { width: 1 }, build: {}, pants: { style: 'trousers', color: col }, shoes: { color: '#e8e2d6' } });

/** One glove on a wrist, pointing the way the forearm does. */
function glove(wx, wy, e, col) {
  const dx = wx - e[0], dy = wy - e[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, cx = wx + ux * 46, cy = wy + uy * 46;
  return [line(wx + uy * 30, wy - ux * 30, wx - uy * 30, wy + ux * 30, stroke('#e8e2d6', 26)), ellipse(cx, cy, 60, 54, { fill: col }), ellipse(cx - ux * 12, cy - 42, 24, 20, { fill: col }), ellipse(cx + ux * 14, cy - 20, 20, 11, { fill: '#fff', op: 0.22 })];
}

/** A figure in two op lists: the body without the two hanging arms limner ends every figure with (the last thing in its body group: everything between its last two pops), and the arms posed, `arms` being `{ [-1]: { e, w, lift }, 1: … }`. Apart, so both fighters' gloves can be drawn over both bodies. The body group is the identity here (no bodyX, no bodyTilt), so the arms need no group of their own. */
export function figureOps(p, arms, col) {
  const ops = portraitOps(p), end = ops.findLastIndex((o) => o.k === 'pop'), head = ops.findLastIndex((o, i) => i < end && o.k === 'pop');
  return { body: [...ops.slice(0, head + 1), ...ops.slice(end)], arms: [-1, 1].flatMap((sd) => arm(p, sd, { lift: arms[sd].lift, elbow: arms[sd].e, wrist: arms[sd].w, hand: (wx, wy) => glove(wx, wy, arms[sd].e, col) })) };
}

/** Where a fighter is this frame: feet x, how far off the floor, the lean about the feet (forward positive), the legs' build. */
function placeOf(s, f) {
  const out = f.dir * (gapOf(s) / 2 + (f.takes === 'head' ? 40 : 90) * f.fold), down = f === s[s.lose] ? s.fall : 0;
  return { x: lerp(s.c - out, -f.dir * CORNER, s.sit), up: 16 * f.hop + 70 * down, lean: (f.takes === 'head' ? -0.14 : -0.08) * f.fold * (1 - down) + 0.07 * clamp(f.punch * 1.6) + 0.1 * s.clinch - 0.1 * s.wind - 1.45 * down, legs: lerp(1, SIT, s.sit) };
}

function hit(s, from, to, life = 1) {
  from.punch = 1; from.hand = -from.hand;
  if (s.sit > 0.12 || s.clinch > 0.5) return; // on the stools, and on the way out from them, it is shadow boxing: the arm goes, nothing lands
  to.hurt = 1;
  const [dx, up] = from.aim === 'body' ? BELLY : CHEEK;
  s.stars.push({ x: s.c - to.dir * (gapOf(s) / 2 - dx), y: up, life }); if (s.stars.length > 6) s.stars.shift();
}
const bulb = (s, x, row) => { s.bulbs.push({ x, row, life: 1 }); if (s.bulbs.length > 16) s.bulbs.shift(); };

/** What the fight reads off the score: who hits (each part's slot), the sections sat out on the stools (never the last: that round is fought to its end) and the knockout's bar. */
const rounds = ({ cast = {}, sections = [] }) => { const top = Math.max(0.01, ...sections.map((x) => x.energy)); return { slotOf: Object.fromEntries(Object.entries(cast).map(([n, c]) => [n, c.slot])), rest: sections.map((x, i) => i < sections.length - 1 && x.energy < 0.35 * top), lastBar: (sections.at(-1)?.bars ?? Infinity) - 1 }; };

export default {
  name: 'boxing',

  init(score, rng) {
    const s = { pal: paletteOf(score, rng), ...rounds(score), seedN: score.seed ?? 1,
      t: 0, section: -1, c: 0, cTo: 0, walk: 1, steps: 0, sit: 1, clinch: 0, wind: 0, ko: 0, fall: 0, win: 0,
      sway: 0, swayTo: 1, surge: 0, glow: 0, bell: 0, energy: 0.5, lo: 127, hi: 0, stars: [], bulbs: [], crowd: [] };
    seed(s, rng);
    s.a = fighter(boxer(s, RED), 1, RED, 'head'); s.b = fighter(boxer(s, BLUE), -1, BLUE, 'body');
    s.lose = hash(s.seedN, 99) < 0.5 ? 'a' : 'b';
    s.crowd = [...ROWS, 0].map((_, r) => { const out = []; for (let x = -0.03 - 0.02 * rand(s); x < 1.82; x += 0.045 + 0.012 * r + 0.014 * rand(s)) out.push({ x, tall: 0.8 + 0.4 * rand(s), ph: rand(s) * 6.28 }); return out; }); // x in canvas heights; the sixth row is the front one, this side of the ring
    return s;
  },

  /** An edit while it plays: the same fight, over the rounds as they are now. */
  rescore(s, score) { Object.assign(s, rounds(score)); },

  step(s, dt, events, clock) {
    s.t += dt;
    const ix = Math.max(0, clock.index), { a, b } = s;
    if (ix !== s.section) { s.section = ix; s.walk = hash(s.seedN, ix) < 0.5 ? -1 : 1; } // a round's own direction: the script, the same after a seek
    if (clock.boundary) s.bell = 1;
    const ko = clock.index === s.rest.length - 1 && clock.bar >= s.lastBar, winner = s.lose === 'a' ? b : a;
    if (ko && !s.ko) { winner.aim = 'head'; s.sit = s.clinch = 0; s.cTo = 350 * s[s.lose].dir; hit(s, winner, s[s.lose], 1.6); } // the last bar opens on the punch that ends it, and the loser goes down toward the middle of the ring, not through the ropes
    s.ko = ko ? s.ko + dt : 0;
    if (s.ko && Math.floor(s.ko * 60) % 5 === 0) { const n = Math.floor(s.ko * 12); bulb(s, hash(s.seedN, n), Math.floor(hash(n, s.seedN) * ROWS.length)); } // and the stand's cameras go off, twelve a second
    s.fall = ease(s.fall, ko ? 1 : 0, ko ? 3 : 2, dt); s.win = ease(s.win, s.ko > 0.5 ? 1 : 0, 4, dt);
    s.sit = ease(s.sit, s.rest[ix] && clock.bar < 2 && !ko ? 1 : 0, 2.5, dt); // the corner break is two bars, then they are back in the middle: a whole quiet section on the stools was two people sat apart
    s.clinch = ease(s.clinch, clock.dropout && !ko && !s.rest[ix] ? 1 : 0, 5, dt); // a dropout on the stools is just the stools
    s.wind = ease(s.wind, clock.riserBars && clock.riser > 0 ? clamp(1 - clock.riser / clock.riserBars + 0.25) : 0, 6, dt);
    s.energy = ease(s.energy, clock.energy, 2, dt);
    s.c = ease(s.c, s.cTo, 14, dt); s.sway = ease(s.sway, s.swayTo, 9, dt);
    s.surge = decay(s.surge, 4, dt); s.glow = decay(s.glow, 3, dt); s.bell = decay(s.bell, 1.6, dt);
    for (const f of [a, b]) { f.punch = decay(f.punch, 8, dt); f.fold = ease(f.fold, f.hurt, 30, dt); f.hurt = decay(f.hurt, 5, dt); f.hop = decay(f.hop, 10, dt); }
    for (const st of s.stars) st.life = decay(st.life, 14, dt);
    for (const bl of s.bulbs) bl.life = decay(bl.life, 7, dt);
    for (const e of events) {
      let slot = s.slotOf[e.layer] ?? DEFAULT_SLOT[e.kind] ?? 'grain';
      if (slot === 'impulse') slot = e.role === 'impact' ? 'snare' : e.role === 'grain' ? 'grain' : 'kick';
      else if (slot === 'grain' && e.note !== null && e.note < 48) slot = 'ground'; // a raw part: a low note is the bass
      if (ko && (slot === 'kick' || slot === 'snare')) { s.surge = 1; continue; } // it is over: the drums are the stand jumping
      if (slot === 'kick') { a.aim = 'body'; hit(s, a, b); }
      else if (slot === 'snare') { b.aim = 'head'; hit(s, b, a); }
      else if (slot === 'grain') { // a step: the pair moves a pace along the ropes and turns at the end of its walk, one of them taking the hop
        (s.steps++ % 2 ? b : a).hop = 1;
        if (s.sit < 0.5 && !ko) { if (Math.abs(s.cTo + s.walk * PACE) > WALK) s.walk = -s.walk; s.cTo += s.walk * PACE; }
      } else if (slot === 'ground') { s.swayTo = -s.swayTo; s.surge = 1; }
      else if (slot === 'line' || slot === 'counter') { // a bulb where the note sits in the register heard so far
        if (e.note !== null) { s.lo = Math.min(s.lo, e.note); s.hi = Math.max(s.hi, e.note); }
        bulb(s, e.note === null || s.hi === s.lo ? rand(s) : lerp(0.05, 0.95, (e.note - s.lo) / (s.hi - s.lo)), Math.floor(rand(s) * ROWS.length));
      }
      else s.glow = 1; // the pad and the fx: the rig
    }
  },

  draw(s, ctx, w, h) {
    const { hue } = s.pal, floor = h * FLOOR, K = (h * TALL) / UNITS, X0 = w / 2, L = w * 0.07, R = w * 0.93, lit = 0.5 + 0.5 * s.glow;
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = hsla(hue, 30, 7 + 3 * s.glow); ctx.fillRect(0, 0, w, h); // the hall

    // the rig: a truss, five lamps, their cones through the haze
    ctx.fillStyle = hsla(hue, 12, 16); ctx.fillRect(0, h * 0.045, w, h * 0.012); ctx.fillRect(0, h * 0.075, w, h * 0.008);
    for (let i = 0; i < 24; i++) ctx.fillRect(w * (i / 23) - h * 0.003, h * 0.045, h * 0.006, h * 0.038);
    for (let i = 0; i < 5; i++) {
      const x = w * (0.14 + 0.18 * i);
      ctx.fillStyle = hsla(48, 60, 96, 0.035 + 0.05 * lit); ctx.beginPath(); ctx.moveTo(x - h * 0.02, h * 0.1); ctx.lineTo(x + h * 0.02, h * 0.1); ctx.lineTo(x + h * 0.26, floor); ctx.lineTo(x - h * 0.26, floor); ctx.fill();
      ctx.fillStyle = hsla(48, 80, 60 + 35 * lit); ctx.fillRect(x - h * 0.028, h * 0.083, h * 0.056, h * 0.02);
    }

    // the crowd: silhouette rows, the far ones in haze; the bass throws them, the riser and a knockout stand them up
    const lift = h * (0.014 * s.surge + 0.03 * s.wind + 0.03 * clamp(s.ko)), bounce = h * 0.005 * (0.4 + s.energy);
    const row = (base, r, people, fill) => {
      const hw = h * (0.02 + 0.006 * r), dx = h * 0.016 * s.sway * (0.6 + 0.25 * r);
      ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(-h * 0.1, h); ctx.lineTo(-h * 0.1, base);
      for (const p of people) {
        const cx = p.x * h + dx, y = base - lift * p.tall - bounce * Math.sin(s.t * 3.1 + p.ph), sh = hw * 0.9, hh = hw * 1.9 * p.tall;
        ctx.lineTo(cx - hw, y); ctx.quadraticCurveTo(cx - hw * 0.9, y - sh, cx - hw * 0.4, y - sh);
        ctx.bezierCurveTo(cx - hw * 0.85, y - sh - hh, cx + hw * 0.85, y - sh - hh, cx + hw * 0.4, y - sh);
        ctx.quadraticCurveTo(cx + hw * 0.9, y - sh, cx + hw, y);
      }
      ctx.lineTo(w + h * 0.1, base); ctx.lineTo(w + h * 0.1, h); ctx.fill();
    };
    ROWS.forEach((y, r) => row(h * y, r, s.crowd[r], hsla(hue, 26 - 3 * r, 19 - 2.6 * r + 4 * s.glow)));
    for (const bl of s.bulbs) { // a flashbulb: a hard white point, four rays and a disc of light on the heads round it
      if (bl.life < 0.03) continue;
      const x = bl.x * w, y = h * (ROWS[bl.row] - 0.045), r = h * 0.075 * bl.life;
      ctx.fillStyle = hsla(210, 60, 92, 0.3 * bl.life); ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - r * 2.4, y); ctx.lineTo(x, y - r * 0.16); ctx.lineTo(x + r * 2.4, y); ctx.lineTo(x, y + r * 0.16); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x, y - r * 1.6); ctx.lineTo(x + r * 0.16, y); ctx.lineTo(x, y + r * 1.6); ctx.lineTo(x - r * 0.16, y); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, 6.3); ctx.fill();
    }

    // the round card and the bell under it
    const cardW = h * 0.34, ring = s.bell * Math.sin(s.t * 38);
    ctx.fillStyle = hsla(hue, 20, 5); ctx.fillRect(X0 - cardW / 2, h * 0.012, cardW, h * 0.085);
    ctx.fillStyle = hsla(44, 90, 55 + 40 * s.bell); ctx.font = `bold ${Math.round(h * 0.062)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`ROUND ${s.section + 1}`, X0, h * 0.057);
    ctx.save(); ctx.translate(X0, h * 0.1); ctx.rotate(0.5 * ring);
    ctx.fillStyle = hsla(44, 70, 45 + 40 * s.bell); ctx.beginPath(); ctx.moveTo(-h * 0.008, 0); ctx.lineTo(h * 0.008, 0); ctx.quadraticCurveTo(h * 0.03, h * 0.035, h * 0.04, h * 0.07); ctx.lineTo(-h * 0.04, h * 0.07); ctx.quadraticCurveTo(-h * 0.03, h * 0.035, -h * 0.008, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(h * 0.02 * ring, h * 0.075, h * 0.012, 0, 6.3); ctx.fill();
    ctx.restore();
    if (s.bell > 0.05) { ctx.strokeStyle = hsla(44, 90, 80, s.bell); ctx.lineWidth = h * 0.006; for (const k of [1, 1.7]) for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(X0, h * 0.14, h * (0.07 + 0.09 * (1 - s.bell)) * k, sd > 0 ? -0.6 : Math.PI - 0.6, sd > 0 ? 0.6 : Math.PI + 0.6); ctx.stroke(); } } // the sound of it, leaving

    // the ring: the far ropes and the corner posts, then the canvas and its apron
    const ropes = [0.13, 0.26, 0.39].map((y) => floor - h * y);
    ropes.forEach((y, i) => { ctx.fillStyle = ['#d8d2c4', BLUE, RED][i]; ctx.fillRect(L, y - h * 0.005, R - L, h * 0.01); });
    for (const [x, col] of [[L, RED], [R, BLUE]]) {
      ctx.fillStyle = hsla(hue, 8, 30); ctx.fillRect(x - h * 0.012, floor - h * 0.43, h * 0.024, h * 0.43);
      ctx.fillStyle = col; for (const y of ropes) ctx.fillRect(x - h * 0.022, y - h * 0.035, h * 0.044, h * 0.07);
    }
    ctx.fillStyle = hsla(hue, 14, 62 + 14 * lit); ctx.fillRect(0, floor, w, h * 0.025); // the canvas, lit
    ctx.fillStyle = hsla(hue, 30, 15); ctx.fillRect(0, floor + h * 0.025, w, h);
    ctx.fillStyle = hsla(hue, 30, 11); for (let x = 0; x < w; x += h * 0.09) ctx.fillRect(x, floor + h * 0.025, h * 0.03, h); // the apron's pleats
    ctx.fillStyle = RED; ctx.fillRect(0, floor + h * 0.045, w * 0.5, h * 0.014); ctx.fillStyle = BLUE; ctx.fillRect(w * 0.5, floor + h * 0.045, w * 0.5, h * 0.014);
    if (s.sit > 0.02) for (const sd of [-1, 1]) { // the stools
      const x = X0 + sd * (CORNER + 40) * K, y = floor - 300 * K; ctx.globalAlpha = clamp(s.sit * 2);
      ctx.fillStyle = hsla(hue, 10, 70); ctx.fillRect(x - 170 * K, y, 340 * K, 34 * K); ctx.fillRect(x - 150 * K, y, 22 * K, 300 * K); ctx.fillRect(x + 128 * K, y, 22 * K, 300 * K); ctx.globalAlpha = 1;
    }

    // the fighters: both bodies, the stars where the blows landed, then both pairs of arms, so a glove lies on the body it hit and on its star
    const place = [placeOf(s, s.a), placeOf(s, s.b)], d = Math.abs(place[1].x - place[0].x), // d over 760 is out of reach (the stools, the walk out from them): a punch goes at the air ahead
       winner = s.lose === 'a' ? s.b : s.a;
    const figures = [s.a, s.b].map((f, i) => {
      const pl = place[i];
      const down = f === s[s.lose] ? s.fall : 0, up = f === winner ? s.win : 0, head = f.takes === 'head' ? f.fold : 0, body = f.fold - head, breath = Math.sin(s.t * 2.2 + f.dir);
      const p = { ...f.who, build: { legs: pl.legs }, mouth: { ...f.who.mouth, open: Math.max(f.fold, down), smile: up * 0.6 }, eyes: { ...f.who.eyes, openness: (f.who.eyes.openness ?? 1) * (1 - 0.85 * Math.max(f.fold, down)), look: { x: 0.6, y: 0 } },
        pose: { headX: -34 * head - 20 * s.clinch, headY: 4 * breath - 8 * head + 60 * body - 14 * up, headTilt: -0.4 * head + 0.25 * body + 0.2 * s.clinch - 0.3 * down, bodyX: 0, bodyTilt: 0, turn: 0.8 - 1.3 * head - 0.7 * up, shoulder: 0.3 * f.hand * clamp(f.punch * 1.6) } };
      const fy = feetY(p), u = clamp(f.punch * 1.6), c = Math.cos(pl.lean), sn = Math.sin(pl.lean); // u: the arm is all the way out for the first frames of a punch, then comes home
      const local = (fwd, above) => [200 + fwd * c - above * sn, fy - fwd * sn - above * c]; // a point `fwd` ahead of the feet and `above` the floor, on this leaning figure's own sheet
      const mark = f.aim === 'body' ? BELLY : CHEEK, [tx, ty] = d > 760 ? [470, f.aim === 'head' ? 340 : 420] : local(d - mark[0] - 60, mark[1]), hold = [local(d + 60, 660), local(d - 110, 520)];
      const arms = {};
      for (const sd of [-1, 1]) {
        let e = [GUARD[sd].e[0], GUARD[sd].e[1] + 5 * breath], wr = [GUARD[sd].w[0], GUARD[sd].w[1] + 5 * breath];
        if (sd < 0) { e = mixP(e, COCKED.e, s.wind); wr = mixP(wr, COCKED.w, s.wind); }
        const H = hold[sd > 0 ? 0 : 1]; e = mixP(e, [(200 + 86 * sd + H[0]) / 2, (398 + H[1]) / 2 + 30], s.clinch); wr = mixP(wr, H, s.clinch);
        if (f.hand === sd) { e = mixP(e, [(200 + 86 * sd + tx) / 2, (398 + ty) / 2 + 24], u); wr = mixP(wr, [tx, ty], u); }
        e = mixP(e, UP(sd).e, up); wr = mixP(wr, UP(sd).w, up);
        arms[sd] = { e, w: wr, lift: lerp(0.5, 1, up) };
      }
      return { ...figureOps(p, arms, f.glove), on: () => { ctx.translate(X0 + pl.x * K, floor - pl.up * K); ctx.scale(f.dir * K, K); ctx.rotate(pl.lean); ctx.translate(-200, -fy); } };
    });
    const paint = (part) => { for (const fg of figures) { ctx.save(); fg.on(); drawOn(ctx, fg[part], 1); ctx.restore(); } };
    paint('body');
    for (const st of s.stars) { // the blow: a star where it landed
      if (st.life < 0.04) continue;
      const x = X0 + st.x * K, y = floor - st.y * K, r = h * 0.085 * Math.sqrt(st.life);
      ctx.fillStyle = hsla(50, 100, 70 + 28 * clamp(st.life)); ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832 + st.x, rr = i % 2 ? r * 0.42 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.fill();
    }
    paint('arms');

    // the front row, backs of heads along the bottom edge
    row(h * 1.02, 5, s.crowd[5], hsla(hue, 30, 3));
    ctx.restore();
  },
};
