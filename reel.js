// reel.js — the six reels and their music clock (Midnight Reel build spec §1, §2.3).
//
// One table, one beat. The backdrop squashes its mid props 4% on every beat, the scissors snap on
// the beat, and later the director will land every warning on a bar line. Nothing here is random:
// the clock is the level clock, so a replay of a reel is frame-for-frame identical.
import { WORLDS, worldOfLevel } from './worlds.js';

const TAU = Math.PI * 2;

// §1: each reel has its own music and its own boss he inks into life.
export const REEL_MUSIC = Object.freeze({
  1: { title: 'Wake the Desk', bpm: 120, meter: 4, feel: 'swing, clarinet-like square wave', boss: 'The Snip Sisters' },
  2: { title: 'The Pinboard Express', bpm: 144, meter: 4, feel: 'train shuffle', boss: 'Conductor Tack' },
  3: { title: 'Midnight Theatre', bpm: 108, meter: 3, feel: 'waltz with tick-tock', boss: 'Old Tock' },
  4: { title: 'Blueprint Blues', bpm: 96, meter: 4, feel: 'walking bass', boss: 'The Compass King' },
  5: { title: 'Junk Drawer Jamboree', bpm: 160, meter: 4, feel: 'jug band', boss: 'The Snapback Big Band' },
  6: { title: 'The Last Frame', bpm: 120, meter: 4, feel: 'organ, builds to 168', boss: 'The Blot' },
});

// Reel VI builds from 120 to 168 as the last frame comes apart: level 26 opens at 120, level 30 at 168.
const BUILD_START = 26;
const BUILD_END = 30;
const BUILD_TO = 168;

export function reelIdOf(levelId) {
  const world = worldOfLevel(levelId);
  return world ? world.id : 1;
}

export function reelOf(levelId) {
  const id = reelIdOf(levelId);
  return REEL_MUSIC[id] || REEL_MUSIC[1];
}

export function bpmOf(levelId) {
  const id = reelIdOf(levelId);
  const music = REEL_MUSIC[id] || REEL_MUSIC[1];
  if (id !== 6) return music.bpm;
  const k = Math.max(0, Math.min(1, (levelId - BUILD_START) / (BUILD_END - BUILD_START)));
  return Math.round(music.bpm + (BUILD_TO - music.bpm) * k);
}

// One bar of the reel's music, in seconds. §8's cuckoo doors slam on the waltz bar, so the level
// reads its gate timing from the same clock the music plays to.
export function barSeconds(levelId) {
  const music = reelOf(levelId);
  return (music.meter * 60) / bpmOf(levelId);
}

// The world's own geometry, so the backdrops can be laid out against the same 48-wide stage the
// camera will eventually follow (spec §6.3).
export function stageWidthOf(levelId) {
  const world = worldOfLevel(levelId);
  return world ? world.last - world.first + 1 : 5;
}

/**
 * The beat under a level clock.
 * returns { bpm, beat, phase, bar, pulse, since }
 *   beat   — whole beats elapsed
 *   phase  — 0..1 through the current beat
 *   bar    — whole bars elapsed, counted in the reel's meter
 *   pulse  — 1 on the beat, decaying to 0 just before the next one (the squash envelope)
 *   since  — seconds since the last beat
 */
export function beatAt(levelId, timeSeconds) {
  const bpm = bpmOf(levelId);
  const music = reelOf(levelId);
  const meter = music.meter || 4;
  const t = Math.max(0, Number.isFinite(timeSeconds) ? timeSeconds : 0);
  const beats = (t * bpm) / 60;
  const beat = Math.floor(beats);
  const phase = beats - beat;
  const since = (phase * 60) / bpm;
  // A quick snap then a slower settle: what a bass player's foot does under a prop.
  const pulse = Math.exp(-since * 9) * (1 - Math.pow(phase, 6));
  return { bpm, beat, phase, bar: Math.floor(beat / meter), meter, pulse: Math.max(0, Math.min(1, pulse)), since };
}

// One value a renderer can hang a 4% squash on.
export function beatSquash(levelId, timeSeconds, amount = 0.04) {
  return 1 - beatAt(levelId, timeSeconds).pulse * amount;
}

// The palette each reel paints in (spec §2.1) plus the reel's own two accents.
export const REEL_PALETTE = Object.freeze({
  1: { sky: '#2C7A6B', skyLow: '#1E5C51', far: '#8FC3B4', mid: '#C8432F', accent: '#E3A72F', floor: '#265F55' },
  2: { sky: '#C98F57', skyLow: '#A9713F', far: '#E3C08B', mid: '#2F7D72', accent: '#C8432F', floor: '#9C6537' },
  3: { sky: '#5B3A6E', skyLow: '#3E2650', far: '#E58C8A', mid: '#E3A72F', accent: '#F3E3BC', floor: '#432B54' },
  4: { sky: '#1F4E9C', skyLow: '#173C7A', far: '#9CC0EA', mid: '#F3E3BC', accent: '#E3A72F', floor: '#1A407F' },
  5: { sky: '#7A4A2B', skyLow: '#59331C', far: '#C08A54', mid: '#C8432F', accent: '#E3A72F', floor: '#4E2C18' },
  6: { sky: '#141110', skyLow: '#0C0A09', far: '#2A2420', mid: '#E3A72F', accent: '#F3E3BC', floor: '#0E0C0B' },
});

export function reelPalette(levelId) {
  return REEL_PALETTE[reelIdOf(levelId)] || REEL_PALETTE[1];
}

export function worldsInOrder() {
  return WORLDS.slice().sort((a, b) => a.id - b.id);
}

export { TAU };
