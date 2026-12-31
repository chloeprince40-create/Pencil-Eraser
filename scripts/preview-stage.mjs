// Renders one stage with its actors to a PNG, without a browser and without the live loop.
//
//   node scripts/preview-stage.mjs 5 docs/milestone3/stage5.png [seconds]
//
// The actors are warmed on their own clock (director.js), so the picture is deterministic: the same
// command draws the same moment of the same attack every time. This is the milestone review image
// for a stage, next to preview-board.mjs which draws the board alone.
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { LEVELS } from '../levels.js';
import { initState } from '../game.js';
import { boardFit } from '../decor.js';
import { drawBoard, chapterOf } from '../board-renderer.js';
import { chapterLook } from '../worlds.js';
import { drawActors, drawInkwells, drawActorDarkness, drawLostFrame } from '../actor-art.js';
import { stepActors, createDirector } from '../director.js';
import { MIDNIGHT } from '../theme.js';
import { drawClockShowpiece } from '../showpiece.js';

const id = Number(process.argv[2] || 1);
const out = process.argv[3] || 'preview-stage.png';
const seconds = Number(process.argv[4] || 15);

const L = LEVELS.find((l) => l.id === id);
if (!L) { console.error(`no level ${id}`); process.exit(1); }

const W = 1280, H = 720;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
const fit = boardFit(L, W, H);
const { ox, oy, t } = fit;

// The reel's sky behind the transparent board layer (§2.3).
const look = chapterLook(chapterOf(L.id));
ctx.fillStyle = look.sky || look.surface || MIDNIGHT.cream;
ctx.fillRect(0, 0, W, H);

// The stage, warmed to the moment we want to show.
const s = initState(L);
const dir = createDirector(L);
s.dir = dir;
dir.ghost = true;
for (let i = 0; i < Math.round(seconds * 60); i++) stepActors(s, 1 / 60);
dir.ghost = false;

// §8.2's set piece, drawn behind the board exactly as the TV draws it.
if (L.showpiece === 'clock') {
  const jammed = dir.actors.some((a) => a.frozen > 0);
  drawClockShowpiece(ctx, { ox, oy, t }, seconds, { stageWidth: L.width, jammed });
}
drawBoard(ctx, L, s, chapterLook(chapterOf(L.id)), 'full', { ox, oy, t, W, H });
drawInkwells(ctx, s, ox, oy, t);
// §5: the stage's lost frame, in its corner past the doors.
drawLostFrame(ctx, s, ox, oy, t, 0);
drawActors(ctx, s, ox, oy, t, { now: 0, reduceMotion: true });
drawActorDarkness(ctx, s, ox, oy, t, L.width, L.height);

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, canvas.toBuffer('image/png'));
const acting = dir.actors.map((a) => `${a.kind}:${a.phase}`).join(' ');
console.log(`wrote ${out} (${W}x${H}), level ${id} at ${seconds}s — ${acting || 'no actors'}`);
