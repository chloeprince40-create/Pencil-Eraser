// scripts/preview-sheet.mjs — the reference-sheet comparison board.
//
// Draws the real characters in the same six-scene arrangement as the art sheet the cast is matched
// against: a hero walk, a wave, the happy squeeze, a wink, drawing on the floor and wiping dust.
// Run: node scripts/preview-sheet.mjs [out.png]
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawCharacter } from '../characters.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || 'art-pass/sheet-match.png';
for (const f of ['BricolageGrotesque.ttf']) {
  const p = resolve(HERE, '../../fonts/' + f);
  if (existsSync(p)) GlobalFonts.registerFromPath(p, 'Bricolage Grotesque');
}
const has = (f) => GlobalFonts.families.some((x) => x.family === f);
const DISPLAY = has('Bricolage Grotesque') ? '"Bricolage Grotesque"' : 'sans-serif';

const W = 1520, H = 1180;
const cv = createCanvas(W, H);
const c = cv.getContext('2d');
c.fillStyle = '#FBF1DF';
c.fillRect(0, 0, W, H);
// Paper grain: three thin diagonals, the sheet's pencil-texture nod.
c.save();
c.globalAlpha = 0.06;
c.strokeStyle = '#7A5B3A';
for (let i = -H; i < W; i += 13) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); }
c.restore();

const scenes = [
  { kind: 'pencil', label: 'walk', scale: 1.55, y: 430, a: { expression: 'happy', footL: 14, footR: -12, handL: 'fist', handR: 'open', bodyY: -6 } },
  { kind: 'eraser', label: 'wave', scale: 1.6, y: 430, a: { expression: 'cheer', handR: 'open', armLift: 0.55, bodyY: -4 } },
  { kind: 'pencil', label: 'squeeze', scale: 1.55, y: 430, a: { expression: 'cheer', eyes: 'squeeze', mouth: 'grin' } },
  { kind: 'eraser', label: 'wink', scale: 1.6, y: 430, a: { expression: 'curious', eyes: 'squint', mouth: 'o' } },
  { kind: 'pencil', label: 'jump', scale: 1.55, y: 880, a: { expression: 'happy', handL: 'open', handR: 'open', armLift: 1, bodyY: -18 } },
  { kind: 'eraser', label: 'grin', scale: 1.6, y: 880, a: { expression: 'eager', mouth: 'grin', handR: 'thumb' } },
  { kind: 'pencil', label: 'draw', scale: 1.55, y: 880, a: { expression: 'focus', lean: 10, handR: 'grip', footL: 10, footR: -16 } },
  { kind: 'eraser', label: 'wipe', scale: 1.6, y: 880, a: { expression: 'focus', lean: -8, handR: 'fist', handL: 'fist', footL: -10 } },
];

let i = 0;
for (const s of scenes) {
  const col = i % 4;
  const row = Math.floor(i / 4);
  const x = 200 + col * 375;
  c.save();
  c.translate(x, s.y);
  c.scale(s.scale, s.scale);
  c.globalAlpha = 0.16;
  c.fillStyle = '#5B4A36';
  c.beginPath();
  c.ellipse(0, 2, 40, 8, 0, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
  drawCharacter(c, s.kind, {}, s.a, { time: 0.6, detail: 3, reduceMotion: true });
  c.restore();
  c.fillStyle = 'rgba(60,44,30,0.55)';
  c.font = `600 20px ${DISPLAY}`;
  c.textAlign = 'center';
  c.fillText(s.label, x, s.y + 44);
  i++;
}
// Gameplay size row: the same two leads at the size they actually ship.
const sizes = [['pencil', 0.5], ['pencil', 0.85], ['eraser', 0.5], ['eraser', 0.85]];
sizes.forEach(([kind, k], n) => {
  c.save();
  c.translate(190 + n * 150, 1150);
  c.scale(k, k);
  drawCharacter(c, kind, {}, { expression: 'idle' }, { time: 0.3, detail: k < 0.8 ? 1 : 3, reduceMotion: true });
  c.restore();
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, cv.toBuffer('image/png'));
console.log('wrote ' + out);
