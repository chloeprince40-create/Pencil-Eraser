import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REBOOT_PALETTE, MATERIALS, WORLD_ART_DIRECTION, REBOOT_MOTION } from '../theme.js';
import { createAnimationClip, createClipPlayer, sampleClip, sampleTrack, TILLY_JUMP_CLIP, MO_ERASE_CLIP } from '../animation-clips.js';

test('reboot identity tokens are complete and keep six distinct world signatures', () => {
  assert.equal(REBOOT_PALETTE.ink, '#24283D');
  assert.equal(REBOOT_PALETTE.pencilYellow, '#F6C85F');
  assert.equal(REBOOT_PALETTE.eraserPink, '#F18CA5');
  for (const name of ['graphite', 'rubber', 'paper', 'cork', 'wood', 'metal', 'ink']) {
    assert.ok(MATERIALS[name], name + ' material exists');
    assert.ok(MATERIALS[name].base && MATERIALS[name].highlight && MATERIALS[name].shadow);
  }
  assert.deepEqual(WORLD_ART_DIRECTION.map((world) => world.id), [1, 2, 3, 4, 5, 6]);
  assert.ok(REBOOT_MOTION.walkCycleSeconds > 0);
});

test('sampleTrack clamps at endpoints and interpolates with the selected easing', () => {
  const track = [[0, 0], [1, 10, 'linear'], [2, 20]];
  assert.equal(sampleTrack(track, -1), 0);
  assert.equal(sampleTrack(track, 0.5), 5);
  assert.equal(sampleTrack(track, 3), 20);
  assert.equal(sampleTrack([[0, 0], [1, 1, 'easeIn']], 0.5), 0.125);
});

test('clip creation rejects invalid timing and out-of-order keys', () => {
  assert.throws(() => createAnimationClip({ name: 'bad', duration: 0, tracks: { x: [[0, 0]] } }));
  assert.throws(() => createAnimationClip({ name: 'bad', duration: 1, tracks: { x: [[0.8, 1], [0.2, 0]] } }));
  assert.throws(() => createAnimationClip({ name: 'bad', duration: 1, tracks: { x: [[0, 0], [2, 1]] } }));
});

test('authored clips expose existing renderer channels and preserve loop semantics', () => {
  assert.ok(sampleClip(TILLY_JUMP_CLIP, 0.12).armLift > 0);
  assert.equal(sampleClip(TILLY_JUMP_CLIP, 4).squash, 0);
  assert.equal(MO_ERASE_CLIP.loop, true);
  assert.ok(Number.isFinite(sampleClip(MO_ERASE_CLIP, 0.2).scrub));
  assert.ok(Math.abs(sampleClip(MO_ERASE_CLIP, 0.2).scrub - sampleClip(MO_ERASE_CLIP, 0.68).scrub) < 1e-9);
});

test('clip player advances deterministically and stops at a non-looping clip end', () => {
  const player = createClipPlayer(TILLY_JUMP_CLIP);
  player.play();
  player.update(0.2);
  assert.ok(player.time > 0);
  player.update(0.1);
  player.update(0.1);
  player.update(0.1);
  player.update(0.1);
  player.update(0.1);
  player.update(0.1);
  assert.equal(player.playing, false);
  assert.equal(player.finished, true);
  assert.equal(player.time, TILLY_JUMP_CLIP.duration);
});
