// ducks: an 8-bit duck hunt at a marsh that the song is playing. Ducks flush from the reeds and fly the sky over the
// water; a crosshair, the player, chases them; a spaniel on the bank barks them up, swims out for what falls and has
// an opinion about what gets away. 135 lines tall, every shape whole pixels of that, a fixed console palette.
// It is a game, not a set of effects: the crosshair really chases (with a lag and a recoil), a shot really hits or
// misses by where the crosshair is when the kick lands, a shell more than there are ducks, and what the board says is what happened.
// What each thing does:
//   the crosshair    slides after its duck, and off a hit (sometimes off a miss) jumps to the next
//   kick (pulse)     a shot: the sky flashes, a shell is spent, the duck under the crosshair is hit or it is a miss;
//                    out of shells, the ducks left get away. With nothing up the shot goes into the reeds and puts the next ones up.
//   snare (impact)   the dog barks and every duck in the air startles: it turns round. No kick for two bars: the
//                    snare is the trigger too.
//   lead (line)      with nothing up, a note flushes the next ducks (pitch is how high they fly); with ducks up, each
//                    note sends them to that note's height
//   bass (ground)    the ripples run, and everything in the air ducks under the note and puts on speed
//   hats, the rest   every wing beats once, the reeds sway one step and the dog's tail wags
//   the beat         what flies bobs to it (a duck dips on every beat, a pterodactyl's swoop bottoms on the bar line), darters dart on it and hover off it, the clouds move a step, the dog nods
//   pad (field)      the water glints
//   a section        a round: ROUND n and the day moves on (dawn, morning, noon, gold, dusk, night); the last bar
//                    flushes nothing, the last half bar is the tally (BAG 5/7, and the dog's opinion of it); later and
//                    louder rounds fly faster against a slower hand
//   a flush          two at least, three when it is loud or late, four in a climax; a shell more than there are
//   the song         works up through seven stages, a seventh of its sections each, unannounced: ducks, geese, balloons,
//                    a hot-air balloon among them, sea monsters, pterodactyls, then saucers and rockets (each is described at KIND).
//                    A flush is mostly the stage reached, sometimes an earlier one.
//   no trigger for two bars, or a dropout: nobody is playing. Nothing flushes and the dog goes to sleep.
//   the last bar     GAME OVER and the score
// A duck that is hit drops into the water and floats until the dog has swum out and brought it in.
// Everything is state made by the onsets, from the state's own generator: the same song and seed play the same game,
// and a seek starts the game again at that round with the score at nought.
import { lerp, ease, decay, clamp, seed, rand, DEFAULT_SLOT } from './kit.mjs';

const V = 135, HZ = 60, CT = 96, HUD = 112, NOM = 240, REST = 78, FLOAT = 80, HOME = 0.09; // lines: the picture, the horizon, the bank's top, the board's top; the width a hit is judged at; where the crosshair waits, over the reeds; where a duck floats; the dog's place on the bank (of the width)
const C = { K: '#000000', W: '#fcfcfc', R: '#d82800', Y: '#fcb800', O: '#e45c10', B: '#883000', T: '#fca044', G: '#bcbcbc', D: '#747474', L: '#a4e4fc', N: '#0000bc', F: '#0078f8', M: '#501800', g: '#00a800', d: '#005800', E: '#f8d878', C: '#00e8d8' };
// per round, the hour: sky, the sky in a shot's flash, the far shore, the water, the sun
const HOURS = [['#fca4a4', '#fce0d8', '#a85870', '#6888fc', C.E], ['#3cbcfc', '#a4e4fc', '#00a844', '#0078f8', C.W], ['#a4e4fc', '#fcfcfc', '#58d854', '#3cbcfc', C.W], ['#fca044', '#fce0a8', '#ac7c00', '#6888fc', C.Y], ['#9878f8', '#d8b8f8', '#4428bc', '#0058f8', C.O], ['#0000bc', '#6888fc', '#000058', '#0000a8', C.W]];
const KINDS = ['mallard', 'teal', 'white'];
// what there is to shoot at, each its own thing in the sky, not a bird in another coat:
//   ducks      up out of the reeds, back and forth across the sky; a lead note sends them to its height
//   geese      a V that comes in from one side high over the far shore and is gone out of the other
//   balloons   let go from the reeds: they only rise, swaying, and are lost off the top
//   hot air    a big one drifting in from the side, slow, the easy shot
//   sea monster a head on a long neck up out of the water, humps behind it, looking about; left alone it goes back under
//   pterodactyl big, in from the side on a long swoop down to the water and back up, and out the other side
//   saucer     comes down out of the top of the sky and stays up there, hovering and darting; a lead note and it is somewhere else
//   rocket     a streak across the very top
// pts; v: speed against a mallard's; from: reeds | side | above | water; dive: it leaves downwards; cross: flies out of the far side instead of turning at it; rise: lines a second it climbs, for ever;
// sky: the band it keeps to (else the lead's pitch); weave and per: how far it bobs and how many times a beat, lowest on the beat (a pterodactyl's swoop bottoms on the bar line);
// slow: its wings beat on the beat, not the hats; lazy: slow to change height; dart: hovers and darts; blink: a lead note moves it;
// big: drawn that many times its sprite; face: turns to fly the way it faces; box: the half box a shot must land in; fall: a hit drops it into the water, else it bursts (in that colour)
const KIND = {
  mallard: { pts: 500, v: 1, from: 'reeds', weave: 5, per: 1, face: true, box: [8, 6], fall: true },
  teal: { pts: 1000, v: 1.3, from: 'reeds', lazy: true, face: true, box: [8, 6], fall: true },
  white: { pts: 1500, v: 1, from: 'reeds', dart: true, face: true, box: [8, 6], fall: true },
  goose: { pts: 400, v: 1.1, from: 'side', cross: true, sky: [16, 34], face: true, box: [8, 6], fall: true },
  balloon: { pts: 300, v: 0.25, from: 'reeds', rise: 20, box: [6, 7] },
  hotair: { pts: 800, v: 0.3, from: 'side', cross: true, sky: [26, 40], weave: 3, per: 0.25, big: 2, slow: true, box: [14, 17], burst: C.R },
  serpent: { pts: 2000, v: 0.3, from: 'water', sky: [40, 54], weave: 3, per: 0.5, dive: true, slow: true, face: true, box: [8, 6], fall: true },
  ptero: { pts: 3000, v: 1.1, from: 'side', cross: true, sky: [30, 36], weave: 20, per: 0.25, big: 2, slow: true, face: true, box: [26, 13], fall: true },
  saucer: { pts: 4000, v: 1, from: 'above', sky: [10, 30], dart: true, blink: true, box: [8, 5], burst: C.C },
  rocket: { pts: 5000, v: 2.2, from: 'side', cross: true, sky: [8, 22], face: true, box: [8, 5], burst: C.Y },
};
const TINTS = [C.R, C.Y, C.C, '#f878f8'], BPAL = TINTS.map((b) => ({ ...C, b }));
const DUCK = { mallard: { b: C.B, h: C.g, w: C.M, y: C.Y, c: C.W, k: C.K }, teal: { b: C.G, h: C.O, w: C.F, y: C.K, c: C.G, k: C.K }, white: { b: C.W, h: C.W, w: C.G, y: C.O, c: C.W, k: C.K }, goose: { b: C.D, h: C.K, w: C.M, y: C.K, c: C.W, k: C.W } };

const hash = (a, b = 0) => { let t = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b); t = Math.imul(t ^ (t >>> 15), 0x2c1b3c6d); t = Math.imul(t ^ (t >>> 12), 0x297a2d39); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
const sprite = (rows) => { const runs = []; if (rows.some((r) => r.length !== rows[0].length)) throw new Error('ragged sprite: ' + rows[0]); rows.forEach((r, y) => { for (let x = 0; x < r.length;) { const c = r[x]; let n = 1; while (r[x + n] === c) n++; if (c !== '.') runs.push([c, x, y, n]); x += n; } }); return { runs, w: rows[0].length, h: rows.length }; };
const FLAP = [sprite([ // wings up, wings down: one duck, three liveries
  '.....ww.........',
  '....wwww........',
  '...wwww...hh....',
  '..bbbbbbbchhk...',
  '.bbbbbbbbbhhyy..',
  'cbbbbbbbbb......',
  '..bbbbbbb.......',
  '................',
  '................']), sprite([
  '................',
  '................',
  '..........hh....',
  '..bbbbbbbchhk...',
  '.bbbbbbbbbhhyy..',
  'cbbbbbbbbb......',
  '..bbwwwwb.......',
  '....wwww........',
  '.....ww.........'])];
const OTHER = { // what is not a duck
  serpent: [sprite(['....g.g.g.....', '...gggggggg...', '..ggggWKgggg..', '..gggggggggggg', '..ggggggggRRR.', '...ggggggg....', '...gggg.......']), sprite(['....g.g.g.....', '...gggggggg...', '..ggggWKgggg..', '..gggggggggggg', '..gggggggKKKK.', '...gggggggRRR.', '...gggg.......'])],
  balloon: [sprite(['..bbbb..', '.bbbbbb.', 'bbWbbbbb', 'bbWbbbbb', 'bbbbbbbb', 'bbbbbbbb', '.bbbbbb.', '..bbbb..', '...bb...', '...K....', '....K...']), sprite(['..bbbb..', '.bbbbbb.', 'bbWbbbbb', 'bbWbbbbb', 'bbbbbbbb', 'bbbbbbbb', '.bbbbbb.', '..bbbb..', '...bb...', '....K...', '...K....'])],
  hotair: ['....K....K....', '....K.OO.K....'].map((burner) => sprite(['....RRRRRR....', '..RRYYRRYYRR..', '.RRRYYRRYYRRR.', 'RRRRYYRRYYRRRR', 'RRRRYYRRYYRRRR', 'RRRRYYRRYYRRRR', 'RRRRYYRRYYRRRR', '.RRRYYRRYYRRR.', '.RRRYYRRYYRRR.', '..RRYYRRYYRR..', '...RYYRRYYR...', burner, '....K....K....', '.....K..K.....', '.....BBBB.....', '.....BBBB.....', '.....BBBB.....'])),
  ptero: [sprite([ // wings up
    '........BB......................',
    '.......BTTB.....................',
    '......BTTTTB....................',
    '......BTTTTTB...................',
    '.....BTTTTTTTB.........BB.......',
    '.....BTTTTTTTTB.......BBB.......',
    '....BTTTTTTTTTTB.....BBB........',
    '....BTTTTTTTTTTTB...BOOB........',
    '...BTTTTTTTTTTTTTBBBOOOOBB......',
    '...BTTTTTTTTTTTTTOOOOOWKOOBBBBBB',
    '..BBTTBBTTTBBTTOOOOOOOOOBBBBBB..',
    '..B..B..BTB..BOOOOOOOOB.........',
    '.........B....BOOOOOB...........',
    '..............BB..BB............',
    '.............BB..BB.............',
    '................................',
    '................................',
    '................................']), sprite([ // wings down
    '................................',
    '................................',
    '................................',
    '................................',
    '.......................BB.......',
    '......................BBB.......',
    '.....................BBB........',
    '....................BOOB........',
    '..........BBBBBBBBBBOOOOBB......',
    '.......BBBOOOOOOOOOOOOWKOOBBBBBB',
    '....BBBTTTTTTTTOOOOOOOOOBBBBBB..',
    '...BTTTTTTTTTTTTTBOOOOOB........',
    '....BTTTTTTTTTTTTB.BB..BB.......',
    '.....BTTTTTTTTTTB.BB..BB........',
    '......BTTBTTTBTTB...............',
    '.......BTB.BTB.BB...............',
    '........B...B...................',
    '................................'])],
  saucer: [sprite(['.....CCCC.....', '....CWCCCC....', '..GGGGGGGGGG..', 'GGYGGRGGYGGRGG', '..DDDDDDDDDD..', '....D....D....']), sprite(['.....CCCC.....', '....CWCCCC....', '..GGGGGGGGGG..', 'GGRGGYGGRGGYGG', '..DDDDDDDDDD..', '...D......D...'])],
  rocket: [sprite(['..RR..........', 'Y.RRWWWWWWW...', 'YYRWWWWFFWWWW.', '.YRWWWWFFWWWWR', 'YYRWWWWWWWWWW.', 'Y.RRWWWWWWW...', '..RR..........']), sprite(['..RR..........', '..RRWWWWWWW...', '.ORWWWWFFWWWW.', 'OORWWWWFFWWWWR', '.ORWWWWWWWWWW.', '..RRWWWWWWW...', '..RR..........'])],
};
const SIT = sprite([
  '.........KK.....',
  '........KWWWW...',
  '.......KKWKWWW..',
  '.......KKWWWWWK.',
  '.......KKWWWWW..',
  '........KWWWW...',
  '........RRRR....',
  '.......WWWWW....',
  '......WWKKWW....',
  '.....WWWKKWWW...',
  '....WWWWWWWWW...',
  '....WWWWWWWWW...',
  '....WWW..WWWW...',
  '....WWW...WW....',
  '....WW....WW....']);
const LIE = sprite([
  '..............KK..',
  '.....WWWWWWW.KKWW.',
  '...WWWWKKWWWWKKWWK',
  '..WWWWWKKWWWWWWWWW',
  '.WWWWWWWWWWWRWWWW.',
  'KWWW.WWW..WWW.WWW.']);
const SWIM = sprite(['......KK....', '.....KKWWW..', '.....KKWKWWK', 'WWWWWRWWWW..']);
const CLOUD = sprite(['....WWWW......', '..WWWWWWWW.WW.', '.WWWWWWWWWWWWW', 'WWWWWWWWWWWWWW', '.LLLLLLLLLLLL.']);
// 3x5 letters, a row per digit
const FONT = { A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', P: '65644', Q: '25573', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34757', 7: '71222', 8: '75757', 9: '75716', '!': '22202', '/': '11244', '+': '02720' };

const tierOf = (s, index) => (s.sections.length > 1 ? Math.min(6, Math.floor((Math.max(0, index) / (s.sections.length - 1)) * 7)) : 0);
const pad6 = (n) => String(n).padStart(6, '0');
const pitchY = (s, note) => (note == null ? 24 + 36 * rand(s) : lerp(66, 20, (note - 48) / 36));
const flying = (s) => s.toys.filter((b) => b.st === 'fly');
const target = (s) => flying(s).find((b) => b.u > 0.1 && b.u < 0.9 && b.y > 8 && b.y < FLOAT - 6); // the one the hand is on: only what is well inside the picture
const busy = (s) => s.toys.some((b) => b.st !== 'float'); // something is in the air or on its way down
const pose = (s, name, life) => { s.pose = name; s.poseT = life; };
const lost = (s, b) => { b.st = 'gone'; s.outs++; s.allOuts++; s.marks.push(0); pose(s, 'cover', 0.9); }; // it left the picture by itself
const out = (s, b) => { b.st = 'esc'; s.outs++; s.allOuts++; s.marks.push(0); pose(s, 'cover', 0.9); };

export default {
  name: 'ducks',

  init(score, rng) {
    const s = {
      slotOf: Object.fromEntries(Object.entries(score.cast).map(([n, c]) => [n, c.slot])), sections: score.sections, cps: score.cps || 0.5,
      t: 0, n: 0, round: null, toys: [], aim: { u: 0.5, y: REST }, ammo: 3, score: 0, hits: 0, outs: 0, marks: [], shots: 0, allHits: 0, allOuts: 0,
      pose: 'sit', poseT: 0, bark: 0, asleep: false, dog: { u: HOME, mode: 'home', carry: null }, flash: 0, pops: [], conv: 0, sway: 0, glow: 0, boost: 0, wag: 0,
      lastKick: -99, lastPulse: -99, clearAt: -99, banner: null, tallied: false, over: false, lastBeat: -1, serial: 0, ph: 0, flap: 0, lastGrain: -99, cloud: 0,
    };
    seed(s, rng);
    return s;
  },

  step(s, dt, events, clock) {
    s.t += dt; s.n++; s.ph = clock.bar * clock.beats + clock.beat + clock.beatPhase; // beats into the section: what everything in the air moves to
    const bar = 1 / s.cps, beat = bar / clock.beats, sec = s.sections[clock.index], nSec = s.sections.length, last = clock.index === nSec - 1;
    const left = sec ? sec.bars - clock.bar - clock.barPhase : Infinity; // bars to the round's end
    const diff = clamp(0.45 + 0.35 * (nSec > 1 ? clock.index / (nSec - 1) : 0.5) + 0.2 * clock.energy); // how hard: later rounds and louder ones fly faster against a slower hand

    if (clock.index !== s.round) { // a new round
      if (s.round !== null && clock.index < s.round) { s.score = 0; s.shots = s.allHits = s.allOuts = 0; } // the song came round again: a new game
      s.round = clock.index; s.hits = s.outs = 0; s.marks = []; s.tallied = s.over = false;
      for (const b of flying(s)) b.st = 'esc';
      s.banner = { text: 'ROUND ' + Math.max(1, clock.index + 1), sub: '', age: 0, life: 1.6 };
      pose(s, 'jump', 0.6);
    }

    s.flash = Math.max(0, s.flash - dt); s.bark = Math.max(0, s.bark - dt);
    s.glow = decay(s.glow, 3, dt); s.boost = decay(s.boost, 2.5, dt);
    if ((s.pose === 'jump' || s.pose === 'cover') && (s.poseT -= dt) <= 0) s.pose = 'sit';
    for (const p of s.pops) p.age += dt;
    s.pops = s.pops.filter((p) => p.age < (p.text ? 0.8 : p.burst ? 0.35 : 0.25));
    if (s.banner && (s.banner.age += dt) > s.banner.life) s.banner = null;

    const live = s.t - s.lastKick < 2 * bar; // somebody is playing: a shot in the last two bars
    const open = live && !clock.dropout && left > 1 && !s.over; // ducks may be flushed
    s.asleep = !live && s.t - Math.max(0, s.lastKick) > 2 * bar;

    if (sec && left <= (last ? 1 : 0.5) && !s.tallied) { // the tally
      s.tallied = true;
      for (const b of flying(s)) out(s, b);
      const n = s.hits + s.outs, good = n ? s.hits / n : 0;
      if (last) { s.over = true; const all = s.allHits + s.allOuts; s.banner = { text: 'GAME OVER', sub: 'SCORE ' + pad6(s.score), age: 0, life: Infinity }; pose(s, all && s.allHits / all >= 0.6 ? 'jump' : 'droop', 99); }
      else if (n) { s.banner = { text: `BAG ${s.hits}/${n}`, sub: good >= 0.7 ? 'NICE!' : good >= 0.4 ? 'OK' : 'OOPS', age: 0, life: 9 }; pose(s, good >= 0.7 ? 'jump' : good >= 0.4 ? 'sit' : 'droop', 99); }
    }

    const launch = (note) => {
      // mostly what the song has got to, sometimes anything it has been through
      const tier = tierOf(s, clock.index), stage = rand(s) < 0.7 ? tier : Math.floor(rand(s) * (tier + 1)), flock = stage === 1;
      const base = sec?.role === 'climax' ? 4 : clock.energy > 0.65 || diff > 0.7 ? 3 : 2, n = flock ? 5 : stage === 2 ? base + 2 : stage === 4 ? Math.min(base, 2) : base;
      const dir0 = rand(s) < 0.5 ? -1 : 1, y0 = pitchY(s, note), band = rand(s);
      s.ammo = Math.min(n + 1, 5);
      for (let i = 0; i < n; i++) {
        const kind = stage === 0 ? KINDS[Math.floor(rand(s) * (1.2 + 1.8 * diff))] : flock ? 'goose' : stage === 2 ? 'balloon' : stage === 3 ? (i ? 'balloon' : 'hotair') : stage === 4 ? 'serpent' : stage === 5 ? 'ptero' : rand(s) < 0.5 ? 'saucer' : 'rocket';
        const K = KIND[kind], rank = Math.ceil(i / 2), dir = flock ? dir0 : rand(s) < 0.5 ? -1 : 1;
        const off = flock ? rank * 7 * (i % 2 ? 1 : -1) : K.sky ? 0 : i * (n > 4 ? 7 : 11); // geese fly a V behind their leader
        const ty = K.sky ? lerp(K.sky[0], K.sky[1], flock ? band : rand(s)) + off : clamp(y0 + off, 10, 74);
        const u = K.from === 'side' ? (dir > 0 ? -0.08 : 1.08) - dir * (flock ? rank * 0.05 : i * 0.12) : 0.2 + 0.6 * rand(s); // from the side: one after another
        s.toys.push({ id: s.serial++, kind, u, y: K.from === 'side' ? ty : K.from === 'above' ? -8 : K.from === 'water' ? CT - 4 : CT - 8, off, ty, dir, vu: 0, life: beat * (lerp(10, 6, diff) + i), st: 'fly', age: 0, vy: 0 });
      }
    };
    const shoot = (flush = open) => {
      s.lastKick = s.t; s.flash = 0.07;
      if (s.pose === 'droop' && !s.over && !s.tallied) s.pose = 'sit';
      const b = target(s); let hit = false;
      if (!b) { // nothing to shoot at: the shot goes into the reeds, and if anything is in there it comes up
        s.pops.push({ u: s.aim.u, y: s.aim.y, age: 0 });
        if (flush && !busy(s)) launch(null);
      } else {
        s.ammo--; s.shots++;
        if (Math.abs(s.aim.u - b.u) * NOM < KIND[b.kind].box[0] && Math.abs(s.aim.y - b.y) < KIND[b.kind].box[1]) {
          const pts = KIND[b.kind].pts * (1 + Math.max(0, clock.index));
          hit = true; b.st = 'hit'; b.age = 0; s.score += pts; s.hits++; s.allHits++; s.marks.push(1); s.pops.push({ u: b.u, y: b.y, age: 0, text: String(pts) }); pose(s, 'jump', 0.5);
        } else s.pops.push({ u: s.aim.u, y: s.aim.y, age: 0 });
        if (s.ammo <= 0) for (const x of flying(s)) out(s, x); // out of shells: what is left gets away
      }
      s.aim.y -= 7; s.aim.u += (rand(s) - 0.5) * 0.09; // the recoil
      // and sometimes the hand does not slide to the next one, it jumps: always off a hit, now and then off a miss. Roughly, so a jump can land wide; it is what lets a run of fast kicks each be a real shot.
      const next = target(s);
      if (next && (hit || rand(s) < 0.35)) { const wide = lerp(7, 13, diff); s.aim.u = clamp(next.u + ((rand(s) - 0.5) * 2 * wide) / NOM, 0.1, 0.9); s.aim.y = next.y + (rand(s) - 0.5) * 1.4 * wide; }
    };

    for (const e of events) {
      const slot = s.slotOf[e.layer] ?? DEFAULT_SLOT[e.kind];
      if (e.role === 'pulse') { s.lastPulse = s.t; shoot(); }
      else if (e.role === 'impact') {
        s.bark = 0.16; if (s.t - s.lastPulse > 2 * bar) shoot(); // no kick drum in this stretch: the snare is the trigger
        for (const b of flying(s)) { b.dir = -b.dir; b.y -= 7; }
      } else if (slot === 'ground') { s.boost = 1; s.conv += 4; for (const b of flying(s)) if (!KIND[b.kind].rise) b.y += 4; } // they duck under every bass note and come back up
      else if (slot === 'line') {
        if (open && !busy(s) && s.t - s.clearAt > 0.3) launch(e.note);
        else { const y0 = pitchY(s, e.note); for (const b of flying(s)) { const K = KIND[b.kind]; if (!K.sky) b.ty = clamp(y0 + b.off, 10, 74); else if (K.blink) { s.pops.push({ u: b.u, y: b.y, age: 0, burst: C.W }); b.u = 0.18 + 0.64 * rand(s); } } }
      } else if (slot === 'field') s.glow = 1;
      else if (slot !== 'transition') { s.sway++; s.wag++; s.flap++; s.lastGrain = s.t; } // and every wing beats
    }
    const beatNow = clock.bar * clock.beats + clock.beat;
    if (beatNow !== s.lastBeat) { s.lastBeat = beatNow; s.cloud++; if (s.t - s.lastGrain > beat) s.flap++; // no hats: the wings beat on the beat
      if (open && !busy(s) && s.t - s.clearAt > 2 * beat) launch(null); } // no lead to flush them: they go up on a beat

    const was = busy(s);
    for (const b of s.toys) {
      b.age += dt;
      if (b.st === 'fly') {
        const K = KIND[b.kind];
        b.vu = b.dir * lerp(0.2, 0.4, diff) * (1 + 0.8 * s.boost) * K.v * (K.dart ? (s.ph % 1 < 0.5 ? 1.8 : 0.15) : 1); // a darter darts on the beat and hovers off it
        b.u += b.vu * dt;
        if (K.cross) { if (b.dir > 0 ? b.u > 1.1 : b.u < -0.1) { if (b.age > 1) lost(s, b); else b.dir = -b.dir; } } // out of the far side; startled straight back out of the near one, it comes round again
        else if (b.u < 0.12) { b.u = 0.12; b.dir = 1; } else if (b.u > 0.88) { b.u = 0.88; b.dir = -1; }
        if (K.rise) { b.y -= K.rise * lerp(1, 1.6, diff) * dt; b.u += Math.sin(b.age * 2 + b.id) * 0.03 * dt; if (b.y < -8) lost(s, b); }
        else { b.y = ease(b.y, b.ty + (K.weave ? Math.cos(s.ph * Math.PI * 2 * K.per) * K.weave : 0), K.lazy ? 2.5 : 5, dt); if (!K.cross && (b.life -= dt) <= 0) { if (!K.dive) out(s, b); else if (b.y > FLOAT + 6) lost(s, b); else b.ty = CT + 12; } } // its time is up: off it goes, or back under
      } else if (b.st === 'hit') { if (b.age > 0.25) { if (KIND[b.kind].fall) b.st = 'fall'; else { b.st = 'gone'; s.pops.push({ u: b.u, y: b.y, age: 0, burst: KIND[b.kind].burst ?? TINTS[b.id % 4] }); } } }
      else if (b.st === 'fall') { b.vy += 400 * dt; b.y += b.vy * dt; if (b.y >= FLOAT) { b.y = FLOAT; b.age = 0; if (DUCK[b.kind]) b.st = 'float'; else { b.st = 'gone'; s.pops.push({ u: b.u, y: FLOAT, age: 0, burst: C.W }); } } } // into the water: a bird floats for the dog, anything else is gone
      else if (b.st === 'esc') { if (KIND[b.kind].dive) b.y += 120 * dt; else { b.y -= 220 * dt; b.u += b.dir * 0.1 * dt; } }
    }
    s.toys = s.toys.filter((b) => b.st !== 'gone' && (b.st !== 'esc' || (b.y > -12 && b.y < CT)));
    if (was && !busy(s)) s.clearAt = s.t;

    // the dog: out for whatever floats, back with it
    const d = s.dog, floats = s.toys.filter((b) => b.st === 'float');
    if (floats.length > 5) s.toys.splice(s.toys.indexOf(floats[0]), 1); // more than it can ever fetch: the first one drifts off
    if (d.mode === 'home') { if (floats.length && s.pose !== 'cover') d.mode = 'out'; }
    else if (d.mode === 'out') {
      const b = floats[0];
      if (!b) d.mode = 'back';
      else if (Math.abs(d.u - b.u) < 0.02) { d.carry = b.kind; s.toys.splice(s.toys.indexOf(b), 1); d.mode = 'back'; }
      else d.u += Math.sign(b.u - d.u) * 0.8 * dt;
    } else if ((d.u -= 0.8 * dt) <= HOME) { d.u = HOME; d.mode = 'home'; d.carry = null; }

    // the player's hand: it leads the duck by most of its own lag, so what throws it is a turn, a dart, the recoil
    const b = target(s), k = lerp(7, 4.5, diff), shake = lerp(4, 7, diff); // an unsteady hand: it is never quite still on the duck
    s.aim.u = clamp(ease(s.aim.u, b ? b.u + (b.vu * lerp(0.8, 0.55, diff)) / k + (Math.sin(s.t * 2.9) * shake) / NOM : 0.5, k, dt), 0.08, 0.92);
    s.aim.y = ease(s.aim.y, b ? b.y + Math.sin(s.t * 4.3) * shake * 0.7 : REST, k, dt);
  },

  draw(s, ctx, w, h) {
    const px = h / V, W = Math.ceil(w / px), fi = (x) => Math.round(x * px), cx = W >> 1;
    const R = (x, y, ww, hh, c) => { if (c) ctx.fillStyle = c; ctx.fillRect(fi(x), fi(y), fi(x + ww) - fi(x), fi(y + hh) - fi(y)); };
    const put = (sp, x, y, fx = false, fy = false, pal = C, col = null, sc = 1) => { for (const [c, rx, ry, n] of sp.runs) R(x + (fx ? sp.w - rx - n : rx) * sc, y + (fy ? sp.h - 1 - ry : ry) * sc, n * sc, sc, col ?? pal[c]); };
    const text = (str, x, y, sc, col) => { ctx.fillStyle = col; for (const ch of str) { const g = FONT[ch]; if (g) for (let r = 0; r < 5; r++) for (let i = 0; i < 3; i++) if ((+g[r] >> (2 - i)) & 1) R(x + i * sc, y + r * sc, sc, sc); x += 4 * sc; } };
    const shadowed = (str, y, sc, col) => { const x = (W - (str.length * 4 - 1) * sc) >> 1; text(str, x + 1, y + 1, sc, C.K); text(str, x, y, sc, col); };
    const rnd = Math.max(0, s.round ?? 0), nSec = Math.max(1, s.sections.length);
    const [sky, lit, shore, water, sun] = HOURS[Math.min(HOURS.length - 1, nSec > 1 ? Math.round((rnd / (nSec - 1)) * (HOURS.length - 1)) : 1)];

    // the sky, the sun crossing it round by round, clouds
    R(0, 0, W, HZ, s.flash > 0 ? lit : sky);
    const sx = Math.floor(W * (0.15 + 0.7 * (nSec > 1 ? rnd / (nSec - 1) : 0.3))), sy = 12 + Math.floor(28 * Math.abs(1 - (2 * rnd) / Math.max(1, nSec - 1)));
    [3, 7, 9, 9, 9, 9, 9, 7, 3].forEach((n, i) => R(sx - (n >> 1), sy + i, n, 1, sun));
    for (let i = 0; i < 3; i++) put(CLOUD, ((Math.floor(i * 0.37 * (W + 28)) + s.cloud * 2) % (W + 28)) - 14, 8 + i * 9); // the clouds move a step a beat

    // the far shore
    ctx.fillStyle = shore;
    for (let x = 0; x < W; x += 4) { const t = 3 + Math.floor(hash(x, 3) * 6); R(x, HZ - t, 4, t); }

    // the water: ripples that run on the bass and glint on the pad
    R(0, HZ, W, CT - HZ, water);
    ctx.fillStyle = s.glow > 0.3 ? C.W : lit;
    for (let j = 0; j < 6; j++) for (let x = ((((j * 37 + Math.floor(s.conv * (j % 2 ? 1 : -1))) % 24) + 24) % 24) - 24; x < W; x += 24) R(x, HZ + 3 + j * 6, 5 + (j % 3) * 2, 1);

    // the ducks: flying, hit, falling; and what floats, belly up
    for (const b of s.toys) {
      const K = KIND[b.kind], sc = K.big ?? 1, flip = b.dir < 0 && !!K.face, sp = (OTHER[b.kind] ?? FLAP)[(K.slow ? Math.floor(s.ph) : s.flap) % 2], x = Math.floor(b.u * W) - ((sp.w * sc) >> 1), y = Math.floor(b.y) - ((sp.h * sc) >> 1), pal = DUCK[b.kind] ?? (b.kind === 'balloon' ? BPAL[b.id % 4] : C);
      if (b.kind === 'serpent' && b.y < FLOAT) { // its neck down to the water, and the humps it trails
        const nx = x + (flip ? 7 : 3), back = flip ? 1 : -1;
        R(nx, y + 6, 4, FLOAT + 2 - y - 6, C.g); R(nx + (flip ? 3 : 0), y + 6, 1, FLOAT + 2 - y - 6, C.d);
        for (const k of [1, 2]) { const hx = nx + 2 + back * k * 13; R(hx - 2, FLOAT - 3, 4, 1, C.g); R(hx - 4, FLOAT - 2, 8, 1); R(hx - 5, FLOAT - 1, 10, 3); }
        ctx.fillStyle = C.W; R(nx - 2, FLOAT + 2, 8, 1);
      }
      if (b.st === 'hit') put(sp, x, y, flip, false, pal, Math.floor(b.age * 30) % 2 ? C.W : C.R, sc);
      else if (b.st === 'fall') put(sp, x, y, Math.floor(b.age * 10) % 2 > 0, true, pal, null, sc);
      else if (b.st === 'float') {
        put(FLAP[1], x, FLOAT - 6 + (Math.floor(s.t * 2 + b.id) % 2), b.dir < 0, true, pal); R(x, FLOAT + 1, 16, 3, water);
        if (b.age < 0.3) { const r = 3 + Math.floor(b.age * 20); ctx.fillStyle = C.W; R(x + 8 - r, FLOAT - r, 1, 2); R(x + 8 + r, FLOAT - r, 1, 2); R(x + 8 - r * 2, FLOAT, 2, 1); R(x + 8 + r * 2, FLOAT, 2, 1); }
      } else put(sp, x, y, flip, false, pal, null, sc);
    }

    // the dog in the water, between the ducks and the reeds
    const d = s.dog;
    if (d.mode !== 'home') {
      const x = Math.floor(d.u * W) - 6, back = d.mode === 'back', y = FLOAT - 3 + (Math.floor(s.t * 6) % 2);
      put(SWIM, x, y, back); R(x - 2, y + 4, 16, 1, C.W);
      if (d.carry) R(back ? x - 4 : x + 11, y + 1, 5, 3, DUCK[d.carry].b);
    }

    // the reeds along the near bank, swaying on the hats; the bank
    for (let x = 0, i = 0; x < W; x += 3, i++) {
      const t = 7 + Math.floor(hash(i, 5) * 9), lean = (i + s.sway) % 2;
      R(x, CT - t + 4, 2, t - 4, i % 2 ? C.g : C.d); R(x + lean, CT - t, 1, 4);
      if (hash(i, 6) < 0.22) R(x + lean, CT - t - 3, 2, 4, C.M);
    }
    R(0, CT, W, HUD - CT, C.d); R(0, CT, W, 3, C.g);
    ctx.fillStyle = C.g; for (let x = 5; x < W; x += 13) { const y = CT + 6 + Math.floor(hash(x, 7) * 6); R(x, y, 1, 2); R(x + 2, y - 1, 1, 3); R(x + 4, y, 1, 2); }

    // the dog on the bank, drawn double: it is nearest
    if (d.mode === 'home') {
      const p = s.asleep && s.pose === 'sit' ? 'doze' : s.pose, x = Math.floor(HOME * W) - 14, gy = CT + 13; // gy: where its feet are
      const P = (dx, dy, ww, hh, c) => R(x + dx * 2, y0 + dy * 2, ww * 2, hh * 2, c);
      let y0 = gy - 12;
      if (p === 'doze' || p === 'droop' || p === 'cover') {
        put(LIE, x, y0, false, false, C, null, 2);
        if (p === 'cover') P(13, 1, 5, 2, C.W); // a paw over its eyes
        if (p === 'doze') text('Z', x + 38, y0 - 8 - (Math.floor(s.t * 2) % 3) * 3, 1, C.W);
      } else {
        y0 = gy - 30 - (p === 'jump' ? Math.round(Math.abs(Math.sin(s.t * 12)) * 6) : 0) + (p === 'sit' && s.ph % 1 < 0.25 ? 1 : 0); // it nods to the beat
        put(SIT, x, y0, false, false, C, null, 2);
        ctx.fillStyle = C.K; if (s.wag % 2) { P(3, 11, 1, 1); P(2, 12, 1, 1); P(1, 13, 1, 1); } else { P(3, 11, 1, 1); P(2, 10, 1, 1); P(1, 9, 1, 1); }
        if (s.bark > 0) { P(13, 5, 2, 1, C.K); ctx.fillStyle = C.W; P(17, 1, 2, 1); P(18, 4, 3, 1); P(17, 7, 2, 1); }
      }
    }

    // what the shots left, and the crosshair
    for (const p of s.pops) {
      const x = Math.floor(p.u * W), y = Math.floor(p.y);
      if (p.burst) { const r = 2 + Math.floor(p.age * 30); ctx.fillStyle = p.burst; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) R(x + Math.round(dx * r), y + Math.round(dy * r), 2, 2); }
      else if (p.text) { const tx = x - p.text.length * 2, ty = y - 8 - Math.floor(p.age * 16); text(p.text, tx + 1, ty + 1, 1, C.K); text(p.text, tx, ty, 1, C.W); }
      else { const r = 2 + Math.floor(p.age * 16); ctx.fillStyle = C.W; R(x - r, y - r, 1, 1); R(x + r, y - r, 1, 1); R(x - r, y + r, 1, 1); R(x + r, y + r, 1, 1); R(x, y, 1, 1, C.D); }
    }
    for (const [o, col] of [[1, C.K], [0, C.W]]) { const x = Math.floor(s.aim.u * W) + o, y = Math.floor(s.aim.y) + o; ctx.fillStyle = col; R(x - 6, y, 4, 1); R(x + 3, y, 4, 1); R(x, y - 6, 1, 4); R(x, y + 3, 1, 4); if (!o) R(x, y, 1, 1, C.R); }

    // the board: shells left, this round's ducks, the score
    R(0, HUD, W, V - HUD, C.K);
    text('SHELLS', 8, HUD + 3, 1, C.C);
    for (let i = 0; i < s.ammo; i++) { R(8 + i * 6, HUD + 11, 3, 8, C.R); R(8 + i * 6, HUD + 17, 3, 2, C.Y); }
    text('BAG  ROUND ' + (rnd + 1), 44, HUD + 3, 1, C.C);
    const room = Math.max(1, Math.floor((W - 108) / 7));
    s.marks.slice(-room).forEach((m, i) => { const x = 44 + i * 7; if (m) { R(x, HUD + 14, 5, 4, C.B); R(x + 3, HUD + 12, 2, 2, C.g); } else { R(x, HUD + 12, 5, 6, C.D); R(x + 1, HUD + 13, 3, 4, C.K); } });
    text('PTS', W - 56, HUD + 3, 1, C.C); text(pad6(s.score), W - 56, HUD + 11, 2, C.W);

    if (s.banner && (s.banner.life > 2 || Math.floor(s.banner.age * 6) % 4 < 3)) { shadowed(s.banner.text, 20, 3, C.W); if (s.banner.sub) shadowed(s.banner.sub, 40, 2, C.Y); }
  },
};
