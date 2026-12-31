// preview-reels.mjs — the six reels, four parallax layers each, with the film print over them.
//
//   node scripts/preview-reels.mjs [out.png]
//
// Milestone 2 proof. Reels I–III also exist as real levels, and `preview-board.mjs` renders those
// with blocks and cast (docs/milestone2/board-level*.png). Levels 16–30 are still being built, so
// this sheet is the look of reels IV–VI: sky, far silhouettes, mid props, foreground corners.
import { createCanvas } from '@napi-rs/canvas';
import { setCanvasFactory } from '../canvas-factory.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createBackdrop } from '../backdrop.js';
import { drawFilm } from '../film.js';
import { REEL_MUSIC, reelPalette, bpmOf } from '../reel.js';
import { FONTS } from '../theme.js';

setCanvasFactory((w, h) => createCanvas(w, h));

const out = process.argv[2] || 'docs/milestone2/reels.png';
mkdirSync('docs/milestone2', { recursive: true });

const LEVEL = { 1: 1, 2: 6, 3: 11, 4: 16, 5: 21, 6: 26 };
const COLS = 2;
const ROWS = 3;
const PAD = 16;
const LABEL = 34;
const PW = 620;
const PH = 330;
const W = COLS * PW + PAD * 3;
const H = 96 + ROWS * (PH + LABEL) + PAD;

const cv = createCanvas(W, H);
const c = cv.getContext('2d');
c.fillStyle = '#141110';
c.fillRect(0, 0, W, H);
c.fillStyle = '#F3E3BC';
c.font = `bold 26px ${FONTS.ui}`;
c.fillText('The six reels — sky 0.1 · far 0.3 · mid 0.6 · foreground 1.2', PAD, 36);
c.font = `14px ${FONTS.ui}`;
c.fillStyle = 'rgba(243,227,188,.65)';
c.fillText('cached layers, mid props squashing 4% on the beat, grain and vignette over the top', PAD, 56);

// Each panel is painted at the real 1280×720 TV size, then scaled into the sheet: the backdrop
// reads ctx.canvas for its frame size, so it needs a truthful canvas.
const panel = createCanvas(1280, 720);
const pc = panel.getContext('2d');

for (let reel = 1; reel <= 6; reel++) {
  const col = (reel - 1) % COLS;
  const row = Math.floor((reel - 1) / COLS);
  const x = PAD + col * (PW + PAD);
  const y = 96 + row * (PH + LABEL);

  const backdrop = createBackdrop();
  const levelId = LEVEL[reel];
  const time = 2.4 + reel * 0.37;
  // Advance the backdrop clock to the sampled time so the mid props and the beat land where we want.
  for (let i = 0; i < Math.round(time / 0.016); i++) backdrop.update(0.016, { levelId, camera: { x: 0.6, y: 0 }, reduceMotion: false });

  pc.setTransform(1, 0, 0, 1, 0, 0);
  pc.clearRect(0, 0, panel.width, panel.height);
  backdrop.drawBack({ ctx: pc, t: 140, camera: { x: 0.6, y: 0 }, levelId });
  backdrop.drawFront({ ctx: pc, t: 140, camera: { x: 0.6, y: 0 } });
  drawFilm(pc, { w: panel.width, h: panel.height, time, reduceMotion: false });

  c.drawImage(panel, 0, 0, 1280, 720, x, y, PW, PH);
  const music = REEL_MUSIC[reel];
  c.fillStyle = '#F3E3BC';
  c.font = `bold 16px ${FONTS.ui}`;
  c.fillText(`${['I', 'II', 'III', 'IV', 'V', 'VI'][reel - 1]}. ${music.title}`, x + 4, y - 12);
  c.fillStyle = 'rgba(243,227,188,.6)';
  c.font = `12px ${FONTS.ui}`;
  c.fillText(`${bpmOf(levelId)} BPM · ${music.boss}`, x + PW - 220, y - 12);
}

writeFileSync(out, cv.toBuffer('image/png'));
console.log(out);
