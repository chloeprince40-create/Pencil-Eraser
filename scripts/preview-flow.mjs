// The §6 flow sheet: the stage start card, the iris opening, and all six exit transitions mid-way.
//
//   node scripts/preview-flow.mjs docs/milestone4/flow.png
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { drawTitleCard, drawIris, drawTransition, EXIT_CODES, sceneTitle, TRANSITIONS } from '../flow.js';
import { MIDNIGHT } from '../theme.js';

const out = process.argv[2] || 'docs/milestone4/flow.png';
const W = 640, H = 360, COLS = 2, ROWS = 4;
const cv = createCanvas(W * COLS, H * ROWS);
const ctx = cv.getContext('2d');
const titles = ['stage start · title card', 'stage start · iris opening', ...EXIT_CODES.map((c) => `${c} · ${TRANSITIONS[c].name}`)];

function cell(i, fn) {
  const x = (i % COLS) * W, y = Math.floor(i / COLS) * H;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  // A stand-in stage: sky, floor and a block, so a transition has something to cover.
  ctx.fillStyle = MIDNIGHT.teal; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#12433C'; ctx.fillRect(0, H * 0.72, W, H * 0.28);
  ctx.fillStyle = '#1B5A50'; ctx.fillRect(W * 0.3, H * 0.5, W * 0.18, H * 0.22);
  fn();
  ctx.strokeStyle = 'rgba(243,227,188,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
  ctx.fillStyle = MIDNIGHT.cream;
  ctx.font = '600 15px sans-serif';
  ctx.fillText(titles[i] || '', 14, 26);
  ctx.restore();
}

cell(0, () => drawTitleCard(ctx, sceneTitle({ name: 'Mug Stomp', reel: 1 }, 2), 0.5, W, H, {}));
cell(1, () => drawIris(ctx, 0.55, W, H));
// Each transition is caught where it reads best: the splat covers the lens quickly, so it is
// sampled earlier than the iris or the page turn.
const PROGRESS = { IR: 0.45, WALK: 0.5, WIPE: 0.5, SPLAT: 0.34, FLIP: 0.5, DROP: 0.45 };
EXIT_CODES.forEach((code, i) => cell(i + 2, () => drawTransition(ctx, code, PROGRESS[code], W, H, { prop: 'mug' })));

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, cv.toBuffer('image/png'));
console.log(`wrote ${out} (${W * COLS}x${H * ROWS})`);
