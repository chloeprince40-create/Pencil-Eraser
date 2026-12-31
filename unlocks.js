// unlocks.js — what a player has earned, measured in stars (spec §7.4).
//
// Stars come from the existing save: three per cleared level, forty-five in total with fifteen
// levels built. Every body, face, topper and sticker has one star price; nothing else in the game
// reads progress, so a look can be checked without touching the save manager.
//
// The TV owns the truth. It sends the unlocked list with the `looks` broadcast and ignores a
// locked choice. A saved look that is now locked stays usable: the phone sends what it has saved,
// and the TV only refuses parts it knows are locked *and* new.
import { LOOK_PARTS, DEFAULT_LOOK } from './protocol.js';

export const STARS_PER_LEVEL = 3;

// The star price of each layer value. Layers not listed are free (every colour is available).
export const REQUIREMENTS = Object.freeze({
  pencil: Object.freeze({
    model: Object.freeze({ hb: 0, mech: 0, carpenter: 8, colour: 14, charcoal: 20, redEditor: 27, artist: 35, gold: 45 }),
    face: Object.freeze({ dot: 0, freckles: 3, glasses: 14, gap: 27, sleepy: 35 }),
    topper: Object.freeze({ none: 0, boat: 3, tipcap: 20, bow: 35, crest: 35 }),
    sticker: Object.freeze({ none: 0, star: 0, leaf: 8, comet: 8, cloud: 27, fish: 27 }),
  }),
  eraser: Object.freeze({
    model: Object.freeze({ school: 0, vinyl: 0, kneaded: 8, charcoal: 14, chalk: 20, ink: 27 }),
    face: Object.freeze({ dot: 0, freckles: 3, glasses: 14, gap: 27, sleepy: 35 }),
    topper: Object.freeze({ none: 0, boat: 3, button: 20, thimble: 35, tab: 35 }),
    sticker: Object.freeze({ none: 0, star: 0, leaf: 8, comet: 8, cloud: 27, fish: 27 }),
  }),
});

// The star steps in order, with a short label for the "New unlock" card on the clear screen.
export const STEPS = Object.freeze([
  Object.freeze({ stars: 0, label: 'Classic, Block, Clicker, Snowslab and every colour' }),
  Object.freeze({ stars: 3, label: 'Paper boat hat and freckles' }),
  Object.freeze({ stars: 8, label: 'Builder, Dough and two stickers' }),
  Object.freeze({ stars: 14, label: 'Crayon, Night and round glasses' }),
  Object.freeze({ stars: 20, label: 'Smudge, Board and a second topper' }),
  Object.freeze({ stars: 27, label: 'Two-Tone, Duo, gap-tooth and the last stickers' }),
  Object.freeze({ stars: 35, label: 'Brush, sleepy-smile and the last toppers' }),
  Object.freeze({ stars: 45, label: 'Golden' }),
]);

// The stars a part costs. Unknown parts cost nothing, so a caller can never lock a typo.
export function costOf(role, layer, value) {
  const set = REQUIREMENTS[role] && REQUIREMENTS[role][layer];
  return set && Number.isFinite(set[value]) ? set[value] : 0;
}

export function isUnlocked(role, layer, value, stars) {
  return (Number(stars) || 0) >= costOf(role, layer, value);
}

// Every part of the role the player has earned, layer by layer. Sent to the phones with `looks`.
export function unlockedParts(role, stars) {
  const layers = LOOK_PARTS[role];
  if (!layers) return {};
  const out = {};
  for (const layer of Object.keys(layers)) {
    out[layer] = layers[layer].filter((v) => isUnlocked(role, layer, v, stars));
  }
  return out;
}

// The next star step above `stars` (null when everything is earned).
export function nextStep(stars) {
  const s = Number(stars) || 0;
  return STEPS.find((step) => step.stars > s) || null;
}

// Which of the just-earned steps the new total crossed, so the clear screen can name it.
export function stepsCrossed(fromStars, toStars) {
  const a = Number(fromStars) || 0;
  const b = Number(toStars) || 0;
  return STEPS.filter((step) => step.stars > a && step.stars <= b);
}

// A saved look is never broken by a new gate: a part already recorded stays usable.
export function keepLockedChoice(role, look, stars) {
  if (!look) return null;
  const out = { ...look };
  const layers = LOOK_PARTS[role] || {};
  for (const layer of Object.keys(layers)) {
    const v = out[layer];
    if (v === undefined) out[layer] = DEFAULT_LOOK[role][layer];
  }
  return out;
}
