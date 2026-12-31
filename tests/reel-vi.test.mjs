// Reel VI is the last frame: lights out, the film running backwards, the flood, and the Blot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../levels.js';
import { initState, step } from '../game.js';
import { rubActors } from '../director.js';
import { runLevel, withoutRubs, withoutStrokes } from './harness.mjs';
import { PLANS } from './plans.mjs';

const level = (id) => LEVELS.find((l) => l.id === id);
const run = (s, n = 1) => { for (let i = 0; i < n; i++) step(s, { pencil: {}, eraser: {} }, 1 / 60); return s; };

test('reel VI closes the picture with five stages', () => {
  assert.deepEqual(LEVELS.slice(25, 30).map((l) => [l.id, l.name, l.exit]), [
    [26, 'Lights Out', 'IR'],
    [27, 'Rewind!', 'FLIP'],
    [28, 'The Ink Flood', 'WALK'],
    [29, 'Cutting Room Floor', 'DROP'],
    [30, 'The Blot', 'IR'],
  ]);
  assert.equal(level(30).boss, 'The Blot');
  assert.equal(level(30).finale, true, 'it is the ending');
  assert.equal(LEVELS.length, 30, 'and the last one');
});

test('the lights go out, and the ink is what is left visible', () => {
  const s = initState(level(26));
  run(s, 10);
  const dark = s.dir.actors.find((a) => a.kind === 'dark');
  assert.ok(dark, 'a dark actor');
  assert.equal(dark.radius, 2.5);
  assert.equal(s.dir.lights.length, 2, 'both characters carry a light');
  assert.ok(s.dir.lights.every((l) => l.r === 2.5));
});

test('the Blot’s own drops are wet, so the eraser can wipe the whole emitter', () => {
  const s = initState(level(26));
  const drops = s.dir.actors.find((a) => a.kind === 'fly');
  assert.equal(drops.wet, true);
  s.players.eraser.x = 20.2;
  // Let a drop come into reach, then rub it.
  let hit = 0;
  for (let i = 0; i < 60 * 12 && !hit; i++) {
    run(s, 1);
    if (s.dead) break;
    const v = (drops.views || [])[0];
    if (v && Math.abs(v.x - s.players.eraser.x) < 1.4) hit = rubActors(s, { x: v.x, y: 10.5 }).killed;
  }
  assert.equal(hit, 1, 'a rub takes the drops away');
  assert.equal(drops.dead, true);
});

test('Rewind! sends the staples the other way', () => {
  const staple = level(27).actors[0];
  assert.ok(staple.from[0] < staple.to[0], 'from the left to the right');
  assert.equal(staple.jam, true);
  const forward = level(4).actors[0];
  assert.ok(forward.from[0] > forward.to[0], 'stage 4 flew the other way');
});

test('the flood is slow, and the strip carries the pair backwards', () => {
  assert.equal(level(28).actors[0].speed < 0.6, true);
  const strip = level(29).actors.find((a) => a.kind === 'zone');
  assert.equal(strip.v < 0, true, 'the strip runs against them');
  const blades = level(29).actors.filter((a) => a.kind === 'drop');
  assert.deepEqual(blades.map((b) => b.x), [10, 25, 43]);
});

test('the finale fights three ways from the same spot', () => {
  const boss = level(30).actors[0];
  assert.equal(boss.phase1.kind, 'chop', 'a hop on the mat');
  assert.equal(boss.phase2.kind, 'pendulum', 'the arena becomes the clock');
  assert.equal(boss.phase2.plus[0].wet, true, 'with wet droplets flying');
  assert.equal(boss.phase3.plus.length, 2, 'lights out and the flood');
  assert.deepEqual(boss.phase3.plus.map((p) => p.kind).sort(), ['chase', 'dark']);
  assert.equal(boss.phase3.plus[1].speed, 0.3);
  assert.equal(boss.weak.y, 9.25);
});

test('the finale takes three rounds of jam then rub, and no stage of it is a single-character job', () => {
  const L = level(30);
  assert.equal(runLevel(L, PLANS[30], { trace: 0 }).won, true);
  assert.equal(runLevel(L, withoutRubs(PLANS[30]), { trace: 0 }).won, false, 'the eraser is the only thing that hurts him');
  assert.equal(runLevel(L, withoutStrokes(PLANS[30]), { trace: 0 }).won, false, 'and ink is the only thing that stops him');
});

test('all five reel VI plans win', () => {
  for (const id of [26, 27, 28, 29, 30]) {
    const r = runLevel(level(id), PLANS[id], { trace: 0 });
    assert.equal(r.won, true, 'stage ' + id + ' can be won: ' + r.bad.join(','));
  }
});
