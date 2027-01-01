// film.js — the print (Midnight Reel §2.2): grain, vignette, weave, dust, flicker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import {
  FILM, drawFilm, filmDust, filmFlicker, filmGrainTile, filmWeave, resetFilmCaches,
} from '../film.js';
import { setCanvasFactory } from '../canvas-factory.js';

setCanvasFactory((w, h) => createCanvas(w, h));

const SRC = readFileSync(new URL('../film.js', import.meta.url), 'utf8');

test('the film constants are the ones the spec asks for', () => {
  assert.equal(FILM.grainSize, 256);
  assert.equal(FILM.grainTiles, 3);
  assert.equal(FILM.grainAlpha, 0.06);
  assert.equal(FILM.grainFps, 12);
  assert.equal(FILM.vignetteEdge, 0.35);
  assert.equal(FILM.weaveX, 1.2);
  assert.equal(FILM.weaveY, 0.8);
  assert.equal(FILM.dustPerSecond, 2);
  assert.ok(Math.abs(FILM.dustLife - 0.08) < 1e-9);
  assert.equal(FILM.flickerBase, 0.015);
  assert.equal(FILM.flickerSwing, 0.015);
  assert.equal(FILM.flickerFreq, 23);
});

test('the gate weaves within a pixel of the picture, and not at all under reduced motion', () => {
  let maxX = 0;
  let maxY = 0;
  for (let i = 0; i < 600; i++) {
    const t = i * 0.037;
    const w = filmWeave(t, false);
    maxX = Math.max(maxX, Math.abs(w.x));
    maxY = Math.max(maxY, Math.abs(w.y));
  }
  assert.ok(maxX <= 1.2 + 1e-9, `horizontal weave ${maxX} stays within 1.2 px`);
  assert.ok(maxY <= 0.8 + 1e-9, `vertical weave ${maxY} stays within 0.8 px`);
  assert.ok(maxX > 1.0, 'the weave actually moves');
  assert.deepEqual(filmWeave(3.3, true), { x: 0, y: 0 });
});

test('the flicker breathes between 0 and 3%', () => {
  for (let i = 0; i < 200; i++) {
    const f = filmFlicker(i * 0.031);
    assert.ok(f >= 0 && f <= 0.0301, `flicker ${f} in range`);
  }
  // sin(23t) is zero at t = 0, so the wash starts at exactly the base.
  assert.ok(Math.abs(filmFlicker(0) - FILM.flickerBase) < 1e-9);
});

test('dust is at most twice a second, lasts 80 ms, and is deterministic', () => {
  const seen = new Set();
  let active = 0;
  for (let i = 0; i < 1000; i++) {
    const t = i * 0.001;
    const d = filmDust(t);
    if (d) {
      active += 1;
      seen.add(d.slot);
      // 80 ms at 1 ms steps is 80 frames per event, not more.
      assert.ok(Number.isFinite(d.x) && d.x >= 0 && d.x <= 1);
      assert.ok(Number.isFinite(d.y) && d.y >= 0 && d.y <= 1);
    }
  }
  assert.ok(seen.size >= 1, 'dust happens');
  const perSecond = [...seen].length;   // 1 second of samples
  assert.ok(perSecond <= 2, `${perSecond} dust slots in a second`);
  assert.ok(active / seen.size <= 82, 'each speck lives about 80 ms');
  const once = filmDust(0.31);
  const twice = filmDust(0.31);
  assert.deepEqual(once, twice, 'the same frame shows the same dust');
});

test('three grain tiles are built once, are stable, and differ from each other', () => {
  resetFilmCaches();
  const a = filmGrainTile(0);
  const b = filmGrainTile(1);
  const c = filmGrainTile(2);
  assert.ok(a && b && c, 'three tiles');
  assert.equal(a.width, 256);
  assert.equal(a.height, 256);
  const bytesA = a.getContext('2d').getImageData(0, 0, 256, 256).data;
  let diff = 0;
  const bytesB = b.getContext('2d').getImageData(0, 0, 256, 256).data;
  for (let i = 3; i < bytesA.length; i += 4) if (bytesA[i] !== bytesB[i]) diff += 1;
  assert.ok(diff > 500, 'the tiles are not the same tile');
  resetFilmCaches();
  const a2 = filmGrainTile(0);
  const bytesA2 = a2.getContext('2d').getImageData(0, 0, 256, 256).data;
  assert.deepEqual(Buffer.from(bytesA), Buffer.from(bytesA2), 'the grain is seeded, not random');
});

test('drawFilm darkens the corners of the frame and still runs under reduced motion', () => {
  const cv = createCanvas(240, 160);
  const c = cv.getContext('2d');
  c.fillStyle = '#808080';
  c.fillRect(0, 0, 240, 160);
  assert.doesNotThrow(() => drawFilm(c, { w: 240, h: 160, time: 1.4, reduceMotion: false }));
  const data = c.getImageData(0, 0, 240, 160).data;
  const at = (x, y) => data[(y * 240 + x) * 4];
  const corner = at(1, 1);
  const centre = at(120, 80);
  assert.ok(corner < centre, `vignette darkens the corner (${corner} < ${centre})`);

  const cv2 = createCanvas(240, 160);
  const c2 = cv2.getContext('2d');
  assert.doesNotThrow(() => drawFilm(c2, { w: 240, h: 160, time: 1.4, reduceMotion: true }));
});


test('drawFilm reuses its full-frame composite canvas across grain changes', () => {
  resetFilmCaches();
  let created = 0;
  setCanvasFactory((w, h) => { created += 1; return createCanvas(w, h); });
  const cv = createCanvas(240, 160);
  const c = cv.getContext('2d');
  for (const time of [0, 1 / 12, 2 / 12, 3 / 12]) {
    drawFilm(c, { w: 240, h: 160, time, reduceMotion: false });
  }
  // Three grain tiles, one vignette, and one reusable composite; no per-grain-frame allocation.
  assert.equal(created, 5);
  resetFilmCaches();
  setCanvasFactory((w, h) => createCanvas(w, h));
});

test('the film pass is seeded: no Math.random, and the only gradient is the cached vignette', () => {
  assert.ok(!/Math\.random\s*\(/.test(SRC), 'no Math.random in the film pass');
  const gradients = (SRC.match(/createRadialGradient|createLinearGradient/g) || []).length;
  assert.equal(gradients, 1, 'one radial gradient, built into the cache');
  assert.ok(!/shadowBlur/.test(SRC), 'no blur');
  assert.match(SRC, /mulberry32|seeded\(/, 'the grain and dust come from a seeded generator');
});
