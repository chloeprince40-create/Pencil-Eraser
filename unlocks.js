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

// §5: the second purse. Lost frames — one glowing film cell per stage — buy the accessories, while
// stars still buy the bodies and colours. A part is priced in exactly one of the two, and the price
// lives next to its own layer so the phone can say which currency it wants.
export const FRAME_PRICES = Object.freeze({
  gloves: Object.freeze({ white: 0, mitten: 2, boxing: 6, magician: 12, gold: 30 }),
  shoes: Object.freeze({ classic: 0, sneakers: 3, galoshes: 7, skates: 14, clown: 20 }),
  topper: Object.freeze({ bowler: 4, aviator: 8, chef: 10, pirate: 16, crown: 24 }),
  eyes: Object.freeze({ pie: 0, starstruck: 5, monocle: 11, shades: 18 }),
  trail: Object.freeze({ dust: 0, notes: 5, stars: 9, planes: 15, filmstrip: 25 }),
  ghost: Object.freeze({ angel: 0, boat: 6, balloon: 13, blot: 22 }),
  dance: Object.freeze({ highfive: 0, tap: 4, conga: 10, hattoss: 17, bow: 26 }),
});

// The films cells a part costs, or -1 when it is bought with stars instead.
export function frameCostOf(role, layer, value) {
  const set = FRAME_PRICES[layer];
  const roleOk = role === 'pencil' || role === 'eraser';
  return roleOk && set && Number.isFinite(set[value]) ? set[value] : -1;
}
export function currencyOf(role, layer, value) {
  return frameCostOf(role, layer, value) >= 0 ? 'frames' : 'stars';
}
// One price for the phone: { currency, amount }. Unknown parts are free in stars, as before.
export function priceOf(role, layer, value) {
  const frames = frameCostOf(role, layer, value);
  return frames >= 0 ? { currency: 'frames', amount: frames } : { currency: 'stars', amount: costOf(role, layer, value) };
}

// The lost frames that unlock something, in order. Quiet numbers (1, 19, 21, 23, ...) have nothing
// tied to them and are not steps: a pair owns 30 possible frames and 22 real steps.
export const FRAME_STEPS = (() => {
  const byCount = new Map();
  for (const layer of Object.keys(FRAME_PRICES)) {
    for (const [value, count] of Object.entries(FRAME_PRICES[layer])) {
      if (count <= 0) continue;
      if (!byCount.has(count)) byCount.set(count, []);
      byCount.get(count).push(`${layer}.${value}`);
    }
  }
  return Object.freeze([...byCount.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([frames, parts]) => Object.freeze({ frames, parts: Object.freeze(parts) })));
})();

// What a new total of frames has just bought, so the clear screen can name it.
export function frameStepsCrossed(fromFrames, toFrames) {
  const a = Number(fromFrames) || 0;
  const b = Number(toFrames) || 0;
  return FRAME_STEPS.filter((step) => step.frames > a && step.frames <= b);
}

// The stars a part costs. Unknown parts cost nothing, so a caller can never lock a typo.
export function costOf(role, layer, value) {
  const set = REQUIREMENTS[role] && REQUIREMENTS[role][layer];
  return set && Number.isFinite(set[value]) ? set[value] : 0;
}

// `stars` buys the old slots, `frames` the new ones. The fourth argument keeps working on its own so
// old callers (and tests) read the star purse only.
export function isUnlocked(role, layer, value, stars, frames = 0) {
  const price = priceOf(role, layer, value);
  return (price.currency === 'frames' ? Number(frames) || 0 : Number(stars) || 0) >= price.amount;
}

// Every part of the role the player has earned, layer by layer. Sent to the phones with `looks`.
export function unlockedParts(role, stars, frames = 0) {
  const layers = LOOK_PARTS[role];
  if (!layers) return {};
  const out = {};
  for (const layer of Object.keys(layers)) {
    out[layer] = layers[layer].filter((v) => isUnlocked(role, layer, v, stars, frames));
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
