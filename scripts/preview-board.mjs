// Renders the TV board to a PNG without a browser, for art review.
//
//   node scripts/preview-board.mjs                # level 1 -> preview-board.png
//   node scripts/preview-board.mjs 12 out.png     # level 12 -> out.png
//
// The HUD is DOM, not canvas, so it is not in the picture; everything drawn on the page is.
import { writeFileSync } from 'node:fs';
import { installDom, pumpFrames } from './dom-shim.mjs';

const levelArg = Number(process.argv[2] || 1);
const out = process.argv[3] || 'preview-board.png';
const frames = Number(process.argv[4] || 40); // frames after start; more = a settled scene

const { win, document } = installDom({ mode: 'tv', width: 1280, height: 720 });
// Levels unlock in order, so give the shim a save where every level is already cleared: any level
// can then be rendered without playing the ones before it.
const save = { version: 2, levels: {} };
for (let id = 1; id <= 30; id++) save.levels[id] = { cleared: true, stars: 3, bestTime: 10 };
win.localStorage.setItem('pe_save_v2', JSON.stringify(save));
const errors = [];
await import('../app.js');

// Land on the level select first, the way a player does, then start the level.
pumpFrames(win, 20, (e, i) => errors.push([i, e]));
if (!win.__pe || !win.__pe.start) {
  console.error('no start hook');
  process.exit(1);
}
win.__pe.start(Math.max(0, levelArg - 1));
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
