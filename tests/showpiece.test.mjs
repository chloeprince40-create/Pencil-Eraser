// §8.2: stage 12's showpiece is a timeline, so the timeline can be asserted without a canvas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clockAt, clockFace, numeralAt, CLOCK } from '../showpiece.js';
import { LEVELS } from '../levels.js';
import { barSeconds, reelOf } from '../reel.js';
import { TG_HALF } from '../game.js';

const level = (id) => LEVELS.find((l) => l.id === id);

test('the clock is ordinary until it rattles', () => {
  const c = clockAt(0);
  assert.equal(c.phase, 'rattle');
  assert.equal(c.big, 0);
  assert.equal(c.stun, 0);
});

test('it snaps off, falls, and bounces twice', () => {
  assert.equal(clockAt(0.9).phase, 'fall');
  assert.ok(clockAt(1.1).fall > clockAt(0.9).fall, 'it keeps falling');
  assert.equal(clockAt(1.2).phase, 'bounce');
  assert.equal(clockAt(1.2).thud, 1);
  assert.equal(clockAt(1.45).thud, 2);
});

test('each bounce takes the feet out from under the pair, and shakes the screen', () => {
  assert.ok(clockAt(1.16).stun > 0.3);
  assert.equal(clockAt(1.16).shake, 1);
  assert.ok(clockAt(1.43).stun > 0);
  assert.equal(clockAt(3.0).stun, 0, 'the stun does not outlive the landing');
});

test('it swells into the background and its numerals drop one per tick', () => {
  const mid = clockAt(2.1);
  assert.equal(mid.phase, 'inflate');
  assert.ok(mid.big > 0.2 && mid.big < 1);
  const watching = clockAt(4.0);
  assert.equal(watching.phase, 'watching');
  assert.equal(watching.big, 1);
  // One numeral per CLOCK.tick, starting at numeralsFrom.
  assert.equal(clockAt(CLOCK.numeralsFrom + 0.1).numerals, 1);
  assert.equal(clockAt(CLOCK.numeralsFrom + CLOCK.tick + 0.1).numerals, 2);
  assert.equal(clockAt(CLOCK.numeralsFrom + CLOCK.tick * 20).numerals, 12);
});

test('twelve numerals, XII at the top', () => {
  assert.equal(CLOCK.numerals.length, 12);
  assert.equal(CLOCK.numerals[0], 'XII');
  assert.ok(Math.abs(numeralAt(0, 1).ang - 0) < 1e-9, 'XII sits at the top of the face');
  assert.ok(Math.abs(numeralAt(3, 1).ang - Math.PI / 2) < 1e-9, 'III sits at three o’clock');
});

test('the face crosses its eyes when it is jammed', () => {
  assert.equal(clockFace(6, true).eyesCrossed, true);
  assert.equal(clockFace(6, false).eyesCrossed, false);
  assert.ok(clockFace(6, true).grin < clockFace(6, false).grin + 1);
});

test('stage 12 is the showpiece stage and the minute hand joins at 25 s', () => {
  const L = level(12);
  assert.equal(L.showpiece, 'clock');
  const spin = L.actors.find((a) => a.kind === 'spin');
  assert.equal(spin.at, 25);
  assert.equal(spin.kill, true);
  assert.equal(spin.jam, true);
  const falls = L.actors.filter((a) => a.kind === 'drop');
  assert.equal(falls.length, 3);
  assert.deepEqual(falls.map((d) => d.x), [4, 10, 17]);
  assert.ok(falls.every((d) => d.at === 45), 'it strikes twelve at 45 s');
});

test('stage 13’s cuckoo doors slam on the waltz bar, not on a fixed two seconds', () => {
  const L = level(13);
  assert.ok(L.tgHalf > 0);
  assert.ok(Math.abs(L.tgHalf - barSeconds(13)) < 1e-9);
  assert.equal(reelOf(13).meter, 3, 'reel III is a waltz');
  assert.notEqual(L.tgHalf, TG_HALF);
  assert.ok(Math.abs(L.tgHalf - 60 / 108 * 3) < 1e-9, 'one bar of 108 BPM in three');
});
