// Reel IV is where the stage starts answerable: the villain's walls, the compass legs, and the
// blades that stop for ink. These tests hold the mechanism still while the plans hold the stage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../levels.js';
import { initState, step, applyStrokeToState } from '../game.js';
import { rubActors } from '../director.js';
import { runLevel, withoutRubs } from './harness.mjs';
import { PLANS } from './plans.mjs';

const level = (id) => LEVELS.find((l) => l.id === id);
const run = (s, n = 1) => { for (let i = 0; i < n; i++) step(s, { pencil: {}, eraser: {} }, 1 / 60); return s; };

test('reel IV is five stages, built from the reel table', () => {
  const four = LEVELS.slice(15, 20).map((l) => [l.id, l.name, l.exit]);
  assert.deepEqual(four, [
    [16, 'The Blot Draws Back', 'FLIP'],
    [17, 'Compass Carousel', 'WIPE'],
    [18, 'T-Square Chop', 'SPLAT'],
    [19, 'Measure Twice', 'DROP'],
    [20, 'The Compass King', 'IR'],
  ]);
  assert.equal(level(19).width, 48, 'Measure Twice is a wide stage');
  assert.equal(level(20).boss, 'The Compass King');
});

test('the Blot’s wall only exists because the Pencil advanced', () => {
  const s = initState(level(16));
  const blot = s.dir.actors[0];
  assert.equal(s.grid[9][9], '.', 'nothing is drawn yet');
  s.players.pencil.x = 7.0; run(s, 2);
  assert.equal(s.grid[9][9], '.', 'the wall waits for the pencil to pass it');
  s.players.pencil.x = 7.6; run(s, 2);
  assert.equal(s.grid[9][9], 'i', 'the wall is drawn the moment the pencil crosses');
  assert.equal(blot.drawn, true);
});

test('a rub takes the villain’s wall away, and it never comes back', () => {
  const s = initState(level(16));
  s.players.pencil.x = 7.6; run(s, 2);
  assert.equal(s.grid[9][9], 'i');
  const eraser = s.players.eraser;
  eraser.x = 8.6; eraser.y = 10.5;
  const before = rubActors(s, { x: 9.5, y: 9.5 });
  assert.equal(before.hits, 1);
  assert.equal(s.grid[9][9], '.', 'the wall is gone');
  s.players.pencil.x = 12.0; run(s, 4);
  assert.equal(s.grid[9][9], '.', 'and the Blot does not redraw it');
  assert.equal(s.dir.actors[0].spent, true);
});

test('the Blot’s stage cannot be won by rubbing or by ink alone', () => {
  const L = level(16);
  assert.equal(runLevel(L, PLANS[16], { trace: 0 }).won, true, 'the plan wins it');
  const noRubs = runLevel(L, withoutRubs(PLANS[16]), { trace: 0 });
  assert.equal(noRubs.won, false, 'without the eraser the ink doors stop the pair');
});

test('the Compass King stands on one leg, then two turning against each other', () => {
  const boss = level(20).actors[0];
  assert.equal(boss.phase1.kind, 'legs');
  assert.equal(boss.phase1.legs.length, 1);
  assert.equal(boss.phase3.legs.length, 2);
  assert.equal(boss.phase3.legs[0].dir, 1);
  assert.equal(boss.phase3.legs[1].dir, -1, 'the two legs turn opposite ways');
  assert.equal(boss.weak.y, 9.25, '§9: weak spots sit at y 9 to 9.5');
});

test('his legs sweep, and ink in the sweep is what dazes him', () => {
  const L = level(20);
  const s = initState(L);
  const a = s.dir.actors[0];
  run(s, 30);
  assert.equal(a.view.phase, 'legs');
  assert.equal(a.view.segs.length, 1);
  // A leg starts straight down and turns: the tip moves off the plumb line.
  const first = a.view.segs[0].bx;
  run(s, 45);
  assert.notEqual(a.view.segs[0].bx.toFixed(2), first.toFixed(2));
  // The body is lethal, so the fight is fought from the left of it.
  assert.equal(a.box && a.box.x0 > 10, true, 'the case is a solid body at x 12');
  // Ink the circle the leg turns through: the next sweep through it dazes him.
  s.players.pencil.x = 9.0;
  applyStrokeToState(s, 0, [{ x: 11.4, y: 9.5 }, { x: 12.6, y: 9.5 }]);
  let dazed = false;
  for (let i = 0; i < 60 * 6; i++) { run(s, 1); if (a.dazed > 0) { dazed = true; break; } }
  assert.equal(dazed, true, 'the leg sweeps into the ink and stops');
});

test('the circles he draws are walls for six seconds, and they fall with him', () => {
  const L = level(20);
  const s = initState(L);
  const a = s.dir.actors[0];
  const ring = L.actors[0].phase2.rings;
  assert.equal(ring.live, 6);
  // Phase 1 has no rings at all.
  run(s, 60);
  assert.equal(s.grid[9][15], '.', 'phase 1 draws nothing');
  // Force him into phase 2 and watch a circle harden.
  a.hits = 1; a.dazed = 0;
  let sawWall = false;
  for (let i = 0; i < 60 * 12; i++) { run(s, 1); if (s.grid[9][15] === 'i') { sawWall = true; break; } }
  assert.equal(sawWall, true, 'the circle becomes ink');
  a.hits = 3;
  run(s, 2);
  assert.equal(a.dead, true);
  assert.equal(s.grid[9][15], '.', 'the wall comes down with him');
});

test('the T-square blades jam in the ink and hang there', () => {
  const s = initState(level(18));
  const blades = s.dir.actors;
  assert.equal(blades.length, 3);
  // Three blades on one three-second bar, a second apart.
  assert.deepEqual(blades.map((b) => [b.def.x, b.def.offset]), [[5, 0], [10.5, 1], [15, 2]]);
  let jammedEmpty = false;
  for (let i = 0; i < 60 * 6 && !jammedEmpty; i++) { run(s, 1); if (blades[0].frozen > 0) jammedEmpty = true; }
  assert.equal(jammedEmpty, false, 'without ink the blades never stop');
  // A dab of ink in the first blade's column: it falls into the ink and jams.
  s.players.pencil.x = 3.9; s.players.pencil.y = 11.01;
  applyStrokeToState(s, 0, [{ x: 4.85, y: 9.4 }, { x: 5.15, y: 9.4 }]);
  let jammed = false;
  for (let i = 0; i < 60 * 6; i++) { run(s, 1); if (blades[0].frozen > 0) { jammed = true; break; } }
  assert.equal(jammed, true, 'ink stops a blade');
});

test('stage 19’s glue is only on the two patches the table asks for', () => {
  const glue = level(19).actors.filter((a) => a.kind === 'zone');
  assert.deepEqual(glue.map((z) => [z.x0, z.x1]), [[18, 21], [42, 44]]);
  const roller = level(19).actors.find((a) => a.kind === 'fly');
  assert.deepEqual(roller.from, [46, 10.6]);
  assert.deepEqual(roller.to, [27, 10.6], 'the rolling pencil only works the far half');
  assert.equal(roller.step, true, 'and it can be jammed and ridden');
});

test('the compass needle is standable once the ink stops it', () => {
  const needle = level(17).actors[0];
  assert.equal(needle.kind, 'spin');
  assert.equal(needle.step, true, 'a jammed needle can be stood on');
  assert.equal(needle.kill, undefined, 'and it is solid, not lethal');
});

test('all five reel IV plans win', () => {
  for (const id of [16, 17, 18, 19, 20]) {
    const r = runLevel(level(id), PLANS[id], { trace: 0 });
    assert.equal(r.won, true, 'stage ' + id + ' can be won: ' + r.bad.join(','));
  }
});
