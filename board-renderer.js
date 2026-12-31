// board-renderer.js — one board renderer for the TV, the phone pad and the level thumbnails.
// Phase 1 extraction (spec 1.2): the existing drawing moved here with no visual change. The one
// entry point is drawBoard(ctx, level, view, region, detail):
//   detail 'full'  — the static TV board (desk, sheet, page marks, props, blocks, spikes);
//   detail 'thumb' — the level-select card picture;
//   detail 'pad'   — the world tiles and doors on the phone controller pad.
import { deskProps } from './decor.js';
import { WORLDS, worldOfLevel, chapterLook } from './worlds.js';

const TAU = Math.PI * 2;

export const SOLID = new Set(['#', 'p', 'f', 'i', 'o', '=', 'g']);
export const isSolid = (ch) => SOLID.has(ch);

// The four materials of the manuscript (docs/THEME.md). Every symbol below draws from this palette,
// so nothing on the page can drift into toy colours.
export const MAT = {
  paper: '#FFFCF2', paperShade: '#F2E2C4', paperDeep: '#D9C49A',
  ink: '#2A2A30', inkSoft: '#5A5A66', inkPale: '#9A9AA6',
  red: '#C4362F', redDeep: '#8E1F1B', redPale: 'rgba(196,54,47,.35)',
  dust: '#F3D3DC', dustDeep: '#E9B9C7',
  steel: '#8D97A3',
};

// Which draft a level belongs to (I…VI). The page keeps the state of the chapter it is in.
const CHAPTERS = ['I', 'II', 'III', 'IV', 'V', 'VI'];
export function chapterOf(levelId) {
  const w = worldOfLevel(levelId, WORLDS);
  const i = w ? CHAPTERS.indexOf(w.chapter) : 0;
  return i < 0 ? 1 : i + 1;
}

function paintDeskProp(c, p) {
  const s = p.side;
  c.save();
  c.translate(p.x, p.y); c.rotate(p.rot);
  c.shadowColor = 'rgba(30,22,18,.28)'; c.shadowBlur = s * 0.1; c.shadowOffsetY = s * 0.05;
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (p.kind === 'caret') {
    c.strokeStyle = '#C4362F'; c.lineWidth = s * 0.08;
    c.beginPath(); c.moveTo(-0.28 * s, 0.12 * s); c.lineTo(0, -0.32 * s); c.lineTo(0.28 * s, 0.12 * s); c.stroke();
  } else if (p.kind === 'stet') {
    c.strokeStyle = '#2A2A30'; c.lineWidth = s * 0.055;
    c.beginPath(); c.moveTo(-0.32 * s, 0.08 * s); c.quadraticCurveTo(0, -0.22 * s, 0.32 * s, 0.08 * s); c.stroke();
    c.beginPath(); c.moveTo(-0.18 * s, 0.2 * s); c.lineTo(-0.08 * s, -0.02 * s);
    c.moveTo(0.04 * s, 0.2 * s); c.lineTo(0.14 * s, -0.02 * s); c.stroke();
  } else if (p.kind === 'folio') {
    c.fillStyle = '#F6E6C4'; c.beginPath(); c.roundRect(-0.36 * s, -0.42 * s, 0.72 * s, 0.84 * s, 0.04 * s); c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(42,42,48,.4)'; c.lineWidth = s * 0.035; c.stroke();
    c.strokeStyle = 'rgba(42,42,48,.28)'; c.lineWidth = s * 0.03;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-0.22 * s, (-0.22 + i * 0.14) * s); c.lineTo((0.2 - i * 0.04) * s, (-0.22 + i * 0.14) * s); c.stroke(); }
  } else if (p.kind === 'seal') {
    c.fillStyle = 'rgba(196,54,47,.82)';
    c.beginPath(); c.arc(0, 0, 0.28 * s, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(42,42,48,.45)'; c.lineWidth = s * 0.04; c.stroke();
    c.strokeStyle = '#FFF8E6'; c.lineWidth = s * 0.035;
    c.beginPath(); c.arc(0, 0, 0.16 * s, 0, TAU); c.stroke();
  } else if (p.kind === 'fold') {
    c.fillStyle = '#E9D2A6';
    c.beginPath(); c.moveTo(-0.3 * s, -0.28 * s); c.lineTo(0.34 * s, -0.1 * s); c.lineTo(0.18 * s, 0.32 * s); c.lineTo(-0.34 * s, 0.16 * s); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(42,42,48,.35)'; c.lineWidth = s * 0.04; c.stroke();
    c.beginPath(); c.moveTo(-0.3 * s, -0.28 * s); c.lineTo(0.06 * s, 0.04 * s); c.stroke();
  } else { // query — a proofreader's question mark in the margin
    c.strokeStyle = '#C4362F'; c.lineWidth = s * 0.07;
    c.beginPath(); c.arc(0, -0.12 * s, 0.16 * s, 0.9, TAU - 0.4); c.stroke();
    c.beginPath(); c.moveTo(0.14 * s, 0.02 * s); c.lineTo(0, 0.16 * s); c.stroke();
    c.fillStyle = '#C4362F'; c.beginPath(); c.arc(0, 0.28 * s, 0.04 * s, 0, TAU); c.fill();
  }
  c.restore();
}

// Marks left on the sheet before the level starts: margin notes, struck passages, pasted slips, and
// finally a page that is nearly blank. Deterministic per level, so a board always looks the same.
function paintPageState(c, ox, oy, L, t, ch) {
  let seed = ((L.id * 48271) % 2147483647) || 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pw = L.width * t, ph = L.height * t;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';

  if (ch === 1) {
    // First pass: light graphite construction marks, unfinished diagrams, almost no red.
    c.strokeStyle = 'rgba(42,42,48,.16)';
    c.lineWidth = Math.max(1, t * 0.014);
    for (let i = 0; i < 4; i++) {
      const nx = ox + t * (0.6 + rnd() * (L.width - 2));
      const ny = oy + t * (0.7 + rnd() * (L.height - 1.6));
      const w2 = t * (0.7 + rnd() * 1.1);
      c.beginPath();
      for (let j = 0; j <= 8; j++) {
        const u = j / 8;
        c.lineTo(nx + w2 * u, ny + Math.sin(u * 7 + i) * t * 0.03);
      }
      c.stroke();
    }
    c.setLineDash([t * 0.06, t * 0.08]);
    c.strokeRect(ox + t * (L.width - 2.4), oy + t * 0.5, t * 1.6, t * 1.1);
    c.setLineDash([]);
  }

  if (ch === 2) {
    // Marginalia: the editor's notes crowding the gutter, and numbers referring to insertions.
    c.strokeStyle = 'rgba(42,42,48,.38)';
    c.lineWidth = Math.max(1.2, t * 0.016);
    const notes = 7;
    for (let i = 0; i < notes; i++) {
      const nx = ox + t * (0.52 + rnd() * 0.22);
      const ny = oy + ph * (0.1 + 0.78 * ((i + 0.5) / notes)) + (rnd() - 0.5) * t * 0.25;
      const w2 = t * (0.55 + rnd() * 0.7);
      for (let k = 0; k < 3; k++) {
        const ly = ny + k * t * 0.12;
        c.beginPath();
        for (let j = 0; j <= 7; j++) {
          const u = j / 7;
          c.lineTo(nx + w2 * u, ly + Math.sin(u * 9 + k * 2.1 + i) * t * 0.022);
        }
        c.stroke();
      }
    }
    // Numbered insertions out in the right margin, each with a small arrow back into the text.
    c.fillStyle = 'rgba(42,42,48,.4)';
    c.font = `${Math.round(t * 0.22)}px "Courier Prime", monospace`;
    c.textAlign = 'center';
    c.strokeStyle = 'rgba(42,42,48,.34)';
    c.lineWidth = Math.max(1, t * 0.013);
    for (let i = 0; i < 3; i++) {
      const nx = ox + pw - t * (1.05 + rnd() * 0.25);
      const ny = oy + ph * (0.16 + 0.62 * (i / 3)) + rnd() * t * 0.3;
      c.fillText(String(1 + Math.floor(rnd() * 12)), nx, ny);
      c.beginPath();
      c.moveTo(nx - t * 0.1, ny - t * 0.06);
      c.quadraticCurveTo(nx - t * 0.3, ny - t * 0.12, nx - t * 0.5, ny - t * 0.24);
      c.stroke();
    }
  }

  if (ch >= 3) {
    // Struck passages: long correction-red slashes over whole lines of the page.
    const lines = ch >= 6 ? 14 : ch >= 5 ? 9 : ch >= 4 ? 6 : 4;
    for (let i = 0; i < lines; i++) {
      const ly = oy + t * (0.55 + rnd() * (L.height - 1.1));
      const x1 = ox + t * (0.15 + rnd() * 0.5), x2 = Math.min(ox + pw - t * 0.1, x1 + t * (1.2 + rnd() * 3.4));
      c.strokeStyle = `rgba(196,54,47,${(0.18 + rnd() * 0.28).toFixed(3)})`;
      c.lineWidth = Math.max(1.4, t * (0.02 + rnd() * 0.02));
      c.beginPath();
      c.moveTo(x1, ly);
      c.quadraticCurveTo((x1 + x2) / 2, ly + t * 0.03, x2, ly + t * 0.005);
      c.stroke();
    }
  }

  if (ch >= 4) {
    // The editor's hand: a ring around a phrase, a stet mark in the margin.
    for (let i = 0; i < 3; i++) {
      const cx = ox + t * (0.8 + rnd() * (L.width - 2));
      const cy = oy + t * (0.9 + rnd() * (L.height - 2));
      c.strokeStyle = 'rgba(142,31,27,.3)';
      c.lineWidth = Math.max(1.4, t * 0.022);
      c.beginPath(); c.ellipse(cx, cy, t * (0.35 + rnd() * 0.5), t * (0.16 + rnd() * 0.16), rnd() * 0.4 - 0.2, 0, TAU); c.stroke();
    }
  }

  if (ch >= 5) {
    // Rewrite: slips pasted over the old text, seams and torn lower edges showing.
    for (let i = 0; i < (ch >= 6 ? 2 : 3); i++) {
      const sx2 = ox + t * (0.3 + rnd() * (L.width - 3));
      const sy2 = oy + t * (0.8 + rnd() * (L.height - 2.6));
      const sw = t * (0.9 + rnd() * 1.3), sh = t * (0.7 + rnd() * 0.9);
      c.save();
      c.translate(sx2, sy2);
      c.rotate((rnd() - 0.5) * 0.06);
      c.shadowColor = 'rgba(58,42,63,.22)'; c.shadowBlur = t * 0.1; c.shadowOffsetY = t * 0.06;
      c.fillStyle = 'rgba(255,248,230,.92)';
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(sw, 0);
      c.lineTo(sw, sh * 0.82);
      for (let k = 0; k <= 6; k++) c.lineTo(sw - (sw / 6) * k, sh * (k % 2 ? 0.82 : 1));
      c.lineTo(0, sh);
      c.closePath(); c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = 'rgba(42,42,48,.18)'; c.lineWidth = Math.max(1, t * 0.012); c.stroke();
      c.restore();
    }
  }

  if (ch >= 6) {
    // Final proof: the page is going blank.
    c.fillStyle = 'rgba(255,252,242,.5)';
    c.fillRect(ox, oy, pw, ph);
  }
  c.restore();
}

function paintWall(c, G, x, y, px, py, t) {
  const H = G.length, W = G[0].length;
  const leftAir = x > 0 && !isSolid(G[y][x - 1]);
  const rightAir = x < W - 1 && !isSolid(G[y][x + 1]);
  const topAir = y > 0 && !isSolid(G[y - 1][x]);
  const botAir = y < H - 1 && !isSolid(G[y + 1][x]);
  const r = Math.max(4, t * 0.1);
  const tl = leftAir && topAir ? r : 0, tr = rightAir && topAir ? r : 0;
  const br = rightAir && botAir ? r : 0, bl = leftAir && botAir ? r : 0;
  const shape = () => { c.beginPath(); c.roundRect(px, py, t, t, [tl, tr, br, bl]); };
  const isPaper = G[y][x] === 'p';

  c.save();
  c.shadowColor = isPaper ? 'rgba(58,42,63,.24)' : 'rgba(20,20,26,.26)';
  c.shadowBlur = t * 0.08; c.shadowOffsetX = t * 0.02; c.shadowOffsetY = t * 0.04;
  c.fillStyle = isPaper ? '#F3E3C2' : '#1F1F26';
  shape(); c.fill();
  c.restore();

  const g = c.createLinearGradient(0, isPaper ? py : py - y * t, 0, isPaper ? py + t : py - y * t + H * t);
  if (isPaper) {
    g.addColorStop(0, '#FFFDF4'); g.addColorStop(1, '#F2E2C4');
  } else {
    g.addColorStop(0, '#3A3A45'); g.addColorStop(0.5, '#2A2A33'); g.addColorStop(1, '#1D1D24');
  }
  c.fillStyle = g; shape(); c.fill();

  c.save(); shape(); c.clip();
  if (isPaper) {
    // Ruled lines and a torn edge, so the card looks like it was removed from a notebook.
    c.strokeStyle = 'rgba(90,120,160,.22)'; c.lineWidth = Math.max(1, t * 0.014);
    for (let k = 1; k <= 2; k++) {
      const ly = py + t * (0.22 + k * 0.26);
      c.beginPath(); c.moveTo(px + t * 0.1, ly); c.lineTo(px + t * 0.9, ly); c.stroke();
    }
    if (rightAir || leftAir) {
      const ex = rightAir ? px + t : px;
      const dir = rightAir ? -1 : 1;
      c.fillStyle = 'rgba(217,196,154,.85)';
      c.beginPath();
      c.moveTo(ex, py);
      for (let k = 0; k <= 6; k++) c.lineTo(ex + dir * t * (0.03 + (k % 2) * 0.11), py + t * (k / 6));
      c.lineTo(ex, py + t); c.closePath(); c.fill();
    }
    // The red delete tick: this card is marked to come off the page.
    c.strokeStyle = 'rgba(196,54,47,.75)'; c.lineWidth = Math.max(1.5, t * 0.03); c.lineCap = 'round';
    c.beginPath(); c.moveTo(px + t * 0.68, py + t * 0.1); c.lineTo(px + t * 0.86, py + t * 0.3); c.stroke();
  } else {
    // Ink never fills evenly: a lighter wash near the top and a few darker pools.
    if (topAir) {
      // The top of a blot catches the light as paper fibre, not as a gloss.
      c.fillStyle = 'rgba(150,150,168,.10)'; c.fillRect(px, py, t, t * 0.12);
    }
    let seed = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 6; k++) {
      c.fillStyle = rnd() > 0.4 ? 'rgba(8,8,12,.20)' : 'rgba(140,140,158,.05)';
      const sx2 = px + rnd() * t, sy2 = py + rnd() * t, rr = t * (0.02 + rnd() * 0.05);
      c.beginPath(); c.ellipse(sx2, sy2, rr, rr * 0.6, rnd() * 3, 0, TAU); c.fill();
    }
  }
  c.restore();

  // Outline only where the mass meets air: a wall is one drawn shape, never a grid of tiles. The
  // line wobbles by a pixel or two and is drawn twice, a hair out of register, like a nib pass.
  if (!isPaper) {
    const sd = ((x * 733 + y * 97) % 12) * 0.5;
    if (topAir) inkEdge(c, px - 1, py, px + t + 1, py, t, sd, false);
    if (botAir) inkEdge(c, px - 1, py + t, px + t + 1, py + t, t, sd + 1, false);
    if (leftAir) inkEdge(c, px, py - 1, px, py + t + 1, t, sd + 2, false);
    if (rightAir) inkEdge(c, px + t, py - 1, px + t, py + t + 1, t, sd + 3, false);
  } else {
    c.strokeStyle = 'rgba(42,42,48,.45)'; c.lineWidth = Math.max(1, t * 0.016);
    c.beginPath(); c.roundRect(px + 0.5, py + 0.5, t - 1, t - 1, [tl, tr, br, bl]); c.stroke();
  }
}

// Where ink or graphite meets air, the mark has to end in a wet edge, not a cut. One helper for
// both tile types: a wobbly line, a soaked halo, and a drip or two where the ink ran.
function inkEdge(c, x1, y1, x2, y2, t, seed, wet) {
  const wob = t * 0.019;
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(96,96,108,.16)';
  c.lineWidth = Math.max(1.6, t * (wet ? 0.055 : 0.04));
  const path = (off) => {
    c.beginPath();
    for (let k = 0; k <= 6; k++) {
      const u = k / 6;
      const px2 = x1 + (x2 - x1) * u, py2 = y1 + (y2 - y1) * u;
      // Two waves that do not line up: a nib wandering, not a decorative scallop.
      const n = (Math.sin(u * 8.3 + seed) * 0.62 + Math.sin(u * 15.7 + seed * 1.7) * 0.38) * wob + off;
      if (y1 === y2) { if (k === 0) c.moveTo(px2, py2 + n); else c.lineTo(px2, py2 + n); }
      else { if (k === 0) c.moveTo(px2 + n, py2); else c.lineTo(px2 + n, py2); }
    }
  };
  path(0); c.stroke();
  c.strokeStyle = wet ? 'rgba(16,16,22,.92)' : 'rgba(20,20,26,.72)';
  c.lineWidth = Math.max(1.2, t * (wet ? 0.026 : 0.02));
  path(0); c.stroke();
  c.restore();
}

// A dried blot of ink, seen from above. Walls of one mass must read as one mass: no per-tile
// outline, no per-tile gradient restart — only the edges that touch air are drawn.
function paintInkTile(c, G, x, y, px, py, t) {
  const mass = (xx, yy) => {
    const row = G[yy];
    if (!row) return false;
    const v = row[xx];
    return v === '#' || v === 'i';
  };
  const airL = !mass(x - 1, y), airR = !mass(x + 1, y);
  const airT = !mass(x, y - 1), airB = !mass(x, y + 1);
  const oy = py - y * t, bh = G.length * t;
  c.save();
  if (airL || airR || airT || airB) {
    c.shadowColor = 'rgba(18,18,26,.26)';
    c.shadowBlur = t * 0.08; c.shadowOffsetX = t * 0.02; c.shadowOffsetY = t * 0.04;
  }
  const g = c.createLinearGradient(0, oy, 0, oy + bh);
  g.addColorStop(0, '#33333D');
  g.addColorStop(0.45, '#282830');
  g.addColorStop(1, '#1C1C23');
  c.fillStyle = g;
  c.fillRect(px - 0.6, py - 0.6, t + 1.2, t + 1.2);
  c.restore();

  // Grain: ink dries unevenly, so the fill carries fine speckle rather than a glossy highlight.
  let seed = (((x * 2654435761) ^ (y * 40503)) >>> 0) % 2147483647;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.save();
  c.beginPath(); c.rect(px, py, t, t); c.clip();
  for (let k = 0; k < 9; k++) {
    c.fillStyle = rnd() > 0.45 ? 'rgba(10,10,14,.22)' : 'rgba(140,140,158,.06)';
    const sx2 = px + rnd() * t, sy2 = py + rnd() * t, rr = t * (0.015 + rnd() * 0.05);
    c.beginPath(); c.ellipse(sx2, sy2, rr, rr * 0.7, rnd() * 3, 0, TAU); c.fill();
  }
  c.restore();

  const wet = y > G.length * 0.4;
  const sd = rnd() * 3;
  if (airT) inkEdge(c, px - 1, py, px + t + 1, py, t, sd, wet);
  if (airB) inkEdge(c, px - 1, py + t, px + t + 1, py + t, t, sd + 1, wet);
  if (airL) inkEdge(c, px, py - 1, px, py + t + 1, t, sd + 2, wet);
  if (airR) inkEdge(c, px + t, py - 1, px + t, py + t + 1, t, sd + 3, wet);

  // Drips: where the blot ran down the page, two half-lobes hang off the lower edge.
  if (airB) {
    for (let k = 0; k < 2; k++) {
      const dx = px + t * (0.28 + 0.42 * rnd());
      const rr = t * (0.035 + rnd() * 0.03);
      c.beginPath();
      c.ellipse(dx, py + t, rr, rr * 1.5, 0, 0, Math.PI);
      c.fillStyle = 'rgba(30,30,38,.92)';
      c.fill();
    }
  }
}

// One-way ledge: a thin wooden plank that you can stand on or rise through.
// One-way ledge: a wooden ruler laid flat. You can stand on it or rise through it from below.
function paintLedge1(c, px, py, t) {
  // A fold in the page: lit on the near side, shadowed under the crease. You can stand on it or rise
  // through it from below, which is what a fold in paper actually does.
  const r = Math.max(2, t * 0.04);
  c.save();
  c.fillStyle = MAT.paper;
  c.beginPath(); c.roundRect(px + t * 0.02, py + t * 0.02, t * 0.96, t * 0.2, r); c.fill();
  c.fillStyle = 'rgba(217,196,154,.55)';
  c.beginPath(); c.roundRect(px + t * 0.02, py + t * 0.16, t * 0.96, t * 0.07, [0, 0, r, r]); c.fill();
  c.strokeStyle = 'rgba(42,42,48,.4)'; c.lineWidth = Math.max(1, t * 0.012);
  c.beginPath(); c.moveTo(px + t * 0.04, py + t * 0.2); c.lineTo(px + t * 0.96, py + t * 0.2); c.stroke();
  c.restore();
}

function paintBoardBase(c, L, V, look, ox, oy, t, W, H) {
  const G = V.grid;

  // Blotter, not a varnished table: muted so the page stays the brightest thing on screen.
  let g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#4A3C34'); g.addColorStop(0.5, '#3E322C'); g.addColorStop(1, '#322822');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.lineWidth = Math.max(1, H / 520);
  for (let i = 0; i < 70; i++) {
    const y = rnd() * H, x0 = rnd() * W, len = (80 + rnd() * 260) * (W / 1280);
    c.strokeStyle = rnd() < 0.5 ? 'rgba(20,14,10,.18)' : 'rgba(90,70,50,.08)';
    c.beginPath(); c.moveTo(x0, y);
    c.bezierCurveTo(x0 + len * 0.3, y + rnd() * 5 - 2.5, x0 + len * 0.6, y + rnd() * 5 - 2.5, x0 + len, y + rnd() * 3 - 1.5);
    c.stroke();
  }
  // A darker leather pad under the sheet, so the page reads as the focal plane.
  {
    const padX = ox - t * 0.55, padY = oy - t * 0.4, padW = L.width * t + t * 1.1, padH = L.height * t + t * 0.9;
    c.fillStyle = 'rgba(24,18,16,.45)';
    c.beginPath(); c.roundRect(padX, padY, padW, padH, t * 0.18); c.fill();
  }

  // Paper sheet with a soft drop shadow.
  const sx = ox - t * 0.16, sy = oy - t * 0.16, sw = L.width * t + t * 0.32, sh = L.height * t + t * 0.32, R = t * 0.24;
  c.save();
  c.shadowColor = 'rgba(40,19,5,.5)'; c.shadowBlur = t * 0.34; c.shadowOffsetX = t * 0.08; c.shadowOffsetY = t * 0.18;
  c.fillStyle = '#FFF8E8'; c.beginPath(); c.roundRect(sx, sy, sw, sh, R); c.fill();
  c.restore();
  g = c.createLinearGradient(sx, sy, sx + sw, sy + sh);
  g.addColorStop(0, look.paper); g.addColorStop(0.55, '#FFF6E3'); g.addColorStop(1, look.shade);
  c.fillStyle = g; c.beginPath(); c.roundRect(sx, sy, sw, sh, R); c.fill();
  // Ruled manuscript paper: faint writing rules, a red margin, and a folded corner. The page is the
  // world (docs/THEME.md), so it carries the same marks the level is about.
  c.save();
  c.beginPath(); c.roundRect(sx, sy, sw, sh, R); c.clip();
  c.strokeStyle = 'rgba(90,120,160,.20)';
  c.lineWidth = Math.max(1, t * 0.012);
  for (let y = oy + t * 0.9; y < oy + L.height * t; y += t * 0.5) {
    c.beginPath(); c.moveTo(ox, y); c.lineTo(ox + L.width * t, y); c.stroke();
  }
  c.strokeStyle = 'rgba(196,54,47,.30)';
  c.lineWidth = Math.max(1.5, t * 0.02);
  c.beginPath(); c.moveTo(ox + t * 0.42, oy); c.lineTo(ox + t * 0.42, oy + L.height * t); c.stroke();
  // The state of the draft. Chapter I is a clean pass; by VI almost everything is struck out.
  paintPageState(c, ox, oy, L, t, chapterOf(L.id));
  c.restore();
  // Folded corner: a page that has been handled.
  {
    const fx = ox + L.width * t, fy = oy, fr = t * 0.34;
    c.save();
    c.fillStyle = 'rgba(217,196,154,.85)';
    c.beginPath(); c.moveTo(fx - fr, fy); c.lineTo(fx, fy + fr); c.lineTo(fx, fy); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,252,242,.9)';
    c.beginPath(); c.moveTo(fx - fr, fy); c.lineTo(fx, fy + fr); c.lineTo(fx - fr * 0.15, fy + fr * 0.15); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(42,42,48,.28)'; c.lineWidth = Math.max(1, t * 0.012);
    c.beginPath(); c.moveTo(fx - fr, fy); c.lineTo(fx, fy + fr); c.stroke();
    c.restore();
  }

  // Desk props around the sheet: decoration only, kept outside the grid (decor.js).
  for (const p of deskProps(L.id, L, t, ox, oy, W, H)) paintDeskProp(c, p);

  // Static blocks, paper cards, spikes.
  for (let y = 0; y < L.height; y++) {
    for (let x = 0; x < L.width; x++) {
      const code = G[y][x];
      const px = ox + x * t, py = oy + y * t;
      if (code === '#' || code === 'p') paintWall(c, G, x, y, px, py, t);
      else if (code === 'i') paintInkTile(c, G, x, y, px, py, t);
      else if (code === 'u') paintLedge1(c, px, py, t);
      // Hazards, pads and doors are drawn every frame instead: they breathe, react and settle.
    }
  }

  // Gentle vignette over everything.
  const vig = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(40,18,6,0)'); vig.addColorStop(1, 'rgba(40,18,6,.35)');
  c.fillStyle = vig; c.fillRect(0, 0, W, H);
  // Warm lamp light from the top-left.
  const lamp = c.createRadialGradient(W * 0.1, H * 0.02, t * 0.5, W * 0.1, H * 0.02, W * 0.7);
  lamp.addColorStop(0, 'rgba(255,240,200,.35)'); lamp.addColorStop(1, 'rgba(255,220,160,0)');
  c.fillStyle = lamp; c.fillRect(0, 0, W, H);
}

/* Miniature picture of a level for the level-select cards. */
function paintThumb(c, L, W, H) {
  const tw = W / L.width, th = H / L.height;
  c.fillStyle = '#FFFBF0'; c.fillRect(0, 0, W, H);
  for (let y = 0; y < L.height; y++) {
    for (let x = 0; x < L.width; x++) {
      const code = L.tiles[y][x], px = x * tw, py = y * th;
      if (code === '#' || code === 'p') { c.fillStyle = '#3A9196'; c.fillRect(px + 0.5, py + 0.5, tw - 1, th - 1); }
      else if (code === '=' || code === 'o') { c.fillStyle = '#FFC24B'; c.fillRect(px + 0.5, py + th * 0.55, tw - 1, th * 0.45); }
      else if (code === 'g') { c.fillStyle = '#B9A58A'; c.fillRect(px + tw * 0.3, py + 0.5, tw * 0.4, th - 1); }
      else if (code === 'f') { c.fillStyle = '#E9C98F'; c.fillRect(px + 0.5, py + 0.5, tw - 1, th - 1); }
      else if (code === '^') { c.fillStyle = '#FF8F7A'; c.beginPath(); c.moveTo(px + tw * 0.15, py + th); c.lineTo(px + tw * 0.5, py + th * 0.35); c.lineTo(px + tw * 0.85, py + th); c.fill(); }
      else if (code === 'i') { c.fillStyle = '#F3E6C6'; c.fillRect(px + 0.5, py + 0.5, tw - 1, th - 1); }
      else if (code === 'b') { c.fillStyle = '#D9644C'; c.fillRect(px + 0.5, py + th * 0.5, tw - 1, th * 0.5); }
      else if (code === 'u') { c.fillStyle = '#C9A36B'; c.fillRect(px + 0.5, py + th * 0.05, tw - 1, th * 0.2); }
      else if (code === 'n' || code === 'm') { c.fillStyle = code === 'n' ? '#9B7BFF' : '#5EE2D0'; c.beginPath(); c.ellipse(px + tw * 0.5, py + th * 0.5, tw * 0.3, th * 0.35, 0, 0, TAU); c.fill(); }
      else if (code === 't') { c.fillStyle = '#5C4B7A'; c.fillRect(px + tw * 0.3, py + th * 0.12, tw * 0.4, th * 0.76); }
    }
  }
  const dot = (x, y, col) => { c.fillStyle = col; c.beginPath(); c.arc((x + 0.5) * tw, (y + 0.5) * th, Math.min(tw, th) * 0.3, 0, TAU); c.fill(); };
  dot(L.pencilDoor[0], L.pencilDoor[1] - 1, '#E8921F');
  dot(L.eraserDoor[0], L.eraserDoor[1] - 1, '#E0588A');
  dot(L.pencilStart[0], L.pencilStart[1], '#FFE7A8');
  dot(L.eraserStart[0], L.eraserStart[1], '#FFD9E6');
}

function paintPadTiles(c, L, grid, scale, w, h, toPx) {
    for (let ty = 0; ty < L.height; ty++) {
      for (let tx = 0; tx < L.width; tx++) {
        const code = (grid[ty] || '')[tx];
        const p0 = toPx(tx, ty);
        if (p0.x < -scale || p0.y < -scale || p0.x > w + scale || p0.y > h + scale) continue;
        const px = p0.x, py = p0.y, r = Math.max(3, scale * 0.14);
        if (code === '#' || code === 'p') {
          c.fillStyle = '#2F7F86';
          c.beginPath(); c.roundRect(px + 1, py + 1, scale - 2, scale - 2, r); c.fill();
          c.fillStyle = 'rgba(142,217,205,.9)'; c.beginPath(); c.roundRect(px + 1, py + 1, scale - 2, scale * 0.2, [r, r, 0, 0]); c.fill();
        } else if (code === '=' || code === 'o') {
          c.fillStyle = '#E8921F'; c.beginPath(); c.roundRect(px + 1, py + 1, scale - 2, scale - 2, r); c.fill();
          c.fillStyle = '#FFC24B'; c.beginPath(); c.roundRect(px + 1, py + 1, scale - 2, scale * 0.8, [r, r, 0, 0]); c.fill();
          c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(px + scale * 0.15, py + scale * 0.1, scale * 0.7, scale * 0.06);
        } else if (code === 'f') {
          c.fillStyle = '#E9CC98'; c.beginPath(); c.roundRect(px + 3, py + 3, scale - 6, scale - 6, r); c.fill();
          c.setLineDash([4, 4]); c.strokeStyle = '#8A6A3C'; c.lineWidth = 1.5; c.strokeRect(px + 6, py + 6, scale - 12, scale - 12); c.setLineDash([]);
        } else if (code === 'g') {
          c.fillStyle = '#D6A55E'; c.beginPath(); c.roundRect(px + scale * 0.3, py + 2, scale * 0.4, scale - 2, scale * 0.2); c.fill();
          c.fillStyle = '#3A2A3F'; c.fillRect(px + scale * 0.36, py + scale * 0.3, scale * 0.28, scale * 0.66);
        } else if (code === 'b') {
          c.fillStyle = '#D9644C'; c.beginPath(); c.roundRect(px + 1, py + scale * 0.5, scale - 2, scale * 0.5 - 1, r); c.fill();
          c.strokeStyle = '#7A2F22'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px + scale * 0.25, py + scale * 0.42); c.lineTo(px + scale * 0.75, py + scale * 0.42); c.stroke();
        } else if (code === 'u') {
          c.fillStyle = '#C9A36B'; c.fillRect(px + 1, py + scale * 0.05, scale - 2, scale * 0.22);
        } else if (code === 'n' || code === 'm') {
          c.fillStyle = code === 'n' ? '#2A2140' : '#16352F'; c.beginPath(); c.ellipse(px + scale * 0.5, py + scale * 0.5, scale * 0.36, scale * 0.44, 0, 0, TAU); c.fill();
          c.strokeStyle = code === 'n' ? '#9B7BFF' : '#5EE2D0'; c.lineWidth = 2; c.beginPath(); c.ellipse(px + scale * 0.5, py + scale * 0.5, scale * 0.22, scale * 0.26, 0, 0, TAU); c.stroke();
        } else if (code === 't') {
          c.fillStyle = '#5C4B7A'; c.beginPath(); c.roundRect(px + scale * 0.1, py + scale * 0.12, scale * 0.8, scale * 0.76, r); c.fill();
        } else if (code === 'i') {
          c.fillStyle = '#FFF7E3'; c.beginPath(); c.roundRect(px + 3, py + 3, scale - 6, scale - 6, r); c.fill();
        } else if (code === '^') {
          c.fillStyle = '#FF8F7A';
          for (let k = 0; k < 3; k++) { const ccx = px + (k + 0.5) * scale / 3; c.beginPath(); c.moveTo(ccx - scale * 0.12, py + scale); c.lineTo(ccx, py + scale * 0.45); c.lineTo(ccx + scale * 0.12, py + scale); c.closePath(); c.fill(); }
        } else if (ty > 0 && isSolid((L.tiles[ty - 1] || '')[tx])) {
          const sh = c.createLinearGradient(px, py, px, py + scale * 0.2);
          sh.addColorStop(0, 'rgba(40,20,6,0.16)'); sh.addColorStop(1, 'rgba(40,20,6,0)');
          c.fillStyle = sh; c.fillRect(px, py, scale, scale * 0.2);
        }
      }
    }
    // Doors.
    for (const [door, col] of [[L.pencilDoor, '#E8921F'], [L.eraserDoor, '#E0588A']]) {
      if (!door) continue;
      const d = toPx(door[0], door[1] - 1);
      c.fillStyle = col; c.beginPath(); c.roundRect(d.x + scale * 0.2, d.y + scale * 0.15, scale * 0.6, scale * 0.85, [scale * 0.3, scale * 0.3, 4, 4]); c.fill();
      c.strokeStyle = '#3A2A3F'; c.lineWidth = 2; c.stroke();
    }
}

// One board renderer for TV, pad and thumbnails (spec §12.2). 'region' is the chapter look
// (chapterLook(chapterOf(level.id))). It is accepted now and drives the surface in Phase 2.
export function drawBoard(ctx, level, view, region, detail = 'full', opts = {}) {
  const L = level;
  if (!L) return;
  if (detail === 'full') {
    const { ox = 0, oy = 0, t = 1, W = ctx.canvas ? ctx.canvas.width : 0, H = ctx.canvas ? ctx.canvas.height : 0 } = opts;
    paintBoardBase(ctx, L, view || { grid: L.tiles.map((r) => r.split('')) }, region || chapterLook(chapterOf(L.id)), ox, oy, t, W, H);
    return;
  }
  if (detail === 'thumb') {
    const W = opts.width || (ctx.canvas ? ctx.canvas.width : 240);
    const H = opts.height || (ctx.canvas ? ctx.canvas.height : 140);
    paintThumb(ctx, L, W, H);
    return;
  }
  if (detail === 'pad') {
    const grid = (view && view.grid) || L.tiles;
    paintPadTiles(ctx, L, grid, opts.scale || 1, opts.w || 0, opts.h || 0, opts.toPx || ((x, y) => ({ x, y })));
  }
}
