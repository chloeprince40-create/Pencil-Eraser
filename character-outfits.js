// character-outfits.js — gloves, boots and the extra eye styles.
import { TAU, INK, OUTLINE, DETAIL_W, PAPER, BOOT, SOLE, highlight, facet, inked, detailLine } from './character-kit.js';

/* ------------------------------------------------------------------ mittens and shoes */
export const GLOVE_STYLES = Object.freeze({
  white: Object.freeze({ fill: '#FFFFFF', cuff: '#D8D2C4', fold: '#EFEAE0', knit: false }),
  mitten: Object.freeze({ fill: '#E3C7AE', cuff: '#B6543F', fold: '#C9A78E', knit: true }),
  boxing: Object.freeze({ fill: '#C8453E', cuff: '#8E2B26', fold: '#A93830', knit: false }),
  magician: Object.freeze({ fill: '#F7F3E9', cuff: '#221C18', fold: '#DDD7C7', knit: false }),
  gold: Object.freeze({ fill: '#E9B84A', cuff: '#B4862A', fold: '#D2A03C', knit: false }),
});

export const SHOE_STYLES = Object.freeze(['classic', 'sneakers', 'galoshes', 'skates', 'clown']);

export function glove(c, x, y, angle, shape = 'open', detail = 3, scale = 0.88, style = 'white') { c.restore(); }
export function shoe(c, x, y, dir, colour = 'BOOT', detail = 3, style = 'classic', time = 0) { c.restore(); }
export function starPupil(c, x, y, r) {}
export function shades(c, gap, y, lookX, lookY, detail) {}
export function monocle(c, gap, y, detail) {}
