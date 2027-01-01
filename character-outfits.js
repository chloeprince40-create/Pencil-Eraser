// character-outfits.js - gloves, boots and the extra eye styles.
import { TAU, INK, OUTLINE } from './character-kit.js';

export const GLOVE_STYLES = Object.freeze({
  white: Object.freeze({ fill: '#FFFFFF', cuff: '#D8D2C4', fold: '#EFEAE0', knit: false }),
  mitten: Object.freeze({ fill: '#E3C7AE', cuff: '#B6543F', fold: '#C9A78E', knit: true }),
  boxing: Object.freeze({ fill: '#C8453E', cuff: '#8E2B26', fold: '#A93830', knit: false }),
  magician: Object.freeze({ fill: '#F7F3E9', cuff: '#221C18', fold: '#DDD7C7', knit: false }),
  gold: Object.freeze({ fill: '#E9B84A', cuff: '#B4862A', fold: '#D2A03C', knit: false }),
});

export const SHOE_STYLES = Object.freeze(['classic', 'sneakers', 'galoshes', 'skates', 'clown']);

function fingersOf(shape) { return []; }
function glovePath(q, shape, fingers) { q.beginPath(); q.arc(0, 0, 10, 0, TAU); q.closePath(); }

export function glove(c, x, y, angle, shape = 'open', detail = 3, scale = 0.88, style = 'white') {
  const st = GLOVE_STYLES[style] || GLOVE_STYLES.white;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  c.beginPath();
  c.arc(0, -4, 12, 0, TAU);
  c.fillStyle = st.fill;
  c.fill();
  c.lineWidth = OUTLINE * 0.4;
  c.strokeStyle = INK;
  c.stroke();
  c.restore();
}

export function shoe(c, x, y, dir, colour = '#888', detail = 3, style = 'classic', time = 0) {
  c.save();
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);
  c.beginPath();
  c.ellipse(0, -4, 12, 6, 0, 0, TAU);
  c.fillStyle = colour;
  c.fill();
  c.restore();
}

export function starPupil(c, x, y, r) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = '#E9B84A';
  c.fill();
  c.restore();
}

export function shades(c, gap, y, lookX, lookY, detail) {
  c.save();
  c.fillStyle = '#221C26';
  c.fillRect(-gap - 6, y - 4, gap * 2 + 12, 8);
  c.restore();
}

export function monocle(c, gap, y, detail) {
  c.save();
  c.beginPath();
  c.arc(gap, y, 10, 0, TAU);
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.stroke();
  c.restore();
}
