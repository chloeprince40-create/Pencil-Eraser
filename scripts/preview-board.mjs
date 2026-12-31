// Renders the TV board to a PNG without a browser, for art review.
//
//   node scripts/preview-board.mjs                # level 1 -> preview-board.png
//   node scripts/preview-board.mjs 12 out.png     # level 12 -> out.png
//
// The board is opened in the client's own review mode (?solo=1), so the cast is on screen with no
// phones attached: without it the TV sits on the room screen and Tilly and Mo are held back
// (Midnight Reel spec §10, milestone 0).
//
// The HUD is DOM, not canvas, so it is not in the picture; everything drawn on the page is.
import { writeFileSync } from 'node:fs';
import { installDom, pumpFrames } from './dom-shim.mjs';

const levelArg = Number(process.argv[2] || 1);
const out = process.argv[3] || 'preview-board.png';
const frames = Number(process.argv[4] || 90); // frames after start; more = a settled scene

const { win, document } = installDom({ mode: 'tv', width: 1280, height: 720, query: `solo=1&level=${levelArg}` });
// Levels unlock in order, so give the shim a save where every level is already cleared: any level
// can then be rendered without playing the ones before it.
const save = { version: 2, levels: {} };
for (let id = 1; id <= 30; id++) save.levels[id] = { cleared: true, stars: 3, bestTime: 10 };
win.localStorage.setItem('pe_save_v2', JSON.stringify(save));
const errors = [];
await import('../app.js');

pumpFrames(win, 20, (e, i) => errors.push([i, e]));

// The review mode starts the level itself; the hook is only a fallback if it did not take.
if (document.body.dataset.screen !== 'play') {
  if (!win.__pe || !win.__pe.start) {
    console.error('the level did not start: no solo mode and no start hook');
    process.exit(1);
  }
  win.__pe.start(Math.max(0, levelArg - 1));
}
pumpFrames(win, frames, (e, i) => errors.push([i, e]));

const cv = document.getElementById('gameCanvas').__ctx.canvas;
writeFileSync(out, cv.toBuffer('image/png'));
if (errors.length) {
  console.error('frame errors:', errors.slice(0, 2).map(([i, e]) => `${i}: ${e.message}`).join('; '));
  process.exit(1);
}
console.log(`wrote ${out} (${cv.width}x${cv.height}), level ${levelArg}`);
// app.js keeps timers alive; the picture is written, so stop here.
process.exit(0);
