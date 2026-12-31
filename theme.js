// theme.js — the single source of truth for The Long Desk: palettes, region looks, sizes, type and
// motion. The TV, the phone and the preview scripts all read these values, and styles.css mirrors
// the colour and font tokens as CSS variables. See docs/THEME.md and spec §8, §11.

/* ---------------------------------------------------------------- core palette (spec §11.1) */
export const COLORS = Object.freeze({
  graphite: '#25304A',
  paper: '#FFFFFF',
  paperShade: '#DDE3EE',
  paperMuted: '#6B748C',
  pencil: '#FFC62E', pencilHi: '#FFDA6B', pencilLo: '#D99A00',
  eraser: '#FF8FA3', eraserHi: '#FFB8C4', eraserLo: '#E8677F',
  action: '#2F5BEA', actionLo: '#1F3FB0',
  go: '#1E8A5A',
  alert: '#D63B3B',
  mat: '#2C7A6B',
  lamp: '#FFD978',
  // contact shadow and card grain (spec §5.1)
  shadow: 'rgba(28,36,64,.22)',
  grain: 'rgba(28,36,64,.05)',
  wood: '#F2C9A0',
  foil: '#AEBBCD',
});

/* ---------------------------------------------------------------- type (spec §11.2) */
export const FONTS = Object.freeze({
  display: '"Bricolage Grotesque", "Trebuchet MS", system-ui, sans-serif',
  body: '"Atkinson Hyperlegible", "Trebuchet MS", system-ui, sans-serif',
});

export const TYPE = Object.freeze({
  tv: Object.freeze([24, 32, 44, 60, 96, 140]),
  phone: Object.freeze([14, 16, 20, 28, 40]),
  lineHeight: Object.freeze({ heading: 1.25, body: 1.45 }),
});

/* ---------------------------------------------------------------- shape and motion (spec §10, §11.3) */
export const SHAPE = Object.freeze({
  radius: Object.freeze({ panel: 20, button: 14, tag: 8, fold: 24 }),
  edge: Object.freeze({ tv: 6, phone: 4 }),
  thickness: 0.04,   // part of a tile: the darker edge under each card shape
  shadow: Object.freeze({ x: 0.06, y: 0.09 }),   // part of a tile: contact shadow offset
  spacing: Object.freeze([4, 8, 12, 16, 24, 32, 48, 64]),
});

export const MOTION = Object.freeze({
  press: 80,
  quick: 160,
  place: 260,
  travel: 420,
  ease: Object.freeze({
    quick: 'cubic-bezier(.2,.8,.2,1)',
    place: 'cubic-bezier(.2,1.25,.4,1)',
  }),
});

/* ---------------------------------------------------------------- character sizes (spec §6.2, §6.3, §12.3) */
// Drawn height in tiles. The collision box stays 0.89 tall for both. 140 local units = 1 tile.
export const CHAR_SCALE = 140;
export const CHAR_TILES = Object.freeze({ pencil: 1.20, eraser: 0.86 });
export const CHAR_WIDTH_TILES = Object.freeze({ pencil: 0.54, eraser: 0.72 });
export const CHAR_HEIGHT = Object.freeze({
  pencil: CHAR_TILES.pencil * CHAR_SCALE,   // 168
  eraser: CHAR_TILES.eraser * CHAR_SCALE,   // 120.4
});
export const TOOL_ANCHORS = Object.freeze(['face', 'crown', 'decal', 'armL', 'armR', 'feet']);

/* ---------------------------------------------------------------- finishes and sleeves (spec §11.1) */
// IDs are unchanged so saved looks stay valid. Values are the new Long Desk colours.
// Each finish has hi (left facet), mid (front), lo (right facet and thickness edge).
export const PENCIL_FINISH = Object.freeze({
  honey: Object.freeze({ hi: '#FFDA6B', mid: '#FFC62E', lo: '#D99A00' }),
  vermilion: Object.freeze({ hi: '#FF8A6B', mid: '#F2603B', lo: '#C24123' }),
  pine: Object.freeze({ hi: '#74C08C', mid: '#3C9A5F', lo: '#267345' }),
  midnight: Object.freeze({ hi: '#5A6FA8', mid: '#2E3F7A', lo: '#1D2A57' }),
  ebony: Object.freeze({ hi: '#6B7186', mid: '#4A4F63', lo: '#333749' }),
  cedar: Object.freeze({ hi: '#EDC194', mid: '#D49A62', lo: '#A97340' }),
  cobalt: Object.freeze({ hi: '#5E9BEF', mid: '#2F6FD6', lo: '#1E4FA6' }),
  burgundy: Object.freeze({ hi: '#C7688C', mid: '#9C3D62', lo: '#722A47' }),
});

// The sleeve is the paper wrap on the lower part of an eraser. The rubber stays pink.
export const ERASER_SLEEVE = Object.freeze({
  pearl: Object.freeze({ hi: '#5C7FF2', mid: '#2F5BEA', lo: '#1F3FB0' }),
  vinyl: Object.freeze({ hi: '#4CC9C3', mid: '#19A7A0', lo: '#107F7A' }),
  monolith: Object.freeze({ hi: '#5A5F7A', mid: '#3B3F55', lo: '#282B3C' }),
  sage: Object.freeze({ hi: '#A3D291', mid: '#7DB36A', lo: '#5C8A4C' }),
  cream: Object.freeze({ hi: '#FFF8DF', mid: '#FFF0C2', lo: '#D9C68E' }),
  charcoal: Object.freeze({ hi: '#767C90', mid: '#555A6B', lo: '#3C404D' }),
  kraft: Object.freeze({ hi: '#D3AC80', mid: '#B98A5A', lo: '#8E673F' }),
});

/* ---------------------------------------------------------------- regions (spec §8.1, §8.2) */
// Six places on the desk. Each one has its own material, play sheet tint and light.
export const REGIONS = Object.freeze([
  Object.freeze({
    id: 1, chapter: 'I', name: 'Cutting Mat', surface: '#2C7A6B', sheet: '#F1F8F4',
    material: 'mat', grid: true, light: '#FFF6D8', shadow: '#1E5A4F',
    feeling: 'discovery', accent: '#2C7A6B', paper: '#F1F8F4', shade: '#D6E9E0',
    density: 0.28, motion: 0.45, marks: 'cut', props: ['offcut', 'ruler', 'glue'], ambient: 'offcut curls',
  }),
  Object.freeze({
    id: 2, chapter: 'II', name: 'Pinboard', surface: '#C98F57', sheet: '#FFF6E8',
    material: 'cork', grid: false, light: '#FFE9C4', shadow: '#9A6A3C',
    feeling: 'curiosity', accent: '#C98F57', paper: '#FFF6E8', shade: '#EAD6BC',
    density: 0.55, motion: 0.7, marks: 'notes', props: ['note', 'pin', 'corner'], ambient: 'note corner lifts',
  }),
  Object.freeze({
    id: 3, chapter: 'III', name: 'Pop-up Theatre', surface: '#5B3A6E', sheet: '#F4EEF9',
    material: 'plum', grid: false, light: '#FFE0C2', shadow: '#3E254D',
    feeling: 'mystery', accent: '#5B3A6E', paper: '#F4EEF9', shade: '#DCCFE8',
    density: 0.62, motion: 0.85, marks: 'stage', props: ['curtain', 'flat', 'clock', 'envelope', 'cuckoo'], ambient: 'flats sway on hinges',
  }),
  Object.freeze({
    id: 4, chapter: 'IV', name: 'Drafting Table', surface: '#1F4E9C', sheet: '#EAF2FF',
    material: 'blueprint', grid: true, light: '#EAF2FF', shadow: '#15376E',
    feeling: 'focus', accent: '#1F4E9C', paper: '#EAF2FF', shade: '#CFE0F7',
    density: 0.7, motion: 0.8, marks: 'blueprint', props: ['setsquare', 'compass', 'tracing'], ambient: 'compass arm turns',
  }),
  Object.freeze({
    id: 5, chapter: 'V', name: 'Junk Drawer', surface: '#B98A5A', sheet: '#FBF1E2',
    material: 'kraft', grid: false, light: '#FFE8C8', shadow: '#8A6338',
    feeling: 'resource', accent: '#B98A5A', paper: '#FBF1E2', shade: '#E8D6BC',
    density: 0.85, motion: 1.0, marks: 'drawer', props: ['band', 'spool', 'stamp', 'tape'], ambient: 'a spool rolls slowly',
  }),
  Object.freeze({
    id: 6, chapter: 'VI', name: 'Under the Lamp', surface: '#23264F', sheet: '#ECECF8',
    material: 'indigo', grid: false, light: '#FFD978', shadow: '#151736',
    feeling: 'home', accent: '#23264F', paper: '#ECECF8', shade: '#D2D4EA',
    density: 0.4, motion: 0.9, marks: 'lamp', props: ['case', 'sketchbook'], ambient: 'lamp glow breathes',
  }),
]);

// A region look by chapter number (1..6), matching the fields the old CHAPTER_LOOK carried.
export const CHAPTER_LOOK = Object.freeze(Object.fromEntries(REGIONS.map((r) => [r.id, Object.freeze({
  feeling: r.feeling, accent: r.accent, paper: r.paper, shade: r.shade,
  density: r.density, motion: r.motion, marks: r.marks,
  name: r.name, surface: r.surface, sheet: r.sheet, material: r.material, light: r.light, shadow: r.shadow,
})])));

export function regionFor(chapter) {
  return REGIONS.find((r) => r.id === chapter) || REGIONS[0];
}

export function chapterLook(chapter) {
  return CHAPTER_LOOK[chapter] || CHAPTER_LOOK[1];
}

/* ---------------------------------------------------------------- board sizing */
export const BOARD = Object.freeze({
  // At 1280x720 a 16x9 level gives tiles of roughly 73 px.
  referenceTile: 73,
  printGridOpacity: 0.16,   // printed grids stay under 20% (spec §5.2)
});
