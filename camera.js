// The camera on wide stages and bosses (§6.3). Rules, not pixels: this module returns where the
// camera should be in tile units, and `app.js` turns that into a transform.
//
//   • stage height stays 12, and 24 columns are on screen
//   • follow the midpoint of the two players with a 1.5-tile dead zone, clamped to the stage
//   • players cannot move farther than 20 tiles apart
//   • on death in a 48-wide stage, respawn at the last checkpoint: the first floor cell after
//     column 24, keeping erased tiles and ink
//   • impact shake is 0.15 tile for 180 ms
//   • push in 1.15x on clears and boss entrances, with black letterbox bars for cutscenes

export const VIEW_COLS = 24;
export const DEAD_ZONE = 1.5;
export const MAX_APART = 20;
export const SHAKE_AMOUNT = 0.15;
export const SHAKE_MS = 180;
export const PUSH_IN = 1.15;
export const CHECKPOINT_COLUMN = 24;

export function viewWidth(stageWidth) {
  return Math.min(VIEW_COLS, Math.max(1, stageWidth));
}

// The furthest left the camera may sit, in tiles, so the view never leaves the stage.
export function maxCameraX(stageWidth) {
  return Math.max(0, stageWidth - viewWidth(stageWidth));
}

export function clampCameraX(x, stageWidth) {
  return Math.max(0, Math.min(maxCameraX(stageWidth), x));
}

export function createCamera(stageWidth = VIEW_COLS) {
  return {
    stageWidth,
    x: clampCameraX(0, stageWidth),
    // Centre of the view, in tiles, so the dead zone can be applied around it.
    centre: viewWidth(stageWidth) / 2,
    zoom: 1,
    zoomTarget: 1,
    shake: 0,
    shakeLeft: 0,
    letterbox: 0,
    letterboxTarget: 0,
  };
}

// A 48-wide stage (or a boss arena that names one) scrolls; anything 24 wide or narrower does not.
export function cameraScrolls(level) {
  return !!level && ((level.width || 0) > VIEW_COLS || !!level.boss);
}

// §6.3: keep the two players within 20 tiles of each other. The one who is further ahead is held
// back to the limit; returns the correction applied to each so the caller can move the bodies.
export function limitSeparation(pencilX, eraserX) {
  const dx = pencilX - eraserX;
  if (Math.abs(dx) <= MAX_APART) return { pencil: 0, eraser: 0 };
  const over = Math.abs(dx) - MAX_APART;
  const sign = dx > 0 ? 1 : -1;
  // The trailing player is pulled along: a player never gets dragged backwards through a hazard.
  return dx > 0 ? { pencil: 0, eraser: sign * over } : { pencil: -sign * over, eraser: 0 };
}

// One frame of follow. `dt` is seconds; `players` are the two bodies in tile units.
export function followCamera(cam, players, dt) {
  const w = viewWidth(cam.stageWidth);
  const mid = (players.pencil.x + players.eraser.x) / 2;
  // Dead zone: the camera only wakes up when the midpoint leaves a 1.5-tile band.
  const centre = cam.x + w / 2;
  const off = mid - centre;
  if (Math.abs(off) > DEAD_ZONE) {
    const want = mid - Math.sign(off) * DEAD_ZONE - w / 2;
    // Smooth, so a jump does not snap the picture; clamped to the stage.
    const k = 1 - Math.pow(0.0015, Math.min(0.1, Math.max(0, dt)));
    cam.x += (clampCameraX(want, cam.stageWidth) - cam.x) * (cam.stageWidth > w ? k : 1);
    cam.x = clampCameraX(cam.x, cam.stageWidth);
  }
  cam.centre = cam.x + w / 2;
  // Zoom eases toward its target; the push-in is 1.15x.
  cam.zoom += (cam.zoomTarget - cam.zoom) * Math.min(1, Math.max(0, dt) * 6);
  // Shake decays over 180 ms.
  if (cam.shakeLeft > 0) {
    cam.shakeLeft = Math.max(0, cam.shakeLeft - dt * 1000);
    cam.shake = cam.shakeLeft > 0 ? SHAKE_AMOUNT * (cam.shakeLeft / SHAKE_MS) : 0;
  } else {
    cam.shake = 0;
  }
  cam.letterbox += (cam.letterboxTarget - cam.letterbox) * Math.min(1, Math.max(0, dt) * 8);
  return cam;
}

/* ------------------------------------------------------------------ automatic zoom
 * The camera frames the pair on its own: closer when they stand together on the same step, wider
 * when they split or the stage is a big one. There is no manual zoom control in the game; this is
 * the only zoom the player sees. The rules are pure functions so the tests can check them.
 */
// `min` is 1: the board is already fitted to the screen, so the automatic zoom only ever moves in
// from the full frame, never out past it (which would shrink the board inside black margins).
export const AUTO_ZOOM = Object.freeze({ min: 1.0, max: 1.12, pad: 3.2, gain: 0.06 });

// How tight a stage wants to be framed by default: a big 48-wide area stays wide, a boss arena
// leaves room for the fight, and the two small opener stages frame a little closer.
export function levelZoomBias(level) {
  const id = (level && level.id) || 1;
  const W = (level && level.width) || 24;
  if (level && level.boss) return 1.0;
  if (W >= 48) return 1.0;
  if (W > 24) return 1.005;
  return id <= 2 ? 1.055 : 1.025;
}

// The zoom target in tiles-to-pixels scale for the current level and the pair's position. It is
// never closer than the fit that keeps both bodies inside the frame with AUTO_ZOOM.pad to spare.
export function autoZoomTarget(level, players) {
  const W = (level && level.width) || 24;
  const px = players && players.pencil ? players.pencil.x : 1.5;
  const ex = players && players.eraser ? players.eraser.x : 2.5;
  const py = players && players.pencil && Number.isFinite(players.pencil.y) ? players.pencil.y : 11;
  const ey = players && players.eraser && Number.isFinite(players.eraser.y) ? players.eraser.y : 11;
  const sep = Math.abs(px - ex);
  const dy = Math.abs(py - ey);
  // 1 side by side on the same floor, 0 once they are 8 tiles apart or on different ledges.
  const together = Math.max(0, Math.min(1, 1 - sep / 8)) * Math.max(0, Math.min(1, 1 - dy / 4));
  const want = levelZoomBias(level) + AUTO_ZOOM.gain * together;
  const fit = W / (sep + AUTO_ZOOM.pad);   // the widest zoom at which both stay on screen
  const target = Math.min(want, fit);
  if (target < AUTO_ZOOM.min) return Math.max(0.5, target);   // keep both visible even if far apart
  return Math.min(AUTO_ZOOM.max, target);
}

// The tile column the zoom is centred on: the midpoint of the pair, clamped so the zoomed view
// never leaves the stage and both players remain inside it.
export function autoZoomFocus(level, players, zoom = 1) {
  const W = (level && level.width) || 24;
  const visible = W / Math.max(0.01, zoom);
  if (visible >= W) return W / 2;
  const px = players && players.pencil ? players.pencil.x : W / 2;
  const ex = players && players.eraser ? players.eraser.x : W / 2;
  const half = visible / 2;
  return Math.max(half, Math.min(W - half, (px + ex) / 2));
}

// The horizontal slice of the stage the player actually sees at this zoom.
export function autoZoomWindow(level, players, zoom) {
  const W = (level && level.width) || 24;
  const visible = W / Math.max(0.01, zoom);
  const focus = autoZoomFocus(level, players, zoom);
  return { left: focus - visible / 2, right: focus + visible / 2, visible, zoom };
}

export function createAutoZoom() {
  return { zoom: 1, target: 1, focusX: 0, ready: false };
}

// One frame of automatic zoom: ease toward the target (the same exponential feel as the follow
// camera), then place the focus point. `dt` is seconds.
export function stepAutoZoom(state, level, players, dt) {
  const target = autoZoomTarget(level, players);
  const d = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0));
  if (!state.ready) { state.zoom = target; state.ready = true; }
  else state.zoom += (target - state.zoom) * (1 - Math.exp(-3.2 * d));
  state.target = target;
  state.focusX = autoZoomFocus(level, players, state.zoom);
  return state;
}

// §6.3: impact shake, 0.15 tile for 180 ms.
export function impact(cam, amount = SHAKE_AMOUNT) {
  cam.shakeLeft = SHAKE_MS;
  cam.shake = amount;
  return cam;
}

export function pushIn(cam, on) {
  cam.zoomTarget = on ? PUSH_IN : 1;
  return cam;
}

export function letterbox(cam, on) {
  cam.letterboxTarget = on ? 1 : 0;
  return cam;
}

// Screen-space shake for the frame, in tiles, deterministic from the clock.
export function shakeOffset(cam, timeSeconds) {
  if (!cam.shake) return { x: 0, y: 0 };
  return {
    x: Math.sin(timeSeconds * 91.7) * cam.shake,
    y: Math.cos(timeSeconds * 73.3) * cam.shake * 0.7,
  };
}

// Letterbox bars in pixels for a letterbox value of 0..1.
export function letterboxBars(cam, heightPx) {
  const bar = Math.round((heightPx * 0.12) * Math.max(0, Math.min(1, cam.letterbox)));
  return { top: bar, bottom: bar };
}

// §6.3: the checkpoint is the first floor cell after column 24. On a narrow stage there is no
// checkpoint, so a death puts the pair back at their start.
export function checkpointAfter(level) {
  if (!level || (level.width || 0) <= CHECKPOINT_COLUMN) return null;
  const row = (level.height || 12) - 1;
  const tiles = level.tiles || [];
  for (let x = CHECKPOINT_COLUMN; x < level.width - 1; x++) {
    const rowTiles = tiles[row];
    if (!rowTiles) break;
    const code = typeof rowTiles === 'string' ? rowTiles[x] : rowTiles[x];
    // Floor cells are solid ground: anything but air. A pit or a spike is not a checkpoint.
    if (code && code !== '.' && code !== '^' && code !== ' ') return { x, y: row };
  }
  return null;
}