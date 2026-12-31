// scripts/preview-characters.mjs — renders the Tilly & Mo character sheet to a PNG.
//
// Row 1: Tilly (Pencil, Classic) in every expression.
// Row 2: Mo (Eraser, Block) in every expression.
// Row 3: silhouettes filled solid black, then Tilly and Mo at 64 px and 32 px.
// Row 4: motion poses, phone portraits and a blink.
//
// Run: node scripts/preview-characters.mjs [out.png]
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Previews render with the real faces when the TTFs sit beside the clone (scratchpad/fonts),
// and fall back to the canvas default when they are not there.
for (const [file, family] of [
  ['AtkinsonHyperlegible-Regular.ttf', 'Atkinson Hyperlegible'],
  ['AtkinsonHyperlegible-Bold.ttf', 'Atkinson Hyperlegible'],
  ['BricolageGrotesque.ttf', 'Bricolage Grotesque'],
]) {
  const p = fileURLToPath(new URL('../../fonts/' + file, import.meta.url));
  if (existsSync(p)) GlobalFonts.registerFromPath(p, family);
}
const UI = GlobalFonts.families.some((f) => f.family === 'Atkinson Hyperlegible') ? '"Atkinson Hyperlegible"' : 'sans-serif';
import {
  drawCharacter, drawPortrait, CHAR_HEIGHT, CHAR_SCALE, ANCHOR_NAMES,
  PENCIL_FINISH, ERASER_SLEEVE,
} from '../characters.js';
import { COLORS, FONTS } from '../theme.js';
import { cleanLook } from '../protocol.js';

const out = process.argv[2] || 'preview-characters.png';
const EXPRESSIONS = ['idle', 'happy', 'cheer', 'curious', 'focus', 'confused', 'startled', 'frustrated'];

const TILLY = cleanLook('pencil', { model: 'hb', finish: 'honey', ink: 'graphite' });
const MO = cleanLook('eraser', { model: 'school', sleeve: 'pearl' });

const cols = 8, cellW = 200, cellH = 270, headH = 44;
const W = cols * cellW, H = headH + 4 * cellH;
const sheet = createCanvas(W, H);
const sc = sheet.getContext('2d');
sc.fillStyle = COLORS.paperShade;
sc.fillRect(0, 0, W, H);

// Cell: one character on a small white tile, label under it. `opts.px` sets the drawn height in
// pixels; `opts.silhouette` renders the character on transparent and fills it solid black.
function cell(col, row, kind, look, motion, label, opts = {}) {
  const x = col * cellW, y = headH + row * cellH;
  const cv = createCanvas(cellW, cellH);
  const c = cv.getContext('2d');
  c.fillStyle = COLORS.paper;
  c.fillRect(0, 0, cellW, cellH);
  // Faint mat grid (under 20% opacity: printed grids are allowed lines).
  c.strokeStyle = 'rgba(44,122,107,.10)';
  c.lineWidth = 1;
  for (let gx = 10; gx < cellW; gx += 20) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, cellH - 28); c.stroke(); }
  for (let gy = 10; gy < cellH - 28; gy += 20) { c.beginPath(); c.moveTo(0, gy); c.lineTo(cellW, gy); c.stroke(); }

  const s = opts.px ? opts.px / CHAR_HEIGHT[kind] : (opts.scale || 1.05);
  if (opts.silhouette) {
    const tmp = createCanvas(cellW, cellH);
    const tc = tmp.getContext('2d');
    tc.save();
    tc.translate(cellW / 2, cellH - 48);
    tc.scale(s, s);
    drawCharacter(tc, kind, look, motion, { time: 1.7, shadow: false });
    tc.restore();
    tc.globalCompositeOperation = 'source-in';
    tc.fillStyle = '#000000';
    tc.fillRect(0, 0, cellW, cellH);
    c.drawImage(tmp, 0, 0);
  } else {
    // Role base disc under the character: yellow for Pencil, pink for Eraser.
    c.fillStyle = kind === 'pencil' ? COLORS.pencil : COLORS.eraser;
    c.beginPath();
    c.ellipse(cellW / 2, cellH - 46, 42, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.translate(cellW / 2, cellH - 48);
    c.scale(s, s);
    drawCharacter(c, kind, look, motion, { time: 1.7 });
    c.restore();
  }
  sc.drawImage(cv, x, y);
  sc.fillStyle = COLORS.graphite;
  sc.font = `700 13px ${UI}`;
  sc.textAlign = 'center';
  sc.fillText(label, x + cellW / 2, y + cellH - 9);
  sc.textAlign = 'left';
}

for (let i = 0; i < EXPRESSIONS.length; i++) {
  cell(i, 0, 'pencil', TILLY, { expression: EXPRESSIONS[i], look: 0 }, `Tilly · ${EXPRESSIONS[i]}`);
  cell(i, 1, 'eraser', MO, { expression: EXPRESSIONS[i], look: 0 }, `Mo · ${EXPRESSIONS[i]}`);
}

// Row 3: silhouettes (solid black) and small sizes.
cell(0, 2, 'pencil', TILLY, { expression: 'idle' }, 'Tilly silhouette', { silhouette: true, scale: 1.1 });
cell(1, 2, 'eraser', MO, { expression: 'idle' }, 'Mo silhouette', { silhouette: true, scale: 1.1 });
cell(2, 2, 'pencil', TILLY, { expression: 'cheer', cheer: 1 }, 'Tilly silhouette cheer', { silhouette: true, scale: 1.1 });
cell(3, 2, 'eraser', MO, { expression: 'cheer', cheer: 1 }, 'Mo silhouette cheer', { silhouette: true, scale: 1.1 });
cell(4, 2, 'pencil', TILLY, { expression: 'idle' }, 'Tilly 64 px', { px: 64 });
cell(5, 2, 'eraser', MO, { expression: 'idle' }, 'Mo 64 px', { px: 64 });
cell(6, 2, 'pencil', TILLY, { expression: 'idle' }, 'Tilly 32 px', { px: 32 });
cell(7, 2, 'eraser', MO, { expression: 'idle' }, 'Mo 32 px', { px: 32 });

// Row 4: motion, portraits and blink.
cell(0, 3, 'pencil', TILLY, { expression: 'eager', walk: 1.2, lean: 0.08, look: 1 }, 'Tilly walk');
cell(1, 3, 'pencil', TILLY, { expression: 'focus', tool: 1, lean: -0.1, look: 0.4 }, 'Tilly draw');
cell(2, 3, 'eraser', MO, { expression: 'eager', walk: 1.2, lean: 0.06, look: 1 }, 'Mo walk');
cell(3, 3, 'eraser', MO, { expression: 'focus', tool: 1, lean: -0.06, look: 0.4 }, 'Mo rub');
cell(4, 3, 'pencil', TILLY, { expression: 'idle', blinking: true, look: -0.6 }, 'Tilly blink');

for (const [col, kind, look, label] of [[5, 'pencil', TILLY, 'portrait · Tilly'], [6, 'eraser', MO, 'portrait · Mo']]) {
  const cv = createCanvas(cellW, cellH);
  const c = cv.getContext('2d');
  c.fillStyle = COLORS.paper;
  c.fillRect(0, 0, cellW, cellH);
  drawPortrait(c, kind, look, cellW, cellH - 28, { expression: 'idle' }, { time: 1.7 });
  sc.drawImage(cv, col * cellW, headH + 3 * cellH);
  sc.fillStyle = COLORS.graphite;
  sc.font = `700 13px ${UI}`;
  sc.textAlign = 'center';
  sc.fillText(label, col * cellW + cellW / 2, headH + 3 * cellH + cellH - 9);
  sc.textAlign = 'left';
}

// A compact data strip at the top of the sheet: scale and anchors are part of the review.
sc.fillStyle = COLORS.graphite;
sc.font = `700 15px ${UI}`;
sc.fillText(`The Long Desk — character sheet · 1 tile = ${CHAR_SCALE} units · Tilly ${(CHAR_HEIGHT.pencil / CHAR_SCALE).toFixed(2)} tiles · Mo ${(CHAR_HEIGHT.eraser / CHAR_SCALE).toFixed(2)} tiles`, 12, 18);
sc.fillStyle = COLORS.mat;
sc.font = `700 11px ${UI}`;
sc.fillText(`Anchors: ${ANCHOR_NAMES.join(', ')} · finishes ${Object.keys(PENCIL_FINISH).length} · sleeves ${Object.keys(ERASER_SLEEVE).length} · silhouettes solid black with no outlines`, 12, 35);

writeFileSync(out, sheet.toBuffer('image/png'));
console.log('wrote', out, `${W}x${H}`);
