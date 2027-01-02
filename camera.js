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
