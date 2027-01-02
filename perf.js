// Resolution that follows the device: a TV browser that cannot hold 60 fps draws fewer pixels,
// and one with headroom gets them back. The picture looks the same, it just fills fewer pixels.
export const MIN_RENDER_SCALE = 0.6;
export const SLOW_FRAME_MS = 24;
export const FAST_FRAME_MS = 14;

export function clampScale(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.max(MIN_RENDER_SCALE, Math.min(1, n));
}

// One step of the ladder. `avgMs` is the smoothed frame time in milliseconds.
export function chooseRenderScale(scale, avgMs) {
  const now = clampScale(scale);
  const ms = Number(avgMs);
  if (!Number.isFinite(ms) || ms <= 0) return now;
  if (ms > SLOW_FRAME_MS) return clampScale(now - 0.15);
  if (ms < FAST_FRAME_MS) return clampScale(now + 0.1);
  return now;
}
