// web/visual/coder2.mjs: coder's rules on an LLM corpus (visual-coder.test.mjs covers the shared mechanics), plus the
// Ai2 logo window: a boundary opens it and starts one turn, which eases to rest; the mark is ASCII rows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './_scope.mjs';
import coder2, { ai2 } from '../web/visual/coder2.mjs';
import { clockOf, createPerformance, STEP } from '../web/visual/host.mjs';
import { composeVisual } from '../lib/visual.mjs';
import { ctxStub, run, forbid, KICK, streamOf } from './_visual.mjs';
const song = (g, seed = 3) => g.song({ cps: .5, key: 'C:minor', seed, visual: 'coder2' }, [
  g.section('intro', 2, { role: 'establish', drums: { density: .3 } }),
  g.section('drop', 2, { role: 'climax', drums: { density: .9 }, melody: { density: .7, notes: '0 2 4 7' } }),
]).strudel;

test('coder2 types its own corpus, deterministically, with no randomness or clock of its own', async () => {
  const g = await ready;
  const undo = [forbid(Math, 'random'), forbid(Date, 'now'), forbid(performance, 'now')];
  try {
    assert.equal(composeVisual(song(g)).world, 'coder2');
    const p = run(coder2, song(g), 8), ctx = ctxStub();
    p.draw(ctx, 320, 180);
    assert.equal(JSON.stringify(p.state), JSON.stringify(run(coder2, song(g), 8).state));
    assert.ok(p.state.buf.length > 3);
  } finally { for (const u of undo) u(); }
});

test('a boundary opens the logo; it turns through that bar a beat at a time, and rests in the next', async () => {
  const g = await ready;
  const score = composeVisual(song(g)), st = createPerformance(coder2, score).state;
  coder2.step(st, STEP, [], clockOf(score, 1.2)); // the intro's second bar: no turn
  assert.equal(st.logo.a, 0);
  st.popups = [];
  coder2.step(st, STEP, [], clockOf(score, 2, clockOf(score, 1.95))); // the boundary: the drop's bar 0
  assert.equal(st.popups.at(-1).kind, 'logo', 'the logo window opened, in front');
  const at = (c) => { coder2.step(st, STEP, [], clockOf(score, c)); return st.logo.a; };
  const q = Math.PI / 2, beat = 1 / 4; // 4/4: a beat is a quarter of the bar
  assert.ok(Math.abs(at(2 + beat * 0.6) - q) < 1e-9, 'past the first beat\'s snap: a quarter turn');
  assert.ok(Math.abs(at(2 + beat * 2.6) - 3 * q) < 1e-9, 'past the third: three quarters');
  assert.ok(at(2 + beat * 3.2) > 3 * q, 'snapping on the fourth');
  coder2.step(st, STEP, [], clockOf(score, 3.1));
  assert.equal(st.logo.a, 0, 'the next bar: at rest');
  coder2.draw(st, ctxStub(), 320, 180);
});

test('the vision windows come and go, never all three at once, and draw', async () => {
  const g = await ready;
  const ir = g.song({ cps: .5, key: 'C:minor', seed: 3, visual: 'coder2' }, [
    g.section('a', 16, { role: 'establish', drums: { density: .6 }, bass: { density: .6 }, pad: {} }),
    g.section('b', 16, { role: 'climax', drums: { density: .9 }, bass: {}, melody: { density: .7, notes: '0 2 4 7' } }),
  ]).strudel;
  const p = createPerformance(coder2, composeVisual(ir), { w: 16, h: 9 });
  for (const e of streamOf(ir)) p.push(e);
  const seen = new Set(); let most = 0, none = 0;
  for (let t = 0; t <= 64; t += 1 / 30) {
    p.advance(t, t * ir.meta.cps);
    const up = p.state.popups.filter((q) => ['seg', 'frustum', 'point'].includes(q.kind));
    up.forEach((q) => seen.add(q.kind)); most = Math.max(most, up.length); if (!up.length) none++;
    if (up.length) p.draw(ctxStub(), 320, 180);
  }
  assert.deepEqual([...seen].sort(), ['frustum', 'point', 'seg'], 'every kind showed');
  assert.ok(most < 3, 'never all at once'); assert.ok(none > 0, 'and some of the time none');
  assert.ok(p.state.popups.filter((q) => q.kind === 'logo').every((q) => q.w === q.h), 'the logo window is square');
});

test('ai2: the mark as 32 rows of 64, its front face at rest, every face of it while turning', () => {
  const rest = ai2(0), side = ai2(Math.PI / 2);
  assert.equal(rest.length, 32); assert.ok(rest.every((r) => r.length === 64));
  assert.ok(rest.join('').includes('@'), 'the front face');
  assert.notEqual(side.join('\n'), rest.join('\n'));
  assert.ok(side.join('').includes('+'), 'turned: the extruded sides show');
  assert.equal(ai2(0.0001), rest, 'cached by angle');
});
