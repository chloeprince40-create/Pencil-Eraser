// A contact sheet of §5's slots: one row per slot, one character per option, on the paper card.
//
//   node scripts/preview-slots.mjs docs/milestone10/slots.png [pencil|eraser]
//
// It draws with the same cleanLook the phone uses, so a part that is missing from protocol.js or a
// style the painter does not know shows up here as a gap rather than in the game.
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { LOOK_PARTS, cleanLook } from '../protocol.js';
import { drawCharacter, drawGhostSprite, dancePose } from '../characters.js';

const out = process.argv[2] || 'slots.png';
const role = process.argv[3] === 'eraser' ? 'eraser' : 'pencil';
const SLOTS = ['gloves', 'shoes', 'eyes', 'topper', 'trail', 'ghost', 'dance'];
const W = 1180, H = 1400;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#F6EBD2';
ctx.fillRect(0, 0, W, H);

const cellW = 210, cellH = 150;
const perRow = 5;
let y = 10;
for (const slot of SLOTS) {
  ctx.fillStyle = '#1B1410';
  ctx.font = '700 20px sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(slot, 12, y + 4);
  const values = LOOK_PARTS[role][slot];
  values.forEach((value, i) => {
    const x = 110 + (i % perRow) * cellW;
    const row = Math.floor(i / perRow);
    const cy = y + row * cellH;
    const look = cleanLook(role, { [slot]: value });
    ctx.save();
    ctx.translate(x + 40, cy + 128);
    ctx.scale(0.42, 0.42);
    if (slot === 'ghost') drawGhostSprite(ctx, role, look, 0.28, { time: 0.5, detail: 3 });
    else if (slot === 'dance') drawCharacter(ctx, role, look, dancePose(value, 0.42), { time: 0.5, detail: 3 });
    else drawCharacter(ctx, role, look, { expression: 'happy' }, { time: 0.5, detail: 3, trail: true });
    ctx.restore();
    ctx.fillStyle = '#3B3543';
    ctx.font = '600 13px sans-serif';
    ctx.fillText(value, x - 10, cy + 132);
  });
  y += cellH * Math.ceil(values.length / perRow) + 12;
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, canvas.toBuffer('image/png'));
console.log(`${out}: ${role}, ${SLOTS.length} slots`);
