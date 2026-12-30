// scripts/preview-characters.mjs — renders a PNG contact sheet of the cast so the art can be
// checked without opening a browser. Each cell is rendered into its own canvas and composited,
// so a stray canvas state can never bleed between cells.
// Run: node scripts/preview-characters.mjs [out.png]
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { drawCharacter, drawPortrait, PENCIL_FINISH, ERASER_SLEEVE } from '../characters.js';
import { cleanLook } from '../protocol.js';

const out = process.argv[2] || 'preview-cast.png';

const motions = [
  { expression: 'idle', walk: 0, blink: false, look: 0, tool: 0, lean: 0, cheer: 0 },
  { expression: 'eager', walk: 1.2, blink: false, look: 1, tool: 0, lean: 0.08, cheer: 0 },
  { expression: 'focus', walk: 0, blink: false, look: 0.4, tool: 1, lean: -0.1, cheer: 0 },
  { expression: 'cheer', walk: 0.4, blink: false, look: 0, tool: 0, lean: 0, cheer: 1 },
  { expression: 'idle', walk: 0, blink: true, look: -0.6, tool: 0, lean: 0, cheer: 0 },
];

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

const finishes = Object.keys(PENCIL_FINISH);
const sleeves = Object.keys(ERASER_SLEEVE);
const jobs = [];

// Row 1: the pencil across finishes and expressions — the core silhouette test.
for (let i = 0; i < 8; i++) {
  const look = cleanLook('pencil', { finish: finishes[i], barrel: 'hex' });
  jobs.push({ row: 0, col: i, cv: cellCanvas('pencil', look, cellW, cellH, motions[i % 5], 1.0, finishes[i]) });
}
// Row 2: lengths, tips, barrels, patterns, caps.
const variants = [
  { length: 'short', tip: 'worn' },
  { length: 'stub', tip: 'broken', bite: 'nibbled' },
  { barrel: 'tri', pattern: 'stripes' },
  { barrel: 'fluted', pattern: 'marble' },
  { barrel: 'round', pattern: 'checks' },
  { barrel: 'hex', pattern: 'blueprint', grade: '6B' },
  { cap: 'pinkCap', wrap: 'tape' },
  { cap: 'gunmetal', wrap: 'label', finish: 'ebony' },
];
for (let i = 0; i < 8; i++) {
  const look = cleanLook('pencil', { finish: finishes[(i + 2) % finishes.length], ...variants[i] });
  jobs.push({ row: 1, col: i, cv: cellCanvas('pencil', look, cellW, cellH, motions[i % 5], 0.98, Object.values(variants[i]).join(' ')) });
}
// Row 3: eraser shapes, animals and wear.
const shapes = ['block', 'round', 'wedge', 'heart', 'bear', 'cat', 'bunny', 'fox'];
for (let i = 0; i < 8; i++) {
  const look = cleanLook('eraser', {
    sleeve: sleeves[i % sleeves.length],
    shape: shapes[i],
    worn: ['crisp', 'chipped', 'crumbly'][i % 3],
    collar: ['none', 'paper', 'silver', 'copper', 'washi'][i % 5],
    stamp: ['ring', 'tag', 'postmark', 'monogram', 'none'][i % 5],
  });
  jobs.push({ row: 2, col: i, cv: cellCanvas('eraser', look, cellW, cellH, motions[i % 5], 1.0, shapes[i]) });
}
// Row 4: portraits as the phone shows them, plus a dark-background check.
for (let i = 0; i < 8; i++) {
  const cv = createCanvas(cellW, cellH);
  const c = cv.getContext('2d');
  const dark = i >= 6;
  c.fillStyle = dark ? '#1D1619' : '#FFF8E6';
  c.fillRect(0, 0, cellW, cellH);
  if (i < 4) drawPortrait(c, 'pencil', cleanLook('pencil', { finish: finishes[i], cap: i === 0 ? 'cork' : 'brass' }), cellW, cellH, motions[0], {});
  else drawPortrait(c, 'eraser', cleanLook('eraser', { shape: shapes[i] }), cellW, cellH, motions[0], {});
  jobs.push({ row: 3, col: i, cv });
}

for (const j of jobs) sc.drawImage(j.cv, j.col * cellW, j.row * cellH);
writeFileSync(out, sheet.toBuffer('image/png'));
console.log('wrote', out);
