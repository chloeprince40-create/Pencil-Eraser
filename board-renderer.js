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

/* ---------------------------------------------------------------- surface */
function paintSurface(c, W, H, region, printedGrid) {
  // A layered cutting mat: broad felt face, pressed border and quiet registration marks.
  c.fillStyle = shade(region.surface, -0.16);
  c.fillRect(0, 0, W, H);
  const inset = Math.max(12, Math.min(W, H) * 0.035);
  c.fillStyle = shade(region.surface, 0.08);
  c.beginPath();
  c.roundRect(inset, inset * 0.78, W - inset * 2, H - inset * 1.56, Math.max(18, inset * 0.55));
  c.fill();
  c.fillStyle = region.surface;
  c.beginPath();
  c.roundRect(inset + 5, inset * 0.78 + 5, W - inset * 2 - 10, H - inset * 1.56 - 10, Math.max(15, inset * 0.45));
  c.fill();
  // Subtle stitched edge and corner registration notches, like a real craft mat.
  c.save();
  c.globalAlpha = 0.2;
  c.strokeStyle = shade(region.surface, -0.48);
  c.lineWidth = 2;
  c.setLineDash([5, 9]);
  c.strokeRect(inset * 1.35, inset * 1.12, W - inset * 2.7, H - inset * 2.24);
  c.setLineDash([]);
  c.globalAlpha = 0.28;
  c.fillStyle = shade(region.surface, -0.5);
  for (const [x, y] of [[inset * 1.35, inset * 1.12], [W - inset * 1.35, inset * 1.12], [inset * 1.35, H - inset * 1.12], [W - inset * 1.35, H - inset * 1.12]]) {
    c.beginPath(); c.arc(x, y, 4, 0, TAU); c.fill();
  }
  c.restore();
  // A warm desk-lamp pool is deliberately broad and low contrast, built from flat translucent cards.
  c.save();
  c.globalAlpha = 0.055;
  c.fillStyle = '#FFF1C8';
  c.beginPath();
  c.ellipse(W * 0.72, H * 0.12, W * 0.34, H * 0.2, -0.18, 0, TAU);
  c.fill();
  c.restore();
  if (printedGrid) {
    c.strokeStyle = 'rgba(255,255,255,.12)';
    c.lineWidth = 1;
    for (let x = inset; x <= W - inset; x += 24) { c.beginPath(); c.moveTo(x + 0.5, inset); c.lineTo(x + 0.5, H - inset); c.stroke(); }
    for (let y = inset; y <= H - inset; y += 24) { c.beginPath(); c.moveTo(inset, y + 0.5); c.lineTo(W - inset, y + 0.5); c.stroke(); }
  }
}

/* ---------------------------------------------------------------- far props */
// Props belong to the region (theme.js REGIONS[].props). They sit behind the sheet, at low
// contrast, and never cast a contact shadow: they are scenery, not play space.
function propShape(c, name, x, y, s, colour, accent) {
  const p = (draw) => path(c, draw);
  switch (name) {
    case 'ruler':
    case 'sheet':
      fillPath(c, (k) => k.roundRect(x, y, s * 2.6, s * 0.62, s * 0.1), colour);
      c.fillStyle = accent;
      for (let i = 0; i < 12; i++) c.fillRect(x + s * 0.16 + i * s * 0.2, y, i % 3 ? s * 0.03 : s * 0.05, i % 2 ? s * 0.18 : s * 0.3);
      break;
    case 'glue':
    case 'twine':
      fillPath(c, (k) => k.roundRect(x, y, s * 1.7, s * 0.62, s * 0.16), colour);
      fillPath(c, (k) => k.roundRect(x, y + s * 0.36, s * 1.7, s * 0.14, s * 0.06), accent);
      fillPath(c, (k) => k.roundRect(x + s * 1.5, y + s * 0.12, s * 0.3, s * 0.4, s * 0.1), '#FFFFFF');
      break;
    case 'offcut':
    case 'corner':
    case 'flat':
      fillPath(c, (k) => { k.moveTo(x, y + s * 0.3); k.lineTo(x + s * 1.8, y); k.lineTo(x + s * 2.1, y + s * 0.7); k.lineTo(x + s * 0.3, y + s); k.closePath(); }, colour);
      fillPath(c, (k) => { k.moveTo(x, y + s * 0.3); k.lineTo(x + s * 1.8, y); k.lineTo(x + s * 1.9, y + s * 0.28); k.lineTo(x + s * 0.1, y + s * 0.58); k.closePath(); }, accent);
      break;
    case 'note':
    case 'envelope':
      fillPath(c, (k) => k.roundRect(x, y, s * 1.25, s * 1.25, s * 0.08), colour);
      fillPath(c, (k) => k.roundRect(x, y, s * 1.25, s * 1.25, s * 0.08), colour);
      c.fillStyle = accent;
      c.fillRect(x, y + s * 0.2, s * 1.25, s * 0.09);
      break;
    case 'pin':
    case 'button':
      fillPath(c, (k) => k.arc(x, y, s * 0.34, 0, TAU), COLORS.alert);
      fillPath(c, (k) => k.arc(x - s * 0.1, y - s * 0.1, s * 0.1, 0, TAU), '#FFFFFF');
      break;
    case 'curtain':
      for (let i = 0; i < 4; i++) fillPath(c, (k) => k.roundRect(x + i * s * 0.44, y, s * 0.34, s * 1.8, s * 0.16), i % 2 ? colour : accent);
      break;
    case 'clock':
    case 'bulb':
    case 'shade':
      fillPath(c, (k) => k.arc(x, y, s * 0.7, 0, TAU), colour);
      fillPath(c, (k) => k.arc(x, y, s * 0.3, 0, TAU), accent);
      break;
    case 'cuckoo':
      fillPath(c, (k) => k.roundRect(x, y, s * 1.1, s * 1.4, s * 0.12), colour);
      fillPath(c, (k) => k.rect(x + s * 0.4, y - s * 0.3, s * 0.3, s * 0.34), accent);
      break;
    default:
      fillPath(c, (k) => k.roundRect(x, y, s * 1.2, s * 1.2, s * 0.2), colour);
  }
  void p;
}
function paintFarProps(c, L, region, t, W, H, ox, oy) {
  const look = regionFor(chapterOf(L.id));
  const names = (look && look.props) || ['offcut'];
  // Deterministic placement around the sheet: the margins of a 16:9 board are thin, so props
  // tuck into the four corners and the two side gutters.
  const slots = [
    [0.03, 0.08], [0.86, 0.06], [0.04, 0.84], [0.87, 0.8], [0.02, 0.46], [0.9, 0.44],
  ];
  const s = Math.max(10, t * 0.5);
  c.save();
  c.globalAlpha = 0.4;
  names.forEach((name, i) => {
    const slot = slots[i % slots.length];
    const x = slot[0] * W + (i % 2 ? -t * 0.5 : 0);
    const y = slot[1] * H + (i % 3 ? t * 0.2 : 0);
    // Keep clear of the play sheet.
    if (x > ox - t * 2 && x < ox + L.width * t + t && y > oy - t * 2 && y < oy + L.height * t + t) return;
    propShape(c, name, x, y, s, shade(region.surface, 0.34), shade(region.surface, 0.62));
  });
  c.restore();
}

/* ---------------------------------------------------------------- the play sheet */
function paintSheet(c, L, region, ox, oy, t) {
  const pad = t * 0.2;
  const sx = ox - pad, sy = oy - pad;
  const sw = L.width * t + pad * 2, sh = L.height * t + pad * 2;
  const r = Math.max(8, t * 0.3);
  const draw = (k) => k.roundRect(sx, sy, sw, sh, r);
  contactShadow(c, draw, t * SHX * 2, t * SHY * 2);
  fillPath(c, draw, shade(region.sheet, -0.08));
  c.save();
  path(c, draw);
  c.clip();
  c.fillStyle = region.sheet;
  c.fillRect(sx, sy, sw, sh - Math.max(4, t * 0.06));
  // One folded corner, bottom-right: handled paper, not a sticker.
  const f = Math.min(sw, sh) * 0.14;
  fillPath(c, (k) => { k.moveTo(sx + sw, sy + sh - f); k.lineTo(sx + sw - f, sy + sh); k.lineTo(sx + sw, sy + sh); k.closePath(); }, shade(region.sheet, -0.16));
  fillPath(c, (k) => { k.moveTo(sx + sw, sy + sh - f); k.lineTo(sx + sw - f, sy + sh); k.lineTo(sx + sw - f * 0.85, sy + sh - f * 0.85); k.closePath(); }, shade(region.sheet, 0.5));
  c.restore();
}

/* ---------------------------------------------------------------- tiles */
function paintWall(c, G, x, y, px, py, t, region) {
  const up = SOLID_AT(G, x, y - 1), down = SOLID_AT(G, x, y + 1);
  const left = SOLID_AT(G, x - 1, y), right = SOLID_AT(G, x + 1, y);
  const r = Math.max(4, t * 0.1);
  const radii = [!up && !left ? r : 0, !up && !right ? r : 0, !down && !right ? r : 0, !down && !left ? r : 0];
  const draw = (k) => k.roundRect(px, py, t, t, radii);
  if (!down) {
    c.save();
    c.fillStyle = COLORS.shadow;
    c.beginPath();
    c.roundRect(px + t * SHX, py + t - Math.max(2, t * 0.04) + t * SHY, t, Math.max(4, t * 0.09), 4);
    c.fill();
    c.restore();
  }
  const face = region.shadow;
  const edge = shade(face, -0.22);
  const top = shade(face, 0.16);
  edgePath(c, draw, edge, Math.max(2, t * THICK));
  fillPath(c, draw, face);
  c.save();
  path(c, draw);
  c.clip();
  if (!up) {
    // The lit card edge of the stack.
    c.fillStyle = top;
    c.fillRect(px, py, t, Math.max(4, t * 0.1));
    c.fillStyle = 'rgba(255,255,255,.05)';
    c.fillRect(px, py + t * 0.1, t, Math.max(2, t * 0.04));
  }
  // Stacked card: fine vertical ridges read as cut layers, never as an outline.
  c.fillStyle = 'rgba(255,255,255,.045)';
  for (let gx = px + t * 0.08; gx < px + t; gx += Math.max(6, t * 0.13)) c.fillRect(gx, py + t * 0.1, Math.max(2, t * 0.035), t);
  grain(c, x, y, px, py, t, 0.05);
  c.restore();
}

function paintPaper(c, G, x, y, px, py, t, region, crumbling) {
  const inset = Math.max(2, t * 0.035);
  const draw = (k) => k.roundRect(px + inset, py + inset, t - inset * 2, t - inset * 2, Math.max(3, t * 0.07));
  card(c, draw, COLORS.paper, shade(region.sheet, -0.12), t);
  c.save();
  path(c, draw);
  c.clip();
  // Pink dots: the one signal that this paper can be rubbed away (spec §5.3).
  c.fillStyle = COLORS.eraser;
  const step = Math.max(5, t * 0.14);
  const inner = inset + Math.max(4, t * 0.09);
  const rr = Math.max(1.2, t * 0.023);
  for (let gx = px + inner; gx <= px + t - inner + 0.5; gx += step) {
    for (let gy = py + inner; gy <= py + t - inner + 0.5; gy += step) {
      const onEdge = gx <= px + inner + step * 0.5 || gx >= px + t - inner - step * 0.5
        || gy <= py + inner + step * 0.5 || gy >= py + t - inner - step * 0.5;
      if (!onEdge) continue;
      c.beginPath(); c.arc(gx, gy, rr, 0, TAU); c.fill();
    }
  }
  if (crumbling) {
    // A peel: the top-right corner has started to lift off.
    const f = t * 0.3;
    fillPath(c, (k) => { k.moveTo(px + t - inset, py + inset + f); k.lineTo(px + t - inset - f, py + inset); k.lineTo(px + t - inset, py + inset); k.closePath(); }, shade(region.sheet, -0.2));
    fillPath(c, (k) => { k.moveTo(px + t - inset, py + inset + f); k.lineTo(px + t - inset - f, py + inset); k.lineTo(px + t - inset - f * 0.8, py + inset + f * 0.8); k.closePath(); }, shade(region.sheet, 0.55));
  }
  c.restore();
}

function paintInk(c, G, x, y, px, py, t) {
  const inset = Math.max(1, t * 0.02);
  const draw = (k) => k.roundRect(px + inset, py + inset, t - inset * 2, t - inset * 2, Math.max(4, t * 0.12));
  card(c, draw, COLORS.graphite, shade(COLORS.graphite, -0.3), t);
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
    fillPath(c, (k) => k.arc(px + t * 0.34, py + t - inset, rr, 0, Math.PI), COLORS.graphite);
    fillPath(c, (k) => k.arc(px + t * 0.62, py + t - inset, rr * 0.7, 0, Math.PI), COLORS.graphite);
  }
}

// A one-way shelf: a ruler laid across the page. You can stand on it or rise through it.
function paintShelf(c, px, py, t) {
  const draw = (k) => k.roundRect(px + t * 0.01, py + t * 0.04, t * 0.98, t * 0.26, Math.max(3, t * 0.05));
  card(c, draw, COLORS.wood, shade(COLORS.wood, -0.24), t);
  c.fillStyle = 'rgba(37,48,74,.45)';
  for (let i = 0; i < 6; i++) c.fillRect(px + t * 0.08 + i * t * 0.15, py + t * 0.04, Math.max(1.5, t * 0.02), i % 2 ? t * 0.08 : t * 0.13);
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

/* ---------------------------------------------------------------- entry point */
export function drawBoard(ctx, level, view, region, detail = 'full', opts = {}) {
  const L = level;
  if (!L) return;
  const look = region || chapterFor(L.id);
  if (detail === 'full') {
    const { ox = 0, oy = 0, t = 1, W = ctx.canvas ? ctx.canvas.width : 0, H = ctx.canvas ? ctx.canvas.height : 0 } = opts;
    const G = (view && view.grid) || L.tiles.map((r) => r.split(''));
    const r = regionFor(chapterOf(L.id));
    paintSurface(ctx, W, H, look, !!(r && r.grid));
    paintFarProps(ctx, L, look, t, W, H, ox, oy);
    paintSheet(ctx, L, look, ox, oy, t);
    for (let y = 0; y < L.height; y++) {
      for (let x = 0; x < L.width; x++) {
        const code = G[y][x];
        if (code == null) continue;
        const px = ox + x * t, py = oy + y * t;
        if (code === '#') paintWall(ctx, G, x, y, px, py, t, look);
        else if (code === 'p') paintPaper(ctx, G, x, y, px, py, t, look, false);
        else if (code === 'f') paintPaper(ctx, G, x, y, px, py, t, look, true);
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
