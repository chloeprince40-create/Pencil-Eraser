// scripts/preview-characters.mjs — renders a PNG contact sheet of the cast so the art can be
// checked without opening a browser. Each cell is rendered into its own canvas and composited,
// so a stray canvas state can never bleed between cells.
// Rows 1–2 are the model presets from protocol.js (the only customization the player sees);
// row 3 is those same models in motion; row 4 is the phone portraits.
// Run: node scripts/preview-characters.mjs [out.png]
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { drawCharacter, drawPortrait } from '../characters.js';
import { MODELS, modelPreset, cleanLook } from '../protocol.js';

const out = process.argv[2] || 'preview-cast.png';

const motions = [
  { expression: 'idle', walk: 0, blink: false, look: 0, tool: 0, lean: 0, cheer: 0 },
  { expression: 'eager', walk: 1.2, blink: false, look: 1, tool: 0, lean: 0.08, cheer: 0 },
  { expression: 'focus', walk: 0, blink: false, look: 0.4, tool: 1, lean: -0.1, cheer: 0 },
  { expression: 'cheer', walk: 0.4, blink: false, look: 0, tool: 0, lean: 0, cheer: 1 },
  { expression: 'idle', walk: 0, blink: true, look: -0.6, tool: 0, lean: 0, cheer: 0 },
];

const pencilModels = Object.keys(MODELS.pencil);
const eraserModels = Object.keys(MODELS.eraser);

function lookFor(kind, model) {
  return cleanLook(kind, { ...modelPreset(kind, model), model });
}

function cellCanvas(kind, look, w, h, motion, scale, label) {
  const cv = createCanvas(w, h);
  const c = cv.getContext('2d');
  c.fillStyle = '#F5E7C9';
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(w / 2, h * 0.94);
  c.scale(scale, scale);
  c.globalAlpha = 0.15;
  c.fillStyle = '#1D1619';
  c.beginPath();
  c.ellipse(0, 0, 36, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
  drawCharacter(c, kind, look, motion, { time: 1.7 });
  c.restore();
  c.strokeStyle = 'rgba(29,22,25,.22)';
  c.lineWidth = 1;
  c.strokeRect(0.5, 0.5, w - 1, h - 1);
  c.fillStyle = '#6A555A';
  c.font = '12px "Courier Prime", monospace';
  c.fillText(label, 6, 15);
  return cv;
}

const cols = 8, cellW = 176, cellH = 250;
const W = cols * cellW, H = 4 * cellH;
const sheet = createCanvas(W, H);
const sc = sheet.getContext('2d');
sc.fillStyle = '#E8D5AF';
sc.fillRect(0, 0, W, H);

const jobs = [];

// Row 1: every pencil model, resting.
pencilModels.forEach((m, i) => {
  jobs.push({ row: 0, col: i, cv: cellCanvas('pencil', lookFor('pencil', m), cellW, cellH, motions[0], 1.0, 'pencil: ' + m) });
});
// Row 2: every eraser model, resting.
eraserModels.forEach((m, i) => {
  jobs.push({ row: 1, col: i, cv: cellCanvas('eraser', lookFor('eraser', m), cellW, cellH, motions[0], 1.0, 'eraser: ' + m) });
});
// Row 3: the models in motion — the silhouette still has to read while animating.
const action = ['hb', 'mech', 'carpenter', 'charcoal', 'colour', 'checking', 'gold', 'hb'];
action.forEach((m, i) => {
  jobs.push({ row: 2, col: i, cv: cellCanvas('pencil', lookFor('pencil', m), cellW, cellH, motions[(i % 4) + 1], 1.0, 'move: ' + m) });
});
// Row 4: phone portraits, light and dark, as the free-floating phone shows them.
for (let i = 0; i < 8; i++) {
  const cv = createCanvas(cellW, cellH);
  const c = cv.getContext('2d');
  const dark = i >= 6;
  c.fillStyle = dark ? '#1D1619' : '#FFF8E6';
  c.fillRect(0, 0, cellW, cellH);
  if (i < 4) {
    const m = pencilModels[i];
    drawPortrait(c, 'pencil', lookFor('pencil', m), cellW, cellH, motions[0], {});
    c.fillStyle = dark ? '#F5E7C9' : '#6A555A';
    c.font = '12px "Courier Prime", monospace';
    c.fillText('portrait: ' + m, 6, 15);
  } else {
    const m = eraserModels[i - 4] || eraserModels[0];
    drawPortrait(c, 'eraser', lookFor('eraser', m), cellW, cellH, motions[0], {});
    c.fillStyle = dark ? '#F5E7C9' : '#6A555A';
    c.font = '12px "Courier Prime", monospace';
    c.fillText('portrait: ' + m, 6, 15);
  }
  jobs.push({ row: 3, col: i, cv });
}

for (const j of jobs) sc.drawImage(j.cv, j.col * cellW, j.row * cellH);
writeFileSync(out, sheet.toBuffer('image/png'));
console.log('wrote', out);
