import test from 'node:test';
import assert from 'node:assert/strict';
import { createAnimator, STATES } from '../animation-manager.js';

test('animator owns presentation-only authored clip players', () => {
  const animator = createAnimator();
  assert.ok(animator.clipPlayers.pencil);
  assert.ok(animator.clipPlayers.eraser);
  assert.equal(animator.clipNames.pencil, null);
  assert.equal(animator.clipNames.eraser, null);
});

test('authored clips are reset with the character director', () => {
  const animator = createAnimator();
  animator.clipPlayers.pencil.play();
  animator.clipPlayers.eraser.play();
  animator.clipNames.pencil = 'jump';
  animator.clipNames.eraser = 'erase';
  animator.reset();
  assert.equal(animator.clipPlayers.pencil.playing, false);
  assert.equal(animator.clipPlayers.eraser.playing, false);
  assert.equal(animator.clipNames.pencil, null);
  assert.equal(animator.clipNames.eraser, null);
  assert.equal(animator.char.pencil.state, STATES.IDLE);
});
