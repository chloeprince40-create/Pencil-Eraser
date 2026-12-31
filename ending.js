// ending.js — the last beat of the picture (§8).
//
// After the Blot's third hit the film runs out of stage: the frame goes blank, Tilly draws a door on
// it, Mo rubs away the last drop of Blot, both walk into the frame, the iris closes, and the card
// reads THE END — until Mo rubs out "End" and Tilly writes "Beginning".
//
// Like the clock in showpiece.js this is a timeline, not a cutscene: `endingAt(t)` is a pure function
// of the ending's own clock, so the beats can be asserted in node and the drawing reads the same
// function the tests do.
import { FONTS } from './theme.js';

export const ENDING = Object.freeze({
  blank: 1.2,     // the stage bleaches out to blank paper
  door: 1.6,      // Tilly draws the outline of a door
  rub: 1.4,       // Mo rubs away the last drop of Blot
  walk: 1.8,      // both walk into the frame, and the door opens for them
  iris: 1.0,      // the iris closes
  title: 1.8,     // THE END
  rewrite: 2.4,   // Mo rubs out "End", Tilly writes "Beginning"
});

// Where each beat starts and ends, worked out once.
export const ENDING_BEATS = (() => {
  const order = ['blank', 'door', 'rub', 'walk', 'iris', 'title', 'rewrite'];
  const beats = {};
  let at = 0;
  for (const key of order) {
    beats[key] = Object.freeze({ start: at, end: at + ENDING[key], length: ENDING[key] });
    at += ENDING[key];
  }
  return Object.freeze(beats);
})();

export const ENDING_TOTAL = Object.keys(ENDING_BEATS).reduce((n, k) => Math.max(n, ENDING_BEATS[k].end), 0);

// The ending's phase at a moment. Progress is 0..1 inside each beat; the last beat holds at 1.
export function endingAt(t) {
  const time = Math.max(0, Number(t) || 0);
  const order = ['blank', 'door', 'rub', 'walk', 'iris', 'title', 'rewrite'];
  let phase = order[order.length - 1];   // past the end the last beat is the one holding
  let p = 1;
  for (const key of order) {
    const b = ENDING_BEATS[key];
    if (time < b.end) { phase = key; p = Math.min(1, Math.max(0, (time - b.start) / b.length)); break; }
  }
  const done = time >= ENDING_TOTAL;
  return {
    phase,
    p: done ? 1 : p,
    done,
    // Handy derived values, so neither the painter nor a test has to re-derive them.
    blank: clamp01((time - ENDING_BEATS.blank.start) / ENDING.blank),
    door: clamp01((time - ENDING_BEATS.door.start) / ENDING.door),
    rub: clamp01((time - ENDING_BEATS.rub.start) / ENDING.rub),
    walk: clamp01((time - ENDING_BEATS.walk.start) / ENDING.walk),
    iris: clamp01((time - ENDING_BEATS.iris.start) / ENDING.iris),
    title: clamp01((time - ENDING_BEATS.title.start) / ENDING.title),
    // "End" is rubbed away in the first half of the last beat, "Beginning" is written in the second.
    endRubbed: clamp01((time - ENDING_BEATS.rewrite.start) / (ENDING.rewrite * 0.45)),
    beginning: clamp01((time - ENDING_BEATS.rewrite.start - ENDING.rewrite * 0.4) / (ENDING.rewrite * 0.6)),
  };
}

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function easeOut(p) { return 1 - Math.pow(1 - p, 3); }

// The door Tilly draws: a rectangle with a knob, written on the blank frame.
export function doorOutline(cx, cy, w, h, p) {
  const q = easeOut(clamp01(p));
  const left = cx - w / 2, top = cy - h / 2;
  // Two sides and the head of the door first, then the strike side and the knob.
  const segs = [
    [left, cy + h / 2, left, top],
    [left, top, cx + w / 2, top],
    [cx + w / 2, top, cx + w / 2, cy + h / 2],
  ];
  const total = segs.reduce((n, s) => n + Math.hypot(s[2] - s[0], s[3] - s[1]), 0);
  let left2 = q * total * 1.08;
  const out = [];
  for (const [x0, y0, x1, y1] of segs) {
    if (left2 <= 0) break;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const f = Math.min(1, left2 / len);
    out.push([x0, y0, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]);
    left2 -= len;
  }
  return { segs: out, knob: clamp01((q - 0.86) / 0.14) };
}

// Draws the whole ending over whatever is on the canvas. Screen space, in CSS pixels.
export function drawEnding(ctx, t, w, h, opts = {}) {
  const s = endingAt(t);
  const ink = opts.ink || '#1B1410';
  const paper = opts.paper || '#F6EBD2';
  const accent = opts.accent || '#5E3A63';
  const display = FONTS.display;
  const body = FONTS.body;
  ctx.save();

  // 1. The stage bleaches out to blank paper. Everything else happens on that blank.
  ctx.fillStyle = paper;
  ctx.globalAlpha = Math.min(1, s.blank * 1.15);
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  if (s.blank < 1) { ctx.restore(); return { ...s, drawn: 'blank' }; }

  const cx = w / 2, cy = h * 0.52;

  // 2. Tilly draws the door.
  if (s.door > 0 && s.walk < 0.65) {
    const dw = Math.min(w * 0.17, h * 0.42), dh = Math.min(h * 0.5, w * 0.2);
    const door = doorOutline(cx, cy + dh * 0.06, dw, dh, s.door);
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(3, h * 0.007);
    ctx.lineCap = 'round';
    for (const [x0, y0, x1, y1] of door.segs) {
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    if (door.knob > 0) {
      ctx.globalAlpha = door.knob;
      ctx.beginPath();
      ctx.arc(cx + dw * 0.32, cy + dh * 0.18, Math.max(3, h * 0.011), 0, Math.PI * 2);
      ctx.fillStyle = ink; ctx.fill();
      ctx.globalAlpha = 1;
    }
    // The pencil itself, still drawing, at the live end of the line.
    if (s.door > 0 && s.door < 0.92 && door.segs.length) {
      const last = door.segs[door.segs.length - 1];
      const px = last[2], py = last[3];
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.7);
      ctx.fillStyle = '#E9B84A';
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, h * 0.004);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(-h * 0.14, -h * 0.012); ctx.lineTo(-h * 0.14, h * 0.012);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  // 3. Mo rubs away the last drop of Blot: it shrinks under the rub and leaves a clean patch.
  if (s.rub > 0 && s.rub < 1 && s.walk < 0.4) {
    const r0 = h * 0.075;
    const r = r0 * (1 - easeOut(s.rub));
    const dx = cx - Math.min(w * 0.3, h * 0.5);
    if (r > 0.5) {
      ctx.beginPath();
      ctx.ellipse(dx, cy + h * 0.16, r * 1.1, r, 0, 0, Math.PI * 2);
      ctx.fillStyle = ink; ctx.fill();
      ctx.beginPath();
      ctx.arc(dx - r * 0.3, cy + h * 0.12, Math.max(1.5, r * 0.22), 0, Math.PI * 2);
      ctx.fillStyle = paper; ctx.fill();
    }
    // The eraser, working across it.
    const ex = dx + Math.cos(s.rub * 9) * h * 0.05;
    const ey = cy + h * 0.16 + Math.sin(s.rub * 11) * h * 0.03;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#F18CA5';
    ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, h * 0.004);
    const bw = h * 0.1, bh = h * 0.06;
    ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, bh * 0.3); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Rubber crumbs.
    ctx.fillStyle = ink;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.9 + s.rub * 5;
      ctx.globalAlpha = 0.5 * (1 - s.rub);
      ctx.beginPath();
      ctx.arc(dx + Math.cos(a) * h * 0.09, cy + h * 0.2 + Math.sin(a) * h * 0.05, Math.max(1, h * 0.006), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // 4. Both walk into the frame, and the door opens for them.
  if (s.walk > 0) {
    const dw = Math.min(w * 0.17, h * 0.42), dh = Math.min(h * 0.5, w * 0.2);
    // The outline is complete by now: draw it in full, with the doorway open behind it.
    const door = doorOutline(cx, cy + dh * 0.06, dw, dh, 1);
    if (s.iris <= 0) {
      ctx.fillStyle = 'rgba(27, 20, 16, 0.12)';
      ctx.fillRect(cx - dw / 2, cy + dh * 0.06 - dh / 2, dw, dh);
    }
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(3, h * 0.007);
    for (const [x0, y0, x1, y1] of door.segs) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
    // A brass knob on the strike side, so an open door still reads as a door and not a slab.
    ctx.fillStyle = '#E9B84A';
    ctx.beginPath();
    ctx.arc(cx + dw / 2 - dw * 0.15, cy + dh * 0.06 + dh * 0.04, Math.max(2.5, h * 0.009), 0, Math.PI * 2);
    ctx.fill();
    // Two small figures crossing the frame: Mo first, Tilly a step behind.
    const walkP = easeOut(clamp01(s.walk));
    const groundY = cy + dh * 0.06 + dh / 2;
    const fromX = cx - w * 0.34, toX = cx - dw * 0.1;
    for (let i = 0; i < 2; i++) {
      const px = fromX + (toX - fromX) * clamp01(walkP * 1.15 - i * 0.12);
      const bob = Math.sin(walkP * 18 + i * 2) * h * 0.008;
      const bh = h * 0.075;
      ctx.fillStyle = i === 0 ? '#F18CA5' : '#E9B84A';
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, h * 0.0045);
      ctx.beginPath();
      ctx.roundRect(px - bh * 0.26, groundY - bh + bob, bh * 0.52, bh * 0.8, bh * 0.22);
      ctx.fill(); ctx.stroke();
      // A leg each, swinging.
      ctx.beginPath();
      ctx.moveTo(px - bh * 0.1, groundY - bh * 0.2 + bob);
      ctx.lineTo(px - bh * 0.16, groundY + bob);
      ctx.moveTo(px + bh * 0.1, groundY - bh * 0.2 + bob);
      ctx.lineTo(px + bh * 0.16, groundY + bob);
      ctx.stroke();
    }
  }

  // 5. The iris closes on them.
  if (s.iris > 0) {
    const open = 1 - easeOut(clamp01(s.iris));
    const maxR = Math.hypot(w, h) * 0.62;
    const r = Math.max(0, maxR * open);
    ctx.fillStyle = '#0B0908';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.moveTo(cx + r, cy);
    ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
  }

  // 6. THE END, on the closed iris. The last beat undoes it: an eraser takes the words away from the
  // right while a pencil writes "Beginning" from the left in the same line, so for a moment the card
  // reads both — which is the whole joke of the film, in one frame.
  if (s.title > 0) {
    const fade = Math.min(1, s.title * 2);
    const size = Math.round(h * 0.115);
    ctx.save();
    ctx.font = `700 ${size}px ${display}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fullW = ctx.measureText('THE END').width;
    const left = cx - fullW / 2;

    // "THE END", rubbed away from the right.
    if (s.endRubbed < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, left + fullW * (1 - s.endRubbed) + size * 0.2, h);
      ctx.clip();
      ctx.globalAlpha = fade;
      ctx.fillStyle = paper;
      ctx.fillText('THE END', cx, cy);
      ctx.restore();
    }

    // The eraser riding the wipe, with a warm smudge behind it.
    if (s.endRubbed > 0 && s.endRubbed < 1 && s.beginning < 0.9) {
      const ex = left + fullW * (1 - s.endRubbed);
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(ex + size * 0.06, cy, size * 0.16, size * 0.42, 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#F18CA5';
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(2, h * 0.004);
      ctx.beginPath();
      ctx.roundRect(ex - size * 0.16, cy - size * 0.26, size * 0.34, size * 0.52, size * 0.1);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // "Beginning", written in from the left, in cream on the dark card, one letter at a time.
    if (s.beginning > 0) {
      const word = 'Beginning';
      const n = Math.max(1, Math.round(word.length * easeOut(s.beginning)));
      const shown = word.slice(0, n);
      const wshown = (() => { const before = ctx.font; ctx.font = `700 ${Math.round(h * 0.12)}px ${display}`; const ww = ctx.measureText(shown).width; ctx.font = before; return ww; })();
      ctx.save();
      ctx.font = `700 ${Math.round(h * 0.12)}px ${display}`;
      const wordW = ctx.measureText(word).width;
      const wLeft = cx - wordW / 2;
      ctx.beginPath();
      ctx.rect(0, 0, wLeft + wshown + size * 0.25, h);
      ctx.clip();
      ctx.globalAlpha = Math.min(1, s.beginning * 4);
      ctx.fillStyle = paper;
      ctx.fillText(word, cx, cy);
      ctx.restore();

      // The pencil nib riding the last letter.
      if (n < word.length) {
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.translate(wLeft + wshown + h * 0.02, cy - h * 0.03);
        ctx.rotate(-0.5);
        ctx.fillStyle = '#E9B84A';
        ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, h * 0.004);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(-h * 0.09, -h * 0.008); ctx.lineTo(-h * 0.09, h * 0.008);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // The underline, drawn last, under the whole word.
      if (s.beginning > 0.8) {
        const q = clamp01((s.beginning - 0.8) / 0.2);
        ctx.save();
        ctx.strokeStyle = paper;
        ctx.lineWidth = Math.max(2, h * 0.006);
        ctx.beginPath();
        ctx.moveTo(wLeft, cy + h * 0.085);
        ctx.lineTo(wLeft + wordW * q, cy + h * 0.085);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  ctx.restore();
  return { ...s, drawn: s.phase };
}

export default ENDING;
