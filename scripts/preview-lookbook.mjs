// scripts/preview-lookbook.mjs — the Phase 1 approval sheet (spec §13, §15).
//
// Every body, colour, face, topper and sticker the game ships, with its star price, drawn by the
// real characters.js code. If a row here reads correctly, the art is ready for Phase 2.
//
// Run: node scripts/preview-lookbook.mjs [out.png]
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

for (const [file, family] of [
  ['AtkinsonHyperlegible-Bold.ttf', 'Atkinson Hyperlegible'],
  ['BricolageGrotesque.ttf', 'Bricolage Grotesque'],
]) {
  const p = fileURLToPath(new URL('../../fonts/' + file, import.meta.url));
  if (existsSync(p)) GlobalFonts.registerFromPath(p, family);
}
const has = (f) => GlobalFonts.families.some((x) => x.family === f);
const UI = has('Atkinson Hyperlegible') ? '"Atkinson Hyperlegible"' : 'sans-serif';
const DISPLAY = has('Bricolage Grotesque') ? '"Bricolage Grotesque"' : UI;

import { drawCharacter, drawPortrait, CHAR_SCALE, CHAR_HEIGHT } from '../characters.js';
import { COLORS } from '../theme.js';
import { LOOK_PARTS, MODEL_LABELS, cleanLook } from '../protocol.js';
import { costOf } from '../unlocks.js';

const out = process.argv[2] || 'docs/phase1/lookbook.png';
const W = 1520;
const ROW_H = 232;
const HEAD = 132;
const PAD = 32;

const rows = [
  { title: 'Pencil bodies', role: 'pencil', layer: 'model', note: 'eight bodies, each its own silhouette' },
  { title: 'Eraser bodies', role: 'eraser', layer: 'model', note: 'six bodies, each its own silhouette' },
  { title: 'Pencil colours', role: 'pencil', layer: 'finish', note: 'all free: colour is never the reward' },
  { title: 'Eraser colours', role: 'eraser', layer: 'sleeve', note: 'all free: colour is never the reward' },
  { title: 'Faces', role: 'pencil', layer: 'face', note: 'same five faces on both characters' },
  { title: 'Pencil toppers', role: 'pencil', layer: 'topper', note: 'anchored card parts, allowed again (spec §6)' },
  { title: 'Eraser toppers', role: 'eraser', layer: 'topper', note: 'clipped to the eraser’s top edge' },
  { title: 'Stickers', role: 'pencil', layer: 'sticker', note: 'the first sticker is free' },
];
const H = HEAD + rows.length * ROW_H + 156;

const cv = createCanvas(W, H);
const c = cv.getContext('2d');
c.fillStyle = COLORS.paperShade;
c.fillRect(0, 0, W, H);

c.fillStyle = COLORS.graphite;
c.font = `800 40px ${DISPLAY}`;
c.fillText('The Long Desk · lookbook', PAD, 62);
c.font = `700 17px ${UI}`;
c.fillStyle = COLORS.paperMuted;
c.fillText('Tilly the Pencil · 1.20 tiles      Mo the Eraser · 0.86 tiles      flat cut card, no outlines      star prices from unlocks.js', PAD, 92);
c.fillText('Phase 1 approval sheet — bodies, colours, faces, toppers, stickers.', PAD, 116);

const TILLY = cleanLook('pencil', { model: 'hb', finish: 'honey', ink: 'graphite' });
const MO = cleanLook('eraser', { model: 'school', sleeve: 'pearl' });

function note(text, x, y) {
  c.fillStyle = COLORS.paperMuted;
  c.font = `700 15px ${UI}`;
  c.fillText(text, x, y);
}

rows.forEach((row, i) => {
  const y0 = HEAD + i * ROW_H;
  c.fillStyle = i % 2 ? COLORS.paper : '#FFFFFF';
  c.beginPath();
  c.roundRect(PAD * 0.5, y0 + 6, W - PAD, ROW_H - 12, 18);
  c.fill();
  c.fillStyle = COLORS.graphite;
  c.font = `800 22px ${DISPLAY}`;
  c.fillText(row.title, PAD, y0 + 34);
  note(row.note, PAD, y0 + 56);

  const values = LOOK_PARTS[row.role][row.layer];
  const cellW = Math.min(170, (W - PAD * 3) / Math.max(values.length, 1));
  values.forEach((value, j) => {
    const x = PAD + j * cellW;
    const cy = y0 + 62;
    const tileW = cellW - 16, tileH = 122;
    c.fillStyle = COLORS.paperShade;
    c.beginPath(); c.roundRect(x + 8, cy, tileW, tileH, 12); c.fill();
    c.fillStyle = '#FFFFFF';
    c.beginPath(); c.roundRect(x + 8, cy - 3, tileW, tileH - 3, 12); c.fill();
    // STANDING: the body rows show the character on the floor at board scale.
    if (row.layer === 'model') {
      const look = row.role === 'pencil'
        ? cleanLook('pencil', { model: value, finish: 'honey' })
        : cleanLook('eraser', { model: value, sleeve: 'pearl' });
      const k = 118 / CHAR_HEIGHT[row.role];
      c.save();
      c.translate(x + 8 + tileW / 2, cy + tileH - 6);
      c.scale(k, k);
      drawCharacter(c, row.role, look, { expression: 'happy' }, { time: 1.1 });
      c.restore();
    } else {
      const look = row.role === 'pencil' ? { ...TILLY } : { ...MO };
      look[row.layer] = value;
      // Each card is its own canvas: drawPortrait owns the whole canvas it is given.
      const tile = createCanvas(Math.ceil(tileW), Math.ceil(tileH));
      drawPortrait(tile.getContext('2d'), row.role, look, tileW, tileH, { expression: 'idle' }, { time: 1.1, detail: 3 });
      c.drawImage(tile, x + 8, cy - 3);
    }
    const label = row.layer === 'model' ? MODEL_LABELS[row.role][value] : value;
    const cost = costOf(row.role, row.layer, value);
    c.fillStyle = COLORS.graphite;
    c.font = `700 15px ${UI}`;
    c.textAlign = 'center';
    c.fillText(label, x + 8 + tileW / 2, cy + tileH + 24);
    c.fillStyle = cost === 0 ? COLORS.go : COLORS.paperMuted;
    c.font = `700 13px ${UI}`;
    c.fillText(cost === 0 ? 'free' : `${cost} ★`, x + 8 + tileW / 2, cy + tileH + 43);
    c.textAlign = 'left';
  });
});

// Footer: the two approval characters at board size, plus the silhouette test.
const fy = H - 92;
c.fillStyle = COLORS.paper;
c.beginPath(); c.roundRect(PAD * 0.5, fy - 44, W - PAD, 96, 18); c.fill();
const k = 78 / CHAR_SCALE;
let fx = PAD + 14;
const stand = (kind, look, label) => {
  c.save();
  c.translate(fx, fy + 40);
  c.scale(k, k);
  drawCharacter(c, kind, look, { expression: 'happy' }, { time: 1.2 });
  c.restore();
  c.fillStyle = COLORS.graphite;
  c.font = `700 14px ${UI}`;
  c.fillText(label, fx - 24, fy + 62);
  fx += 130;
};
stand('pencil', TILLY, 'Tilly · Classic');
stand('eraser', MO, 'Mo · Block');
c.fillStyle = COLORS.paperMuted;
c.font = `700 15px ${UI}`;
c.fillText('Board scale, 64 px and 32 px:', fx + 20, fy - 6);
for (const [kind, look, px, yy] of [['pencil', TILLY, 64, fy - 4], ['eraser', MO, 64, fy - 4], ['pencil', TILLY, 32, fy + 24], ['eraser', MO, 32, fy + 24]]) {
  const s = px / CHAR_HEIGHT[kind];
  c.save();
  c.translate(fx + 340 + (px === 64 ? (kind === 'pencil' ? 0 : 90) : (kind === 'pencil' ? 180 : 240)), yy + px);
  c.scale(s, s);
  drawCharacter(c, kind, look, { expression: 'idle' }, { time: 1.2 });
  c.restore();
}

const dir = dirname(out);
if (dir && !existsSync(dir)) mkdirSync(dir, { recursive: true });
writeFileSync(out, cv.toBuffer('image/png'));
console.log('wrote', out, `${W}x${H}`);
