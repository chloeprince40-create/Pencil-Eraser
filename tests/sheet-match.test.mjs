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
import { COLORS, ERASER_SLEEVE } from '../theme.js';

const SRC = readFileSync(new URL('../characters.js', import.meta.url), 'utf8');
const OUTFITS = readFileSync(new URL('../character-outfits.js', import.meta.url), 'utf8');

// The sheet's inks, as the sheet states them.
test('the sheet palette is the palette the cast is drawn from', () => {
  assert.equal(HOSE, '#221B18', 'limbs are thick dark hose, not boot leather');
  assert.equal(MITTEN, '#FFFCF5', 'hands are white mittens');
  assert.equal(MITTEN_CUFF, '#F0E2CC', 'the cuff is a warmer cream');
  assert.equal(TEAL, '#3AAFA9', 'the pencil wears the sheet teal sneakers');
  assert.equal(ROSE, '#FC9298', 'the eraser cap is rose, and so are his sneakers');
  assert.equal(COPY_CREAM, '#FCF0D8', 'the eraser body is copy paper');
  assert.equal(SHEET_WOOD, '#FCCC90', 'the sharpened wood is pale peach');
  assert.equal(SHEET_LEAD, '#3C3030', 'the lead is warm graphite');
  assert.equal(COLORS.pencil, '#FCC018', 'the app tint follows the honey barrel');
  assert.equal(COLORS.cap, '#FC8484', 'the eraser cap colour is a token of its own');
});

test('the default eraser sleeve is the sheet rose, and the mittens are white', () => {
  assert.equal(ERASER_SLEEVE.pearl.mid, COLORS.cap);
  assert.equal(COLORS.cap, '#FC8484');
  assert.equal(GLOVE_STYLES.white.fill, MITTEN);
  assert.equal(GLOVE_STYLES.white.cuff, MITTEN_CUFF);
});

test('both leads wear mittens and hose: no fingers, no boots', () => {
  assert.match(SRC, /HOSE, 8\.5, OUTLINE/, 'arms are 8.5-unit hose');
  assert.match(SRC, /HOSE, 9, OUTLINE/, 'legs are 9-unit hose');
  assert.match(OUTFITS, /function glovePath/, 'one mitten silhouette, shared by every pose');
  assert.ok(!/fingersOf/.test(OUTFITS), 'no finger geometry survives the sheet rewrite');
  assert.match(OUTFITS, /GLOVE_STYLES/, 'glove materials stay swappable');
  assert.match(OUTFITS, /#FFFCF4/, 'sneakers sit on a white sole');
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

test('Tilly is drawn to the sheet: plain honey barrel, pale wood, graphite cone, teal sneakers', () => {
  const cv = render('pencil');
  assert.ok(count(cv, COLORS.pencil) > 1200, 'the honey barrel is the biggest shape');
  assert.ok(count(cv, SHEET_WOOD) > 400, 'the sharpened cone is pale wood');
  assert.ok(count(cv, SHEET_LEAD, 8) > 300, 'the lead is a solid graphite cone');
  assert.ok(count(cv, TEAL) > 80, 'the sneakers are teal');
  assert.ok(count(cv, TEAL) < 2200, 'no teal sash crosses the barrel');
  assert.ok(count(cv, MITTEN, 4) > 200, 'two white mitten hands');
  assert.ok(count(cv, HOSE, 8) > 120, 'dark hose arms and legs');
});

test('Mo is drawn to the sheet: paper body, rose cap over the top, no band, rose sneakers', () => {
  const cv = render('eraser');
  assert.ok(count(cv, COPY_CREAM) > 2500, 'the body is copy paper');
  assert.ok(count(cv, ROSE, 8) > 700, 'the cap is rose over the top of the block');
  assert.ok(count(cv, MITTEN, 4) > 200, 'two white mitten hands');
  assert.ok(count(cv, HOSE, 8) > 90, 'dark hose limbs');
  assert.ok(count(cv, TEAL) < 60, 'the eraser wears no teal band');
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
  assert.ok(barrel.n / barrel.h < 0.42, 'Tilly is a tall slim pencil, not a bean');
  assert.ok(block.n / block.h > 0.5, 'Mo is a wide block, not a bottle');
  assert.ok(block.n / block.h > barrel.n / barrel.h * 1.4, 'the eraser is much wider, for its height');
});
