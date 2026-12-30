// Eight casts with a name and a seed each. A cast is a list of parts: who somebody is (a kind from folk.mjs, a body, an age),
// what their part asks for (settings by path, as in schema.mjs), and how they stand. The seed gives everything the part leaves
// open: the face, the skin, mostly the hair. So the same seed is the same crowd, and another seed the same company recast.
// Everybody is a plain editor state, { who, seed, ov }: `params` makes them, `encode` links to them. Nothing is sculpted for this.
const under = (group) => (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`${group}.${k}`, v]));
const [build, head, eyes, brows, nose, ears, mouth, hair, beard, hat, worn, prop, cloth, paint, mark, pose, limbs] = ['build', 'head', 'eyes', 'brows', 'nose', 'ears', 'mouth', 'hair', 'beard', 'hat', 'worn', 'prop', 'outfit', 'paint', 'mark', 'pose', 'limbs'].map(under);
const wear = (style, color, inner, trim, legs, boots, more = {}) => cloth({ style, color, under: inner, trim, legs, boots, soles: '#1b1714', pattern: 'none', neck: 'own', loose: 0, length: style === 'robe' ? 1 : 0, metal: false, ...more });
const cap = (style, color, trim = color, more = {}) => hat({ style, color, trim, ...more }), hold = (style, color, more = {}) => prop({ style, color, ...more });
const drawn = (slot, shape, place, color, more = {}) => under(`decor.${slot}`)({ shape, place, color, on: 'cloth', ...more }), inked = (slot, shape, place, color, more = {}) => drawn(slot, shape, place, color, { on: 'skin', ...more });
const skin = (color, blush, lips) => ({ skin: color, blush, lips }), HEAVY = build({ waist: 25, belly: 21, hips: 24, chest: 24, neckR: 10, sides: 0.8 }), STRONG = build({ shoulders: 28, chest: 26, waist: 20, armR: 7.4, neckR: 10, biceps: 0.9, delts: 0.8, thigh: 10.5 }), BALD = { ...hair({ style: 'none' }), ...beard({ style: 'none', stubble: 0 }) };
const part = (role, who, body, age, stance, face, ...more) => ({ role, who, ov: Object.assign({ body, age, 'pose.stance': stance, 'pose.face': face, 'glasses.style': 'none', 'hat.style': 'none', 'ears.hoops': 0, 'mark.scar': 0 }, ...more) }), F = 'feminine', M = 'masculine';

// ---- peoples from elsewhere: a kind to start from and the settings that make them somebody else's species
const alien = (kind, who, ...ovs) => ({ kind, who, ov: Object.assign({}, ...ovs) });
const VEY = alien('Vey', 'visitor', skin('#a4b0ae', '#8a94a0', '#6a6a72'), eyes({ iris: '#15161c', white: '#23242c', size: 1.42, irisSize: 1.25 }), BALD);
const ILARI = alien('Ilari', 'elf', skin('#4f86b4', '#3a62a0', '#2f4a86'), eyes({ iris: '#f0c040', white: '#eaf2f4' }), ears({ point: 0, peak: 1.3, size: 1.1 }), brows({ thick: 0.25, color: '#23406a' }), hair({ style: 'mohawk', color: '#e8eef2' }), inked('five', 'dot', 'face', '#bfe4f2', { x: 0, y: 0.2, size: 1.1, count: 7, spread: 7, order: 'row' }));
const KORVATH = alien('Korvath', 'orc', skin('#a5512f', '#7a3020', '#5f2a20'), eyes({ iris: '#f2c12e', white: '#2a1a12', pupil: 0.1 }), ears({ point: 0, size: 0.4 }), nose({ length: 0.5, out: 0.35, width: 1.3 }), mouth({ tusks: 0.6 }), head({ ridge: 2, height: 0.8 }), brows({ thick: 0.2, color: '#4a2016' }), BALD, inked('five', 'diamond', 'face', '#5f2417', { y: 0.05, size: 3.4, count: 13, spread: 10, alpha: 0.75 }), inked('six', 'diamond', 'face', '#5f2417', { y: 0.62, x: 0.95, size: 2.6, count: 6, spread: 5, alpha: 0.6, mirror: true }));
const THALASSI = alien('Thalassi', 'visitor', skin('#3f9a8e', '#2c6f78', '#235a5e'), eyes({ iris: '#0f1a20', white: '#10242a', size: 1.3, spacing: 1.18, depth: -0.8 }), nose({ length: 0.4, out: 0.25 }), mouth({ width: 1.25, full: 0.95 }), head({ width: 1.12, height: 0.95 }), ears({ size: 0.4 }), hair({ style: 'locs', color: '#2f7f7c', length: 26, thick: 1.6 }), beard({ style: 'none', stubble: 0 }), inked('five', 'ring', 'face', '#b9f0d8', { x: 0.85, y: 0.55, size: 1.9, count: 5, spread: 4, mirror: true, alpha: 0.8 }));
const OSK = alien('Osk', 'goblin', skin('#b98556', '#8f5230', '#6e4630'), eyes({ iris: '#2a1a12', white: '#3a2618', size: 1.4 }), ears({ point: 2.6, size: 1.6, out: 1.5 }), nose({ length: 0.6, hook: 0, tip: 1.3, out: 0.8 }), mouth({ tusks: 0, width: 0.9 }), hair({ style: 'curly', color: '#e2c08c' }), brows({ color: '#e2c08c' }));
const MURR = alien('Murr', 'giant', skin('#8b8780', '#6f6a66', '#5c5753'), eyes({ iris: '#6fd6e0', white: '#26282b', size: 0.8 }), head({ ridge: 2, jaw: 1.2, boxy: true }), ears({ size: 0.45 }), nose({ width: 1.5, out: 0.5 }), brows({ thick: 0.2, color: '#5c5753' }), mark({ mottle: 1 }), BALD, inked('five', 'lightning', 'face', '#3f3d3b', { x: 0.55, y: 0.35, size: 8, count: 3, spread: 6, vary: 0.5, relief: -0.7 }));
const PELL = alien('Pell', 'gnome', skin('#9a78b8', '#7a4f9c', '#5d3a78'), eyes({ iris: '#d6f26a', white: '#2a1c36', size: 1.45 }), head({ height: 1.35, width: 1.1, jaw: 0.75, forehead: 1 }), nose({ length: 0.4, out: 0.3, width: 0.6, tip: 0.5 }), ears({ size: 0.7, point: 0, out: 1.2 }), brows({ thick: 0.2, color: '#5d3a78' }), BALD, mark({ freckles: 0 }), inked('five', 'spiral', 'face', '#e2c8f2', { y: 0.06, size: 5, alpha: 0.85 }));
const SSYR = alien('Ssyr', 'elf', skin('#7fae4e', '#4f8a3a', '#3f6a34'), eyes({ iris: '#e2571e', white: '#f2e9a0', pupil: 0.08, size: 1.3 }), nose({ length: 0.45, out: 0.3, width: 0.5 }), ears({ point: 0, size: 0.4 }), mouth({ width: 1.35, full: 0.45 }), head({ jaw: 0.72, forehead: -0.8 }), brows({ thick: 0.2, color: '#3f6a34' }), BALD, inked('five', 'chevron', 'face', '#2f5a2c', { y: 0.02, size: 4.5, count: 4, spread: 6, order: 'column' }));
const DHUN = alien('Dhun', 'dwarf', skin('#5f5a8c', '#443a78', '#38305f'), eyes({ iris: '#f4f0ff', white: '#1c1830', size: 1.05 }), nose({ width: 1.5 }), hair({ style: 'none' }), beard({ style: 'full', color: '#c9b8f0', length: 1.4, curls: 0.4 }), brows({ color: '#c9b8f0' }));
const AURI = alien('Auri', 'human', skin('#e6c65a', '#c98a24', '#a86a1c'), eyes({ iris: '#3a1f5a', lid: '#8a4a10', size: 1.25 }), ears({ size: 0.6, peak: 0.8 }), head({ height: 1.25, width: 0.85, forehead: 0.6, jaw: 0.8 }), brows({ thick: 0.2, color: '#a86a1c' }), BALD, inked('five', 'sun', 'face', '#8a3a10', { y: 0.12, size: 4 }));
const from = (species, role, body, age, stance, face, ...more) => ({ ...part(role, species.who, body, age, stance, face, species.ov, ...more), kind: species.kind });

// ---- what a company has in common
const OLIVE = '#59613f', DRAB = '#474d35', BLACK = '#1b1b1c', CAMO = drawn('one', 'blotch', 'trunk', '#363d28', { y: 0.45, size: 11, count: 16, spread: 24, vary: 0.8 });
const fatigues = (more = {}) => ({ ...wear('jacket', OLIVE, '#2f3427', '#2b2f22', DRAB, BLACK, { collar: 'shirt', front: 'zip', cuff: 'shirt', shoe: 'boot', belt: '#24261e', ...more }), ...CAMO, 'eyes.lid': null, lips: '#8e4b42', ...pose({ bearing: 'rigid', much: 0.6 }) });
const stripes = (n) => ({ ...drawn('two', 'chevron', 'left arm', '#d8c98a', { y: 0.2, size: 6, count: n, spread: n * 1.1, order: 'column', turn: Math.PI }), ...drawn('three', 'chevron', 'right arm', '#d8c98a', { y: 0.2, size: 6, count: n, spread: n * 1.1, order: 'column', turn: Math.PI }) });
const TRIM = (color) => beard({ style: 'none', moustache: false, stubble: color ? 0.7 : 0 });
const fleet = (color, more = {}) => ({ ...wear('jacket', color, '#17191f', '#d9b24a', '#1d2028', BLACK, { collar: 'stand', front: 'zip', polish: 0.6, belt: '#101216', ...more }), ...drawn('one', 'full star', 'trunk', '#f0d070', { x: 0.42, y: 0.2, size: 5 }) });
const rank = (n) => ({ ...drawn('two', 'line', 'left arm', '#f0d070', { y: 0.62, size: 5, count: n, spread: n, order: 'column', turn: Math.PI / 2 }), ...drawn('three', 'line', 'right arm', '#f0d070', { y: 0.62, size: 5, count: n, spread: n, order: 'column', turn: Math.PI / 2 }) });
const COMMAND = '#9c2f35', SCIENCE = '#2f7d8a', MEDICAL = '#d8dcdc', ENGINES = '#c07a2a';
const homespun = (style, color, inner, more = {}) => ({ ...wear(style, color, inner, '#7a6240', '#5a4a38', '#3d2c20', { worn: 0.5, ...more }), 'eyes.lid': null });
const envoy = (style, color, inner, more = {}) => ({ ...wear(style, color, inner, '#d9b24a', '#2b2a35', '#2a2230', more), ...worn({ pendant: 'disc', color: '#e2bf55' }) });
const shady = (style, color, inner, more = {}) => wear(style, color, inner, '#8a6a3a', '#26242a', '#191719', { worn: 0.45, ...more });

/** name -> { seed, set, about, front: how many of `people`, from the first, stand in front, people }. */
export const CROWDS = {
  'Military Platoon': { seed: 1, set: 'studio', front: 6, about: 'One uniform and twelve people in it: chevrons, a commander’s ribbons and a medic’s cross say what each of them does, and the faces say how long they have done it.', people: [
    part('Medic', 'human', F, 31, 'military', 'neutral', fatigues(), TRIM(0), hair({ style: 'bun' }), drawn('four', 'square', 'left arm', '#ece8dc', { y: 0.22, size: 10 }), drawn('five', 'full cross', 'left arm', '#b3202a', { y: 0.22, size: 7 }), hold('bag', '#6b6a45', { hand: 'right' })),
    part('Platoon sergeant', 'human', M, 46, 'arms folded', 'glare', fatigues(), stripes(3), STRONG, beard({ style: 'moustache', moustache: true, stubble: 0 }), hair({ style: 'buzz' }), mark({ weather: 0.5 }), cap('cap', OLIVE, DRAB)),
    part('Company commander', 'human', M, 57, 'military', 'deadpan', wear('overcoat', '#4d5436', '#d6cfb0', '#d9b24a', DRAB, BLACK, { front: 'double', polish: 0.9, belt: '#2b2118' }), TRIM(0), pose({ bearing: 'rigid', much: 0.8 }), hair({ style: 'buzz' }), cap('cap', '#3f452e', '#d9b24a'), drawn('one', 'bar', 'trunk', '#b3402e', { x: 0.45, y: 0.17, size: 4, count: 4, spread: 4.5, order: 'row' }), drawn('two', 'bar', 'trunk', '#d9b24a', { x: 0.45, y: 0.21, size: 4, count: 4, spread: 4.5, order: 'row' })),
    part('Lieutenant', 'human', F, 28, 'hands on hips', 'neutral', fatigues(), TRIM(0), hair({ style: 'ponytail' }), cap('cap', OLIVE, DRAB), drawn('two', 'bar', 'trunk', '#e6c860', { x: 0.42, y: 0.2, size: 5 })),
    part('Newest recruit', 'human', M, 18, 'military', 'startled', fatigues({ loose: 0.7 }), TRIM(0), hair({ style: 'buzz' }), ears({ size: 1.35, out: 1.6 }), build({ neckR: 5.6 })),
    part('Radio operator', 'human', M, 24, 'plain', 'smile', fatigues(), TRIM(0), hair({ style: 'crop' }), { 'glasses.style': 'rect' }, hold('bag', '#33382a', { hand: 'left' })),
    part('Rifleman', 'human', M, 22, 'military', 'deadpan', fatigues(), TRIM(0), cap('bucket', OLIVE, DRAB)),
    part('Machine gunner', 'human', M, 33, 'hands on hips', 'smirk', fatigues({ sleeve: 0.45 }), stripes(1), STRONG, TRIM(1), hair({ style: 'none' }), { 'build.scale': 1.05 }),
    part('Scout', 'human', F, 27, 'arms folded', 'suspicious', fatigues(), TRIM(0), hair({ style: 'braids' }), cap('bucket', DRAB), paint({ bars: true })),
    part('Sapper', 'human', M, 39, 'plain', 'deadpan', fatigues(), stripes(2), TRIM(1), mark({ scar: 1, scarX: 6, scarY: -5, scarLength: 11 }), cap('beanie', '#33382a', '#2b2f22')),
    part('Corporal', 'human', F, 35, 'military', 'haughty', fatigues(), stripes(2), TRIM(0), hair({ style: 'crop' }), STRONG, build({ waist: 16, armR: 5.6, neckR: 6.6, shoulders: 23, chest: 21 })),
    part('Quartermaster', 'human', M, 54, 'hands in pockets', 'grin', fatigues(), stripes(3), HEAVY, TRIM(0), hair({ style: 'receding' }), { 'glasses.style': 'aviator' }),
  ] },
  'Theatrical Company': { seed: 2, set: 'curtain', front: 6, about: 'Everybody who would come out for the curtain call, and two who would rather not. Nobody here can stand still without playing somebody.', people: [
    part('Clown', 'human', M, 38, 'shrug', 'laugh', wear('jacket', '#d9a02c', '#e8e2d0', '#b3202a', '#2f5a8a', '#b3202a', { pattern: 'dots', patternColor: '#b3202a', patternSize: 1.8, neck: 'bow', neckColor: '#2f5a8a', loose: 1, wide: 1.2 }), paint({ clown: true }), hair({ style: 'afro', color: '#d0451e', volume: 1.2 }), TRIM(0), cap('tall', '#2f5a8a', '#d9a02c', { crown: 9, brim: 4 })),
    part('Ingénue', 'human', F, 21, 'plain', 'smile', wear('gown', '#e4b7b4', '#f3e6dc', '#b8606a', '#e8d9cc', '#b8606a', { puff: 0.8, flare: 0.5 }), hair({ style: 'long', wave: 1, ribbon: true }), hold('flower', '#d3222b')),
    part('Leading man', 'human', M, 41, 'swagger', 'smirk', wear('suit', '#5b1f3a', '#ece4d4', '#d9a93a', '#2a1a26', '#1b1417', { neck: 'cravat', neckColor: '#ece4d4', lapel: 1.4, polish: 1, length: 0.5 }), hair({ style: 'swept', color: '#2a1d18', volume: 1.4, shine: 0.8 }), beard({ style: 'moustache', moustache: true, thick: 0.5, stubble: 0 })),
    part('Leading lady', 'human', F, 44, 'contrapposto', 'grin', wear('gown', '#c9a03a', '#5b1f3a', '#5b1f3a', '#5b1f3a', '#c9a03a', { metal: true, flare: 1, heel: 6 }), hair({ style: 'bun', volume: 1.5 }), worn({ necklace: 3, rings: 3 }), eyes({ lid: '#8d5a78', lash: 1 }), { lips: '#a31f30', 'ears.hoops': 1 }),
    part('Mime', 'human', F, 29, 'hands up', 'surprise', wear('sweater', '#ece8de', '#ece8de', '#1b1b1e', '#1b1b1e', '#1b1b1e', { pattern: 'stripe', patternColor: '#1b1b1e', neck: 'kerchief', neckColor: '#b3202a', tuck: true, shoe: 'shoe' }), paint({ mask: true, liner: true }), hair({ style: 'bob', color: '#1c1716' }), { lips: '#a31f30' }),
    part('Stage manager', 'human', F, 36, 'arms folded', 'tired', wear('tee', '#1f1f23', '#1f1f23', '#1f1f23', '#26262b', '#1b1b1e'), hair({ style: 'ponytail' }), { 'glasses.style': 'rect' }, eyes({ bags: 1.4, lid: null }), worn({ watch: true })),
    part('Villain', 'human', M, 52, 'arms folded', 'sneer', wear('overcoat', '#1c1b22', '#8a1f28', '#8a1f28', '#1c1b22', '#111114', { collar: 'high', polish: 1 }), hair({ style: 'swept', color: '#1c1716', shine: 1 }), beard({ style: 'goatee', moustache: true, point: 1, curl: 1.3, color: '#1c1716' }), brows({ arch: 1.8, thick: 1.2, color: '#1c1716' }), head({ hollow: 0.8 }), cap('tall', '#1c1b22', '#8a1f28')),
    part('Tragedian', 'human', M, 66, 'hand on heart', 'sorrow', wear('robe', '#39405e', '#c9c0aa', '#8d8a86', '#23273a', '#2b2224', { loose: 0.8 }), hair({ style: 'long', color: '#c9c4ba', length: 16 }), TRIM(0), head({ hollow: 0.9 })),
    part('Grande dame', 'human', F, 74, 'plain', 'haughty', wear('gown', '#4a2f5c', '#c9b7d6', '#d9c27a', '#2a2430', '#2a2430', { collar: 'high' }), hair({ style: 'bun', color: '#e6e0d2', volume: 1.6 }), worn({ necklace: 4, rings: 6 }), hold('cane', '#2a1a12'), eyes({ lid: '#5a6a8d' }), { lips: '#8a2f3a' }),
    part('Director', 'human', M, 49, 'plain', 'shout', wear('sweater', '#2b2b30', '#2b2b30', '#2b2b30', '#5a5248', '#2b2224', { roll: true, neck: 'scarf', neckColor: '#c0562a' }), HEAVY, beard({ style: 'full', moustache: true, length: 0.7 }), hair({ style: 'curly' }), cap('beanie', '#c0562a'), { 'glasses.style': 'round' }, hold('book', '#e8e2d0')),
    part('Harlequin', 'human', M, 26, 'triumph', 'joy', wear('tunic', '#2f7d5a', '#d9a02c', '#d9a02c', '#8a2430', '#d9a02c', { pattern: 'check', patternColor: '#d9a02c', patternSize: 2, shoe: 'pointed', collar: 'crew' }), TRIM(0), cap('cone', '#8a2430', '#d9a02c'), paint({ cheek: true, liner: true })),
    part('Wardrobe mistress', 'human', F, 59, 'hands on hips', 'skeptical', wear('gown', '#7c8a72', '#e8e0cc', '#4a5a44', '#3a3a34', '#3d2c20', { apron: '#ded6c2', sleeve: 0.6 }), HEAVY, hair({ style: 'curly' }), worn({ necklace: 1, color: '#b3202a' }), { 'glasses.style': 'round' }),
  ] },
  'Medieval Village': { seed: 3, set: 'studio', front: 6, about: 'Undyed wool, madder and woad, and three generations. Trades show in the arms, the apron and what is carried.', people: [
    part('Village elder', 'human', M, 82, 'plain', 'neutral', homespun('robe', '#7d7462', '#b8a98a', { belt: '#4a3826' }), beard({ style: 'full', moustache: true, length: 1.8, color: '#dcd8cc' }), hair({ style: 'wispy', color: '#dcd8cc' }), hold('staff', '#6b4a2e', { rough: 1 })),
    part('Weaver', 'human', F, 34, 'plain', 'smile', homespun('gown', '#4a6278', '#cfc2a2', { apron: '#cbbf9f' }), hair({ style: 'braids' })),
    part('Goose girl', 'human', F, 9, 'plain', 'grin', homespun('gown', '#7f8f5e', '#cfc2a2', { shoe: 'bare' }), hair({ style: 'braids' }), hold('flower', '#e2c13a'), mark({ freckles: 0.6 })),
    part('Baker', 'human', M, 47, 'hands on hips', 'laugh', homespun('tunic', '#cbb58a', '#e6dcc4', { apron: '#e9e2d0', sleeve: 0.5 }), HEAVY, TRIM(0), hair({ style: 'receding' }), mark({ ruddy: 0.6 })),
    part('Baker’s boy', 'human', M, 12, 'hands in pockets', 'smirk', homespun('tunic', '#6f7a4a', '#cfc2a2'), hair({ style: 'crop', mess: 1 }), TRIM(0)),
    part('Old soldier', 'human', M, 58, 'plain', 'skeptical', homespun('tunic', '#6b4a3a', '#a8977a', { worn: 0.9 }), limbs({ legR: 'peg' }), hold('crutch', '#6b4a2e'), beard({ style: 'full', length: 0.6, moustache: true, mess: 0.8 }), mark({ scar: 1, weather: 0.6 }), hair({ style: 'receding' })),
    part('Blacksmith', 'human', M, 40, 'arms folded', 'deadpan', homespun('tunic', '#5a4a42', '#5a4a42', { sleeve: 0.15, apron: '#5f3d26' }), STRONG, build({ shoulders: 31, armR: 8.6 }), beard({ style: 'full', moustache: true, length: 0.8 }), hair({ style: 'crop' }), mark({ ruddy: 0.4, weather: 0.4 })),
    part('Priest', 'human', M, 61, 'offering', 'neutral', homespun('robe', '#5b4636', '#5b4636', { worn: 0.2, belt: '#cbbf9f', collar: 'hood' }), hair({ style: 'crop', crown: 1, curl: 0 }), TRIM(0), worn({ pendant: 'cross', color: '#b8954a' })),
    part('Midwife', 'human', F, 55, 'plain', 'skeptical', homespun('gown', '#7a3b34', '#d6cbb0', { apron: '#d6cbb0' }), HEAVY, hair({ style: 'bun' }), cap('hood', '#d6cbb0'), hold('bag', '#6b4a2e')),
    part('Shepherd', 'human', M, 23, 'plain', 'smile', homespun('hides', '#8a765a', '#b8a98a'), hair({ style: 'curly' }), TRIM(1), hold('staff', '#7d5a38', { rough: 0.5, hand: 'left' }), cap('brim', '#a58a58', '#6b5638')),
    part('Wool merchant', 'human', M, 50, 'swagger', 'smirk', homespun('overcoat', '#7a2f3a', '#c9a24a', { worn: 0, belt: '#2f2018' }), beard({ style: 'goatee', moustache: true, point: 0.7 }), hair({ style: 'bob' }), cap('beanie', '#2f3a5a', '#c9a24a'), worn({ rings: 4, necklace: 1, color: '#d9a93a' })),
    part('Widow', 'human', F, 73, 'frail', 'sad', homespun('gown', '#3a3838', '#8d8676'), hair({ style: 'bun', color: '#c9c4ba' }), cap('hood', '#3a3838')),
  ] },
  'Starship Crew': { seed: 4, set: 'void', front: 6, about: 'Eight species, one service. The cut, the star and the rank bars are everybody’s; the colour is the department: red commands, teal is science, white medicine, amber the engines.', people: [
    from(PELL, 'Systems analyst', F, 30, 'thinking', 'neutral', fleet(SCIENCE), rank(1)),
    part('Ship’s surgeon', 'human', M, 61, 'plain', 'skeptical', fleet(MEDICAL), rank(3), hair({ style: 'receding' }), beard({ style: 'full', moustache: true, length: 0.55 }), { 'glasses.style': 'round' }, hold('bag', '#b9c2c4')),
    part('Captain', 'human', F, 49, 'hands on hips', 'neutral', fleet(COMMAND), rank(4), hair({ style: 'crop' }), pose({ bearing: 'confident', much: 1 })),
    from(ILARI, 'First officer', M, 38, 'military', 'haughty', fleet(COMMAND), rank(3)),
    from(DHUN, 'Chief engineer', M, 45, 'arms folded', 'smirk', fleet(ENGINES, { sleeve: 0.5 })),
    from(OSK, 'Communications', F, 26, 'plain', 'smile', fleet(ENGINES), rank(1)),
    from(VEY, 'Science officer', M, 40, 'plain', 'deadpan', fleet(SCIENCE), rank(3)),
    part('Helmsman', 'human', M, 29, 'hands in pockets', 'grin', fleet(COMMAND), rank(2), TRIM(0), hair({ style: 'swept' })),
    from(KORVATH, 'Security chief', M, 36, 'military', 'glare', fleet(COMMAND), rank(3)),
    from(THALASSI, 'Navigator', F, 33, 'contrapposto', 'neutral', fleet(SCIENCE), rank(2)),
    part('Ensign, first posting', 'human', F, 21, 'military', 'startled', fleet(ENGINES), rank(1), hair({ style: 'bob' })),
    part('Quartermaster', 'human', M, 53, 'arms folded', 'smile', fleet(ENGINES), rank(2), HEAVY, hair({ style: 'none' }), beard({ style: 'moustache', moustache: true, thick: 1.4 })),
  ] },
  'Adventurers’ Guild': { seed: 5, set: 'void-gold', front: 6, about: 'Leather, travel cloaks and one crest, a gold shield, worn by everybody who has paid their dues. Every people the guild takes, which is all of them.', people: [
    part('Halfling burglar', 'halfling', F, 27, 'hands in pockets', 'smirk', wear('tunic', '#3a4438', '#8a7356', '#b8954a', '#2f2a26', '#33261f', { belt: '#2a1d14' }), cap('hood', '#2f3a30')),
    part('Dwarf shieldbearer', 'dwarf', M, 50, 'arms folded', 'glare', wear('hides', '#6b4a30', '#8d8a86', '#c9a24a', '#3a2f28', '#2b2018'), beard({ color: '#a5522a', length: 1.6 }), hair({ color: '#a5522a' })),
    part('Guildmaster', 'human', F, 56, 'hands on hips', 'neutral', wear('overcoat', '#5b2430', '#d8c9a4', '#d9a93a', '#2c2628', '#2a1c16', { belt: '#2a1c16' }), hair({ style: 'braids' }), worn({ eyepatch: 'left' }), mark({ scar: 0.9, scarX: -7, scarY: -3 })),
    part('Gnome artificer', 'gnome', M, 63, 'offering', 'joy', wear('tunic', '#a06a2a', '#d8c9a4', '#5a7a8a', '#4a3a2c', '#33261f', { apron: '#5f4028' }), { 'glasses.style': 'round' }, cap('cone', '#3f5f7a', '#d9a93a'), beard({ style: 'full', color: '#e9e4d8', moustache: true })),
    part('Goblin alchemist', 'goblin', F, 24, 'plain', 'grin', wear('tunic', '#5b3f6b', '#c9b48a', '#b5c04a', '#33303a', '#33261f', { worn: 0.8 }), hair({ style: 'mohawk', color: '#b0262a' }), hold('orb', '#9be24a')),
    part('Dwarf runesmith', 'dwarf', F, 42, 'hands on hips', 'smile', wear('tunic', '#3f5566', '#c9a24a', '#c9a24a', '#33302c', '#2b2018', { apron: '#6b4a30' }), hair({ style: 'braids', color: '#c98a3a' })),
    part('Elf ranger', 'elf', M, 34, 'contrapposto', 'suspicious', wear('overcoat', '#3f5a3a', '#a8976a', '#b8954a', '#4a3f30', '#33261f'), hair({ style: 'long', color: '#c99a55' }), hold('staff', '#6b4a2e', { length: 190 })),
    part('Orc berserker', 'orc', M, 31, 'swagger', 'snarl', wear('bare', '#5a3d28', '#5a3d28', '#c9a24a', '#4a3226', '#33261f'), paint({ marks: true }), hair({ style: 'mohawk', color: '#8a1f1a' }), mark({ scar: 1 })),
    part('Giant porter', 'giant', M, 37, 'plain', 'smile', wear('tunic', '#8a6a42', '#c9b48a', '#5a4028', '#4a3f34', '#33261f', { belt: '#33261f' }), beard({ style: 'full', moustache: true, length: 0.8 }), hair({ style: 'swept', color: '#7c3b22' })),
    part('Elf archmage', 'elf', F, 45, 'offering', 'haughty', wear('robe', '#2f3f7a', '#d8d2e4', '#d9c27a', '#22264a', '#22264a'), hair({ style: 'long', color: '#e8e4ee', length: 34 }), hold('orb', '#7ac0f0'), drawn('two', 'star', 'trunk', '#d9c27a', { y: 0.95, size: 4, count: 10, spread: 22, vary: 0.4 })),
    part('Hell-touched warlock', 'human', M, 33, 'plain', 'sneer', wear('robe', '#33202c', '#8a1f28', '#c9803a', '#1f171c', '#1f171c', { collar: 'high' }), skin('#a8382e', '#7a1c20', '#5f1a1c'), eyes({ iris: '#ffd23a', white: '#241014' }), ears({ peak: 1.3, size: 1.2 }), hair({ style: 'swept', color: '#1c1417', volume: 1.5 }), beard({ style: 'goatee', moustache: false, point: 1, color: '#1c1417' }), brows({ color: '#1c1417' })),
    part('Orc shaman', 'orc', F, 60, 'plain', 'deadpan', wear('hides', '#7a5a3a', '#a89468', '#d9c9a0', '#4a3226', '#33261f'), hair({ style: 'locs', color: '#c9c4b4' }), worn({ necklace: 3, color: '#e6dcc0' }), paint({ forehead: true }), hold('staff', '#5a4028', { rough: 1, hand: 'left' })),
  ].map((p) => ({ ...p, ov: { ...drawn('one', 'shield', 'trunk', '#e0b440', { x: 0.42, y: 0.2, size: 6 }), ...p.ov } })) },
  'Alien Diplomatic Assembly': { seed: 6, set: 'studio', front: 6, about: 'Eleven civilisations that agree on one thing, the gold disc of an accredited envoy. The robes, the skulls and the opinions are their own.', people: [
    from(PELL, 'Pell Collective, first voice', F, 30, 'plain', 'neutral', envoy('robe', '#5a2f6b', '#d6f26a')),
    from(ILARI, 'Ilari matriarch', F, 48, 'plain', 'haughty', envoy('gown', '#e4e6ea', '#2f5a8a', { collar: 'high', flare: 0.7 }), hair({ style: 'bun', color: '#e8eef2', volume: 1.6 })),
    from(VEY, 'Vey chancellor, presiding', M, 78, 'welcome', 'neutral', envoy('robe', '#2c3042', '#c9ccd6', { loose: 0.6 })),
    from(AURI, 'Auri sun-speaker', M, 40, 'hand on heart', 'neutral', envoy('robe', '#f0e6cc', '#c0562a', { collar: 'stand' })),
    from(DHUN, 'Dhun deep-thane', M, 55, 'hands on hips', 'glare', envoy('overcoat', '#2a3a4a', '#8a7ac0', { front: 'double' })),
    from(OSK, 'Osk burrow-speaker', M, 44, 'offering', 'smile', envoy('robe', '#6b7a3a', '#e2c08c')),
    from(KORVATH, 'Korvath warmaster', M, 42, 'arms folded', 'contempt', envoy('overcoat', '#2a1c1c', '#a5512f', { collar: 'high', polish: 0.8 })),
    from(SSYR, 'Ssyr whisperer', F, 35, 'thinking', 'suspicious', envoy('gown', '#2f4a3a', '#e2571e', { collar: 'high' })),
    from(MURR, 'Murr elder stone', M, 60, 'plain', 'deadpan', envoy('robe', '#4a5a66', '#6fd6e0')),
    from(THALASSI, 'Thalassi tide-legate', F, 38, 'plain', 'surprise', envoy('gown', '#1f4a66', '#b9f0d8', { pattern: 'sparkle', patternColor: '#b9f0d8' })),
    part('Terran ambassador', 'human', F, 52, 'plain', 'smile', envoy('suit', '#33415e', '#ece8de', { tie: false, collar: 'stand' }), hair({ style: 'bob' }), hold('book', '#7a2f3a')),
    from(VEY, 'Vey archivist', F, 30, 'plain', 'tired', envoy('robe', '#54597a', '#c9ccd6'), skin('#b8a8c4', '#8a7a90', '#6a5a72'), hold('book', '#d8d2c4')),
  ] },
  'Fantasy Tavern Patrons': { seed: 7, set: 'void', front: 6, about: 'Whoever is in on a wet night: regulars, a singer, a debt collector, somebody who will not take the hood down. All of it brown, amber and a little spilled on.', people: [
    part('Goblin cutpurse', 'goblin', M, 22, 'hands in pockets', 'smirk', homespun('tunic', '#5f5a3a', '#a8976a', { worn: 1 }), hair({ style: 'none' }), cap('beanie', '#6b3f2a')),
    part('Dwarf miner', 'dwarf', M, 48, 'triumph', 'laugh', homespun('tunic', '#8a4a2c', '#d8c9a4'), beard({ length: 1.5, color: '#c9772c' }), hair({ style: 'receding', color: '#c9772c' }), mark({ ruddy: 0.9 })),
    part('Innkeeper', 'human', F, 51, 'hands on hips', 'grin', homespun('gown', '#7a3f3a', '#e6dcc4', { apron: '#e2d8c0', sleeve: 0.55 }), HEAVY, hair({ style: 'bun' })),
    part('Halfling gambler', 'halfling', M, 36, 'arms folded', 'wink', homespun('jacket', '#4a6a5a', '#e0a02c', { worn: 0, vest: '#b5782a' }), cap('brim', '#4a3a2c', '#e0a02c'), worn({ fob: true, rings: 3 })),
    part('Gnome storyteller', 'gnome', M, 71, 'shrug', 'surprise', homespun('tunic', '#3f5f7a', '#d9a93a'), cap('cone', '#a5432a', '#d9a93a'), beard({ style: 'full', moustache: true, color: '#e9e4d8', length: 1.6 }), mark({ ruddy: 0.7 })),
    part('Halfling cook', 'halfling', F, 58, 'plain', 'skeptical', homespun('gown', '#9a7a4a', '#e6dcc4', { apron: '#cfc2a2' }), hair({ style: 'curly', color: '#b8b0a2' })),
    part('Hooded stranger', 'human', M, 37, 'plain', 'glare', homespun('robe', '#26282c', '#26282c', { collar: 'high' }), cap('hood', '#26282c'), TRIM(1), head({ hollow: 0.9 }), paint({ dark: true }), hold('staff', '#33261f')),
    part('Orc doorkeeper', 'orc', M, 35, 'arms folded', 'deadpan', homespun('tunic', '#4a3a30', '#8a7356', { sleeve: 0, worn: 0.3 }), hair({ style: 'none' }), mark({ scar: 0.9 }), { 'ears.hoops': 1 }),
    part('Elf far from home', 'elf', F, 32, 'thinking', 'contempt', wear('gown', '#5f7a6a', '#d8d2c4', '#d9c27a', '#33403a', '#33403a', { collar: 'high' }), hair({ style: 'long', color: '#2a1d18' })),
    part('Bard', 'human', M, 28, 'waving', 'sing', homespun('jacket', '#a8342c', '#ece4d0', { worn: 0, neck: 'scarf', neckColor: '#d9a02c' }), hair({ style: 'long', wave: 1.2, length: 15 }), beard({ style: 'goatee', moustache: true }), cap('brim', '#2f4a3a', '#d9a02c')),
    part('Debt collector', 'human', F, 43, 'plain', 'haughty', homespun('overcoat', '#33303a', '#c9b48a', { worn: 0 }), hair({ style: 'crop', shine: 0.6 }), hold('book', '#5b1f28')),
    part('Retired pirate', 'human', M, 64, 'plain', 'laugh', homespun('overcoat', '#2f4a5f', '#b8a98a', { worn: 0.8 }), limbs({ armL: 'hook' }), worn({ eyepatch: 'right' }), mouth({ gaps: 0.7, cap: 0.4 }), beard({ style: 'full', moustache: true, length: 1.1, mess: 1, color: '#b8b4aa' }), mark({ ruddy: 0.6, weather: 0.8 }), { 'ears.hoops': 1 }, hold('cane', '#4a3322', { hand: 'right' })),
  ] },
  'Intergalactic Criminal Underworld': { seed: 8, set: 'void-red', front: 6, about: 'The boss, the people the boss pays and the people the boss is owed by. Scuffed leather, bad teeth, and money only where it shows.', people: [
    from(OSK, 'Informant', M, 33, 'plain', 'fear', shady('robe', '#4a4238', '#6b5a3f', { worn: 1 }), cap('hood', '#3a342c')),
    from(DHUN, 'Arms dealer', M, 50, 'welcome', 'grin', shady('suit', '#6b2f5a', '#1c1a20', { chain: true, tie: false, worn: 0 }), mouth({ cap: 1 }), worn({ rings: 6, color: '#e2bf55' })),
    part('Crime boss', 'giant', M, 58, 'hands on hips', 'contempt', skin('#8a9a4a', '#6a7230', '#5a5a2c'), eyes({ iris: '#e2571e', white: '#e8dfa0', hood: 1, lidded: 0.75 }), ears({ size: 0.4 }), nose({ out: 0.35, width: 1.6 }), mouth({ width: 1.6 }), head({ plump: 1.4, jowl: 1.4, underchin: 1.5 }), build({ belly: 28, waist: 36, neckR: 15, legs: 0.85 }), BALD, wear('robe', '#6b1f2c', '#c9a03a', '#d9b24a', '#2a1a1c', '#2a1a1c', { metal: false, loose: 0.4 }), worn({ rings: 8, necklace: 3, color: '#e2bf55' })),
    from(ILARI, 'Spice duchess', F, 46, 'contrapposto', 'haughty', shady('gown', '#1f1c2c', '#8a6ad0', { worn: 0, pattern: 'sparkle', patternColor: '#c9b8f0', collar: 'high' }), worn({ necklace: 2 }), paint({ liner: true })),
    from(PELL, 'Codebreaker', M, 27, 'plain', 'suspicious', shady('hoodie', '#2f3a4a', '#1c1f26'), { 'glasses.style': 'aviator' }, hold('bag', '#26242a')),
    part('Smuggler captain', 'human', M, 39, 'swagger', 'smirk', shady('jacket', '#5a3f2a', '#cfc4a8', { front: 'open', belt: '#2a1d14' }), hair({ style: 'swept', mess: 0.7 }), TRIM(1)),
    from(KORVATH, 'Bounty hunter', M, 41, 'arms folded', 'glare', shady('hides', '#4a4a42', '#6b5a3f'), worn({ eyepatch: 'left' }), mark({ scar: 1, scarX: 6, scarColor: '#e0a080' })),
    part('Mercenary', 'human', F, 34, 'hands on hips', 'sneer', shady('tee', '#33363a', '#33363a', { sleeve: 0, tuck: true, belt: '#6b4a2e' }), STRONG, build({ waist: 16, armR: 5.8, neckR: 6.6, shoulders: 23, chest: 21 }), hair({ style: 'mohawk', color: '#d0d4d8' }), { 'tattoo.arms': 0.9 }, mark({ scar: 0.8 })),
    from(MURR, 'Enforcer', M, 40, 'plain', 'deadpan', shady('bare', '#33302e', '#33302e'), limbs({ armR: 'hook' })),
    from(VEY, 'Consigliere', M, 55, 'plain', 'deadpan', shady('suit', '#1f2026', '#d8d2c4', { worn: 0, polish: 1 }), hold('cane', '#111114')),
    from(SSYR, 'Assassin', F, 29, 'contrapposto', 'smirk', shady('overcoat', '#17181c', '#3a1c1c', { collar: 'high', worn: 0.1 }), cap('hood', '#17181c')),
    from(THALASSI, 'Fence', M, 47, 'shrug', 'neutral', shady('overcoat', '#5f5a2f', '#2a2a22', { pockets: 3 }), worn({ necklace: 1, watch: true })),
  ] },
};

/** The people of a cast: [{ role, kind, state }], `kind` what they are called there and a state what `params` takes and `encode` links to. Another seed recasts the same parts. */
export function crowdOf(name, seed = CROWDS[name]?.seed) {
  const c = CROWDS[name]; if (!c) throw new Error(`no such crowd: ${name}`); if (!Number.isInteger(seed) || seed < 0) throw new Error(`no such seed: ${seed}`);
  return c.people.map(({ role, who, kind = who, ov }, i) => ({ role, kind, state: { who, seed: seed * 100 + i, ov: { ...ov } } }));
}
/** Where they stand for one picture of all of them: { spots: [{ x, z, yaw }], cam(tilt) }, for people with a `rig` and a `person`. The first `front` are in front, as far apart as each is wide; whoever is behind looks out between two of them. `aspect` is the picture's width by its height. */
export function lineUp(people, front, aspect = 1920 / 900) {
  const wide = ({ person: { build: b } }) => (Math.max(b.shoulders * 1.3, b.hips * 1.15, b.waist * 1.15) + 8) * b.scale, back = people.slice(front), BACK = -95, FOV = 0.34, xs = []; let at = 0;
  for (let i = 0; i < front; i++) { const p = people[i], w = Math.max(wide(p), back[i] ? wide(back[i]) * 0.86 : 0); xs.push(at + w); at += 2 * w; } // a wide one behind needs the room as well
  const gaps = back.map((_, i) => (i + 1 < front ? (xs[i] + xs[i + 1]) / 2 : xs[front - 1] + (i + 2 - front) * 62)), all = [...xs, ...gaps], mid = (Math.min(...all) + Math.max(...all)) / 2, span = Math.max(...all) - mid + 52, tall = Math.max(...people.map((p) => p.rig.height)) + 14, half = Math.tan(FOV / 2), far = Math.max(span / half / aspect, tall * 0.58 / half), deep = (far - BACK) / far; // further off, so further out, to be seen in the same gap
  return { spots: all.map((x, i) => { const b = i >= front, X = (x - mid) * (b ? deep : 1); return { x: X, z: b ? BACK : 0, yaw: -Math.atan2(X, far) }; }), cam: (tilt = 0.06) => ({ eye: [0, tall * 0.48 + far * Math.sin(tilt), far * Math.cos(tilt)], at: [0, tall * 0.48, 0], fov: FOV }) };
}
