// Renders the finale's ending to a PNG, without a browser and without the live loop.
//
//   node scripts/preview-ending.mjs /tmp/ending.png 6.2
//
// The ending is a pure timeline (ending.js), so the same command draws the same moment every time.
// This is the review image for §8's last beat.
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { drawEnding, endingAt, ENDING_TOTAL } from '../ending.js';
import { drawFilm } from '../film.js';

const out = process.argv[2] || 'preview-ending.png';
const noFilm = process.env.NOFILM === '1';
const t = Number(process.argv[3] || 0);
const W = 1280, H = 720;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');

// The stage the ending paints over: a frame of the finale, roughly, in the film's own colours.
ctx.fillStyle = '#1E2340';
ctx.fillRect(0, 0, W, H);
ctx.fillStyle = '#2A3050';
ctx.fillRect(30, 20, W - 60, H - 40);

drawEnding(ctx, t, W, H, {});
if (!noFilm) drawFilm(ctx, { w: W, h: H, time: t, reduceMotion: false });

const at = endingAt(t);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, canvas.toBuffer('image/png'));
console.log(`${out}: t=${t} phase=${at.phase} p=${at.p.toFixed(2)} of ${ENDING_TOTAL}s`);
