// The showpieces (§8.2). One stage in a reel gets a scripted set piece that the whole frame reacts
// to; stage 12's is the HUD alarm clock coming off the dashboard, bouncing twice, and swelling into
// the stage's own backdrop with its face awake.
//
// Everything here is a pure function of the stage clock, so the timeline can be asserted in node
// (tests/showpiece.test.mjs) and the drawing can be rendered by scripts/preview-stage.mjs without a
// browser. The clock is drawn behind the board, in board pixels, by app.js.

export const CLOCK = {
  rattle: [0, 0.8],        // 1. the HUD clock rattles in place
  drop: [0.8, 1.15],       // 2. it snaps off and falls
  bounce1: 1.15,           //    first landing: shake + both characters off their feet
  bounce2: 1.42,           //    second, smaller landing
  inflate: [1.6, 2.6],     // 3. it rolls behind them and swells to fill the stage height
  numeralsFrom: 2.6,       //    numerals drop into place, one per tick
  tick: 0.5,               //    the same tick the hand on the floor keeps (§8.2 step 4)
  stun: 0.45,              //    how long a landing takes the feet out from under the pair
  handOn: 25,              // 5. the minute hand joins at 25 s
  strikeOn: 45,            // 6. it strikes twelve at 45 s
  numerals: ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'],
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const between = (t, [a, b]) => t >= a && t < b;

// The clock's state at stage time `t`. `big` is 0 while it is still a HUD-sized clock and 1 once it
// has become the background; `y` is in clock radii above the floor.
export function clockAt(t) {
  const stun = t >= CLOCK.bounce1 && t < CLOCK.bounce1 + CLOCK.stun ? CLOCK.stun - (t - CLOCK.bounce1)
    : t >= CLOCK.bounce2 && t < CLOCK.bounce2 + CLOCK.stun * 0.6 ? CLOCK.stun * 0.6 - (t - CLOCK.bounce2)
      : 0;
  if (t < CLOCK.drop[0]) {
    return { phase: 'rattle', big: 0, fall: 0, y: 0, shake: 0, stun: 0, thud: 0, numerals: 0, awake: 0 };
  }
  if (t < CLOCK.drop[1]) {
    const u = (t - CLOCK.drop[0]) / (CLOCK.drop[1] - CLOCK.drop[0]);
    return { phase: 'fall', big: 0, fall: u * u, y: 0, shake: 0, stun: 0, thud: 0, numerals: 0, awake: 0 };
  }
  if (t < CLOCK.bounce2 + 0.06) {
    // Two bounces, each a screen shake: the first is the one that takes the feet out.
    const first = t < CLOCK.bounce2;
    const u = first ? (t - CLOCK.bounce1) / (CLOCK.bounce2 - CLOCK.bounce1) : (t - CLOCK.bounce2) / 0.06;
    return {
      phase: 'bounce', big: 0, fall: 1, y: Math.abs(Math.sin(u * Math.PI)) * (first ? 0.45 : 0.18),
      shake: first ? 1 : 0.45, stun, thud: first ? 1 : 2, numerals: 0, awake: 0,
    };
  }
  if (t < CLOCK.inflate[0]) {
    return { phase: 'roll', big: 0, fall: 1, y: 0, shake: 0, stun, thud: 0, numerals: 0, awake: 0 };
  }
  // 3. Swelling into the background. The numerals land one per tick once it is big.
  const big = clamp01((t - CLOCK.inflate[0]) / (CLOCK.inflate[1] - CLOCK.inflate[0]));
  const dropped = Math.max(0, Math.min(CLOCK.numerals.length, Math.floor((t - CLOCK.numeralsFrom) / CLOCK.tick) + 1));
  return {
    phase: big < 1 ? 'inflate' : 'watching',
    big,
    fall: 1,
    y: 0,
    shake: 0,
    stun: 0,
    thud: 0,
    numerals: t < CLOCK.numeralsFrom ? 0 : dropped,
    awake: clamp01((t - CLOCK.numeralsFrom) / 1),
  };
}

// Numerals XII..XI: where the k-th one sits on the face once it has dropped in.
export function numeralAt(k, count) {
  const ang = (Math.PI * 2 * k) / 12; // k = 0 is XII at the top, then clockwise
  return { ang, index: k, landed: k < count };
}

// The eyes of the clock. A jam crosses them (§8.2 step 8), which is the only feedback the stage gives
// for a good pin — no text, just the face.
export function clockFace(t, jammed) {
  const blink = Math.floor(t * 0.7) % 5 === 0 ? 0.25 : 0;
  return {
    eyesCrossed: !!jammed,
    eyeOpen: 1 - blink,
    grin: jammed ? 0.2 : 0.6 + 0.2 * Math.sin(t * 1.4),
    awake: clockAt(t).awake,
  };
}

// ---------------------------------------------------------------- drawing
// Drawn in board pixels: `frame` is { ox, oy, t } (tiles → px) exactly as actor-art uses, so the clock
// sits behind the board at the same scale as everything else.
export function drawClockShowpiece(c, frame, t, opts = {}) {
  const clock = clockAt(t);
  if (clock.phase === 'rattle' && opts.skipRattle) return clock;
  const { ox, oy, t: s } = frame;
  const W = opts.stageWidth || 24;
  const floorY = oy + 11 * s;
  // Radius: a HUD-sized clock while it is falling, the height of the stage once it has landed.
  const hud = 0.55 * s;
  const face = clock.big > 0 ? (hud + (W * s * 0.30 - hud) * clock.big) : hud;
  const cx = ox + W * s * 0.5;
  // It snaps off the dashboard above the board, lands on the floor, then swells into the background.
  const topY = oy + hud + 0.4 * s;
  const restY = floorY - hud;
  const cy = clock.big > 0
    ? oy + 6 * s
    : topY + (restY - topY) * (clock.fall ?? 0) - clock.y * 1.6 * s
      - (clock.phase === 'rattle' ? Math.sin(t * 40) * 0.06 * s : 0);
  const INK = '#1B1410', CREAM = '#F3E3BC', MUSTARD = '#E3A72F', TEAL = '#2F7D72', ROSE = '#E58C8A';

  c.save();
  if (clock.big > 0) c.globalAlpha = 0.14 + 0.34 * clock.big;
  // Case: a ring of brushed brass with two bells on top.
  c.beginPath(); c.arc(cx, cy, face * 1.08, 0, Math.PI * 2);
  c.fillStyle = MUSTARD; c.fill();
  c.lineWidth = Math.max(1, 0.06 * s); c.strokeStyle = INK; c.stroke();
  c.beginPath(); c.arc(cx, cy, face, 0, Math.PI * 2);
  c.fillStyle = CREAM; c.fill();
  // Bells.
  for (const side of [-1, 1]) {
    c.beginPath();
    c.arc(cx + side * face * 0.72, cy - face * 0.86, face * 0.24, Math.PI * 0.9, Math.PI * 2.1);
    c.fillStyle = MUSTARD; c.fill(); c.strokeStyle = INK; c.stroke();
  }
  if (clock.big > 0) {
    // Numerals: XII at the top, dropping in one per tick.
    c.fillStyle = INK;
    c.font = `${Math.max(6, face * 0.15)}px monospace`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let k = 0; k < CLOCK.numerals.length; k++) {
      const n = numeralAt(k, clock.numerals);
      const drop = n.landed ? 0 : -face * 0.5;
      c.globalAlpha = (0.3 + 0.7 * clock.big) * (n.landed ? 1 : 0.15);
      c.fillText(CLOCK.numerals[k], cx + Math.sin(n.ang) * face * 0.74, cy - Math.cos(n.ang) * face * 0.74 + drop);
    }
    c.globalAlpha = 0.14 + 0.34 * clock.big;
    const f = clockFace(t, opts.jammed);
    // Two hands that keep the stage's tick, and a face that watches.
    const tick = Math.floor(t / CLOCK.tick) % 12;
    const ang = (Math.PI * 2 * tick) / 12;
    c.strokeStyle = INK; c.lineWidth = Math.max(1, 0.09 * s); c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.sin(ang) * face * 0.5, cy - Math.cos(ang) * face * 0.5); c.stroke();
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.sin(ang / 12) * face * 0.72, cy - Math.cos(ang / 12) * face * 0.72); c.stroke();
    // Eyes at the centre, mouth under them.
    for (const side of [-1, 1]) {
      const ex = cx + side * face * 0.2, ey = cy + face * 0.12;
      c.beginPath(); c.ellipse(ex, ey, face * 0.13, face * 0.13 * Math.max(0.12, f.eyeOpen), 0, 0, Math.PI * 2);
      c.fillStyle = '#fff'; c.fill(); c.strokeStyle = INK; c.stroke();
      if (f.awake > 0.3) {
        const px = f.eyesCrossed ? ex + side * face * 0.03 : ex;
        c.beginPath(); c.arc(px, ey, face * 0.055, 0, Math.PI * 2); c.fillStyle = INK; c.fill();
      }
    }
    c.beginPath();
    c.arc(cx, cy + face * 0.34, face * 0.22, 0.15 * Math.PI, (1.15 - f.grin * 0.3) * Math.PI);
    c.lineWidth = Math.max(1, 0.07 * s); c.strokeStyle = INK; c.stroke();
  } else {
    // Still a real alarm clock: hands, and a bell that is being shaken.
    const ang = t * 6;
    c.strokeStyle = INK; c.lineWidth = Math.max(1, 0.08 * s); c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.sin(ang) * face * 0.6, cy - Math.cos(ang) * face * 0.6); c.stroke();
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(cx + side * face * 0.9, cy - face * 0.55);
      c.lineTo(cx + side * face * 1.25, cy - face * 0.85);
      c.strokeStyle = TEAL; c.lineWidth = Math.max(1, 0.05 * s); c.stroke();
    }
  }
  if (clock.phase === 'bounce' && clock.shake > 0) {
    // The landing rings: a couple of speed lines off the case.
    c.strokeStyle = ROSE; c.lineWidth = Math.max(1, 0.04 * s);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        c.beginPath();
        c.moveTo(cx + side * face * (1.2 + k * 0.3), cy + face * (0.2 + k * 0.35));
        c.lineTo(cx + side * face * (1.6 + k * 0.35), cy + face * (0.1 + k * 0.45));
        c.stroke();
      }
    }
  }
  c.restore();
  return clock;
}
