import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from '../server.mjs';
import { videosOf, sheetOf, planOf } from '../web/videos.mjs';
import { uploadSheet } from '../scripts/youtube.mjs';

test('a song folder\'s videos: the full one, the Shorts, then older takes, each with its thumbnail', () => {
  const v = videosOf(['candidates.png', 'full.mp4', 'short-a.earlier-bar8.mp4', 'short-a.mp4', 'short-b.mp4', 'thumb-full.jpg', 'thumb-short-a.jpg', 'upload.md'].map((name) => ({ name })));
  assert.deepEqual(v.map((f) => [f.name, f.thumb?.name]), [['full.mp4', 'thumb-full.jpg'], ['short-a.mp4', 'thumb-short-a.jpg'], ['short-b.mp4', undefined], ['short-a.earlier-bar8.mp4', undefined]]);
});

test('the upload sheet reads back as it was written', () => {
  const notes = { youtube: { title: 'Full', description: 'one\n\ntwo', shorts: { first: 'b', a: { bar: 4, bars: 8, title: 'Short one', description: 'x' }, b: { bar: 20, bars: 8 } } } };
  const s = sheetOf(uploadSheet('x', notes, { rights: { rows: [] }, cps: 0.5, files: { full: 'full.mp4', a: 'short-a.mp4', b: 'short-b.mp4' } }));
  assert.deepEqual(s.map((p) => [p.name, p.file]), [['Day 1: the full video', 'full.mp4'], ['Day 2: Short B', 'short-b.mp4'], ['Day 4: Short A', 'short-a.mp4']]);
  assert.equal(s[0].text.description, 'one\n\ntwo');
  assert.equal(s[2].text.title, 'Short one'); assert.equal(s[2].url, undefined);
  notes.youtube.shorts.a.url = 'https://y/2'; assert.equal(sheetOf(uploadSheet('x', notes, { rights: { rows: [] }, cps: 0.5 }))[2].url, 'https://y/2');
  assert.equal(s[2].from, 'From 0:08 of the song, 16 seconds.');
});

test('the plan: one a day, fresh songs first, then new full videos, then old Shorts', () => {
  const song = (song, ...days) => ({ song, sheet: ['Day 1: the full video', 'Day 2: Short A', 'Day 4: Short B'].map((name, i) => ({ name, ...(days[i] && { url: 'u', published: days[i] }) })) });
  const line = (songs, today) => planOf(songs, today).map((t) => `${t.day.slice(5)} +${t.left} ${t.song} ${t.part.name.slice(4, 5)}`);
  assert.deepEqual(line([song('old', '2026-12-01'), song('new'), song('fresh', '2026-12-30')], '2026-12-31'),
    ['12-31 +0 fresh 2', '01-01 +1 new 1', '01-02 +2 new 2', '01-03 +3 fresh 4', '01-04 +4 new 4', '01-05 +5 old 2', '01-07 +7 old 4']);
  assert.deepEqual(planOf([song('x', '2026-12-29')], '2026-12-31').map((t) => [t.due, t.late]), [['2026-12-30', 1], ['2027-01-01', 0]]);
  const eve = song('eve'); eve.sheet[0].on = '2027-01-01';
  assert.deepEqual(line([song('fresh', '2026-12-30'), eve], '2026-12-31').slice(0, 3), ['12-31 +0 fresh 2', '01-01 +1 eve 1', '01-02 +2 eve 2']);
  assert.deepEqual(line([song('x', '2026-12-29', '2026-12-31')], '2026-12-31'), ['01-02 +2 x 4'], 'today has its upload, the second Short waits two days');
  assert.deepEqual(line([song('x', '2026-12-01', '2026-12-02', '2026-12-04')], '2026-12-31'), []);
});

test('the server lists and serves the sets, in ranges, and nothing outside youtube/', async () => {
  const root = path.resolve(import.meta.dirname, '..'), dir = path.join(root, 'youtube', 'demo'), had = fs.existsSync(dir);
  const file = path.join(dir, '_t_x.mp4');
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, '0123456789');
  const server = createServer(); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const sets = await (await fetch(`${base}/youtube/index.json`)).json();
    assert.ok(sets.find((s) => s.song === 'demo').files.some((f) => f.name === '_t_x.mp4' && f.at > 0));
    const r = await fetch(`${base}/youtube/demo/_t_x.mp4`, { headers: { range: 'bytes=2-4' } });
    assert.deepEqual([r.status, r.headers.get('content-type'), await r.text()], [206, 'video/mp4', '234']);
    for (const p of ['..%2FREADME.md', '..%2F.env', 'demo/nope.mp4', 'demo']) assert.equal((await fetch(`${base}/youtube/${p}`)).status, 404, p);
  } finally { server.closeAllConnections(); server.close(); fs.rmSync(file); if (!had) fs.rmdirSync(dir); }
});
