// The ending (§8, last beat) is a timeline, not a cutscene: these tests drive its clock and assert
// that every beat happens in order, once, and that the last frame says "Beginning".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ENDING, ENDING_BEATS, ENDING_TOTAL, endingAt, doorOutline, drawEnding,
} from '../ending.js';
import { LEVELS } from '../levels.js';

const ORDER = ['blank', 'door', 'rub', 'walk', 'iris', 'title', 'rewrite'];
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

test('the beats are contiguous, ordered, and add up to the total', () => {
  assert.deepEqual(Object.keys(ENDING_BEATS), ORDER, 'declared in playing order');
  let at = 0;
  for (const key of ORDER) {
    const b = ENDING_BEATS[key];
    assert.equal(b.start, at, `${key} starts where the previous one ended`);
    assert.equal(b.length, ENDING[key], `${key} lasts its declared length`);
    assert.ok(b.end > b.start);
    at = b.end;
  }
  assert.ok(near(at, ENDING_TOTAL), 'the total is the end of the last beat');
  assert.ok(ENDING_TOTAL > 8 && ENDING_TOTAL < 16, `an ending you can sit through (${ENDING_TOTAL}s)`);
});

test('endingAt walks the beats in order and holds the last one', () => {
  const seen = [];
  for (let t = 0; t <= ENDING_TOTAL + 1; t += 1 / 60) {
    const s = endingAt(t);
    assert.ok(ORDER.includes(s.phase), `phase ${s.phase} is a real beat`);
    assert.ok(s.p >= 0 && s.p <= 1, 'progress stays in 0..1');
    if (seen[seen.length - 1] !== s.phase) seen.push(s.phase);
  }
  assert.deepEqual(seen, ORDER, 'every beat plays, once, in order');
  const after = endingAt(ENDING_TOTAL + 2);
  assert.equal(after.phase, 'rewrite', 'the last beat is the one that holds');
  assert.equal(after.p, 1);
  assert.equal(after.done, true);
});

test('done is only true once the whole ending has played', () => {
  assert.equal(endingAt(0).done, false);
  assert.equal(endingAt(ENDING_TOTAL - 1 / 120).done, false, 'the frame before the end is not the end');
  assert.equal(endingAt(ENDING_TOTAL).done, true);
  assert.equal(endingAt(ENDING_TOTAL * 3).done, true, 'and it stays done');
});

test('each beat is dark before its turn and done after it', () => {
  const before = (t, key) => endingAt(ENDING_BEATS[key].start - 1 / 120);
  const after = (t, key) => endingAt(ENDING_BEATS[key].end + 1 / 120);
  for (const key of ['door', 'rub', 'walk', 'iris', 'title']) {
    assert.equal(before(0, key)[key], 0, `${key} has not started before its beat`);
    assert.equal(after(0, key)[key], 1, `${key} is finished once its beat ends`);
  }
  assert.equal(endingAt(0).door, 0);
  assert.equal(endingAt(ENDING_BEATS.door.start)[0] === undefined, true, 'the sample table is plain data');
});

test('the door is drawn a stroke at a time and closed at the end', () => {
  const w = 200, h = 320;
  const counts = [0, 0.15, 0.35, 0.6, 0.85, 1].map((p) => doorOutline(0, 0, w, h, p).segs.length);
  for (let i = 1; i < counts.length; i++) assert.ok(counts[i] >= counts[i - 1], 'the outline only grows');
  assert.ok(counts[0] <= 1, 'at p=0 nothing (or at most the first nib of a stroke) is drawn');
  const full = doorOutline(0, 0, w, h, 1);
  assert.equal(full.segs.length, 3, 'two jambs and a head make a door');
  assert.equal(full.knob, 1, 'and the knob arrives last');
  assert.equal(doorOutline(0, 0, w, h, 0).knob, 0, 'no knob before the door is drawn');
  assert.ok(doorOutline(0, 0, w, h, 0.5).knob < 0.5, 'not before the outline is nearly closed');
  // Every segment stays inside the door's box, so the picture can't spray outside the frame.
  for (const [x0, y0, x1, y1] of full.segs) {
    for (const v of [x0, x1]) assert.ok(v >= -w / 2 - 1 && v <= w / 2 + 1);
    for (const v of [y0, y1]) assert.ok(v >= -h / 2 - 1 && v <= h / 2 + 1);
  }
});

test('"End" is rubbed out and "Beginning" is written in its place', () => {
  const mid = endingAt(ENDING_BEATS.rewrite.start + ENDING.rewrite * 0.2);
  assert.ok(mid.endRubbed > 0 && mid.endRubbed < 1, 'the rub is under way');
  assert.equal(mid.beginning, 0, 'nothing is written until the eraser has started');
  const end = endingAt(ENDING_TOTAL);
  assert.equal(end.endRubbed, 1);
  assert.equal(end.beginning, 1, 'the last frame says Beginning, in full');
});

test('the painter runs its whole clock against a fake canvas and paints something every frame', () => {
  // A recording 2D context: enough of the surface for drawEnding, and a count of the draw calls, so
  // a beat that silently paints nothing shows up here instead of on the TV.
  const calls = { fill: 0, stroke: 0, text: 0, arcs: 0 };
  const noop = () => {};
  const ctx = new Proxy({
    fill: () => { calls.fill++; },
    stroke: () => { calls.stroke++; },
    fillRect: () => { calls.fill++; },
    fillText: () => { calls.text++; },
    strokeText: () => { calls.text++; },
    arc: () => { calls.arcs++; },
    ellipse: () => { calls.arcs++; },
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, rect: noop, roundRect: noop,
    save: noop, restore: noop, clip: noop, translate: noop, rotate: noop, scale: noop, setLineDash: noop,
    measureText: (t) => ({ width: String(t).length * 30 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
  }, {
    get: (t, k) => (k in t ? t[k] : undefined),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  const beats = new Set();
  for (let t = 0; t <= ENDING_TOTAL; t += 1 / 30) {
    const before = calls.fill + calls.stroke + calls.text + calls.arcs;
    const out = drawEnding(ctx, t, 1280, 720);
    beats.add(out.drawn);
    assert.ok(calls.fill + calls.stroke + calls.text + calls.arcs > before, `t=${t.toFixed(2)} paints something`);
    assert.ok(Number.isFinite(out.door) && Number.isFinite(out.iris), 'and reports finite state');
  }
  assert.deepEqual([...beats], ORDER, 'the painter visits every beat of the timeline');
  assert.equal(drawEnding(ctx, ENDING_TOTAL, 1280, 720).done, true);
});

test('the finale is the stage that plays it', () => {
  const finale = LEVELS.filter((l) => l.finale === true);
  assert.equal(finale.length, 1, 'exactly one stage ends the picture');
  assert.equal(finale[0].id, LEVELS.length, 'and it is the last one');
  assert.equal(finale[0].boss, 'The Blot');
});
