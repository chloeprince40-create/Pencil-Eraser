// animation-manager.js — the motion director for the TV view.
// Keeps every animated channel (character anticipation, squash & stretch, blink, tool-use poses,
// world-element cycles, camera breathing and impact shake, screen transitions) in one place so the
// whole scene moves as one fluid piece instead of a collection of static drawings.
//
// Pure state machine (no DOM, no Web Audio), driven by dt in seconds from the TV loop.

export const BLINK_MIN = 2.1;
export const BLINK_SPAN = 2.6;
export const BLINK_DUR = 0.13;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const approach = (cur, target, dt, speed) => cur + (target - cur) * (1 - Math.exp(-dt * speed));

export function createAnimator() {
  const char = {
    pencil: freshChar('pencil'),
    eraser: freshChar('eraser'),
  };
  const world = {
    time: 0,
    shake: 0,
    shakeX: 0,
    shakeY: 0,
    flash: 0,
    wipe: 1,        // 0 = fully covered by the intro sheet, 1 = gone
    transition: 0,  // level-change curtain, 1 = covered
    light: 0,
    pulse: 0,
  };
  const camera = { zoom: 1, x: 0, y: 0, tilt: 0 };
  // Every channel below is a method on this object, so the caller never has to pass the director
  // in: the returned animator is self-bound and safe to hand around.
  const api = { char, world, camera };
  api.update = (dt, players, tools, opts) => update(api, dt, players, tools, opts);
  api.reset = () => reset(api);
  api.impact = (strength) => impact(api, strength);
  api.startLevel = () => startLevel(api);
  return api;
}

export function freshChar(kind) {
  return {
    kind, x: 0, y: 0, vx: 0, onGround: true, ground: true,
    walk: 0, squash: 0, stretch: 0, lean: 0, face: 1,
    blinkT: BLINK_MIN, blinkLeft: 0, blinking: false, look: 0,
    expression: 'idle', tool: 0, hop: 0, cheer: 0, pop: 1,
    dustT: 0,
  };
}

function reset(self) {
  self.char.pencil = freshChar('pencil');
  self.char.eraser = freshChar('eraser');
  self.world.time = 0;
  self.world.shake = 0;
  self.world.flash = 0;
  self.world.pulse = 0;
}

function startLevel(self) {
  self.world.wipe = 0;
  self.world.transition = 0;
  self.world.flash = 0.35;
  self.char.pencil.pop = 0.0001;
  self.char.eraser.pop = 0.0001;
  self.char.pencil.dustT = 0;
  self.char.eraser.dustT = 0.1;
}

function impact(self, strength = 1) {
  self.world.shake = Math.max(self.world.shake, clamp(strength, 0, 2));
  self.world.flash = Math.max(self.world.flash, clamp(strength * 0.25, 0, 0.5));
}

// Called once per rendered frame. `players` holds the live simulation positions; `tools` holds
// { pencil: bool, eraser: bool } for active draw / rub; `won` and `dead` come from the state.
function update(self, dt, players, tools, opts = {}) {
  dt = clamp(dt || 0, 0, 0.05);
  const W = self.world;
  W.time += dt;
  W.shake *= Math.exp(-dt * 9);
  W.flash *= Math.exp(-dt * 4);
  W.wipe = Math.min(1, W.wipe + dt / 0.95);
  const targetTrans = opts.transition ? 1 : 0;
  W.transition = approach(W.transition, targetTrans, dt, 8);
  W.shakeX = W.shake > 0.005 ? Math.sin(W.time * 91) * W.shake * 0.19 : 0;
  W.shakeY = W.shake > 0.005 ? Math.cos(W.time * 73) * W.shake * 0.14 : 0;
  W.light = (W.time * 0.11) % 1;
  W.pulse = 0.5 + 0.5 * Math.sin(W.time * 2.4);

  // Gentle camera breathing, a slight lean toward the midpoint of the two players, and a tiny
  // celebratory zoom on a clear. All values are fractions of a tile, so board coordinates stay intact.
  const p = players.pencil, e = players.eraser;
  const mid = ((p ? p.x : 8) + (e ? e.x : 8)) / 2 - 8;
  const c = self.camera;
  c.x = approach(c.x, mid * 0.012, dt, 2.5);
  c.y = approach(c.y, Math.sin(W.time * 0.55) * 0.01, dt, 2);
  c.tilt = approach(c.tilt, Math.sin(W.time * 0.3) * 0.0025, dt, 2);
  c.zoom = approach(c.zoom, opts.won ? 1.018 : 1, dt, 3);

  for (const kind of ['pencil', 'eraser']) {
    const a = self.char[kind];
    const pl = players[kind];
    if (!pl) continue;
    const spd = Math.abs(pl.vx || 0);
    const landed = !!pl.onGround && !a.ground;
    a.ground = !!pl.onGround;
    a.x = pl.x; a.y = pl.y; a.vx = pl.vx || 0;
    if (landed) {
      a.squash = 1;
      a.stretch = 0;
      a.dustT = 0;
    }
    a.squash *= Math.exp(-dt * 12);
    a.hop = landed ? 0.55 : Math.max(0, a.hop - dt * 3);
    a.pop = a.pop >= 1 ? 1 : Math.min(1, a.pop + dt * 2.6);
    a.dustT += dt;
    const moving = spd > 0.2 && !!pl.onGround;
    if (spd > 0.2) a.face = pl.vx > 0 ? 1 : -1;
    if (moving) a.walk += dt * spd * 4.4;
    // Anticipation lean: the body leans into its direction of travel and eases back on stopping.
    const leanTarget = moving ? a.face * 0.08 : (tools[kind] && kind === 'pencil' ? -0.10 : 0);
    a.lean = approach(a.lean, leanTarget, dt, 10);
    // Eyes glance in the direction of travel, with an occasional idle glance around.
    const idleLook = Math.sin(W.time * 0.85 + (kind === 'pencil' ? 0 : 2.1)) * 0.6;
    a.look = approach(a.look, moving ? a.face * 0.9 : idleLook, dt, 6);
    // Blinking on an irregular but lively schedule.
    a.blinkT -= dt;
    a.blinkLeft = Math.max(0, a.blinkLeft - dt);
    if (a.blinkT <= 0) {
      a.blinkLeft = BLINK_DUR;
      a.blinkT = BLINK_MIN + Math.random() * BLINK_SPAN;
    }
    a.blinking = a.blinkLeft > 0;
    // Tool poses: the pencil scribbles with a quick writing rhythm; the eraser scrubs side to side.
    a.tool = approach(a.tool, tools[kind] ? 1 : 0, dt, 11);
    a.expression = opts.dead ? 'startled' : opts.won ? 'cheer' : tools[kind] ? 'focus' : moving ? 'eager' : 'idle';
    a.cheer = opts.won ? Math.abs(Math.sin(W.time * 9 + (kind === 'pencil' ? 0 : 1.2))) : 0;
  }
  return self;
}

export function easeOutBack(u) {
  if (u <= 0) return 0.0001;
  if (u >= 1) return 1;
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}
