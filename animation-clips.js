// animation-clips.js — the authored acting for The Midnight Reel (spec §4).
//
// Presentation only: this module never reads physics, the DOM or the wall clock. Every clip is a
// list of drawings. Drawings are held for 1/12 s (CLIP_FPS) while the character's position stays
// smooth, so the cast moves at 60 Hz and animates on twos, like hand-inked celluloid.
//
// Channels (spec §4): bodyY, squash, stretch, lean, handLx/handLy, handRx/handRy, footL, footR,
// mouth, brow, handL, handR. The first ten are numeric and are also exposed as sampled tracks so
// the state machine can blend them; mouth/brow/hand* are discrete and ride on the drawing itself.
import { CLIP_FPS as THEME_FPS } from './theme.js';

const clamp01 = (value) => Math.max(0, Math.min(1, value));

export const CLIP_FPS = THEME_FPS || 12;

export const EASING = Object.freeze({
  linear: (t) => t,
  easeIn: (t) => t * t * t,
  easeOut: (t) => 1 - Math.pow(1 - t, 3),
  easeInOut: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  backOut: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  // Holding a drawing: the value stays on the left key until the next one lands.
  step: () => 0,
});

/**
 * A track is an ordered array of [timeSeconds, value, easingName?] keys.
 * The easing attached to the left key controls the interval leading to the next key.
 */
export function sampleTrack(track, timeSeconds) {
  if (!Array.isArray(track) || track.length === 0) return 0;
  if (timeSeconds <= track[0][0]) return track[0][1];
  const last = track[track.length - 1];
  if (timeSeconds >= last[0]) return last[1];

  for (let i = 0; i < track.length - 1; i += 1) {
    const from = track[i];
    const to = track[i + 1];
    if (timeSeconds > to[0]) continue;
    const span = to[0] - from[0];
    const progress = span <= 0 ? 1 : clamp01((timeSeconds - from[0]) / span);
    const easing = EASING[from[2]] || EASING.linear;
    const u = easing(progress);
    return from[1] + (to[1] - from[1]) * u;
  }
  return last[1];
}

export function createAnimationClip({ name, duration, tracks, loop = false }) {
  if (typeof name !== 'string' || !name) throw new TypeError('clip name is required');
  if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('clip duration must be positive');
  if (!tracks || typeof tracks !== 'object' || Array.isArray(tracks)) throw new TypeError('clip tracks are required');

  for (const [channel, keys] of Object.entries(tracks)) {
    if (!Array.isArray(keys) || keys.length === 0) throw new TypeError('track ' + channel + ' must contain keys');
    let previous = -Infinity;
    for (const key of keys) {
      if (!Array.isArray(key) || key.length < 2 || !Number.isFinite(key[0]) || !Number.isFinite(key[1])) {
        throw new TypeError('track ' + channel + ' contains an invalid key');
      }
      if (key[0] < previous || key[0] < 0 || key[0] > duration) {
        throw new RangeError('track ' + channel + ' keys must be ordered within clip duration');
      }
      previous = key[0];
    }
  }

  return Object.freeze({ name, duration, loop: !!loop, tracks: Object.freeze({ ...tracks }) });
}

// A drawing-based clip: every drawing is one pose held for 1/12 s. Discrete channels (mouth, brow,
// hand shapes) live on the drawing; numeric channels are also compiled to held tracks.
export function createDrawingClip({ name, drawings, loop = false, rate = CLIP_FPS }) {
  if (typeof name !== 'string' || !name) throw new TypeError('clip name is required');
  if (!Array.isArray(drawings) || drawings.length === 0) throw new TypeError('clip ' + name + ' needs drawings');
  if (!Number.isFinite(rate) || rate <= 0) throw new RangeError('clip ' + name + ' needs a positive rate');

  const numeric = new Set();
  for (const drawing of drawings) {
    if (!drawing || typeof drawing !== 'object') throw new TypeError('clip ' + name + ' has an invalid drawing');
    for (const [channel, value] of Object.entries(drawing)) {
      if (Number.isFinite(value)) numeric.add(channel);
    }
  }

  const duration = drawings.length / rate;
  const tracks = {};
  for (const channel of numeric) {
    tracks[channel] = drawings.map((drawing, i) => [
      i / rate,
      Number.isFinite(drawing[channel]) ? drawing[channel] : 0,
      'step',
    ]);
  }

  return Object.freeze({
    name, duration, loop: !!loop, rate,
    drawings: Object.freeze(drawings.map((d) => Object.freeze({ ...d }))),
    tracks: Object.freeze(tracks),
  });
}

export function sampleClip(clip, timeSeconds) {
  const time = clip.loop
    ? ((Math.max(0, timeSeconds) % clip.duration) + clip.duration) % clip.duration
    : Math.max(0, Math.min(clip.duration, timeSeconds));
  const pose = {};
  for (const [channel, track] of Object.entries(clip.tracks)) pose[channel] = sampleTrack(track, time);

  if (clip.drawings && clip.drawings.length) {
    const rate = clip.rate || CLIP_FPS;
    let frame = Math.floor(time * rate);
    if (clip.loop) frame %= clip.drawings.length;
    frame = Math.max(0, Math.min(clip.drawings.length - 1, frame));
    pose.frame = frame;
    pose.drawing = clip.drawings[frame];
    pose.frames = clip.drawings.length;
    // Discrete channels are copied up so a caller can read pose.mouth / pose.handL directly.
    for (const [channel, value] of Object.entries(clip.drawings[frame])) {
      if (!Number.isFinite(value)) pose[channel] = value;
    }
  }
  return pose;
}

export function createClipPlayer(clip) {
  let time = 0;
  let playing = false;
  return {
    play({ restart = true } = {}) {
      if (restart) time = 0;
      playing = true;
      return this;
    },
    stop() {
      playing = false;
      time = 0;
      return this;
    },
    update(dt) {
      if (playing && Number.isFinite(dt) && dt > 0) {
        time += Math.min(dt, 0.1);
        if (!clip.loop && time >= clip.duration) {
          time = clip.duration;
          playing = false;
        }
      }
      return sampleClip(clip, time);
    },
    get clip() { return clip; },
    get time() { return time; },
    get playing() { return playing; },
    get finished() { return !clip.loop && !playing && time >= clip.duration; },
  };
}

/* ------------------------------------------------------------------ the clip library (spec §4) */
// Rest positions the drawings are offsets from. characters.js owns the real anchors; these are
// only the neutral hand offsets a clip breathes around.
const REST_L = { handLx: -42, handLy: -62 };
const REST_R = { handR: 42, handRy: -62 };

// Drawings are authored as deltas from rest for the hands, so one clip plays on both characters.
const d = (over = {}) => ({
  bodyY: 0, squash: 0, stretch: 0, lean: 0,
  handLx: REST_L.handLx, handLy: REST_L.handLy,
  handRx: REST_R.handR, handRy: REST_R.handRy,
  footL: 0, footR: 0,
  mouth: 'smile', brow: 'flat',
  handL: 'open', handR: 'open',
  ...over,
});

/* Idle: 8 drawings, one per half beat. Knees bend, bodyY 0→+6→0, squash .07 at the bottom,
   arms lag one drawing behind, feet planted. */
export const IDLE_CLIP = createDrawingClip({
  name: 'idle', loop: true,
  drawings: [
    d({ bodyY: 0, handLy: -62 }),
    d({ bodyY: 3, handLy: -60, squash: 0.02 }),
    d({ bodyY: 6, handLy: -57, squash: 0.07, handRx: 44, handRy: -60 }),
    d({ bodyY: 4, handLy: -59, squash: 0.04, handRx: 43, handRy: -62 }),
    d({ bodyY: 0, handLy: -62, mouth: 'smile', brow: 'up' }),
    d({ bodyY: 2, handLy: -61, handLx: -43 }),
    d({ bodyY: 5, handLy: -58, squash: 0.05, handLx: -41, handRx: 43 }),
    d({ bodyY: 2, handLy: -61, squash: 0.02 }),
  ],
});

/* Walk: contact, down, pass, up ×2. Stride 36 units, bodyY +5 at down and −7 at up, arms swing
   opposite in arcs, toes flip up at contact. */
export const WALK_CLIP = createDrawingClip({
  name: 'walk', loop: true,
  drawings: [
    d({ bodyY: 3, footL: -6, footR: 0, handLx: -30, handLy: -66, handRx: 52, handRy: -58, lean: 6 }),
    d({ bodyY: 5, footL: -2, footR: 0, squash: 0.05, handLx: -34, handLy: -64, handRx: 48, handRy: -60, lean: 7 }),
    d({ bodyY: 0, footL: 2, footR: -4, handLx: -40, handLy: -62, handRx: 44, handRy: -62, lean: 5 }),
    d({ bodyY: -7, footL: 0, footR: -8, stretch: 0.08, handLx: -46, handLy: -58, handRx: 40, handRy: -66, lean: 4 }),
    d({ bodyY: 3, footL: 0, footR: -6, handLx: -52, handLy: -58, handRx: 30, handRy: -66, lean: 6 }),
    d({ bodyY: 5, footL: 0, footR: -2, squash: 0.05, handLx: -48, handLy: -60, handRx: 34, handRy: -64, lean: 7 }),
    d({ bodyY: 0, footL: -4, footR: 2, handLx: -44, handLy: -62, handRx: 40, handRy: -62, lean: 5 }),
    d({ bodyY: -7, footL: -8, footR: 0, stretch: 0.08, handLx: -40, handLy: -66, handRx: 46, handRy: -58, lean: 4 }),
  ],
  // The two halves of the cycle mirror each other; the authored drawings above spell them out.
});

/* Start walk: two drawings, lean 8° back then 14° forward. */
export const START_WALK_CLIP = createDrawingClip({
  name: 'startWalk',
  drawings: [d({ lean: -8, bodyY: 2, mouth: 'o' }), d({ lean: 14, bodyY: -2, stretch: 0.06, mouth: 'smile' })],
});

/* Stop: feet skid, dust puff, body overshoots 12° and springs back twice. */
export const STOP_CLIP = createDrawingClip({
  name: 'stop',
  drawings: [
    d({ lean: 12, squash: 0.1, footL: -2, footR: -2, mouth: 'o', brow: 'down' }),
    d({ lean: 4, squash: 0.04, mouth: 'wobble' }),
    d({ lean: -5, squash: 0.02, mouth: 'smile' }),
    d({ lean: 2, mouth: 'smile' }),
  ],
});

/* Turn: squash .2, smear (body drawn wide, no face), pop out facing the other way. */
export const TURN_CLIP = createDrawingClip({
  name: 'turn',
  drawings: [
    d({ squash: 0.2, smear: 1, facing: 0, mouth: 'smile' }),
    d({ squash: 0.12, smear: 1, facing: 0 }),
    d({ facing: -1, lean: -4, mouth: 'grin' }),
  ],
});

/* Ink hop: anticipation 2, rise 2, apex 1, fall 2, land 4. */
export const HOP_CLIP = createDrawingClip({
  name: 'hop',
  drawings: [
    d({ squash: 0.12, bodyY: 4, mouth: 'grit', brow: 'down' }),
    d({ squash: 0.25, bodyY: 8, mouth: 'grit', brow: 'down', handLy: -52 }),
    d({ stretch: 0.3, bodyY: -10, footL: 10, footR: 8, mouth: 'o', brow: 'up', handLy: -78 }),
    d({ stretch: 0.24, bodyY: -18, footL: 14, footR: 10, mouth: 'o', brow: 'up', handLy: -84 }),
    d({ bodyY: -22, footL: 16, footR: 12, mouth: 'grin', brow: 'up', handL: 'splay', handR: 'splay' }),
    d({ bodyY: -12, footL: 8, footR: 6, stretch: 0.1, mouth: 'o', brow: 'up' }),
    d({ bodyY: -2, footL: 2, footR: 2, mouth: 'smile' }),
    d({ squash: 0.35, bodyY: 6, handL: 'splay', handR: 'splay', mouth: 'grin', brow: 'down' }),
    d({ squash: 0.12, bodyY: 2, mouth: 'smile', brow: 'up' }),
    d({ squash: 0.2, bodyY: 4, mouth: 'smile' }),
    d({ squash: 0.04, bodyY: 0, mouth: 'smile' }),
  ],
});

/* Tilly draws: holds her own head like a spear, tip to the ground, hips wiggle, tongue out,
   3 ghost tips as a smear. */
export const DRAW_CLIP = createDrawingClip({
  name: 'draw', loop: true,
  drawings: [
    d({ lean: 12, handLy: -30, handLx: -30, handR: 'grip', handRx: 20, handRy: -34, mouth: 'tongue', brow: 'down', hips: -3 }),
    d({ lean: 14, handLy: -28, handLx: -28, handR: 'grip', handRx: 22, handRy: -32, mouth: 'tongue', brow: 'down', hips: 3 }),
    d({ lean: 16, handLy: -26, handLx: -26, handR: 'grip', handRx: 24, handRy: -30, mouth: 'grin', brow: 'down', hips: -3, smearTips: 1 }),
    d({ lean: 14, handLy: -26, handLx: -26, handR: 'grip', handRx: 22, handRy: -32, mouth: 'tongue', brow: 'down', hips: 3, smearTips: 1 }),
    d({ lean: 12, handLy: -28, handLx: -28, handR: 'grip', handRx: 20, handRy: -34, mouth: 'tongue', brow: 'down', hips: -3 }),
    d({ lean: 13, handLy: -30, handLx: -30, handR: 'grip', handRx: 21, handRy: -33, mouth: 'grin', brow: 'down', hips: 2 }),
  ],
});

/* Mo erases: lies sideways, scrubs with the whole body ±20 units, cheeks puffed, crumbs spray. */
export const ERASE_CLIP = createDrawingClip({
  name: 'erase', loop: true,
  drawings: [
    d({ lean: 9, bodyY: 4, handRx: 62, handRy: -40, handR: 'grip', mouth: 'grit', brow: 'down', crumbs: 1 }),
    d({ lean: 11, bodyY: 6, squash: 0.08, handRx: 70, handRy: -36, handR: 'grip', mouth: 'grit', brow: 'down', crumbs: 2 }),
    d({ lean: 13, bodyY: 4, handRx: 76, handRy: -34, handR: 'grip', mouth: 'grin', brow: 'down', crumbs: 3 }),
    d({ lean: 11, bodyY: 2, handRx: 68, handRy: -38, handR: 'grip', mouth: 'grit', brow: 'down', crumbs: 2 }),
    d({ lean: 9, bodyY: 6, squash: 0.06, handRx: 60, handRy: -42, handR: 'grip', mouth: 'grit', brow: 'down', crumbs: 1 }),
    d({ lean: 10, bodyY: 3, handRx: 64, handRy: -40, handR: 'grip', mouth: 'grin', brow: 'down', crumbs: 2 }),
  ],
});

/* Out of ink / dust: turns out an empty pocket, shrugs, tip or shoulders droop. */
export const EMPTY_CLIP = createDrawingClip({
  name: 'empty',
  drawings: [
    d({ mouth: 'o', brow: 'up', handL: 'open', handR: 'open', handLy: -70, handRy: -70 }),
    d({ mouth: 'wobble', brow: 'worried', handLx: -30, handLy: -74, handRx: 30, handRy: -74 }),
    d({ squash: 0.1, mouth: 'wobble', brow: 'worried', handLy: -78, handRy: -78 }),
    d({ lean: -6, mouth: 'wobble', brow: 'down', handLy: -50, handRy: -50 }),
    d({ lean: -8, bodyY: 3, mouth: 'wobble', brow: 'down', handLy: -46, handRy: -46 }),
    d({ lean: -4, mouth: 'smile', brow: 'down', handLy: -52, handRy: -52 }),
  ],
});

/* Death: 10 drawings. Two frozen with an X mouth, then burst into shavings/crumbs, then a small
   see-through ghost with their gloves floats up and waves. */
export const DEATH_CLIP = createDrawingClip({
  name: 'death',
  drawings: [
    d({ mouth: 'x', brow: 'down', squash: 0.2, handL: 'splay', handR: 'splay' }),
    d({ mouth: 'x', brow: 'down', squash: 0.2, handL: 'splay', handR: 'splay', bodyY: 2 }),
    d({ mouth: 'x', brow: 'down', burst: 1, squash: 0.3 }),
    d({ mouth: 'x', burst: 2, squash: 0.2, handL: 'splay', handR: 'splay' }),
    d({ ghost: 0.25, mouth: 'smile', brow: 'up' }),
    d({ ghost: 0.5, mouth: 'smile', brow: 'up', handR: 'splay' }),
    d({ ghost: 0.7, mouth: 'smile', brow: 'up', handR: 'open' }),
    d({ ghost: 0.85, mouth: 'smile', brow: 'up', handR: 'splay' }),
    d({ ghost: 0.95, mouth: 'smile', brow: 'up', handR: 'open' }),
    d({ ghost: 1, mouth: 'smile', brow: 'up', handR: 'splay' }),
  ],
});

/* Respawn: crumbs fly back together, shake like a wet dog, thumbs up. */
export const RESPAWN_CLIP = createDrawingClip({
  name: 'respawn',
  drawings: [
    d({ ghost: 0.8, mouth: 'o', brow: 'up', shake: 1 }),
    d({ ghost: 0.4, mouth: 'o', brow: 'up', shake: 2 }),
    d({ ghost: 0.1, mouth: 'grit', brow: 'down', shake: 3 }),
    d({ squash: 0.2, mouth: 'grit', brow: 'down', shake: -2 }),
    d({ squash: 0.1, mouth: 'wobble', brow: 'up', shake: 2 }),
    d({ mouth: 'smile', brow: 'up', shake: -1 }),
    d({ mouth: 'grin', brow: 'up', handR: 'thumb', handRy: -70 }),
    d({ mouth: 'grin', brow: 'up', handR: 'thumb', handRy: -72 }),
  ],
});

/* At own door: taps a foot and looks for the partner. */
export const DOOR_CLIP = createDrawingClip({
  name: 'door', loop: true,
  drawings: [
    d({ mouth: 'smile', brow: 'up', footR: -3, handRx: 44, handRy: -58 }),
    d({ mouth: 'smile', brow: 'up', footR: 0, handRx: 46, handRy: -60 }),
    d({ mouth: 'o', brow: 'up', footR: -3, handRx: 44, handRy: -58, look: 0.6 }),
    d({ mouth: 'smile', brow: 'up', footR: 0, handRx: 46, handRy: -60, look: 0.6 }),
  ],
});

/* Both at doors: run together, jump, high five with a star-shaped paper burst, iris closes. */
export const BOTH_DOORS_CLIP = createDrawingClip({
  name: 'bothDoors',
  drawings: [
    d({ lean: 12, footL: -6, handLx: -34, handRx: 50, mouth: 'grin' }),
    d({ lean: 14, footR: -6, handLx: -40, handRx: 44, mouth: 'grin' }),
    d({ lean: 10, footL: -4, mouth: 'grin', brow: 'up' }),
    d({ stretch: 0.2, bodyY: -12, footL: 10, footR: 10, handLy: -80, handRy: -80, mouth: 'grin' }),
    d({ bodyY: -16, handLy: -86, handRy: -86, mouth: 'grin' }),
    d({ bodyY: -10, handLy: -84, handRy: -84, mouth: 'grin' }),
    d({ bodyY: -4, handLy: -80, handRy: -80, mouth: 'grin' }),
    d({ bodyY: 2, handLy: -76, handRy: -76, mouth: 'grin', burst: 1 }),
    d({ bodyY: 0, handLy: -74, handRy: -74, mouth: 'grin', burst: 2 }),
    d({ bodyY: 0, handLy: -70, handRy: -70, mouth: 'grin', burst: 2 }),
    d({ bodyY: 0, handLy: -70, handRy: -70, mouth: 'grin', burst: 1 }),
    d({ bodyY: 0, handLy: -70, handRy: -70, mouth: 'grin' }),
  ],
});

/* Partner reaction: when one dies the other covers their eyes and peeks. */
export const PARTNER_CLIP = createDrawingClip({
  name: 'partner',
  drawings: [
    d({ mouth: 'o', brow: 'worried', handLy: -104, handRy: -104, handL: 'open', handR: 'open', lean: -4 }),
    d({ mouth: 'wobble', brow: 'worried', handLy: -106, handRy: -106, handL: 'open', handR: 'open', lean: -2 }),
    d({ mouth: 'o', brow: 'up', handLy: -92, handRy: -92, handL: 'open', handR: 'open', lean: 2 }),
    d({ mouth: 'o', brow: 'worried', handLy: -104, handRy: -104, handL: 'open', handR: 'open', lean: -1 }),
  ],
});

/* Idle gags after 6 s without input (spec §4). Sixteen drawings each. */
const gag = (pose) => createDrawingClip({ name: pose.name, drawings: pose.drawings });

export const GAG_TILLY_MOUSTACHE = gag({
  name: 'gagTillyMoustache',
  drawings: [
    d({ lean: 14, handR: 'grip', handRx: 26, handRy: -96, mouth: 'sly', brow: 'up' }),
    d({ lean: 16, handR: 'grip', handRx: 30, handRy: -94, mouth: 'sly', brow: 'up' }),
    d({ lean: 18, handR: 'grip', handRx: 34, handRy: -92, mouth: 'grin', brow: 'up' }),
    d({ lean: 16, handR: 'grip', handRx: 30, handRy: -94, mouth: 'sly', brow: 'up' }),
    d({ lean: 12, handR: 'grip', handRx: 26, handRy: -96, mouth: 'sly', brow: 'up' }),
    d({ lean: 10, handR: 'grip', handRx: 24, handRy: -98, mouth: 'sly', brow: 'up' }),
    d({ lean: -6, mouth: 'grin', brow: 'up', handL: 'splay', handR: 'splay' }),
    d({ lean: -8, mouth: 'grin', brow: 'up', handL: 'splay', handR: 'splay', bodyY: -3 }),
    d({ lean: 4, mouth: 'sly', brow: 'up' }),
    d({ lean: 2, mouth: 'sly', brow: 'up' }),
    d({ lean: 0, mouth: 'grin', brow: 'up' }),
    d({ lean: 6, mouth: 'grin', brow: 'up', handLy: -70 }),
    d({ lean: 6, mouth: 'grin', brow: 'up', handLy: -66 }),
    d({ lean: 4, mouth: 'smile', brow: 'up' }),
    d({ lean: 2, mouth: 'smile', brow: 'up' }),
    d({ lean: 0, mouth: 'smile', brow: 'flat' }),
  ],
});

export const GAG_TILLY_BALANCE = gag({
  name: 'gagTillyBalance',
  drawings: [
    d({ lean: -4, bodyY: -6, footL: 4, footR: 4, mouth: 'o', brow: 'up' }),
    d({ lean: 3, bodyY: -8, footL: 6, footR: 6, mouth: 'o', brow: 'up' }),
    d({ lean: -3, bodyY: -10, footL: 8, footR: 8, mouth: 'o', brow: 'up', handL: 'splay', handR: 'splay' }),
    d({ lean: 4, bodyY: -10, footL: 10, footR: 10, mouth: 'grin', brow: 'up', handL: 'splay', handR: 'splay' }),
    d({ lean: -6, bodyY: -8, footL: 8, footR: 8, mouth: 'grin', brow: 'up' }),
    d({ lean: 8, bodyY: -6, footL: 6, footR: 6, mouth: 'o', brow: 'worried' }),
    d({ lean: 16, bodyY: 0, footL: 0, footR: 2, mouth: 'o', brow: 'worried' }),
    d({ lean: 26, bodyY: 4, squash: 0.1, mouth: 'o', brow: 'worried' }),
    d({ lean: 40, bodyY: 8, squash: 0.2, mouth: 'x', brow: 'down' }),
    d({ lean: 60, bodyY: 14, squash: 0.3, mouth: 'x', brow: 'down', burst: 1 }),
    d({ lean: 80, bodyY: 20, squash: 0.3, mouth: 'x', burst: 1 }),
    d({ lean: 70, bodyY: 16, squash: 0.2, mouth: 'wobble', brow: 'worried' }),
    d({ lean: 40, bodyY: 8, squash: 0.1, mouth: 'wobble' }),
    d({ lean: 16, bodyY: 3, mouth: 'wobble', brow: 'worried' }),
    d({ lean: 6, bodyY: 0, mouth: 'smile' }),
    d({ lean: 0, bodyY: 0, mouth: 'smile' }),
  ],
});

export const GAG_MO_RUB = gag({
  name: 'gagMoRub',
  drawings: [
    d({ lean: 12, handR: 'grip', handRx: 40, handRy: -96, mouth: 'sly', brow: 'down' }),
    d({ lean: 14, handR: 'grip', handRx: 44, handRy: -94, mouth: 'sly', brow: 'down' }),
    d({ lean: 16, handR: 'grip', handRx: 48, handRy: -92, mouth: 'grit', brow: 'down' }),
    d({ lean: 14, handR: 'grip', handRx: 44, handRy: -94, mouth: 'sly', brow: 'down' }),
    d({ lean: 12, handR: 'grip', handRx: 40, handRy: -96, mouth: 'smile', brow: 'up' }),
    d({ lean: 8, mouth: 'smile', brow: 'up', handRx: 44, handRy: -70 }),
    d({ lean: 4, mouth: 'grin', brow: 'up' }),
    d({ lean: 0, mouth: 'grin', brow: 'up', bodyY: -2 }),
    d({ lean: 0, mouth: 'smile', brow: 'flat' }),
    d({ lean: 0, mouth: 'smile', brow: 'flat' }),
    d({ lean: -2, mouth: 'smile', brow: 'flat' }),
    d({ lean: 0, mouth: 'smile', brow: 'flat' }),
    d({ lean: 0, mouth: 'smile', brow: 'flat' }),
    d({ lean: 0, mouth: 'smile', brow: 'flat' }),
    d({ lean: 0, mouth: 'smile', brow: 'flat' }),
    d({ lean: 0, mouth: 'smile', brow: 'flat' }),
  ],
});

export const GAG_MO_SNEEZE = gag({
  name: 'gagMoSneeze',
  drawings: [
    d({ mouth: 'o', brow: 'up', bodyY: 2 }),
    d({ mouth: 'o', brow: 'up', bodyY: 4, squash: 0.06 }),
    d({ squash: 0.2, bodyY: 6, mouth: 'grit', brow: 'down' }),
    d({ squash: 0.3, bodyY: 8, mouth: 'grit', brow: 'down' }),
    d({ stretch: 0.2, bodyY: -6, mouth: 'grin', brow: 'up', burst: 2, crumbs: 3 }),
    d({ bodyY: -10, stretch: 0.1, mouth: 'grin', brow: 'up', crumbs: 3 }),
    d({ bodyY: -4, mouth: 'smile', brow: 'up', crumbs: 2 }),
    d({ bodyY: 0, mouth: 'smile', brow: 'up', crumbs: 1 }),
    d({ mouth: 'smile', brow: 'flat' }),
    d({ mouth: 'smile', brow: 'flat' }),
    d({ mouth: 'o', brow: 'up' }),
    d({ mouth: 'smile', brow: 'flat' }),
    d({ mouth: 'smile', brow: 'flat' }),
    d({ mouth: 'smile', brow: 'flat' }),
    d({ mouth: 'smile', brow: 'flat' }),
    d({ mouth: 'smile', brow: 'flat' }),
  ],
});

// Every clip the cast can play, by name (the sheet in scripts/preview-clips.mjs walks this list).
export const CLIPS = Object.freeze({
  idle: IDLE_CLIP,
  walk: WALK_CLIP,
  startWalk: START_WALK_CLIP,
  stop: STOP_CLIP,
  turn: TURN_CLIP,
  hop: HOP_CLIP,
  draw: DRAW_CLIP,
  erase: ERASE_CLIP,
  empty: EMPTY_CLIP,
  death: DEATH_CLIP,
  respawn: RESPAWN_CLIP,
  door: DOOR_CLIP,
  bothDoors: BOTH_DOORS_CLIP,
  partner: PARTNER_CLIP,
  gagTillyMoustache: GAG_TILLY_MOUSTACHE,
  gagTillyBalance: GAG_TILLY_BALANCE,
  gagMoRub: GAG_MO_RUB,
  gagMoSneeze: GAG_MO_SNEEZE,
});

// The clips each role owns (both characters share the locomotion vocabulary).
export const ROLE_CLIPS = Object.freeze({
  pencil: Object.freeze(['idle', 'walk', 'startWalk', 'stop', 'turn', 'hop', 'draw', 'empty', 'death', 'respawn', 'door', 'bothDoors', 'partner', 'gagTillyMoustache', 'gagTillyBalance']),
  eraser: Object.freeze(['idle', 'walk', 'startWalk', 'stop', 'turn', 'hop', 'erase', 'empty', 'death', 'respawn', 'door', 'bothDoors', 'partner', 'gagMoRub', 'gagMoSneeze']),
});

/* ------------------------------------------------------------------ state -> clip (spec §4) */
// The animation manager's state names, mapped onto the sheet. A role only plays a clip it owns
// (ROLE_CLIPS), which is why the eraser never runs Tilly's draw and vice versa.
export const STATE_CLIPS = Object.freeze({
  idle: 'idle', idle1: 'idle', idle2: 'idle', lookUp: 'idle', lookDown: 'idle', waiting: 'idle',
  confused: 'idle', frustrated: 'idle', happy: 'idle',
  walk: 'walk', run: 'walk',
  startWalk: 'startWalk', stopWalk: 'stop', turn: 'turn',
  jump: 'hop', fall: 'hop', land: 'stop', hardLand: 'stop', surprised: 'hop',
  drawStart: 'draw', drawLoop: 'draw', drawStop: 'draw', drawFail: 'empty', lowDust: 'empty', hurt: 'empty',
  eraseStart: 'erase', eraseLoop: 'erase', eraseStop: 'erase',
  death: 'death', respawn: 'respawn', levelStart: 'respawn',
  doorEnter: 'door', doorExit: 'door', portalEnter: 'door', portalExit: 'door',
  victory: 'partner',
});

/* ------------------------------------------------------------------ legacy named clips */
// Kept for the animation manager's existing jump/erase overlays; the sheet above supersedes them.
export const TILLY_JUMP_CLIP = createAnimationClip({
  name: 'tilly-jump',
  duration: 0.65,
  tracks: {
    squash: [[0, 0], [0.12, -0.18, 'easeIn'], [0.25, 0.1, 'backOut'], [0.65, 0, 'easeOut']],
    tilt: [[0, 0], [0.12, -0.08, 'easeIn'], [0.35, 0.12, 'easeOut'], [0.65, 0]],
    armLift: [[0, 0], [0.15, 0.8, 'easeOut'], [0.65, 0, 'easeInOut']],
  },
});

export const MO_ERASE_CLIP = createAnimationClip({
  name: 'mo-erase',
  duration: 0.48,
  loop: true,
  tracks: {
    squash: [[0, 0], [0.12, -0.1, 'easeInOut'], [0.24, 0.04, 'easeOut'], [0.48, 0]],
    scrub: [[0, -0.7], [0.12, 0.9, 'easeInOut'], [0.24, -0.7, 'easeInOut'], [0.48, -0.7]],
    sleeveFlex: [[0, 0], [0.12, 0.18, 'easeOut'], [0.24, -0.08, 'easeIn'], [0.48, 0]],
  },
});
