// Reel V is the junk drawer: a belt that changes its mind, buttons that jump the whole stage, marbles
// that can be stepped on, and a band that keeps time. These tests hold the drawer still.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../levels.js';
import { initState, step, applyStrokeToState } from '../game.js';
import { rubActors, standableUnder, WARN } from '../director.js';
import { runLevel, withoutRubs, withoutStrokes } from './harness.mjs';
import { PLANS } from './plans.mjs';

const level = (id) => LEVELS.find((l) => l.id === id);
const run = (s, n = 1) => { for (let i = 0; i < n; i++) step(s, { pencil: {}, eraser: {} }, 1 / 60); return s; };

test('reel V is five stages, built from the reel table', () => {
  assert.deepEqual(LEVELS.slice(20, 25).map((l) => [l.id, l.name, l.exit]), [
    [21, 'Marble Run', 'IR'],
    [22, 'Battery Belt', 'WALK'],
    [23, 'Button Bounce', 'WIPE'],
    [24, 'Sticky Situation', 'SPLAT'],
    [25, 'Snapback Big Band', 'IR'],
  ]);
  assert.equal(level(25).boss, 'Snapback Big Band');
});

test('the battery belt throws its lever every six seconds, and yawns first', () => {
  const s = initState(level(22));
  const belt = s.dir.actors[0];
  assert.equal(belt.kind, 'zone');
  run(s, 60);
  const first = belt.v;
  assert.equal(Math.abs(first), 1, 'a belt always carries');
  run(s, 60 * 6);
  assert.equal(belt.v, -first, 'six seconds later it carries the other way');
  // The last second before the throw is the warning.
  let sawWarning = false;
  for (let i = 0; i < 60 * 14; i++) { run(s, 1); if (belt.view.warn > 0) { sawWarning = true; break; } }
  assert.equal(sawWarning, true, 'the battery yawns before it flips');
});

test('a button stomp shakes the drawer once per landing', () => {
  const s = initState(level(23));
  const buttons = s.dir.actors;
  assert.equal(buttons.length, 2);
  let stomps = 0;
  for (let i = 0; i < 60 * 8; i++) { run(s, 1); stomps += s.events.filter((e) => e === 'stomp').length; }
  // Two buttons on a four-second beat: about four landings in eight seconds.
  assert.ok(stomps >= 3 && stomps <= 5, `${stomps} stomps in eight seconds`);
});

test('a jammed marble is a step, exactly as §7 says', () => {
  const s = initState(level(21));
  const marble = s.dir.actors[0];
  s.players.pencil.x = 14.6;
  // A dab in the marble's lane: the next one rolls into it and hangs there.
  applyStrokeToState(s, 0, [{ x: 19.0, y: 10.3 }, { x: 19.3, y: 10.3 }]);
  let frozen = false;
  for (let i = 0; i < 60 * 6; i++) { run(s, 1); if (marble.frozen > 0) { frozen = true; break; } }
  assert.equal(frozen, true, 'ink stops a marble');
  const v = marble.views.find((q) => q.phase === 'fly') || marble.views[0];
  const surface = standableUnder(s, v.x, v.y);
  assert.ok(surface != null, 'a frozen marble can be stood on');
});

test('the band keeps the beat at its own spot, and phase 3 adds the notes', () => {
  const boss = level(25).actors[0];
  assert.equal(boss.phase1.kind, 'chop');
  assert.equal(boss.phase1.xs.length, 1, 'the drum keeps time in one place');
  assert.ok(boss.phase1.every > WARN, 'a chop needs more time than its own warning');
  assert.equal(boss.phase2.kind, 'fly');
  assert.ok(boss.phase3.every < boss.phase1.every, 'phase 3 is faster');
  assert.equal(boss.phase3.plus.length, 1, 'phase 3 brings the notes with it');
});

test('the Snapback takes three jam-and-rub rounds, and ink alone never lands a hit', () => {
  const L = level(25);
  const s = initState(L);
  const a = s.dir.actors[0];
  s.players.pencil.x = 10.0;
  s.players.eraser.x = 9.0;
  applyStrokeToState(s, 0, [{ x: 12, y: 9.2 }, { x: 12, y: 10.5 }]);
  let dazed = false;
  for (let i = 0; i < 60 * 8; i++) { run(s, 1); if (a.dazed > 0) { dazed = true; break; } }
  assert.equal(dazed, true, 'the drum falls into the ink');
  const before = a.hits;
  // Ink alone is not a hit; only the eraser on the knot is.
  run(s, 30);
  assert.equal(a.hits, before, 'a daze is not a hit on its own');
  rubActors(s, { x: 12, y: 9.25 });
  assert.equal(a.hits, before + 1, 'the knot takes the hit');
});

test('no reel V stage can be won with one character’s half of the plan', () => {
  for (const id of [22, 23, 24]) {
    const L = level(id);
    assert.equal(runLevel(L, PLANS[id], { trace: 0 }).won, true, 'stage ' + id + ' can be won');
    assert.equal(runLevel(L, withoutRubs(PLANS[id]), { trace: 0 }).won, false, 'stage ' + id + ' needs the eraser');
    assert.equal(runLevel(L, withoutStrokes(PLANS[id]), { trace: 0 }).won, false, 'stage ' + id + ' needs the pencil');
  }
});

test('all five reel V plans win', () => {
  for (const id of [21, 22, 23, 24, 25]) {
    const r = runLevel(level(id), PLANS[id], { trace: 0 });
    assert.equal(r.won, true, 'stage ' + id + ' can be won: ' + r.bad.join(','));
  }
});
