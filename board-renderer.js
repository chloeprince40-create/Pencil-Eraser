// board-renderer.js — one board renderer for the TV, the phone pad and the level thumbnails.
// The Long Desk (spec §5, §12.2): every tile, prop and sheet is flat cut card. There are no
// outlines anywhere: a shape is read by its own colour, a darker card edge under it and one soft
// contact shadow. The only lines allowed are the printed grid on the surface, the pink dots that
// mark rubbable paper and the faces of the cast.
//
// One entry point: drawBoard(ctx, level, view, region, detail, opts)
//   detail 'full'  — the static TV board (surface, far props, sheet, card tiles, shelf);
//   detail 'thumb' — the level-select card picture;
//   detail 'pad'   — the world tiles and doors on the phone controller pad.
import { WORLDS, worldOfLevel } from './worlds.js';
import { COLORS, SHAPE, regionFor } from './theme.js';

// Which tile codes are solid. Every renderer below reads the same set, so a code can never be
// walkable on the TV and solid on the phone pad.
export const SOLID = new Set(['#', 'p', 'f', 'i', 'o', '=', 'g']);
export const isSolid = (ch) => SOLID.has(ch);

// The handful of fixed material colours the client still shares (ink pools, dust, hazard red).
export const MAT = {
  paper: COLORS.paper, paperShade: COLORS.paperShade, paperDeep: COLORS.paperShade,
  ink: COLORS.graphite, inkSoft: '#4A5268', inkPale: COLORS.paperMuted,
  red: COLORS.alert, redDeep: shade(COLORS.alert, -0.3), redPale: 'rgba(214,59,59,.35)',
  dust: COLORS.eraser, dustDeep: COLORS.eraserLo, steel: '#AEBBCD',
};

const TAU = Math.PI * 2;
const THICK = SHAPE.thickness;
const SHX = SHAPE.shadow.x;
const SHY = SHAPE.shadow.y;

const CHAPTERS = ['I', 'II', 'III', 'IV', 'V', 'VI'];
export function chapterOf(levelId) {
  const w = worldOfLevel(levelId, WORLDS);
  const i = w ? CHAPTERS.indexOf(w.chapter) : 0;
  return i < 0 ? 1 : i + 1;
}

/* ---------------------------------------------------------------- colour helpers */
function hex(c) {
  const v = (c || '#000000').replace('#', '');
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}
function toHex(r, g, b) {
  const f = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${f(r)}${f(g)}${f(b)}`;
}
// Mix towards black (amount < 0) or white (amount > 0). Flat colours only: no gradient maths.
function shade(colour, amount) {
  const [r, g, b] = hex(colour);
  const t = amount < 0 ? 0 : 255;
  const k = Math.abs(amount);
  return toHex(r + (t - r) * k, g + (t - g) * k, b + (t - b) * k);
}

/* ---------------------------------------------------------------- card primitives */
function path(c, draw) { c.beginPath(); draw(c); }
function fillPath(c, draw, colour) { path(c, draw); c.fillStyle = colour; c.fill(); }
function edgePath(c, draw, colour, dy) {
  c.save();
  c.translate(0, dy);
  fillPath(c, draw, colour);
  c.restore();
}
function contactShadow(c, draw, dx, dy) {
  c.save();
  c.translate(dx, dy);
  fillPath(c, draw, COLORS.shadow);
  c.restore();
}
// A cut card: contact shadow, darker edge underneath, flat face. No outline.
function card(c, draw, face, edge, t) {
  contactShadow(c, draw, t * SHX, t * SHY);
  edgePath(c, draw, edge, Math.max(2, t * THICK));
  fillPath(c, draw, face);
}
// Fine card grain: a few specks, deterministic per tile, never a gradient.
function grain(c, seedX, seedY, px, py, t, alpha) {
  let seed = (((seedX * 73856093) ^ (seedY * 19349663)) >>> 0) % 2147483647 || 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.save();
  c.beginPath();
  c.rect(px, py, t, t);
  c.clip();
  c.fillStyle = `rgba(28,36,64,${alpha})`;
  for (let k = 0; k < 4; k++) c.fillRect(px + rnd() * t, py + rnd() * t, Math.max(1, t * 0.02), Math.max(1, t * 0.02));
  c.restore();
}

const SOLID_AT = (G, x, y) => {
  const row = G[y];
  if (!row) return false;
  const v = row[x];
  return v != null && isSolid(v);
};

/* ---------------------------------------------------------------- the reel's blocks */
// Spec §2.3: solid tiles are one themed block per reel — mat slabs (I), cork blocks with pins (II),
// stage planks (III), stacked drawing boards (IV), matchboxes (V), film cans (VI). The group carries
// one ink outline; interior shared edges get none, so a stack reads as a single shape.
const INK = '#1B1410';

// Blocks are always a step darker than the reel's own sky, so play geometry reads instantly
// against the painted backdrop.
const BLOCK_STYLE = {
  1: { face: '#12463F', top: '#1F6155', lo: '#08211D', kind: 'slab' },
  2: { face: '#7A4A20', top: '#9E6631', lo: '#4A2A10', kind: 'cork' },
  3: { face: '#3E2650', top: '#543569', lo: '#241334', kind: 'plank' },
  4: { face: '#173E74', top: '#2A5DA8', lo: '#0C2549', kind: 'board' },
  5: { face: '#5E3018', top: '#7A4A2B', lo: '#3A1B0C', kind: 'match' },
  6: { face: '#3A2F28', top: '#524239', lo: '#160F0C', kind: 'can' },
};

// A deterministic 0..1 from a tile coordinate: the only "randomness" in tile art.
function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function blockDetail(c, style, x, y, px, py, t) {
  switch (style.kind) {
    case 'slab': {
      // Two engraved cuts on the mat slab.
      c.strokeStyle = 'rgba(255,255,255,.10)';
      c.lineWidth = Math.max(1, t * 0.012);
      c.beginPath();
      c.moveTo(px + t * 0.16, py + t * 0.3);
      c.lineTo(px + t * 0.84, py + t * 0.3);
      c.moveTo(px + t * 0.16, py + t * 0.66);
      c.lineTo(px + t * 0.62, py + t * 0.66);
      c.stroke();
      break;
    }
    case 'cork': {
      c.fillStyle = 'rgba(90,54,24,.22)';
      for (let i = 0; i < 7; i++) {
        const hx = tileHash(x, y, i);
        const hy = tileHash(x, y, i + 40);
        c.beginPath();
        c.arc(px + hx * t, py + hy * t, Math.max(1, t * 0.018), 0, TAU);
        c.fill();
      }
      // A pin pushed into the cork.
      const pxc = px + (0.3 + tileHash(x, y, 7) * 0.4) * t;
      const pyc = py + (0.3 + tileHash(x, y, 9) * 0.4) * t;
      c.fillStyle = '#C8432F';
      c.beginPath(); c.arc(pxc, pyc, Math.max(1.4, t * 0.036), 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.6)';
      c.beginPath(); c.arc(pxc - t * 0.012, pyc - t * 0.012, Math.max(0.8, t * 0.012), 0, TAU); c.fill();
      break;
    }
    case 'plank': {
      c.strokeStyle = 'rgba(27,20,16,.22)';
      c.lineWidth = Math.max(1, t * 0.014);
      c.beginPath();
      c.moveTo(px, py + t * 0.34);
      c.lineTo(px + t, py + t * 0.34);
      c.moveTo(px, py + t * 0.68);
      c.lineTo(px + t, py + t * 0.68);
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,.10)';
      c.fillRect(px, py + t * 0.34, t, Math.max(1, t * 0.012));
      break;
    }
    case 'board': {
      c.strokeStyle = 'rgba(255,255,255,.20)';
      c.lineWidth = Math.max(1, t * 0.01);
      c.strokeRect(px + t * 0.14, py + t * 0.18, t * 0.72, t * 0.64);
      c.beginPath();
      c.moveTo(px + t * 0.5, py + t * 0.18);
      c.lineTo(px + t * 0.5, py + t * 0.82);
      c.stroke();
      break;
    }
    case 'match': {
      // Strike strip along the top, one match head in the middle.
      c.fillStyle = 'rgba(27,20,16,.45)';
      c.fillRect(px, py + t * 0.06, t, Math.max(1.5, t * 0.07));
      const hx = px + (0.25 + tileHash(x, y, 3) * 0.5) * t;
      c.fillStyle = '#C8432F';
      c.beginPath(); c.arc(hx, py + t * 0.66, Math.max(1.6, t * 0.075), 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.22)';
      c.beginPath(); c.arc(hx - t * 0.02, py + t * 0.64, Math.max(0.8, t * 0.025), 0, TAU); c.fill();
      break;
    }
    default: {
      // Film can: a spool ring and its hole.
      c.strokeStyle = 'rgba(243,227,188,.20)';
      c.lineWidth = Math.max(1.4, t * 0.022);
      c.beginPath();
      c.arc(px + t / 2, py + t / 2, t * 0.27, 0, TAU);
      c.stroke();
      c.fillStyle = 'rgba(243,227,188,.12)';
      c.beginPath();
      c.arc(px + t / 2, py + t / 2, t * 0.09, 0, TAU);
      c.fill();
    }
  }
}

function paintWall(c, G, x, y, px, py, t, region, reel) {
  const style = BLOCK_STYLE[reel] || BLOCK_STYLE[1];
  const up = SOLID_AT(G, x, y - 1), down = SOLID_AT(G, x, y + 1);
  const left = SOLID_AT(G, x - 1, y), right = SOLID_AT(G, x + 1, y);
  const lw = Math.max(2, t * 0.035);
  if (!down) {
    c.save();
    c.fillStyle = 'rgba(27,20,16,.22)';
    c.fillRect(px + t * SHX, py + t + t * SHY, t, Math.max(3, t * 0.05));
    c.restore();
  }
  c.fillStyle = style.face;
  c.fillRect(px - 0.5, py - 0.5, t + 1, t + 1);
  c.save();
  c.beginPath();
  c.rect(px, py, t, t);
  c.clip();
  if (!up) {
    c.fillStyle = style.top;
    c.fillRect(px, py, t, Math.max(3, t * 0.11));
    c.fillStyle = 'rgba(255,255,255,.16)';
    c.fillRect(px, py + t * 0.11, t, Math.max(1.5, t * 0.03));
  }
  if (!right) {
    // One shadow shape on the right, flat.
    c.fillStyle = style.lo;
    c.fillRect(px + t * 0.84, py, t * 0.16, t);
  }
  blockDetail(c, style, x, y, px, py, t);
  c.restore();
  // The group's one ink outline: only the edges that face air.
  c.save();
  c.strokeStyle = INK;
  c.lineWidth = lw;
  c.lineCap = 'square';
  const inset = lw / 2;
  c.beginPath();
  if (!up) { c.moveTo(px, py + inset); c.lineTo(px + t, py + inset); }
  if (!down) { c.moveTo(px, py + t - inset); c.lineTo(px + t, py + t - inset); }
  if (!left) { c.moveTo(px + inset, py); c.lineTo(px + inset, py + t); }
  if (!right) { c.moveTo(px + t - inset, py); c.lineTo(px + t - inset, py + t); }
  c.stroke();
  c.restore();
}

// A taped paper sheet with a torn edge, and rub holes punched clean through to the reel behind it
// (§2.3). The holes are cut with destination-out, so the backdrop shows through the board layer.
function paintPaper(c, G, x, y, px, py, t, region, crumbling, reel) {
  const inset = Math.max(1.5, t * 0.03);
  const lw = Math.max(1.5, t * 0.025);
  const tear = !SOLID_AT(G, x + 1, y) || !SOLID_AT(G, x, y + 1);
  const jag = (k) => {
    const r = Math.max(1.5, t * 0.05);
    k.moveTo(px + inset + r, py + inset);
    k.lineTo(px + t - inset - r, py + inset);
    if (tear) {
      const steps = 4;
      for (let i = 0; i <= steps; i++) {
        const gy = py + inset + (i / steps) * (t - inset * 2);
        const gx = px + t - inset - (i === 0 || i === steps ? 0 : Math.max(1, t * 0.06) * (i % 2 ? 1 : 0.35));
        k.lineTo(gx - r, gy);
      }
    } else {
      k.lineTo(px + t - inset - r, py + t - inset - r);
      k.quadraticCurveTo(px + t - inset, py + t - inset - r, px + t - inset, py + t - inset - r);
      k.lineTo(px + t - inset, py + t - inset - r);
    }
    k.lineTo(px + inset + r, py + t - inset);
    k.quadraticCurveTo(px + inset, py + t - inset - r, px + inset + r, py + t - inset);
    k.lineTo(px + inset, py + inset + r);
    k.quadraticCurveTo(px + inset, py + inset, px + inset + r, py + inset);
    k.closePath();
  };
  fillPath(c, jag, COLORS.paper);
  c.save();
  path(c, jag);
  c.clip();
  // The pale band a rub leaves, then the holes themselves.
  c.fillStyle = 'rgba(241,140,165,.22)';
  c.fillRect(px, py + t * 0.72, t, t * 0.28);
  const holes = 2 + Math.floor(tileHash(x, y, 21) * 3);
  c.save();
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < holes; i++) {
    const hx = px + t * (0.18 + tileHash(x, y, 30 + i) * 0.64);
    const hy = py + t * (0.2 + tileHash(x, y, 60 + i) * 0.6);
    const hr = Math.max(1.2, t * (0.03 + tileHash(x, y, 90 + i) * 0.05));
    c.beginPath();
    c.arc(hx, hy, hr, 0, TAU);
    c.fill();
  }
  c.restore();
  if (crumbling) {
    const f = t * 0.3;
    fillPath(c, (k) => { k.moveTo(px + t - inset, py + inset + f); k.lineTo(px + t - inset - f, py + inset); k.lineTo(px + t - inset, py + inset); k.closePath(); }, shade(region.sheet, -0.3));
  }
  c.restore();
  // Ink outline of the sheet, then two tape strips holding it down.
  path(c, jag);
  c.lineWidth = lw;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.stroke();
  c.save();
  c.globalAlpha = 0.85;
  c.fillStyle = '#EFE0BE';
  c.translate(px + t * 0.22, py + t * 0.12);
  c.rotate(-0.35);
  c.fillRect(-t * 0.1, -t * 0.045, t * 0.2, t * 0.09);
  c.restore();
  c.save();
  c.globalAlpha = 0.85;
  c.fillStyle = '#EFE0BE';
  c.translate(px + t * 0.8, py + t * 0.12);
  c.rotate(0.28);
  c.fillRect(-t * 0.09, -t * 0.04, t * 0.18, t * 0.08);
  c.restore();
}

function paintInk(c, G, x, y, px, py, t) {
  const inset = Math.max(1, t * 0.02);
  const draw = (k) => k.roundRect(px + inset, py + inset, t - inset * 2, t - inset * 2, Math.max(4, t * 0.12));
  card(c, draw, INK, shade(INK, 0.18), t);
  c.save();
  path(c, draw);
  c.clip();
  c.fillStyle = 'rgba(255,255,255,.05)';
  c.fillRect(px, py, t, Math.max(3, t * 0.06));
  grain(c, x, y, px, py, t, 0.09);
  c.restore();
  // Dried lobes hang off a free bottom edge: ink behaves like a puddle, not a block.
  if (!SOLID_AT(G, x, y + 1)) {
    const rr = t * 0.07;
    fillPath(c, (k) => k.arc(px + t * 0.34, py + t - inset, rr, 0, Math.PI), INK);
    fillPath(c, (k) => k.arc(px + t * 0.62, py + t - inset, rr * 0.7, 0, Math.PI), INK);
  }
}

// A one-way shelf: a ruler laid across the page. You can stand on it or rise through it.
function paintShelf(c, px, py, t) {
  // A wooden ruler: yellow body, ink edge, and printed ticks that read at phone size.
  const draw = (k) => k.roundRect(px + t * 0.01, py + t * 0.03, t * 0.98, t * 0.28, Math.max(3, t * 0.05));
  card(c, draw, COLORS.pencil || '#FFC62E', shade(COLORS.pencilLo || '#D99A00', 0.12), t);
  c.fillStyle = 'rgba(37,48,74,.62)';
  const ticks = 8;
  for (let i = 0; i < ticks; i++) {
    const long = i % 4 === 0;
    c.fillRect(px + t * 0.06 + i * t * 0.115, py + t * 0.04, Math.max(1.5, t * 0.018), (long ? 0.16 : 0.1) * t);
  }
  c.fillStyle = 'rgba(37,48,74,.22)';
  c.fillRect(px + t * 0.02, py + t * 0.24, t * 0.96, Math.max(1, t * 0.02));
}

/* ---------------------------------------------------------------- thumbnails */
function paintThumb(c, L, W, H, region) {
  c.fillStyle = region.surface;
  c.fillRect(0, 0, W, H);
  const pad = Math.max(2, Math.min(W, H) * 0.03);
  c.fillStyle = region.sheet;
  c.beginPath();
  c.roundRect(pad, pad, W - pad * 2, H - pad * 2, Math.max(4, Math.min(W, H) * 0.06));
  c.fill();
  const tw = (W - pad * 2) / L.width, th = (H - pad * 2) / L.height;
  const face = region.shadow, paper = COLORS.paper, ink = COLORS.graphite;
  for (let y = 0; y < L.height; y++) {
    for (let x = 0; x < L.width; x++) {
      const code = L.tiles[y][x];
      const px = pad + x * tw, py = pad + y * th;
      if (code === '#' || code === 'i') {
        c.fillStyle = code === '#' ? face : ink;
        c.beginPath(); c.roundRect(px, py, tw + 0.5, th + 0.5, Math.max(1.5, tw * 0.16)); c.fill();
      } else if (code === 'p' || code === 'f') {
        c.fillStyle = paper;
        c.beginPath(); c.roundRect(px + 0.5, py + 0.5, tw - 1, th - 1, Math.max(1.5, tw * 0.14)); c.fill();
        c.fillStyle = COLORS.eraser;
        c.beginPath(); c.arc(px + tw / 2, py + th / 2, Math.max(1, tw * 0.12), 0, TAU); c.fill();
      } else if (code === '=' || code === 'o' || code === 'b') {
        c.fillStyle = COLORS.paperShade;
        c.beginPath(); c.roundRect(px + 0.5, py + th * 0.45, tw - 1, th * 0.5, 2); c.fill();
      } else if (code === 'g' || code === 't') {
        c.fillStyle = COLORS.paperMuted;
        c.beginPath(); c.roundRect(px + tw * 0.3, py + 0.5, tw * 0.4, th - 1, 2); c.fill();
      } else if (code === '^') {
        c.fillStyle = COLORS.paperMuted;
        c.beginPath(); c.moveTo(px + tw * 0.2, py + th); c.lineTo(px + tw * 0.5, py + th * 0.4); c.lineTo(px + tw * 0.8, py + th); c.closePath(); c.fill();
      } else if (code === 'u') {
        c.fillStyle = COLORS.wood;
        c.beginPath(); c.roundRect(px + 0.5, py + th * 0.1, tw - 1, th * 0.2, 2); c.fill();
      } else if (code === 'n' || code === 'm') {
        c.fillStyle = shade(COLORS.action, code === 'n' ? -0.1 : 0.1);
        c.beginPath(); c.arc(px + tw / 2, py + th / 2, Math.min(tw, th) * 0.3, 0, TAU); c.fill();
      }
    }
  }
  // Doors carry a role colour with an emblem, so colour is never the only signal.
  const door = (x, y, colour, pencil) => {
    if (x == null) return;
    const cx = pad + (x + 0.5) * tw, cy = pad + (y - 0.5) * th;
    c.fillStyle = colour;
    c.beginPath(); c.roundRect(cx - tw * 0.34, cy - th * 0.5, tw * 0.68, th * 1.1, Math.max(2, tw * 0.24)); c.fill();
    c.fillStyle = '#FFFFFF';
    if (pencil) {
      c.beginPath();
      c.moveTo(cx - tw * 0.13, cy - th * 0.06); c.lineTo(cx + tw * 0.13, cy - th * 0.06);
      c.lineTo(cx + tw * 0.13, cy + th * 0.12); c.lineTo(cx, cy + th * 0.3); c.lineTo(cx - tw * 0.13, cy + th * 0.12);
      c.closePath(); c.fill();
    } else {
      c.beginPath(); c.roundRect(cx - tw * 0.16, cy - th * 0.16, tw * 0.32, th * 0.4, 2); c.fill();
    }
  };
  door(L.pencilDoor[0], L.pencilDoor[1], COLORS.pencil, true);
  door(L.eraserDoor[0], L.eraserDoor[1], COLORS.eraser, false);
  const start = (x, y, colour) => {
    c.fillStyle = colour;
    c.beginPath(); c.ellipse(pad + (x + 0.5) * tw, pad + (y + 0.92) * th, tw * 0.34, th * 0.1, 0, 0, TAU); c.fill();
  };
  start(L.pencilStart[0], L.pencilStart[1], COLORS.pencil);
  start(L.eraserStart[0], L.eraserStart[1], COLORS.eraser);
}

/* ---------------------------------------------------------------- pad tiles */
function paintPadTiles(c, L, grid, scale, w, h, toPx, region) {
  const face = region.shadow;
  const paperEdge = shade(region.sheet, -0.14);
  for (let ty = 0; ty < L.height; ty++) {
    for (let tx = 0; tx < L.width; tx++) {
      const code = (grid[ty] || '')[tx];
      const p0 = toPx(tx, ty);
      if (p0.x < -scale || p0.y < -scale || p0.x > w + scale || p0.y > h + scale) continue;
      const px = p0.x, py = p0.y;
      const r = Math.max(3, scale * 0.14);
      if (code === '#' || code === 'i') {
        c.fillStyle = code === '#' ? shade(face, -0.22) : shade(COLORS.graphite, -0.3);
        c.beginPath(); c.roundRect(px + 1, py + scale * 0.06, scale - 2, scale - 2, r); c.fill();
        c.fillStyle = code === '#' ? face : COLORS.graphite;
        c.beginPath(); c.roundRect(px + 1, py + 1, scale - 2, scale - scale * 0.04, r); c.fill();
        c.fillStyle = code === '#' ? shade(face, 0.16) : 'rgba(255,255,255,.06)';
        c.beginPath(); c.roundRect(px + 1, py + 1, scale - 2, scale * 0.14, [r, r, 0, 0]); c.fill();
      } else if (code === 'p' || code === 'f') {
        c.fillStyle = paperEdge;
        c.beginPath(); c.roundRect(px + 2, py + 3, scale - 4, scale - 4, r); c.fill();
        c.fillStyle = COLORS.paper;
        c.beginPath(); c.roundRect(px + 2, py + 2, scale - 4, scale - 4, r); c.fill();
        c.fillStyle = COLORS.eraser;
        const step = Math.max(4, scale * 0.16);
        for (let gx = px + scale * 0.16; gx <= px + scale * 0.84; gx += step) {
          for (let gy = py + scale * 0.16; gy <= py + scale * 0.84; gy += step) {
            const edge = gx <= px + scale * 0.18 || gx >= px + scale * 0.82 || gy <= py + scale * 0.18 || gy >= py + scale * 0.82;
            if (!edge) continue;
            c.beginPath(); c.arc(gx, gy, Math.max(1, scale * 0.026), 0, TAU); c.fill();
          }
        }
      } else if (code === '=' || code === 'o' || code === 'b') {
        c.fillStyle = COLORS.paperShade;
        c.beginPath(); c.roundRect(px + 2, py + scale * 0.5, scale - 4, scale * 0.44, r); c.fill();
        c.fillStyle = COLORS.paperMuted;
        c.beginPath(); c.roundRect(px + scale * 0.2, py + scale * 0.58, scale * 0.6, scale * 0.1, 3); c.fill();
      } else if (code === 'g' || code === 't') {
        c.fillStyle = COLORS.paperMuted;
        c.beginPath(); c.roundRect(px + scale * 0.28, py + scale * 0.1, scale * 0.44, scale * 0.8, r); c.fill();
      } else if (code === 'u') {
        c.fillStyle = COLORS.wood;
        c.beginPath(); c.roundRect(px + 1, py + scale * 0.04, scale - 2, scale * 0.24, r); c.fill();
      } else if (code === '^') {
        c.fillStyle = COLORS.steel || '#AEBBCD';
        for (let k = 0; k < 2; k++) {
          const dir = k ? 1 : -1;
          c.beginPath();
          c.moveTo(px + scale * 0.5, py + scale * 0.78);
          c.lineTo(px + scale * 0.5 + dir * scale * 0.3, py + scale * 0.12);
          c.lineTo(px + scale * 0.5 + dir * scale * 0.36, py + scale * 0.3);
          c.lineTo(px + scale * 0.5 + dir * scale * 0.06, py + scale * 0.8);
          c.closePath(); c.fill();
        }
        c.fillStyle = COLORS.action;
        c.beginPath(); c.arc(px + scale * 0.5, py + scale * 0.82, scale * 0.09, 0, TAU); c.fill();
      } else if (code === 'n' || code === 'm') {
        c.fillStyle = shade(COLORS.action, code === 'n' ? -0.05 : 0.15);
        c.beginPath(); c.ellipse(px + scale * 0.5, py + scale * 0.5, scale * 0.3, scale * 0.34, 0, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,.55)';
        c.beginPath(); c.ellipse(px + scale * 0.5, py + scale * 0.5, scale * 0.12, scale * 0.15, 0, 0, TAU); c.fill();
      } else if (ty > 0 && isSolid((L.tiles[ty - 1] || '')[tx])) {
        c.fillStyle = 'rgba(28,36,64,.10)';
        c.fillRect(px, py, scale, scale * 0.16);
      }
    }
  }
  // Doors: a zip pouch with a white emblem, so the role colour is never alone.
  for (const [door, colour, pencil] of [[L.pencilDoor, COLORS.pencil, true], [L.eraserDoor, COLORS.eraser, false]]) {
    if (!door) continue;
    const d = toPx(door[0], door[1] - 1);
    const w0 = scale * 0.62, h0 = scale * 0.9;
    c.fillStyle = shade(colour, -0.22);
    c.beginPath(); c.roundRect(d.x + (scale - w0) / 2, d.y + scale * 0.1 + scale * 0.06, w0, h0, [scale * 0.28, scale * 0.28, scale * 0.12, scale * 0.12]); c.fill();
    c.fillStyle = colour;
    c.beginPath(); c.roundRect(d.x + (scale - w0) / 2, d.y + scale * 0.1, w0, h0, [scale * 0.28, scale * 0.28, scale * 0.12, scale * 0.12]); c.fill();
    c.fillStyle = '#FFFFFF';
    c.beginPath(); c.roundRect(d.x + scale * 0.14, d.y + scale * 0.32, scale * 0.72, scale * 0.06, 3); c.fill();
    if (pencil) {
      c.beginPath();
      const cx = d.x + scale * 0.5, cy = d.y + scale * 0.56;
      c.moveTo(cx - scale * 0.11, cy); c.lineTo(cx + scale * 0.11, cy);
      c.lineTo(cx + scale * 0.11, cy + scale * 0.16); c.lineTo(cx, cy + scale * 0.28); c.lineTo(cx - scale * 0.11, cy + scale * 0.16);
      c.closePath(); c.fill();
    } else {
      c.beginPath(); c.roundRect(d.x + scale * 0.34, d.y + scale * 0.56, scale * 0.32, scale * 0.3, 3); c.fill();
    }
  }
}

/* ---------------------------------------------------------------- cutting mat treatment */
// A layered cutting mat sits behind the sheet: a faint outer mat band, printed registration marks
// in the corners and a soft desk-lamp pool of warm light. Flat colour only, no gradients.
function paintDeskMat(c, ox, oy, t, W, H) {
  const left = ox, top = oy, bw = W * t, bh = H * t;
  c.save();
  // Keep the mat inside the board rect so the corner outside the blocks stays clear.
  c.beginPath();
  c.rect(left, top, bw, bh);
  c.clip();
  // Outer mat band, a step darker than the sheet.
  c.fillStyle = 'rgba(47,138,132,.08)';
  c.fillRect(left, top, bw, bh);
  c.strokeStyle = 'rgba(47,138,132,.32)';
  c.lineWidth = Math.max(1, t * 0.04);
  c.strokeRect(left + t * 0.02, top + t * 0.02, bw - t * 0.04, bh - t * 0.04);
  // Registration marks in the four corners.
  c.strokeStyle = 'rgba(42,27,18,.35)';
  c.lineWidth = Math.max(1.4, t * 0.05);
  const m = t * 0.3;
  for (const [mx, my, sx, sy] of [[left + m * 0.4, top + m * 0.4, 1, 1], [left + bw - m * 0.4, top + m * 0.4, -1, 1], [left + m * 0.4, top + bh - m * 0.4, 1, -1], [left + bw - m * 0.4, top + bh - m * 0.4, -1, -1]]) {
    c.beginPath();
    c.moveTo(mx - sx * m, my); c.lineTo(mx, my); c.lineTo(mx, my - sy * m);
    c.stroke();
  }
  // Desk-lamp pool: one flat warm wash on the left half.
  c.fillStyle = 'rgba(255,217,120,.10)';
  c.beginPath();
  c.ellipse(left + bw * 0.34, top + bh * 0.42, bw * 0.6, bh * 0.66, 0, 0, TAU);
  c.fill();
  c.restore();
}

/* ---------------------------------------------------------------- entry point */
export function drawBoard(ctx, level, view, region, detail = 'full', opts = {}) {
  const L = level;
  if (!L) return;
  const look = region || chapterFor(L.id);
  if (detail === 'full') {
    const { ox = 0, oy = 0, t = 1 } = opts;
    const G = (view && view.grid) || L.tiles.map((r) => r.split(''));
    const reel = chapterOf(L.id);
    paintDeskMat(ctx, ox, oy, t, L.width, L.height);
    // The board layer is transparent: the four parallax layers of the reel are painted behind it by
    // backdrop.js, and the rub holes in paper sheets are cut clean through to them (§2.3).
    for (let y = 0; y < L.height; y++) {
      for (let x = 0; x < L.width; x++) {
        const code = G[y][x];
        if (code == null) continue;
        const px = ox + x * t, py = oy + y * t;
        if (code === '#') paintWall(ctx, G, x, y, px, py, t, look, reel);
        else if (code === 'p') paintPaper(ctx, G, x, y, px, py, t, look, false, reel);
        else if (code === 'f') paintPaper(ctx, G, x, y, px, py, t, look, true, reel);
        else if (code === 'i') paintInk(ctx, G, x, y, px, py, t);
        else if (code === 'u') paintShelf(ctx, px, py, t);
        // Hazards, pads, gates and portals are drawn every frame by the client: they react.
      }
    }
    return;
  }
  if (detail === 'thumb') {
    const W = opts.width || (ctx.canvas ? ctx.canvas.width : 240);
    const H = opts.height || (ctx.canvas ? ctx.canvas.height : 140);
    paintThumb(ctx, L, W, H, look);
    return;
  }
  if (detail === 'pad') {
    const grid = (view && view.grid) || L.tiles;
    paintPadTiles(ctx, L, grid, opts.scale || 1, opts.w || 0, opts.h || 0, opts.toPx || ((x, y) => ({ x, y })), look);
  }
}

function chapterFor(levelId) {
  const id = chapterOf(levelId);
  const r = regionFor(id);
  return { surface: r.surface, sheet: r.sheet, shadow: r.shadow, light: r.light };
}
