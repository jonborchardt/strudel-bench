import { test } from 'node:test';
import assert from 'node:assert/strict';
import { softClipCurve, satCurve, clipUrls, preloadClips, clipsFailed, localPacks } from '../web/boot.mjs';

test('softClipCurve: identity under the knee, monotonic, a wall at 1', () => {
  const c = softClipCurve(2001, 0.8), at = (x) => c[Math.round(((x + 1) / 2) * 2000)];
  assert.ok(Math.abs(at(0.5) - 0.5) < 1e-3 && Math.abs(at(-0.5) + 0.5) < 1e-3, 'identity below the knee');
  assert.ok(at(1) < 1 && at(1) > 0.9, `full scale lands under the wall (${at(1)})`);
  for (let i = 1; i < c.length; i++) assert.ok(c[i] >= c[i - 1], 'monotonic');
  assert.ok(c.every((y) => Math.abs(y) <= 1), 'never past ±1');
  assert.equal(at(0), 0);
});

test('clipUrls: every take of the declared packs sounds the source names, nothing else', () => {
  const map = { v_ch: { data: { samples: ['a.wav'] } }, v_hit: { data: { samples: ['b0.wav', 'b1.wav'] } }, v_no: { data: { samples: ['c.wav'] } }, w: { data: { samples: ['d.wav'] } } };
  const packs = { voice: { sounds: { v_ch: ['a.wav'], v_hit: ['b0.wav', 'b1.wav'], v_no: ['c.wav'] } }, other: { sounds: { w: ['d.wav'] } } };
  const src = "song({ packs: ['voice', 'missing'] }, [['v_ch', 1], ['v_hit:1', 2], ['w', 3]])";
  assert.deepEqual(clipUrls(src, packs, map), ['a.wav', 'b0.wav', 'b1.wav']);
  assert.deepEqual(clipUrls("s('bd')", packs, map), []);
});

test('preloadClips: a clip the server refuses is named, never handed to superdough, and tried again', async () => {
  const was = [globalThis.fetch, globalThis.strudel], asked = [], kept = new Set(); let up = false;
  globalThis.fetch = async (url, o) => { assert.equal(o.method, 'HEAD'); return { ok: up || !url.includes('b.wav'), status: 503 }; };
  const map = { t_a: { data: { samples: ['x/a.wav'] } }, t_b: { data: { samples: ['x/b.wav'] } } };
  globalThis.strudel = { getAudioContext: () => ({}), soundMap: { get: () => map }, loadBuffer: async (url) => { if (kept.has(url)) throw new Error('kept'); asked.push(url); } };
  localPacks.t = { sounds: { t_a: ['a.wav'], t_b: ['b.wav'] } };
  try {
    const src = "song({ packs: ['t'] }, ['t_a', 't_b'])", failed = await preloadClips(null, src);
    assert.deepEqual(failed, ['x/b.wav']); assert.deepEqual(asked, ['x/a.wav']); assert.match(clipsFailed(failed), /b\.wav/); assert.equal(clipsFailed([]), '');
    up = true; kept.add('x/b.wav'); // a hit came round while it was down, and superdough kept that failure
    assert.deepEqual(await preloadClips(null, src), []); assert.equal(asked.length, 2, 'the one that was in is not asked for twice');
    assert.match(asked[1], /^x\/b\.wav\?again=/); assert.equal(map.t_b.data.samples[0], asked[1], 'the next hit plays the good one');
  } finally { [globalThis.fetch, globalThis.strudel] = was; delete localPacks.t; }
});

const R = 4;
const through = (amount, a, N = 2048) => { // dB change in rms of a sine of amplitude `a` through gain 1/R, the curve, gain R (what saturate wires)
  const c = satCurve(amount);
  const at = (x) => R * c[Math.round(((Math.max(-1, Math.min(1, x / R)) + 1) / 2) * (c.length - 1))];
  let i2 = 0, o2 = 0;
  for (let i = 0; i < N; i++) { const x = a * Math.sin(2 * Math.PI * i / N); i2 += x * x; o2 += at(x) ** 2; }
  return 20 * Math.log10(Math.sqrt(o2 / i2));
};

test('satCurve: identity at 0', () => {
  const id = satCurve(0, 101);
  assert.ok(id.every((y, i) => Math.abs(y - ((i / 100) * 2 - 1)) < 1e-6));
});

test('satCurve: slope 1 at zero, odd, monotonic, bounded by 1/k', () => {
  const n = 8193, mid = 4096;
  for (const amount of [.3, .6, 1]) {
    const c = satCurve(amount, n), k = 4 * amount * R; // curve terms: tanh(k·u)/k, bounded by 1/k (1/(4·amount) after the gain R)
    assert.ok(Math.abs((c[mid + 1] - c[mid - 1]) / (2 * 2 / (n - 1)) - 1) < 1e-3, `amount ${amount}: unity slope`);
    assert.ok(Math.abs(c[mid]) < 1e-6, 'zero at zero');
    for (let j = 1; j <= mid; j += 97) assert.ok(Math.abs(c[mid + j] + c[mid - j]) < 1e-6, 'odd');
    for (let i = 1; i < n; i++) assert.ok(c[i] >= c[i - 1], 'monotonic');
    assert.ok(Math.max(...c.map(Math.abs)) <= 1 / k + 1e-6, 'bounded by 1/k');
    assert.ok(c[n - 1] < 1, 'ceiling under 1');
  }
});

test('satCurve: a bus past full scale follows tanh, it is not clamped', () => {
  const n = 8193, c = satCurve(.1, n), u = .375, i = (u + 1) / 2 * (n - 1);
  const y = R * (c[Math.floor(i)] * (1 - (i % 1)) + c[Math.ceil(i)] * (i % 1)); // x = 1.5
  assert.ok(Math.abs(y - Math.tanh(.6) / .4) < 1e-4, `${y} vs ${Math.tanh(.6) / .4}`);
});

test('satCurve: quiet material keeps its level, a hot signal comes out quieter', () => {
  for (const a of [.1, .3, .6, 1]) assert.ok(Math.abs(through(a, .03)) < .1, `amount ${a}: ${through(a, .03).toFixed(3)} dB`);
  assert.ok(through(1, .8) < -6, `hot signal: ${through(1, .8).toFixed(2)} dB`);
});
