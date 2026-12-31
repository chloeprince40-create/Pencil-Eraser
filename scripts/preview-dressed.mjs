// The pair in §5's earned wardrobe: every slot filled, drawn at review size.
//
//   node scripts/preview-dressed.mjs docs/milestone10/screens/dressed-pair.png
//
// It is the "everything unlocked" picture, next to preview-slots.mjs which shows one slot at a time.
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { cleanLook } from '../protocol.js';
import { drawCharacter } from '../characters.js';

const out = process.argv[2] || 'dressed.png';
const W = 760, H = 420;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#F6EBD2';
ctx.fillRect(0, 0, W, H);

const pair = [
  ['pencil', { model: 'gold', finish: 'honey', face: 'dot', eyes: 'starstruck', gloves: 'gold', shoes: 'skates', topper: 'crown', sticker: 'star', ink: 'red', trail: 'stars', ghost: 'angel', dance: 'bow' }],
  ['eraser', { model: 'ink', sleeve: 'kraft', face: 'freckles', eyes: 'shades', gloves: 'boxing', shoes: 'sneakers', topper: 'bowler', sticker: 'fish', trail: 'filmstrip', ghost: 'boat', dance: 'hattoss' }],
];
pair.forEach(([role, look], i) => {
  ctx.save();
  ctx.translate(190 + i * 380, 370);
  ctx.scale(1.15, 1.15);
  drawCharacter(ctx, role, cleanLook(role, look), { expression: 'happy' }, { time: 1.4, detail: 3, trail: true });
  ctx.restore();
  ctx.fillStyle = '#3B3543';
  ctx.font = '600 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(role, 190 + i * 380, 405);
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, canvas.toBuffer('image/png'));
console.log(`${out}: the pair, fully dressed`);
