// preview-clips.mjs — proofs for milestone 1: every clip in the §4 sheet, eight drawings each.
//
//   node scripts/preview-clips.mjs [out-dir]
//
// Writes one sheet per role into docs/milestone1 (gitignored, like the other proof PNGs). Each row is
// one clip, each column one drawing sampled across the clip's own duration, so a looping idle shows
// its whole breath and a 16-drawing gag shows eight evenly spaced holds.
import { createCanvas } from '@napi-rs/canvas';
import { mkdirSync, writeFileSync } from 'node:fs';
import { CLIPS, ROLE_CLIPS, CLIP_FPS, sampleClip } from '../animation-clips.js';
import { drawCharacter, CHAR_SCALE } from '../characters.js';
import { cleanLook } from '../protocol.js';
import { FONTS } from '../theme.js';

const outDir = process.argv[2] || 'docs/milestone1';
const COLS = 8;
const CELL_W = 168;
const CELL_H = 208;
const PAD = 10;
const LABEL_W = 140;
const HEAD = 64;

mkdirSync(outDir, { recursive: true });

function sheet(kind, names, file) {
  const rows = names.length;
  const w = LABEL_W + COLS * CELL_W + PAD * 2;
  const h = HEAD + rows * CELL_H + PAD;
  const cv = createCanvas(w, h);
  const c = cv.getContext('2d');
  c.fillStyle = '#F3E3BC';
  c.fillRect(0, 0, w, h);

  c.fillStyle = '#1B1410';
  c.font = `bold 28px ${FONTS.ui || 'sans-serif'}`;
  c.fillText(kind === 'eraser' ? 'Mo — every clip, eight drawings' : 'Tilly — every clip, eight drawings', PAD, 34);
  c.font = `14px ${FONTS.ui || 'sans-serif'}`;
  c.fillStyle = 'rgba(27,20,16,.7)';
  c.fillText(`spec §4 sheet · ${names.length} clips · ${CLIP_FPS} drawings a second · one tile = ${CHAR_SCALE} units`, PAD, 54);

  names.forEach((name, row) => {
    const clip = CLIPS[name];
    const top = HEAD + row * CELL_H;
    c.fillStyle = 'rgba(27,20,16,.06)';
    if (row % 2) c.fillRect(0, top, w, CELL_H);
    c.fillStyle = '#1B1410';
    c.font = `bold 15px ${FONTS.ui || 'sans-serif'}`;
    c.fillText(name, PAD, top + 26);
    c.font = `12px ${FONTS.ui || 'sans-serif'}`;
    c.fillStyle = 'rgba(27,20,16,.62)';
    c.fillText(`${clip.drawings.length} drawings`, PAD, top + 44);
    c.fillText(`${clip.duration.toFixed(2)} s${clip.loop ? ' · loop' : ''}`, PAD, top + 60);

    for (let col = 0; col < COLS; col += 1) {
      const t = clip.loop
        ? (col / COLS) * clip.duration
        : (col / (COLS - 1)) * Math.max(0, clip.duration - 0.001);
      const pose = sampleClip(clip, t);
      const x = LABEL_W + col * CELL_W + CELL_W / 2;
      const y = top + CELL_H - 18;
      c.save();
      c.beginPath();
      c.rect(LABEL_W + col * CELL_W, top, CELL_W, CELL_H);
      c.clip();
      c.translate(x, y);
      c.scale(0.86, 0.86);
      drawCharacter(c, kind, cleanLook(kind, {}), pose, { time: 0.2, detail: 3 });
      c.restore();
      c.strokeStyle = 'rgba(27,20,16,.12)';
      c.lineWidth = 1;
      c.strokeRect(LABEL_W + col * CELL_W + 0.5, top + 0.5, CELL_W - 1, CELL_H - 1);
    }
  });

  writeFileSync(`${outDir}/${file}`, cv.toBuffer('image/png'));
  return `${outDir}/${file}`;
}

for (const kind of ['pencil', 'eraser']) {
  const names = ROLE_CLIPS[kind];
  const path = sheet(kind, names, `clips-${kind}.png`);
  console.log(path);
}

// One extra strip: the two leads' eight expressions side by side, for the look check.
const expressions = ['idle', 'happy', 'curious', 'eager', 'focus', 'confused', 'startled', 'hurt'];
const w = expressions.length * CELL_W + PAD * 2;
const h = 2 * CELL_H + 56;
const cv = createCanvas(w, h);
const c = cv.getContext('2d');
c.fillStyle = '#F3E3BC';
c.fillRect(0, 0, w, h);
c.fillStyle = '#1B1410';
c.font = `bold 24px ${FONTS.ui || 'sans-serif'}`;
c.fillText('Faces — the six mouths and floating brows', PAD, 32);
expressions.forEach((expression, col) => {
  for (const [row, kind] of ['pencil', 'eraser'].entries()) {
    const x = PAD + col * CELL_W + CELL_W / 2;
    const y = 56 + row * CELL_H + CELL_H - 22;
    c.save();
    c.translate(x, y);
    c.scale(0.86, 0.86);
    drawCharacter(c, kind, cleanLook(kind, {}), { expression }, { time: 0.2, detail: 3 });
    c.restore();
  }
});
writeFileSync(`${outDir}/faces.png`, cv.toBuffer('image/png'));
console.log(`${outDir}/faces.png`);
