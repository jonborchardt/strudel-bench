// Every cast and every part pack, by name. Importing this module registers and tags every part, which is what lets a
// cast's `pools` ask for them by tag: the quarantine is a pool, not a separate registry, so a part tagged `only:undead`
// reaches a generator only when a pool names it.
//
// The order of the two maps is the registration order, which is the order `parts()` returns, so these lists are not to
// be sorted. Every pack registers through `definePart`, so a name used twice in one kind throws at import;
// test/packs.test.mjs fails when a file under parts/ writes a registry or a side table itself.
import * as eighties from './parts/eighties.mjs';
import * as undeadPack from './parts/undead.mjs';
import * as dwarf from './parts/dwarf.mjs';
import * as elf from './parts/elf.mjs';
import * as fantasy from './parts/fantasy.mjs';
import * as orcPack from './parts/orc.mjs';
import * as halflingPack from './parts/halfling.mjs';
import * as gnomePack from './parts/gnome.mjs';
import * as tieflingPack from './parts/tiefling.mjs';
import * as dragonbornPack from './parts/dragonborn.mjs';
import * as scifiPack from './parts/scifi.mjs';
import * as cyborgPack from './parts/cyborg.mjs';
import * as alienPack from './parts/alien.mjs';
import * as hologramPack from './parts/hologram.mjs';
import * as wastelandPack from './parts/wasteland.mjs';
import * as steampunkPack from './parts/steampunk.mjs';
import * as gothicPack from './parts/gothic.mjs';
import * as noirPack from './parts/noir.mjs';
import * as synthwavePack from './parts/synthwave.mjs';
import * as punkPack from './parts/punk.mjs';
import * as robotPack from './parts/robot.mjs';
import { COSTUMES as EDITORIAL_COSTUMES } from './people.mjs';
import * as editorialMod from './casts/editorial.mjs';
import * as undeadMod from './casts/undead.mjs';
import * as dwarvesMod from './casts/dwarves.mjs';
import * as elvesMod from './casts/elves.mjs';
import * as humansMod from './casts/humans.mjs';
import * as orcsMod from './casts/orcs.mjs';
import * as halflingsMod from './casts/halflings.mjs';
import * as gnomesMod from './casts/gnomes.mjs';
import * as tieflingsMod from './casts/tieflings.mjs';
import * as dragonbornMod from './casts/dragonborn.mjs';
import * as scifiMod from './casts/scifi.mjs';
import * as cyborgsMod from './casts/cyborgs.mjs';
import * as aliensMod from './casts/aliens.mjs';
import * as hologramsMod from './casts/holograms.mjs';
import * as wastelandersMod from './casts/wastelanders.mjs';
import * as steampunksMod from './casts/steampunks.mjs';
import * as gothicMod from './casts/gothic.mjs';
import * as noirMod from './casts/noir.mjs';
import * as synthwaveMod from './casts/synthwave.mjs';
import * as punksMod from './casts/punks.mjs';
import * as robotsMod from './casts/robots.mjs';
export const PACKS = { eighties, undead: undeadPack, dwarf, elf, fantasy, orc: orcPack, halfling: halflingPack, gnome: gnomePack, tiefling: tieflingPack, dragonborn: dragonbornPack, scifi: scifiPack, cyborg: cyborgPack, alien: alienPack, hologram: hologramPack, wasteland: wastelandPack, steampunk: steampunkPack, gothic: gothicPack, noir: noirPack, synthwave: synthwavePack, punk: punkPack, robot: robotPack };

/** The cast modules themselves, so a host can reach one cast's own constants -- the elves' ear range, a build, a costume
 * table -- the way it reaches a pack's through PACKS. CASTS carries the cast objects a theme binds; this carries
 * everything beside them. Both are published, because the sheets (casts.html, parts.html) show exactly this. */
export const CAST_MODULES = { editorial: editorialMod, undead: undeadMod, dwarves: dwarvesMod, elves: elvesMod, humans: humansMod, orcs: orcsMod, halflings: halflingsMod, gnomes: gnomesMod, tieflings: tieflingsMod, dragonborn: dragonbornMod, scifi: scifiMod, cyborgs: cyborgsMod, aliens: aliensMod, holograms: hologramsMod, wastelanders: wastelandersMod, steampunks: steampunksMod, gothic: gothicMod, noir: noirMod, synthwave: synthwaveMod, punks: punksMod, robots: robotsMod };
export const CASTS = Object.fromEntries(Object.entries(CAST_MODULES).map(([k, m]) => [k, m.default]));
/** The base theme's costumes, and the published `COSTUMES`: the editorial ones, then each cast's own table (its
 *  `*_COSTUMES` export) in the order of CAST_MODULES. No cast writes a shared table any more; a name two casts use
 *  (aerobics, flightCrew, plated) is the later cast's, at the earlier one's place, as it always was. */
export const COSTUMES = Object.assign({}, EDITORIAL_COSTUMES, ...Object.values(CAST_MODULES).flatMap((m) => Object.keys(m).filter((k) => k.endsWith('_COSTUMES')).map((k) => m[k])));
