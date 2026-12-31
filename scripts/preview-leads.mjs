// scripts/preview-leads.mjs — the two leads at the sizes the game actually shows them.
//
// Row 1: the phone join card, drawn exactly as app.js draws it: two 180x260 portraits on the
//        .joinCast gradient, expression 'curious'.
// Row 2: Tilly and Mo at 140, 96, 56 and 36 px tall, which is the size ladder the detail level
//        follows (3 above 64 px, 2 above 32, 1 below).
// Row 3: every glove pose, so a clip that changes hands can be checked at a glance.
//
// Run: node scripts/preview-leads.mjs [out.png]
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { drawCharacter, drawPortrait } from '../characters.js';
import { glove } from '../character-outfits.js';
import { cleanLook } from '../protocol.js';

const out = process.argv[2] || '/tmp/leads.png';
const SKIN = { pencil: cleanLook('pencil', null), eraser: cleanLook('eraser', null) };
const ROLES = ['pencil', 'eraser'];
const HEIGHT = { pencil: 172, eraser: 130 };

const W = 760;
const JOIN_H = 300;
const LADDER_H = 280;
const GLOVE_H = 220;
const cv = createCanvas(W, JOIN_H + LADDER_H + GLOVE_H);
const c = cv.getContext('2d');

/* ---------------------------------------------------------------- the join card */
const card = c.createLinearGradient(0, 0, 0, JOIN_H);
card.addColorStop(0, '#F3EEDC');
card.addColorStop(0.72, '#FBF8EE');
card.addColorStop(1, '#E9E0C9');
c.fillStyle = card;
c.fillRect(0, 0, W, JOIN_H);
ROLES.forEach((kind, i) => {
  const tile = createCanvas(180, 260);
  drawPortrait(tile.getContext('2d'), kind, SKIN[kind], 180, 260, { expression: 'curious' }, { time: 0.9 });
  c.save();
  c.shadowColor = 'rgba(57,49,35,.14)';
  c.shadowBlur = 5;
  c.shadowOffsetY = 8;
  c.drawImage(tile, W / 2 - 192 + i * 192, 26);
  c.restore();
});
c.fillStyle = 'rgba(75,61,43,.12)';
c.fillRect(W * 0.1, JOIN_H - 12, W * 0.8, 5);

/* ---------------------------------------------------------------- the size ladder */
c.fillStyle = '#22304A';
c.fillRect(0, JOIN_H, W, LADDER_H);
const SIZES = [110, 78, 50, 34];
ROLES.forEach((kind, row) => {
  SIZES.forEach((h, i) => {
    const k = h / HEIGHT[kind];
    c.save();
    c.translate(95 + i * 185, JOIN_H + 116 + row * 122);
    c.scale(k, k);
    drawCharacter(c, kind, SKIN[kind], { expression: 'idle' }, { time: 1.0 });
    c.restore();
  });
});

/* ---------------------------------------------------------------- every glove pose */
c.fillStyle = '#FBF8EE';
c.fillRect(0, JOIN_H + LADDER_H, W, GLOVE_H);
const POSES = ['open', 'fist', 'point', 'grip', 'splay', 'thumb'];
POSES.forEach((pose, i) => {
  c.save();
  c.translate(70 + i * 118, JOIN_H + LADDER_H + 170);
  c.scale(3.4, 3.4);
  glove(c, 0, 0, 0, pose, 3, 0.94, 'white');
  c.restore();
});

writeFileSync(out, cv.toBuffer('image/png'));
console.log('wrote', out);
