// scripts/preview-reference.mjs — renders the crayon/reference character previews.
// Run: node scripts/preview-reference.mjs
import { createCanvas } from '@napi-rs/canvas';
import { mkdirSync, writeFileSync } from 'node:fs';
import { drawCharacter, drawPortrait } from '../characters.js';
import { cleanLook } from '../protocol.js';
import { paperGrain } from '../character-kit.js';

const OUT = 'previews';
mkdirSync(OUT, { recursive: true });
const TILLY = cleanLook('pencil', null);
const MO = cleanLook('eraser', null);
const PAPER_BG = '#F5E9D1';

function paper(cv) {
  const c = cv.getContext('2d');
  c.fillStyle = PAPER_BG;
  c.fillRect(0, 0, cv.width, cv.height);
  paperGrain(c, 0, 0, cv.width, cv.height, 0.75);
  return c;
}

function single(kind, look, pose, w, h, name, bg = PAPER_BG) {
  const cv = createCanvas(w, h);
  const c = bg ? paper(cv) : cv.getContext('2d');
  if (!bg) { cv.getContext('2d').clearRect(0, 0, w, h); c.fillStyle = PAPER_BG; c.fillRect(0, 0, w, h); paperGrain(c, 0, 0, w, h, 0.75); }
  drawPortrait(c, kind, look, w, h, pose, { time: 0.4, detail: 3 });
  writeFileSync(`${OUT}/${name}.png`, cv.toBuffer('image/png'));
}

single('pencil', TILLY, { expression: 'idle', lookX: 0, lookY: 0 }, 560, 680, 'tilly-front');
single('eraser', MO, { expression: 'idle', lookX: 0, lookY: 0 }, 560, 560, 'mo-front');

// Expression sheet: happy arcs, surprised, wink, squint / angry, sad / sleepy, plus draw and rub.
const CELL_W = 320, CELL_H = 360;
const ROWS = [
  { kind: 'pencil', look: TILLY, cells: [
    ['happy', 'happy'], ['surprised', { expression: 'startled' }], ['wink', { expression: 'wink' }],
    ['squint', { expression: 'frustrated' }], ['sad/sleepy', { expression: 'sad' }], ['draw', { expression: 'focus', tool: 1, lean: 6 }],
  ] },
  { kind: 'eraser', look: MO, cells: [
    ['happy', 'happy'], ['surprised', { expression: 'startled' }], ['wink', { expression: 'wink' }],
    ['annoyed', { expression: 'frustrated' }], ['sad/sleepy', { expression: 'sad' }], ['rub', { expression: 'focus', tool: 1, lean: 4 }],
  ] },
];
const sheet = createCanvas(CELL_W * 6, CELL_H * 2);
const sc = paper(sheet);
sc.font = '700 16px sans-serif';
sc.textAlign = 'center';
ROWS.forEach((row, r) => {
  row.cells.forEach(([label, pose], i) => {
    const cell = createCanvas(CELL_W, CELL_H);
    const c = paper(cell);
    const a = typeof pose === 'string' ? { expression: pose } : pose;
    drawPortrait(c, row.kind, row.look, CELL_W, CELL_H - 30, a, { time: 0.5, detail: 3 });
    sc.drawImage(cell, i * CELL_W, r * CELL_H);
    sc.fillStyle = '#3A2A1C';
    sc.fillText(label, i * CELL_W + CELL_W / 2, r * CELL_H + CELL_H - 10);
  });
});
writeFileSync(`${OUT}/expressions.png`, sheet.toBuffer('image/png'));

// Hero pair: both leads side by side on warm cream paper.
const pair = createCanvas(1000, 700);
const pc = paper(pair);
function place(c, kind, look, x, y, scale, pose, time) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  drawCharacter(c, kind, look, pose, { time, detail: 3, shadow: false });
  c.restore();
}
pc.fillStyle = PAPER_BG; pc.fillRect(0, 0, 1000, 700); paperGrain(pc, 0, 0, 1000, 700, 0.75);
place(pc, 'pencil', TILLY, 330, 600, 3.0, { expression: 'happy', armLift: 0.55, lean: -0.04, walk: 0.5, stepPhase: 0.4, handL: 'fist' }, 0.4);
place(pc, 'eraser', MO, 680, 600, 3.0, { expression: 'happy', armLift: 0.5, lean: 0.04, walk: 0.5, stepPhase: 2.1 }, 0.4);
writeFileSync(`${OUT}/hero-pair.png`, pair.toBuffer('image/png'));

console.log('wrote previews/tilly-front.png, previews/mo-front.png, previews/expressions.png, previews/hero-pair.png');
