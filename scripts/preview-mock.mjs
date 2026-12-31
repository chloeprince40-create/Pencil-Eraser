// scripts/preview-mock.mjs — one static level mock in The Long Desk style (spec §15 Phase 1).
//
// It draws level 1 ("Shake Hands", region I Cutting Mat) as cut card: flat shapes, card thickness
// edges, soft contact shadows, pink-dotted rubbable paper, safety-scissor hazard and zip-pouch
// doors, with Tilly and Mo from characters.js. No black outlines anywhere: the only lines are the
// faint printed mat grid and the faces.
//
// Run: node scripts/preview-mock.mjs [out.png] [levelId]
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Use the real faces when the TTFs sit beside the clone; fall back to the canvas default otherwise.
for (const [file, family] of [
  ['AtkinsonHyperlegible-Bold.ttf', 'Atkinson Hyperlegible'],
  ['BricolageGrotesque.ttf', 'Bricolage Grotesque'],
]) {
  const p = fileURLToPath(new URL('../../fonts/' + file, import.meta.url));
  if (existsSync(p)) GlobalFonts.registerFromPath(p, family);
}
const UI = GlobalFonts.families.some((f) => f.family === 'Atkinson Hyperlegible') ? '"Atkinson Hyperlegible"' : 'sans-serif';
const DISPLAY = GlobalFonts.families.some((f) => f.family === 'Bricolage Grotesque') ? '"Bricolage Grotesque"' : UI;
import { LEVELS } from '../levels.js';
import { REGIONS, COLORS, FONTS, SHAPE, BOARD } from '../theme.js';
import { drawCharacter, CHAR_SCALE } from '../characters.js';
import { cleanLook } from '../protocol.js';
import { worldOfLevel } from '../worlds.js';

const out = process.argv[2] || 'preview-mock.png';
const levelId = Number(process.argv[3] || 1);
const L = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
const region = REGIONS[0]; // Cutting Mat, region I

const W = 1280, H = 720;
const cv = createCanvas(W, H);
const c = cv.getContext('2d');

const TAU = Math.PI * 2;
const t = Math.floor(Math.min((W - 96) / L.width, (H - 132) / L.height));
const ox = Math.round((W - L.width * t) / 2);
const oy = 88;
const THICK = SHAPE.thickness * t;
const SHX = SHAPE.shadow.x * t, SHY = SHAPE.shadow.y * t;

const fill = (path, colour) => { c.beginPath(); path(c); c.fillStyle = colour; c.fill(); };
const thickness = (path, colour) => { c.save(); c.translate(0, THICK); fill(path, colour); c.restore(); };
const shadow = (path, dx = SHX, dy = SHY) => { c.save(); c.translate(dx, dy); fill(path, COLORS.shadow); c.restore(); };
const T = (x, y) => [ox + x * t, oy + y * t];

/* ---- layer 0: the cutting mat surface ---- */
c.fillStyle = region.surface;
c.fillRect(0, 0, W, H);
// Faint white printed grid (under 20% opacity).
c.strokeStyle = 'rgba(255,255,255,.13)';
c.lineWidth = 1;
for (let x = 0; x <= W; x += 24) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, H); c.stroke(); }
for (let y = 0; y <= H; y += 24) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(W, y + 0.5); c.stroke(); }

/* ---- layer 1: far props, low contrast, no contact shadow ---- */
function far(alpha, draw) { c.save(); c.globalAlpha = alpha; draw(); c.restore(); }
// An offcut of card (top-left).
far(0.4, () => {
  c.fillStyle = '#9CC9BC';
  c.beginPath(); c.moveTo(58, 92); c.lineTo(190, 66); c.lineTo(214, 118); c.lineTo(84, 148); c.closePath(); c.fill();
  c.fillStyle = '#B7DACF';
  c.beginPath(); c.moveTo(58, 92); c.lineTo(190, 66); c.lineTo(202, 92); c.lineTo(70, 118); c.closePath(); c.fill();
});
// A wooden ruler (top-right).
far(0.42, () => {
  c.fillStyle = '#EFD9A8';
  c.beginPath(); c.roundRect(1010, 36, 236, 44, 6); c.fill();
  c.fillStyle = 'rgba(37,48,74,.5)';
  for (let i = 0; i < 13; i++) c.fillRect(1024 + i * 17, 36, i % 2 ? 2 : 3, i % 2 ? 12 : 20);
});
// A glue stick (bottom-left).
far(0.42, () => {
  c.fillStyle = '#FFB8C4';
  c.beginPath(); c.roundRect(44, 618, 128, 42, 12); c.fill();
  c.fillStyle = '#FF8FA3';
  c.beginPath(); c.roundRect(44, 636, 128, 10, 4); c.fill();
  c.fillStyle = '#FFFFFF';
  c.beginPath(); c.roundRect(160, 626, 24, 26, 8); c.fill();
});

/* ---- layer 2: the play sheet, a pale tint of the region with a folded corner ---- */
const sx = ox - 14, sy = oy - 14, sw = L.width * t + 28, sh = L.height * t + 28;
const sheet = (p) => p.roundRect(sx, sy, sw, sh, 16);
shadow(sheet, SHX, SHY);
fill(sheet, region.sheet);
// Folded corner (bottom-right).
c.fillStyle = '#DDE3EE';
c.beginPath(); c.moveTo(sx + sw, sy + sh - 34); c.lineTo(sx + sw - 34, sy + sh); c.lineTo(sx + sw, sy + sh); c.closePath(); c.fill();
c.fillStyle = '#FFFFFF';
c.beginPath(); c.moveTo(sx + sw, sy + sh - 34); c.lineTo(sx + sw - 34, sy + sh); c.lineTo(sx + sw - 28, sy + sh - 28); c.closePath(); c.fill();

/* ---- layer 3: tiles as cut card, authored for the mock ---- */
const G = L.tiles.map((r) => r.split(''));
const dark = '#1E5A4F', darker = '#16443B', wallTop = '#2A6F62';

function wallTile(x, y) {
  const [px, py] = T(x, y);
  const isW = (xx, yy) => yy >= 0 && yy < L.height && xx >= 0 && xx < L.width && G[yy][xx] === '#';
  const up = isW(x, y - 1), down = isW(x, y + 1), left = isW(x - 1, y), right = isW(x + 1, y);
  const r = 7;
  const radii = [!up && !left ? r : 0, !up && !right ? r : 0, !down && !right ? r : 0, !down && !left ? r : 0];
  const path = (p) => p.roundRect(px, py, t, t, radii);
  // One soft contact shadow under the whole mass (only the outer bottom edge needs one).
  if (!down) {
    c.save();
    c.fillStyle = COLORS.shadow;
    c.beginPath();
    c.roundRect(px + SHX, py + t - 4 + SHY, t, 8, 4);
    c.fill();
    c.restore();
  }
  thickness(path, darker);
  fill(path, dark);
  c.save();
  c.beginPath(); path(c); c.clip();
  // Stacked corrugated card: a lighter top edge and subtle vertical ridges.
  if (!up) {
    c.fillStyle = wallTop;
    c.fillRect(px, py, t, 7);
  }
  c.fillStyle = 'rgba(255,255,255,.06)';
  for (let gx = px + 5; gx < px + t; gx += 9) c.fillRect(gx, py + 7, 3, t);
  c.fillStyle = 'rgba(0,0,0,.08)';
  for (let gx = px + 10; gx < px + t; gx += 9) c.fillRect(gx, py + 7, 2, t);
  // A pale card-edge line where one stack meets air on the left or right.
  if (!left) c.fillRect(px, py, 3, t);
  if (!right) c.fillRect(px + t - 3, py, 3, t);
  c.restore();
}

function paperTile(x, y) {
  const [px, py] = T(x, y);
  const path = (p) => p.roundRect(px + 2, py + 2, t - 4, t - 4, 5);
  shadow(path);
  thickness(path, COLORS.paperShade);
  fill(path, COLORS.paper);
  // Pink dotted inner border: the sign of rubbable paper.
  c.fillStyle = COLORS.eraser;
  const inset = 10, step = 8;
  for (let gx = px + inset; gx <= px + t - inset; gx += step) {
    for (let gy = py + inset; gy <= py + t - inset; gy += step) {
      if (gx > px + inset + 1 && gx < px + t - inset - 1 && gy > py + inset + 1 && gy < py + t - inset - 1) continue;
      c.beginPath(); c.arc(gx, gy, 1.7, 0, TAU); c.fill();
    }
  }
}

function scissorTile(x, y) {
  const [px, py] = T(x, y);
  const cx = px + t / 2, base = py + t - 5;
  // Soft shadow on the sheet.
  c.fillStyle = COLORS.shadow;
  c.beginPath(); c.ellipse(cx + SHX, base + 1 + SHY * 0.5, t * 0.34, t * 0.06, 0, 0, TAU); c.fill();
  // Rounded blue handles.
  for (const side of [-1, 1]) {
    c.fillStyle = COLORS.action;
    c.beginPath(); c.ellipse(cx + side * t * 0.17, base - 7, t * 0.15, t * 0.1, side * 0.35, 0, TAU); c.fill();
    c.fillStyle = region.sheet;
    c.beginPath(); c.ellipse(cx + side * t * 0.17, base - 7, t * 0.07, t * 0.043, side * 0.35, 0, TAU); c.fill();
  }
  // Open blades pointing up.
  for (const side of [-1, 1]) {
    const blade = (p) => {
      p.moveTo(cx, base - 12);
      p.lineTo(cx + side * t * 0.3, base - t * 0.76);
      p.lineTo(cx + side * t * 0.34, base - t * 0.62);
      p.lineTo(cx + side * t * 0.05, base - 10);
      p.closePath();
    };
    thickness(blade, '#B9C4D6');
    fill(blade, '#E4EAF3');
    c.save();
    c.beginPath(); blade(c); c.clip();
    c.fillStyle = '#C9D4E2';
    c.beginPath();
    c.moveTo(cx, base - 12); c.lineTo(cx + side * t * 0.3, base - t * 0.76);
    c.lineTo(cx + side * t * 0.18, base - t * 0.66); c.closePath(); c.fill();
    c.restore();
  }
  // Pivot.
  c.fillStyle = COLORS.graphite;
  c.beginPath(); c.arc(cx, base - 13, 3, 0, TAU); c.fill();
  c.fillStyle = COLORS.lamp;
  c.beginPath(); c.arc(cx - 0.8, base - 13.8, 1, 0, TAU); c.fill();
}

for (let y = 0; y < L.height; y++) {
  for (let x = 0; x < L.width; x++) {
    const code = G[y][x];
    if (code === '#') wallTile(x, y);
    else if (code === 'p') paperTile(x, y);
    else if (code === '^') scissorTile(x, y);
  }
}

/* ---- doors: zip pouches with a role emblem ---- */
function pouch(door, colour, edge, kind) {
  if (!door) return;
  const [px, baseY] = T(door[0], door[1]);
  const base = baseY - 2;
  const w = t * 0.64, h = t * 0.9;
  const x0 = px + (t - w) / 2, y0 = base - h;
  const path = (p) => p.roundRect(x0, y0, w, h, [14, 14, 8, 8]);
  shadow(path);
  thickness(path, edge);
  fill(path, colour);
  // Zip line near the top with a little pull tab.
  c.fillStyle = '#FFFFFF';
  c.beginPath(); c.roundRect(x0 + 6, y0 + h * 0.22, w - 12, 3.4, 2); c.fill();
  for (let i = 0; i < 7; i++) c.fillRect(x0 + 10 + i * ((w - 20) / 6), y0 + h * 0.22 - 2, 2.4, 7);
  c.fillStyle = '#FFD978';
  c.beginPath(); c.roundRect(x0 + w - 20, y0 + h * 0.22 + 2, 10, 14, 4); c.fill();
  // Emblem: a small white pencil or eraser shape.
  c.fillStyle = '#FFFFFF';
  if (kind === 'pencil') {
    c.beginPath();
    c.moveTo(x0 + w / 2 - 6, y0 + h * 0.62); c.lineTo(x0 + w / 2 + 6, y0 + h * 0.62);
    c.lineTo(x0 + w / 2 + 6, y0 + h * 0.78); c.lineTo(x0 + w / 2, y0 + h * 0.9);
    c.lineTo(x0 + w / 2 - 6, y0 + h * 0.78); c.closePath(); c.fill();
  } else {
    c.beginPath(); c.roundRect(x0 + w / 2 - 10, y0 + h * 0.62, 20, 20, 5); c.fill();
    c.fillStyle = colour;
    c.beginPath(); c.roundRect(x0 + w / 2 - 10, y0 + h * 0.62 + 13, 20, 7, [0, 0, 5, 5]); c.fill();
  }
}
pouch(L.pencilDoor, COLORS.pencil, COLORS.pencilLo, 'pencil');
pouch(L.eraserDoor, COLORS.eraser, COLORS.eraserLo, 'eraser');

/* ---- the cast: Tilly and Mo on their starts ---- */
const TILLY = cleanLook('pencil', { model: 'hb', finish: 'honey', ink: 'graphite' });
const MO = cleanLook('eraser', { model: 'school', sleeve: 'pearl' });
function stand(kind, look, start, a) {
  const [px, baseY] = T(start[0], start[1]);
  const x = px + t / 2, y = baseY;
  // Role base disc: yellow for the Pencil, pink for the Eraser.
  c.fillStyle = kind === 'pencil' ? COLORS.pencil : COLORS.eraser;
  c.beginPath(); c.ellipse(x + SHX, y + 2, t * 0.42, t * 0.1, 0, 0, TAU); c.fill();
  c.save();
  c.translate(x, y);
  const k = t / CHAR_SCALE;
  c.scale(k, k);
  drawCharacter(c, kind, look, a, { time: 1.2 });
  c.restore();
}
stand('pencil', TILLY, L.pencilStart, { expression: 'happy', look: 0.4 });
stand('eraser', MO, L.eraserStart, { expression: 'idle', look: -0.2 });

/* ---- layer 4: one foreground card corner, cropped by the screen corner ---- */
far(0.95, () => {
  c.fillStyle = dark;
  c.beginPath(); c.moveTo(W - 170, H); c.lineTo(W - 170, H - 34); c.quadraticCurveTo(W - 170, H - 46, W - 158, H - 48); c.lineTo(W, H - 86); c.lineTo(W, H); c.closePath(); c.fill();
  c.fillStyle = darker;
  c.beginPath(); c.moveTo(W - 170, H); c.lineTo(W - 170, H - 34); c.lineTo(W - 156, H - 40); c.lineTo(W - 156, H); c.closePath(); c.fill();
  c.fillStyle = wallTop;
  c.beginPath(); c.moveTo(W - 170, H - 34); c.lineTo(W - 146, H - 40); c.lineTo(W, H - 76); c.lineTo(W, H - 86); c.closePath(); c.fill();
});

/* ---- labels (not part of the game board) ---- */
const wd = worldOfLevel(L.id);
c.fillStyle = '#FFFFFF';
c.font = `800 34px ${DISPLAY}`;
c.fillText(`${region.name} · Level ${L.id} — ${L.name}`, 40, 52);
c.font = `700 13px ${UI}`;
c.fillStyle = 'rgba(255,255,255,.75)';
c.fillText(`${wd ? wd.chapter : ''} · The Long Desk mock · Phase 1 · mat ${region.surface} · sheet ${region.sheet} · no outlines`, 40, H - 20);

writeFileSync(out, cv.toBuffer('image/png'));
console.log('wrote', out, `${W}x${H}`, 'level', L.id, 'tile', t, 'grid', `${L.width}x${L.height}`, `plan sheet ${BOARD.referenceTile}px ref`);
