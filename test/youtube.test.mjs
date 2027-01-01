// scripts/youtube.mjs, the parts with no browser in them: how long a Short is, which moments are offered, the upload text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barsFor, momentsOf, apart, rightsOf, uploadSheet } from '../scripts/youtube.mjs';

const sec = (name, at, until, energy, more = {}) => ({ name, at, until, energy, riser: 0, dropout: 0, sweep: 0, ...more });
const score = { cps: 0.5, total: 48, climax: 'drop', peak: 'drop', sections: [sec('intro', 0, 16, 0.3), sec('fall', 16, 24, 0.2, { dropout: 1 }), sec('drop', 24, 40, 1), sec('out', 40, 48, 0.2)] };

test('barsFor: 15 to 30 seconds in whole bars at any tempo', () => {
  for (const cps of [0.19, 0.254, 0.5, 0.517, 0.667]) { const s = barsFor(cps) / cps; assert.ok(Number.isInteger(barsFor(cps)) && s >= 15 && s <= 30, `${cps}: ${s} s`); }
  assert.equal(barsFor(0.5), 12);
});

test('momentsOf: the drop leads both kinds, b has it half way through, nothing runs off the song', () => {
  const m = momentsOf(score, [{ from: 18, to: 20 }]), a = m.filter((x) => x.kind === 'a'), b = m.filter((x) => x.kind === 'b');
  assert.equal(a[0].bar, 24); assert.ok(a[0].why.includes('out of a silence'));
  assert.equal(b[0].section, 'drop'); assert.equal(b[0].bar, 18);
  assert.ok(m.every((x) => x.bar >= 0 && x.bar + x.bars <= score.total));
  assert.deepEqual(apart(a, 3).map((x) => x.bar).filter((v, i, l) => l.some((w, j) => j !== i && Math.abs(v - w) < 12)), [], 'no two overlap');
});

test('momentsOf: no slow builds, and the tail of a line does not spoil a landing that is sung at once', () => {
  assert.ok(momentsOf(score).every((x) => x.kind === 'a'), 'nobody sings, so no build');
  assert.equal(momentsOf(score, [{ from: 22, to: 25 }, { from: 24.2, to: 27 }])[0].bar, 24);
});

test('momentsOf: a line sung from a bar\'s first beat is a place to start', () => {
  const m = momentsOf(score, [{ from: 27, to: 29 }]);
  assert.equal(m.filter((x) => x.why.includes('sung from the first beat'))[0].bar, 27);
  assert.ok(!momentsOf(score, [{ from: 27.4, to: 29 }]).some((x) => x.bar === 27));
});

test('momentsOf: opening inside a sung line costs a moment its place', () => {
  const top = momentsOf(score, [{ from: 22, to: 26 }]).filter((x) => x.kind === 'a')[0];
  assert.notEqual(top.bar, 24);
});

test('rightsOf and uploadSheet: the related url, the order, the warning and what is missing', () => {
  const packs = { v: { license: 'CC-BY-NC-SA-3.0', source: 'a record', deploy: true }, r: { license: 'CC0-1.0', deploy: true }, x: { deploy: false } };
  assert.equal(rightsOf(['r'], packs).noMoney, false);
  assert.equal(rightsOf(['r', 'v'], packs).noMoney, true);
  assert.equal(rightsOf(['x'], packs).noMoney, true);
  assert.equal(rightsOf(['r'], packs).credit, false);
  const notes = { youtube: { url: 'https://y/1', title: 'Full', description: 'd', hashtags: ['#h'], shorts: { first: 'b', a: { bar: 24, bars: 12, title: 'A!', description: 'one line' }, b: { bar: 18, bars: 12 } } } };
  const text = uploadSheet('s', notes, { rights: rightsOf(['v'], packs), cps: 0.5, files: { a: 'short-a.mp4' } });
  assert.match(text, /Do not monetize/); assert.match(text, /From 0:48 of the song, 24 seconds/); assert.match(text, /#shorts #h/);
  assert.ok(text.indexOf('Short B') < text.indexOf('Short A'), 'b goes up first here');
  assert.equal(text.split('https://y/1').length - 1, 3, 'the full video, and the related video of each Short');
  const up = structuredClone(notes); Object.assign(up.youtube.shorts.a, { url: 'https://y/2', published: '2027-01-02' });
  assert.match(uploadSheet('s', up, { rights: rightsOf([], {}), cps: 0.5 }), /Short A[\s\S]*Already up: https:\/\/y\/2 \(published 2027-01-02\)/);
  assert.match(uploadSheet('s', { youtube: { title: 'x'.repeat(101), description: 'd' } }, { rights: rightsOf([], {}), cps: 0.5 }), /title is 101 characters, youtube takes 100/);
  assert.match(text, /Still missing[\s\S]*Short B's title/);
  assert.match(text, /Still missing[\s\S]*credit line/);
  notes.youtube.shorts.credit = 'Vocal: them, CC BY-NC-SA'; assert.match(uploadSheet('s', notes, { rights: rightsOf(['v'], packs), cps: 0.5 }), /one line\n\nFull song: .*\n\nVocal: them, CC BY-NC-SA\n\n#shorts/);
  assert.match(uploadSheet('s', { youtube: {} }, { rights: rightsOf([], {}), cps: 0.5 }), /full video's url/);
});

test('the channel check: faults named worst first, and a mended description has none of them', async () => {
  const { faultsOf, mend, roomCredit, issuesSheet } = await import('../scripts/youtube-audit.mjs'), { issuesOf } = await import('../web/videos.mjs');
  const table = '| room.wav | A Studio (x_ir) | Ann | u | a | CC BY 4.0 |\n| hall.wav | A Hall | Bo | u | a | CC BY 4.0 |';
  const post = 'https://jonborchardt.github.io/blog/song-x/', play = 'https://jonborchardt.github.io/strudel-bench/#x.strudel', credit = roomCredit("room: { ir: 'room' }, b: { ir: 'hall' }, c: { ir: 'room' }", table);
  assert.match(credit, /: A Studio, by Ann; A Hall, by Bo\. OpenAIR/); assert.equal(roomCredit("room: 'hall'", table), '');
  const text = 'DESCRIPTION\nA song.\n\nChapters\n0:00 In\n0:20 Out\n\nPlay and edit this song in your browser at jonborchardt.github.io/strudel-bench — press play. \n\nEvery song here is a text file. x\n\nBuilt on Strudel, the port: https://strudel.cc\nHorns; the hall is a generated impulse response. y\n';
  const live = { desc: `${text}\nTAGS\na, b\n`, tags: [], category: 'People & Blogs', chapters: 0, ai: false, paid: true };
  const facts = { post, postName: 'song-x', play, credit }, bad = faultsOf(live, { ...facts, thumb: false });
  assert.deepEqual(bad.map((f) => /credited|blog post|DESCRIPTION|https|Chapters|Tags|thumbnail|AI use|Paid|Category/.exec(f)?.[0]), ['credited', 'blog post', 'DESCRIPTION', 'https', 'Chapters', 'Tags', 'thumbnail', 'AI use', 'Paid', 'Category']);
  const good = mend(text, facts);
  assert.deepEqual(faultsOf({ desc: good, tags: ['a'], category: 'Music', chapters: 3, ai: true, paid: false }, facts), []);
  assert.equal(mend(good, facts), good, 'mending twice changes nothing');
  assert.ok(!/generated/.test(good));
  const off = mend(good, { ...facts, post: '' });
  assert.ok(!off.includes('/blog/song-') && off.includes('/blog/series/music/'), 'a post that is not online is not linked');
  assert.match(faultsOf({ desc: off, tags: ['a'], category: 'Music', chapters: 3, ai: true, paid: false }, { ...facts, post: '' })[0], /not online yet.*add the link/);
  assert.equal(mend(off, facts), good, 'and is linked again once it is');
  const back = issuesOf(issuesSheet([{ id: 'abc', song: 'x', title: 'X — y', faults: bad, blocks: { description: good, tags: 'a, b' } }, { id: 'def', song: 'z', title: 'Z', faults: ['one'], blocks: {} }], { checked: 'now', total: 2 }));
  assert.deepEqual(back.videos.map((v) => [v.id, v.title, v.faults.length, v.text.description]), [['abc', 'X — y', 10, good], ['def', 'Z', 1, undefined]]);
});

test('the channel check: an upload is matched by its title, and two checks are compared', async () => {
  const { claimOf, changesOf } = await import('../scripts/youtube-audit.mjs');
  const y = { title: 'Full', url: 'u', shorts: { a: { title: 'One' }, b: { title: 'Two', url: 'v' } } }, songs = [{ notes: { youtube: y } }];
  assert.equal(claimOf('one ', songs).part, y.shorts.a);
  assert.equal(claimOf('Two', songs), null, 'it has its url'); assert.equal(claimOf('Other', songs), null);
  const v = (id, ...faults) => ({ id, title: id, faults });
  assert.deepEqual(changesOf([v('p', 'x', 'y'), v('q', 'z')], [v('p', 'y'), v('r', 'w')]), ['Fixed: p', '  - x', 'All fixed: q', '  - z', 'New: r', '  - w']);
  assert.deepEqual(changesOf([v('p', 'x')], [v('p', 'x')]), []);
});

test('how a file was made: its worlds, a commit that exists, the day', async () => {
  const { madeOf } = await import('../scripts/youtube.mjs'), m = madeOf(['tunnel', 'rave']);
  assert.deepEqual(m.worlds, ['tunnel', 'rave']); assert.match(m.commit, /^[0-9a-f]{10}$/); assert.match(m.on, /^\d{4}-\d\d-\d\d$/);
});
