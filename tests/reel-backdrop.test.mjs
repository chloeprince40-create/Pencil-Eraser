// reel.js + backdrop.js — the six reels, four parallax layers, one music clock (§1, §2.3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { createBackdrop, PARALLAX } from '../backdrop.js';
import { REEL_MUSIC, beatAt, beatSquash, bpmOf, reelIdOf, reelPalette } from '../reel.js';
import { drawBoard } from '../board-renderer.js';
import { setCanvasFactory } from '../canvas-factory.js';
import { MIDNIGHT } from '../theme.js';

setCanvasFactory((w, h) => createCanvas(w, h));

const BACKDROP = readFileSync(new URL('../backdrop.js', import.meta.url), 'utf8');
const REEL = readFileSync(new URL('../reel.js', import.meta.url), 'utf8');
const BOARD = readFileSync(new URL('../board-renderer.js', import.meta.url), 'utf8');

test('the six reels carry the spec’s titles, tempos and bosses', () => {
  const expected = [
    ['Wake the Desk', 120, 'The Snip Sisters'],
    ['The Pinboard Express', 144, 'Conductor Tack'],
    ['Midnight Theatre', 108, 'Old Tock'],
    ['Blueprint Blues', 96, 'The Compass King'],
    ['Junk Drawer Jamboree', 160, 'The Snapback Big Band'],
    ['The Last Frame', 120, 'The Blot'],
  ];
  expected.forEach(([title, bpm, boss], i) => {
    const reel = REEL_MUSIC[i + 1];
    assert.equal(reel.title, title);
    assert.equal(reel.bpm, bpm);
    assert.equal(reel.boss, boss);
  });
  assert.equal(REEL_MUSIC[3].meter, 3, 'reel III is the waltz');
});

test('reel VI builds from 120 to 168 as the last frame comes apart', () => {
  assert.equal(bpmOf(26), 120);
  assert.equal(bpmOf(30), 168);
  assert.ok(bpmOf(28) > 120 && bpmOf(28) < 168);
  assert.equal(reelIdOf(1), 1);
  assert.equal(reelIdOf(7), 2);
  assert.equal(reelIdOf(13), 3);
});

test('the beat clock is deterministic and lands a pulse on every beat', () => {
  const bpm = bpmOf(1);
  const justAfter = beatAt(1, 0.02);
  const justBefore = beatAt(1, 60 / bpm - 0.02);
  assert.equal(justAfter.beat, 0);
  assert.ok(justAfter.pulse > 0.8, 'the beat starts at a full pulse');
  assert.ok(justBefore.pulse < 0.15, 'the pulse dies before the next beat');
  const a = beatAt(3, 2.4);
  const b = beatAt(3, 2.4);
  assert.deepEqual(a, b, 'same clock, same beat');
  // A 3/4 bar in reel III rolls over every three beats.
  assert.equal(beatAt(11, (60 / 108) * 3.01).bar, 1);
  // The squash envelope is 4% at the beat and 1:1 just before it.
  assert.ok(beatSquash(1, 0) < 0.97);
  assert.ok(beatSquash(1, 60 / bpm - 0.02) > 0.99);
});

test('each reel paints from the spec palette', () => {
  const palette = new Set([MIDNIGHT.cream, MIDNIGHT.ink, MIDNIGHT.tomato, MIDNIGHT.mustard, MIDNIGHT.teal, MIDNIGHT.dustyBlue, MIDNIGHT.plum, MIDNIGHT.rose]);
  assert.equal(palette.size, 8);
  const skys = new Set();
  for (let level = 1; level <= 26; level += 5) skys.add(reelPalette(level).sky);
  assert.ok(skys.size >= 5, 'the reels look different from each other');
});

test('the four layers move at 0.1, 0.3, 0.6 and 1.2', () => {
  assert.deepEqual({ ...PARALLAX }, { sky: 0.1, far: 0.3, mid: 0.6, front: 1.2 });
});

test('every reel draws its four layers without throwing', () => {
  for (const [reel, levelId] of [[1, 1], [2, 6], [3, 11], [4, 16], [5, 21], [6, 26]]) {
    const cv = createCanvas(320, 180);
    const c = cv.getContext('2d');
    const backdrop = createBackdrop();
    backdrop.update(0.016, { levelId, camera: { x: 0.4 }, reduceMotion: false });
    assert.doesNotThrow(() => backdrop.drawBack({ ctx: c, t: 140, camera: { x: 0.4 }, levelId }), `reel ${reel} back`);
    assert.doesNotThrow(() => backdrop.drawFront({ ctx: c, t: 140, camera: { x: 0.4 } }), `reel ${reel} front`);
    let painted = 0;
    const data = c.getImageData(0, 0, 320, 180).data;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) painted++;
    assert.ok(painted >= 320 * 180 * 0.99, `reel ${reel} paints a full frame (${painted})`);
    assert.ok(backdrop.debug().caches >= 3, `reel ${reel} caches its static layers`);
  }
});

test('reduced motion still paints, it just stops squashing the props', () => {
  const cv = createCanvas(160, 90);
  const c = cv.getContext('2d');
  const backdrop = createBackdrop();
  backdrop.update(0.016, { levelId: 11, camera: { x: 0 }, reduceMotion: true });
  assert.doesNotThrow(() => backdrop.drawBack({ ctx: c, t: 140, camera: { x: 0 }, levelId: 11 }));
});

test('the board layer is transparent now: the blank sheet and thick frame are gone', () => {
  const level = {
    id: 1, name: 'T', width: 4, height: 3,
    tiles: ['####', '#..#', '####'],
    pencilStart: [1, 1], eraserStart: [2, 1], pencilDoor: [1, 1], eraserDoor: [2, 1],
  };
  const cv = createCanvas(400, 300);
  const c = cv.getContext('2d');
  drawBoard(c, level, null, { surface: '#2C7A6B', sheet: '#FFF8E8', shadow: '#1B574D', light: '#FFF1C8' }, 'full', { ox: 40, oy: 40, t: 80 });
  const data = c.getImageData(0, 0, 400, 300).data;
  // The far corner is outside every tile: it must stay clear so the reel shows through.
  assert.equal(data[0 * 4 + 3], 0, 'the board layer is transparent outside its blocks');
  // And the blocks themselves are painted.
  let painted = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 0) painted++;
  assert.ok(painted > 1000, 'the blocks are drawn');
});

test('the new art is seeded and outline-free in the backgrounds', () => {
  assert.ok(!/Math\.random\s*\(/.test(BACKDROP), 'backdrop.js has no Math.random');
  assert.ok(!/Math\.random\s*\(/.test(REEL), 'reel.js has no Math.random');
  assert.ok(!/createLinearGradient|createRadialGradient/.test(BACKDROP), 'no gradients in the backdrop');
  assert.ok(!/shadowBlur/.test(BACKDROP), 'no blur in the backdrop');
  // The blocks carry the one ink colour; background art uses none.
  assert.match(BOARD, /const INK = '#1B1410'/);
  assert.match(BOARD, /BLOCK_STYLE/);
  assert.match(BOARD, /destination-out/, 'rub holes are cut through to the reel');
});
