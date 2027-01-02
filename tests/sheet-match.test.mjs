// tests/sheet-match.test.mjs — the character sheet is the art authority.
//
// The cast is drawn to a single reference sheet: a honey pencil with a graphite cone on a cream wood
// collar and a teal sash, a paper eraser with a rose cap that folds into two points and a teal band,
// dark hose limbs, white mitten hands and cream-soled sneakers. These tests hold the palette and the
// silhouette to that sheet, so a later pass cannot quietly drift back to pastel or to fingers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { drawCharacter } from '../characters.js';
import { cleanLook } from '../protocol.js';
import {
  HOSE, MITTEN, MITTEN_CUFF, TEAL, ROSE, COPY_CREAM, SHEET_WOOD, SHEET_LEAD,
} from '../character-kit.js';
import { GLOVE_STYLES } from '../character-outfits.js';
import { COLORS } from '../theme.js';

const SRC = readFileSync(new URL('../characters.js', import.meta.url), 'utf8');
const OUTFITS = readFileSync(new URL('../character-outfits.js', import.meta.url), 'utf8');

// The sheet's inks, as the sheet states them.
test('the sheet palette is the palette the cast is drawn from', () => {
  assert.equal(HOSE, '#2C2422', 'limbs are dark hose, not boot leather');
  assert.equal(MITTEN, '#FFFBF0', 'hands are white mittens');
  assert.equal(MITTEN_CUFF, '#EFDFC1', 'the cuff is a warmer cream');
  assert.equal(TEAL, '#3C8C86', 'one teal for the sash and the eraser band');
  assert.equal(ROSE, '#F0A0AE', 'the eraser cap is rose');
  assert.equal(COPY_CREAM, '#F7E8D2', 'the eraser body is copy paper');
  assert.equal(SHEET_WOOD, '#EBD6B2', 'the sharpened wood is pale');
  assert.equal(SHEET_LEAD, '#33302E', 'the lead is near-black graphite');
  assert.equal(COLORS.pencil, '#E9A63C', 'the app tint follows the honey barrel');
  assert.equal(COLORS.band, TEAL, 'the band colour is the sheet teal');
});

test('the default eraser sleeve is the sheet teal', () => {
  assert.equal(COLORS.band, TEAL);
  assert.equal(GLOVE_STYLES.white.fill, MITTEN);
  assert.equal(GLOVE_STYLES.white.cuff, MITTEN_CUFF);
});

test('both leads wear mittens and hose: no fingers, no boots', () => {
  assert.match(SRC, /HOSE, 8, OUTLINE/, 'arms are 8-unit hose');
  assert.match(SRC, /HOSE, 9, OUTLINE/, 'legs are 9-unit hose');
  assert.match(OUTFITS, /function glovePath/, 'one mitten silhouette, shared by every pose');
  assert.ok(!/fingersOf/.test(OUTFITS), 'no finger geometry survives the sheet rewrite');
  assert.match(OUTFITS, /GLOVE_STYLES/, 'glove materials stay swappable');
  assert.match(OUTFITS, /#FFF7E6/, 'sneakers sit on a cream sole');
});

// How much of a colour is on screen, in whole pixels.
function count(canvas, hex, tol = 6) {
  const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue;
    if (Math.abs(d[i] - want[0]) <= tol && Math.abs(d[i + 1] - want[1]) <= tol &&
        Math.abs(d[i + 2] - want[2]) <= tol) n++;
  }
  return n;
}

function render(kind, a = {}) {
  const cv = createCanvas(400, 460);
  const c = cv.getContext('2d');
  c.save();
  c.translate(200, 440);
  c.scale(2, 2);
  drawCharacter(c, kind, cleanLook(kind, {}), { expression: 'idle', ...a }, { time: 0.5, detail: 3, reduceMotion: true });
  c.restore();
  return cv;
}

test('Tilly is drawn to the sheet: honey barrel, cream wood, graphite cone, teal sash, white mittens', () => {
  const cv = render('pencil');
  assert.ok(count(cv, COLORS.pencil) > 4000, 'the honey barrel is the biggest shape');
  assert.ok(count(cv, SHEET_WOOD) > 500, 'the sharpened collar is pale wood');
  assert.ok(count(cv, SHEET_LEAD, 10) > 300, 'the lead is a solid graphite cone');
  assert.ok(count(cv, TEAL) > 600, 'the sash runs across the body');
  assert.ok(count(cv, MITTEN, 4) > 250, 'two white mitten hands');
  assert.ok(count(cv, HOSE, 8) > 150, 'dark hose arms and legs');
});

test('Mo is drawn to the sheet: paper body, rose cap, teal band, rose sneakers', () => {
  const cv = render('eraser');
  assert.ok(count(cv, COPY_CREAM) > 3000, 'the body is copy paper');
  assert.ok(count(cv, ROSE, 8) > 800, 'the cap is rose, with its two points');
  assert.ok(count(cv, TEAL) > 500, 'the band crosses the middle');
  assert.ok(count(cv, MITTEN, 4) > 250, 'two white mitten hands');
  assert.ok(count(cv, HOSE, 8) > 100, 'dark hose limbs');
});

test('the silhouette holds the sheet proportions', () => {
  const box = (cv) => {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let y = 0; y < cv.height; y++) {
      for (let x = 0; x < cv.width; x++) {
        if (d[(y * cv.width + x) * 4 + 3] < 30) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    return { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  };
  // A single row of the body, above the hands: the pencil's barrel is slim, the eraser's is wide.
  const rowWidth = (cv, frac) => {
    const { y0, h } = box(cv);
    const y = Math.round(y0 + h * frac);
    const d = cv.getContext('2d').getImageData(0, y, cv.width, 1).data;
    let n = 0;
    for (let x = 0; x < cv.width; x++) if (d[x * 4 + 3] > 30) n++;
    return { n, h };
  };
  const p = box(render('pencil'));
  const e = box(render('eraser'));
  assert.ok(p.h > e.h, 'the pencil stands taller than the eraser');
  const barrel = rowWidth(render('pencil'), 0.3);
  const block = rowWidth(render('eraser'), 0.4);
  assert.ok(barrel.n / barrel.h < 0.34, 'Tilly is a tall slim pencil, not a bean');
  assert.ok(block.n / block.h > 0.6, 'Mo is a wide block, not a bottle');
  assert.ok(block.n / block.h > barrel.n / barrel.h * 2, 'the eraser is twice as wide, for its height');
});
