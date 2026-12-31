// animation-clips.js — small deterministic keyframe primitives for authored character acting.
// This module is presentation-only: it does not read physics, DOM state, or wall-clock time.

const clamp01 = (value) => Math.max(0, Math.min(1, value));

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

export function sampleClip(clip, timeSeconds) {
  const time = clip.loop
    ? ((Math.max(0, timeSeconds) % clip.duration) + clip.duration) % clip.duration
    : Math.max(0, Math.min(clip.duration, timeSeconds));
  const pose = {};
  for (const [channel, track] of Object.entries(clip.tracks)) pose[channel] = sampleTrack(track, time);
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
    get time() { return time; },
    get playing() { return playing; },
    get finished() { return !clip.loop && !playing && time >= clip.duration; },
  };
}

// First authored acting beats. Channel names deliberately match existing character pose channels
// so the director can blend these values into its current renderer without changing simulation.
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
