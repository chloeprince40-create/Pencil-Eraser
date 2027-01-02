// animation-manager.js — the motion director for the TV view.
import { createClipPlayer, CLIPS, ROLE_CLIPS, STATE_CLIPS, TILLY_JUMP_CLIP, MO_ERASE_CLIP } from './animation-clips.js';
//
// This is the animated cartoon (§7 of the brief): every character runs a state machine with
// anticipation, action and follow-through, the rest of the world has its own channels, and the
// camera stages all of it. The director is pure state (no DOM, no Web Audio) and is driven by dt
// from the TV loop, so the same code runs in `node --test`.
//
// States are chosen by priority (§73), never by declaration order: death beats a cinematic, a
// cinematic beats a hurt, tool work beats a jump, a jump beats walking, and idle is only what is
// left over. Movement between states is blended (§74) instead of hard-switched.

export const BLINK_MIN = 2.1;
export const BLINK_SPAN = 2.6;
export const BLINK_DUR = 0.13;

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const approach = (cur, target, dt, speed) => cur + (target - cur) * (1 - Math.exp(-dt * speed));
const easeOut = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
const easeIn = (u) => Math.pow(clamp(u, 0, 1), 3);
const easeInOut = (u) => { const t = clamp(u, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeOutBack = (u) => { if (u <= 0) return 0.0001; if (u >= 1) return 1; const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
const spring = (u) => { const t = clamp(u, 0, 1); return 1 - Math.cos(t * Math.PI * 3.2) * Math.exp(-t * 5.5); };

// ---- the state vocabulary (§8, §9) -------------------------------------------------------------
export const STATES = Object.freeze({
  IDLE: 'idle',
  IDLE_VARIATION_1: 'idle1',
  IDLE_VARIATION_2: 'idle2',
  LOOK_UP: 'lookUp',
  LOOK_DOWN: 'lookDown',
  WALK: 'walk',
  RUN: 'run',
  START_WALK: 'startWalk',
  STOP_WALK: 'stopWalk',
  TURN: 'turn',
  JUMP: 'jump',
  FALL: 'fall',
  LAND: 'land',
  HARD_LAND: 'hardLand',
  DRAW_START: 'drawStart',
  DRAW_LOOP: 'drawLoop',
  DRAW_STOP: 'drawStop',
  DRAW_FAIL: 'drawFail',
  ERASE_START: 'eraseStart',
  ERASE_LOOP: 'eraseLoop',
  ERASE_STOP: 'eraseStop',
  LOW_DUST: 'lowDust',
  HURT: 'hurt',
  DEATH: 'death',
  RESPAWN: 'respawn',
  WAITING: 'waiting',
  LOOK_PARTNER: 'lookPartner',
  SURPRISED: 'surprised',
  CONFUSED: 'confused',
  FRUSTRATED: 'frustrated',
  HAPPY: 'happy',
  VICTORY: 'victory',
  DOOR_ENTER: 'doorEnter',
  DOOR_EXIT: 'doorExit',
  PORTAL_ENTER: 'portalEnter',
  PORTAL_EXIT: 'portalExit',
  LEVEL_START: 'levelStart',
  LEVEL_COMPLETE: 'levelComplete',
});

// §73: the priority ladder. Higher wins; equal priority may take over so a state can chain into
// the next one (startWalk → walk → stopWalk).
const PRIORITY = {
  death: 100,
  levelStart: 92,
  levelComplete: 90,
  doorEnter: 88, doorExit: 86, portalEnter: 84, portalExit: 82,
  victory: 80,
  hurt: 70,
  respawn: 66,
  drawStart: 62, drawLoop: 60, drawStop: 58, drawFail: 57,
  eraseStart: 62, eraseLoop: 60, eraseStop: 58, lowDust: 55,
  jump: 50, fall: 48,
  hardLand: 46, land: 44,
  turn: 42,
  startWalk: 40, run: 39, stopWalk: 38, walk: 36,
  lookPartner: 30, waiting: 26,
  surprised: 22, confused: 20, frustrated: 18, happy: 16,
  lookUp: 14, lookDown: 13,
  idle1: 12, idle2: 11,
  idle: 10,
};
const priorityOf = (s) => PRIORITY[s] ?? 0;
// States that hold until their own clock runs out, whatever else is happening below them.
const HELD = new Set(['death', 'hurt', 'respawn', 'doorEnter', 'doorExit', 'portalEnter', 'portalExit',
  'victory', 'levelStart', 'levelComplete', 'drawStart', 'drawStop', 'eraseStart', 'eraseStop',
  'hardLand', 'land', 'turn', 'startWalk', 'stopWalk', 'surprised', 'confused', 'frustrated',
  'happy', 'drawFail', 'lowDust']);

export function createAnimator() {
  const char = { pencil: freshChar('pencil'), eraser: freshChar('eraser') };
  const world = {
    time: 0,
    shake: 0, shakeX: 0, shakeY: 0,
    flash: 0,
    wipe: 1,           // 0 = the intro sheet still covers the board, 1 = gone
    transition: 0,     // overlay curtain for a level change
    pageTurn: 0,       // 0..1 animated page turn (§26)
    introT: 1,         // level-start cinematic progress, 0..1 (§24)
    chapterIntro: 0,   // chapter title scene progress, 0..1 (§27–31)
    chapter: 1,
    light: 0,
    pulse: 0,
    ripples: [],       // paper deformation from landings (§23, §35)
    gag: null,         // the rare idle sketch gag (§15)
    gagTimer: 12,
    attention: 0,      // how much the page is "watching" the players (§70)
  };
  const camera = { zoom: 1, x: 0, y: 0, tilt: 0, push: 0, focus: null };
  const clipPlayers = { pencil: createClipPlayer(TILLY_JUMP_CLIP), eraser: createClipPlayer(MO_ERASE_CLIP) };
  const clipNames = { pencil: null, eraser: null };
  const api = { char, world, camera, events: [], clipPlayers, clipNames };
  api.update = (dt, players, tools, opts) => update(api, dt, players, tools, opts);
  api.reset = () => reset(api);
  api.impact = (strength) => impact(api, strength);
  api.startLevel = (o) => startLevel(api, o);
  // Semantic events from events.js nudge the machine; they never drive it directly (§72).
  api.event = (ev) => note(api, ev);
  return api;
}

export function freshChar(kind) {
  return {
    kind, x: 0, y: 0, vx: 0, vy: 0, onGround: true, ground: true,
    // legacy channels other modules read
    walk: 0, squash: 0, stretch: 0, lean: 0, face: 1,
    blinkT: BLINK_MIN, blinkLeft: 0, blinking: false, look: 0,
    expression: 'idle', tool: 0, hop: 0, cheer: 0, pop: 1, dustT: 0,
    // state machine
    state: STATES.IDLE, prevState: STATES.IDLE, stateT: 0, held: 0, blend: 1,
    // pose channels the drawing reads
    breath: 0, step: 0, stepPhase: 0, armSwing: 0, armLift: 0,
    tilt: 0, turnT: 0, recoil: 0, overshoot: 0, slide: 0,
    eyeX: 0, eyeY: 0, brow: 0, mouth: 'neutral', lookTimer: 2,
    tipBend: 0, tipHeat: 0, sleeveFlex: 0, scrub: 0, press: 0,
    idleVar: 0, idleTimer: 4 + Math.random() * 4, gag: 0,
    hurtT: 0, deathT: 0, respawnT: 0, cineT: 0, cine: null,
    drawT: 0, eraseT: 0, dustPuff: 0, shavings: 0, airT: 0, fallT: 0,
    lastLand: 0, attention: 0, opacity: 1,
  };
}

function reset(self) {
  self.char.pencil = freshChar('pencil');
  self.char.eraser = freshChar('eraser');
  for (const kind of ['pencil', 'eraser']) { self.clipPlayers[kind].stop(); self.clipNames[kind] = null; }
  const W = self.world;
  W.time = 0; W.shake = 0; W.flash = 0; W.pulse = 0;
  W.pageTurn = 0; W.introT = 1; W.chapterIntro = 0;
  W.ripples.length = 0; W.gag = null; W.gagTimer = 12; W.attention = 0;
}

// The level-start cinematic (§24): blank page, the border draws itself, the geometry appears, the
// two of them fall in, look around, and play begins.
function startLevel(self, opts = {}) {
  const W = self.world;
  W.wipe = 0;
  W.transition = 0;
  W.flash = 0.35;
  W.introT = 0;
  W.pageTurn = 1; // the opening sheet starts full and lifts away in one move, in 0.4 s (§26)
  W.ripples.length = 0;
  W.gag = null;
  if (typeof opts.chapter === 'number' && opts.chapter !== W.chapter) {
    W.chapter = opts.chapter;
    W.chapterIntro = 0; // the chapter banner is gone: one clean level start only
  } else if (typeof opts.chapter === 'number') {
    W.chapter = opts.chapter;
  }
  for (const kind of ['pencil', 'eraser']) {
    const a = self.char[kind];
    a.pop = 0.0001;
    a.dustT = kind === 'eraser' ? 0.1 : 0;
    a.state = STATES.LEVEL_START;
    a.stateT = 0;
    a.held = 0.1;
    a.opacity = 0;
    a.airT = 0;
    a.vy = -1;
  }
}

function impact(self, strength = 1) {
  const W = self.world;
  W.shake = Math.max(W.shake, clamp(strength, 0, 2));
  W.flash = Math.max(W.flash, clamp(strength * 0.22, 0, 0.5));
}

function note(self, ev) {
  if (!ev || !ev.type) return;
  const kind = ev.kind === 'eraser' ? 'eraser' : ev.kind === 'pencil' ? 'pencil' : null;
  const W = self.world;
  switch (ev.type) {
    case 'PLAYER_HARD_LAND':
      impact(self, 0.55 + (ev.power || 0) * 0.3);
      if (ev.x !== undefined) ripple(W, ev.x, ev.y || 0, 1);
      if (kind) { const a = self.char[kind]; a.held = 0.22; enter(a, STATES.HARD_LAND); }
      break;
    case 'PLAYER_DEATH':
      impact(self, 0.8);
      if (kind) { const a = self.char[kind]; a.deathT = 0.9; enter(a, STATES.DEATH); }
      break;
    case 'PLAYER_RESPAWN':
      if (kind) { const a = self.char[kind]; a.respawnT = 0.65; enter(a, STATES.RESPAWN); }
      break;
    case 'DOOR_OPEN':
      self.camera.zoomPush = 0.012;
      break;
    case 'PENCIL_DRAW_START':
      if (self.char.pencil.state === STATES.IDLE) enter(self.char.pencil, STATES.DRAW_START);
      break;
    case 'ERASER_START':
      if (self.char.eraser.state === STATES.IDLE) enter(self.char.eraser, STATES.ERASE_START);
      break;
    case 'PORTAL_ENTER':
      if (kind) { const a = self.char[kind]; a.cine = { type: STATES.PORTAL_ENTER, t: 0.42 }; a.cineT = 0.42; enter(a, STATES.PORTAL_ENTER); }
      break;
    case 'CHAPTER_START':
      W.chapterIntro = 0;
      break;
    default: break;
  }
}

function ripple(W, x, y, power) {
  W.ripples.push({ x, y, t: 0, power });
  if (W.ripples.length > 8) W.ripples.shift();
}

function enter(a, state) {
  if (a.state === state) return;
  a.prevState = a.state;
  a.state = state;
  a.stateT = 0;
  a.blend = 0;
  if (HELD.has(state)) a.held = Math.max(a.held, 0);
}

// ---- per-frame update --------------------------------------------------------------------------
function update(self, dt, players, tools, opts = {}) {
  dt = clamp(dt || 0, 0, 0.05);
  const W = self.world;
  W.time += dt;
  W.shake *= Math.exp(-dt * 9);
  W.flash *= Math.exp(-dt * 4);
  W.wipe = Math.min(1, W.wipe + dt / 0.95);
  W.introT = Math.min(1, W.introT + dt / 1.7);
  W.pageTurn = Math.max(0, W.pageTurn - dt / 0.4);
  if (W.chapterIntro > 0) {
    W.chapterIntro = Math.min(1, W.chapterIntro + dt / 1.9);
    if (W.chapterIntro >= 1) W.chapterIntro = 0;
  }
  W.transition = approach(W.transition, opts.transition ? 1 : 0, dt, 8);
  W.shakeX = W.shake > 0.005 ? Math.sin(W.time * 91) * W.shake * 0.19 : 0;
  W.shakeY = W.shake > 0.005 ? Math.cos(W.time * 73) * W.shake * 0.14 : 0;
  W.light = (W.time * 0.11) % 1;
  W.pulse = 0.5 + 0.5 * Math.sin(W.time * 2.4);
  for (let i = W.ripples.length - 1; i >= 0; i--) {
    const r = W.ripples[i];
    r.t += dt;
    if (r.t > 1.1) W.ripples.splice(i, 1);
  }

  const p = players.pencil, e = players.eraser;
  const mid = ((p ? p.x : 8) + (e ? e.x : 8)) / 2 - 8;
  const sep = Math.abs((p ? p.x : 8) - (e ? e.x : 8));

  // ---- camera: follow, look-ahead, cooperation framing, never constant shake ----
  const c = self.camera;
  const lead = (((p && p.vx) || 0) + ((e && e.vx) || 0)) * 0.5;
  c.x = approach(c.x, mid * 0.014 + clamp(lead, -4, 4) * 0.006, dt, 2.2);
  c.y = approach(c.y, Math.sin(W.time * 0.55) * 0.012, dt, 2);
  c.tilt = approach(c.tilt, Math.sin(W.time * 0.3) * 0.0025, dt, 2);
  if (c.zoomPush) { c.zoom += c.zoomPush; c.zoomPush = 0; }
  let zoomTarget = 1;
  if (opts.won) zoomTarget = 1.06;
  else if (opts.doorHug) zoomTarget = 1.028;
  else if (sep > 7) zoomTarget = 0.97;          // they split: the page widens to hold both
  else if (sep < 2.2) zoomTarget = 1.03;        // they reunite: the frame tightens
  else if (tools.pencil || tools.eraser) zoomTarget = 1.016;
  else if (opts.hazardNear) zoomTarget = 1.012;
  c.zoom = approach(c.zoom, zoomTarget, dt, opts.won ? 1.1 : 2.4);
  c.push = approach(c.push, opts.won ? 1 : 0, dt, 1.2);

  // ---- the manuscript watching (§70): the page leans toward activity -------------------------
  const activity = (tools.pencil ? 1 : 0) + (tools.eraser ? 1 : 0) + (opts.won ? 1 : 0);
  W.attention = approach(W.attention, activity, dt, 1.5);

  // ---- idle gag (§15): Pencil sketches, Eraser rubs it out, Pencil sulks -------------------
  if (!opts.won && !opts.dead && !opts.paused) {
    const bothIdle = !tools.pencil && !tools.eraser && p && e && Math.abs(p.vx || 0) < 0.2 && Math.abs(e.vx || 0) < 0.2;
    if (!W.gag) {
      W.gagTimer -= dt;
      if (bothIdle && W.gagTimer <= 0) {
        W.gag = { t: 0, x: p.x + (e.x > p.x ? 0.6 : -0.6), y: p.y - 0.25 };
        W.gagTimer = 16 + Math.random() * 10;
      }
    } else {
      W.gag.t += dt;
      if (W.gag.t > 2.6) W.gag = null;
    }
  }

  for (const kind of ['pencil', 'eraser']) {
    const a = self.char[kind];
    const pl = players[kind];
    if (!pl) continue;
    act(self, a, kind, pl, tools, opts, dt);
    // Authored acting overlays are presentation-only. Physics remains the source of truth;
    // the clips only contribute small pose-channel offsets after the state-machine pose.
    const wantKey = STATE_CLIPS[a.state] || null;
    const clipName = wantKey && CLIPS[wantKey] && ROLE_CLIPS[kind].includes(wantKey) ? wantKey : null;
    if (self.clipNames[kind] !== clipName) {
      self.clipNames[kind] = clipName;
      if (clipName) {
        self.clipPlayers[kind] = createClipPlayer(CLIPS[clipName]);
        self.clipPlayers[kind].play();
      } else {
        self.clipPlayers[kind].stop();
      }
    }
    if (clipName) {
      const authored = self.clipPlayers[kind].update(dt);
      const weight = 0.58;
      for (const [channel, value] of Object.entries(authored)) {
        if (Number.isFinite(value) && Number.isFinite(a[channel])) {
          a[channel] += (value - a[channel]) * weight;
        }
      }
      // Discrete channels are held drawings, not blends: the clip names the mouth and the hand.
      if (authored.mouth) a.mouth = authored.mouth;
      if (authored.brow) a.brow = authored.brow;
      if (authored.handL) a.handL = authored.handL;
      if (authored.handR) a.handR = authored.handR;
      if (authored.eyes) a.eyes = authored.eyes;
      a.clipFrame = authored.frame;
      a.clipFrames = authored.frames;
    }
  }
  return self;
}

function act(self, a, kind, pl, tools, opts, dt) {
  const W = self.world;
  const spd = Math.abs(pl.vx || 0);
  const vy = pl.vy || 0;
  const wasGround = a.ground;
  const landed = !!pl.onGround && !wasGround;
  const landSpeed = landed ? Math.abs(a.vy || 0) : 0;
  a.ground = !!pl.onGround;
  a.x = pl.x; a.y = pl.y; a.vx = pl.vx || 0; a.vy = vy;

  // ---- clocks ---------------------------------------------------------------------------------
  a.stateT += dt;
  a.held = Math.max(0, a.held - dt);
  a.blend = Math.min(1, a.blend + dt / 0.14);
  a.hurtT = Math.max(0, a.hurtT - dt);
  a.deathT = Math.max(0, a.deathT - dt);
  a.respawnT = Math.max(0, a.respawnT - dt);
  a.cineT = Math.max(0, a.cineT - dt);
  a.turnT = Math.max(0, a.turnT - dt);
  a.pop = a.pop >= 1 ? 1 : Math.min(1, a.pop + dt * 2.6);
  a.dustT += dt;
  a.squash *= Math.exp(-dt * 12);
  a.recoil *= Math.exp(-dt * 7);
  a.overshoot *= Math.exp(-dt * 6);
  a.tipHeat = Math.max(0, a.tipHeat - dt);
  if (a.cineT === 0 && a.cine) a.cine = null;

  // ---- movement bookkeeping -------------------------------------------------------------------
  const moving = spd > 0.2 && !!pl.onGround;
  const dir = spd > 0.05 ? (pl.vx > 0 ? 1 : -1) : a.face;
  if (pl.vx > 0.2 && a.face < 0) { a.face = 1; a.turnT = 0.18; }
  if (pl.vx < -0.2 && a.face > 0) { a.face = -1; a.turnT = 0.18; }
  if (moving) a.walk += dt * spd * 4.4;
  a.airT = pl.onGround ? 0 : a.airT + dt;
  a.fallT = vy > 0.4 ? a.fallT + dt : 0;

  // ---- what should this character be doing? (§73) --------------------------------------------
  const partner = kind === 'pencil' ? 'eraser' : 'pencil';
  const partnerTool = !!(tools[partner]);
  let want;
  const tool = !!tools[kind];
  const drawing = kind === 'pencil';
  if (a.deathT > 0 || opts.dead) want = STATES.DEATH;
  else if (opts.won) want = STATES.VICTORY;
  else if (a.cine) want = a.cine.type;
  else if (a.hurtT > 0) want = STATES.HURT;
  else if (a.respawnT > 0) want = STATES.RESPAWN;
  else if (a.held > 0) want = a.state;
  else if (tool) want = drawing ? a.state === STATES.DRAW_START || a.state === STATES.DRAW_LOOP ? STATES.DRAW_LOOP : STATES.DRAW_START
    : a.state === STATES.ERASE_START || a.state === STATES.ERASE_LOOP ? STATES.ERASE_LOOP : STATES.ERASE_START;
  else if (a.state === STATES.DRAW_LOOP && !tool) want = STATES.DRAW_STOP;
  else if (a.state === STATES.ERASE_LOOP && !tool) want = STATES.ERASE_STOP;
  else if (!pl.onGround) want = vy < -0.4 ? STATES.JUMP : STATES.FALL;
  else if (landed) want = landSpeed > 6 ? STATES.HARD_LAND : STATES.LAND;
  else if (landSpeed > 6) want = STATES.HARD_LAND;
  else if (a.turnT > 0) want = STATES.TURN;
  else if (moving) want = spd > 4.2 ? STATES.RUN : (a.state === STATES.START_WALK ? STATES.WALK : STATES.WALK);
  else if (a.state === STATES.WALK || a.state === STATES.RUN) want = STATES.STOP_WALK;
  else if (partnerTool) want = STATES.LOOK_PARTNER;
  else want = idleState(a, dt);

  // A held state keeps the character until its clock runs out (§73: no idle overriding an action).
  if (HELD.has(a.state) && a.stateT < holdFor(a.state) && priorityOf(want) <= priorityOf(a.state)) {
    want = a.state;
  }
  if (want !== a.state) enter(a, want);

  if (landed) {
    const hard = landSpeed > 6;
    a.squash = hard ? 1.5 : 1;
    a.recoil = hard ? 0.5 : 0.28;
    a.lastLand = hard ? 1 : 0.6;
    a.held = hard ? 0.26 : 0.16;
    a.dustT = 0;
    if (a.ground) ripple(W, pl.x, pl.y, hard ? 1.3 : 0.8);
    if (hard) impact(self, 0.28);
  }

  // ---- pose channels, derived from state and clocks ------------------------------------------
  pose(self, a, kind, pl, dt, { spd, moving, dir, tool, partnerTool });

  // ---- legacy channels that characters.js and older callers still read -----------------------
  a.hop = landed ? 0.55 : Math.max(0, a.hop - dt * 3);
  a.tool = approach(a.tool, tool ? 1 : 0, dt, 11);
  a.cheer = opts.won ? Math.abs(Math.sin(W.time * 9 + (kind === 'pencil' ? 0 : 1.2))) : 0;
  a.expression = gagExpression(W, kind) || expressionFor(a, opts);
  a.opacity = a.state === STATES.DOOR_ENTER || a.state === STATES.PORTAL_ENTER
    ? clamp(1 - a.stateT / 0.5, 0, 1)
    : a.state === STATES.LEVEL_START ? clamp(a.stateT / 0.45, 0, 1) : 1;
}

// §15: the rare gag — Pencil sketches, Eraser wipes it out, Pencil sulks, Eraser gloats.
function gagExpression(W, kind) {
  if (!W.gag) return null;
  const t = W.gag.t;
  if (kind === 'pencil') {
    if (t > 0.3 && t < 0.95) return 'focus';
    if (t > 0.95 && t < 1.35) return 'curious';
    if (t >= 1.35 && t < 2.6) return 'frustrated';
  } else {
    if (t > 0.9 && t < 1.35) return 'focus';
    if (t >= 1.35 && t < 2.6) return 'happy';
  }
  return null;
}

function holdFor(state) {
  switch (state) {
    case STATES.DEATH: return 10;
    case STATES.HURT: return 0.5;
    case STATES.RESPAWN: return 0.7;
    case STATES.HARD_LAND: return 0.26;
    case STATES.LAND: return 0.14;
    case STATES.TURN: return 0.18;
    case STATES.START_WALK: return 0.09;
    case STATES.STOP_WALK: return 0.16;
    case STATES.DRAW_START: return 0.09;
    case STATES.DRAW_STOP: return 0.12;
    case STATES.ERASE_START: return 0.09;
    case STATES.ERASE_STOP: return 0.14;
    case STATES.DOOR_ENTER: case STATES.DOOR_EXIT: case STATES.PORTAL_ENTER: case STATES.PORTAL_EXIT: return 0.5;
    default: return 0.1;
  }
}

// Idle has its own little life (§6): breathe, look around, tap a foot, inspect the tip, shake dust.
function idleState(a, dt) {
  a.idleTimer -= dt;
  if (a.idleTimer <= 0) {
    a.idleVar = (a.idleVar + 1) % 6;
    a.idleTimer = 2.2 + Math.random() * 2.8;
    if (a.idleVar === 0) return STATES.LOOK_UP;
    if (a.idleVar === 1) return STATES.IDLE_VARIATION_1;
    if (a.idleVar === 2) return STATES.LOOK_PARTNER;
    if (a.idleVar === 3) return STATES.IDLE_VARIATION_2;
    if (a.idleVar === 4) return STATES.LOOK_DOWN;
    return STATES.IDLE;
  }
  if (a.state === STATES.IDLE_VARIATION_1 || a.state === STATES.IDLE_VARIATION_2
    || a.state === STATES.LOOK_UP || a.state === STATES.LOOK_DOWN || a.state === STATES.LOOK_PARTNER) {
    if (a.stateT < 1.4) return a.state;
  }
  return STATES.IDLE;
}

function expressionFor(a, opts) {
  if (a.state === STATES.DEATH) return 'hurt';
  if (a.state === STATES.VICTORY) return 'cheer';
  if (a.state === STATES.HURT) return 'hurt';
  if (a.state === STATES.SURPRISED) return 'startled';
  if (a.state === STATES.CONFUSED) return 'confused';
  if (a.state === STATES.FRUSTRATED) return 'frustrated';
  if (a.state === STATES.HAPPY) return 'happy';
  if (a.state === STATES.DRAW_LOOP || a.state === STATES.ERASE_LOOP) return 'focus';
  if (a.state === STATES.LOOK_PARTNER) return 'curious';
  if (a.state === STATES.WALK || a.state === STATES.RUN || a.state === STATES.START_WALK) return 'eager';
  if (opts.dead) return 'hurt';
  return 'idle';
}

function pose(self, a, kind, pl, dt, ctx) {
  const W = self.world;
  const t = W.time;
  const breathRate = ctx.moving ? 3.4 : 1.6;
  a.breath = 0.5 + 0.5 * Math.sin(t * breathRate + (kind === 'pencil' ? 0 : 1.9));

  // Weight shift while idle: a slow, small lean, never jitter (§96).
  const idleShift = Math.sin(t * 0.7 + (kind === 'pencil' ? 0.4 : 2.4)) * 0.5 + Math.sin(t * 0.23) * 0.5;
  let lean = 0, tilt = 0, squash = 0, stretch = 0, armSwing = 0, armLift = 0;
  let eyeX = 0, eyeY = 0, tipBend = 0, sleeveFlex = 0, press = 0, scrub = 0, slide = 0;
  const face = a.face;

  switch (a.state) {
    case STATES.IDLE:
      lean = idleShift * 0.03;
      tilt = idleShift * 0.01;
      eyeX = Math.sin(t * 0.5 + (kind === 'pencil' ? 1 : 3)) * 0.55;
      break;
    case STATES.IDLE_VARIATION_1: // tap a foot / press the ground
      lean = face * 0.02;
      armSwing = Math.sin(t * 7) * 0.1;
      if (kind === 'pencil') tipBend = Math.sin(t * 6.5) * 0.05;
      else press = 0.05 + 0.05 * Math.sin(t * 5.5);
      break;
    case STATES.IDLE_VARIATION_2: // inspect the tip / shake off dust
      lean = face * 0.05;
      tilt = -face * 0.04;
      eyeY = 0.5;
      armLift = 0.5 + Math.sin(t * 4) * 0.06;
      if (kind === 'pencil') tipBend = Math.sin(t * 3) * 0.09; else sleeveFlex = Math.sin(t * 6) * 0.12;
      break;
    case STATES.LOOK_UP: lean = -0.02; eyeY = -0.8; tilt = -0.02; break;
    case STATES.LOOK_DOWN: lean = 0.03; eyeY = 0.7; tilt = 0.01; break;
    case STATES.START_WALK:
      lean = face * 0.05; stretch = 0.06; armSwing = 0.25 * face; tilt = face * 0.02;
      break;
    case STATES.WALK:
      lean = face * 0.075; armSwing = Math.sin(a.walk) * 0.4; tilt = Math.sin(a.walk) * 0.02;
      stretch = Math.abs(Math.sin(a.walk)) * 0.02;
      break;
    case STATES.RUN:
      lean = face * 0.14; armSwing = Math.sin(a.walk * 1.25) * 0.62; tilt = Math.sin(a.walk) * 0.03;
      stretch = 0.05; eyeX = face * 0.7;
      break;
    case STATES.STOP_WALK:
      lean = face * 0.02; a.overshoot = Math.max(a.overshoot, 0.5 * Math.exp(-a.stateT * 2));
      squash = a.overshoot * 0.4; armSwing = -face * 0.2;
      break;
    case STATES.TURN:
      tilt = -face * 0.1 * (1 - a.stateT / 0.18);
      squash = 0.25; lean = -face * 0.03;
      break;
    case STATES.JUMP:
      stretch = 0.16; tilt = -face * 0.12; armLift = 0.85; tipBend = -0.12;
      eyeY = -0.6;
      break;
    case STATES.FALL:
      stretch = clamp(0.1 + Math.abs(pl.vy || 0) * 0.02, 0, 0.22);
      tilt = face * 0.06 * Math.sin(W.time * 3);
      armLift = 0.7; eyeY = 0.6; tipBend = 0.1;
      break;
    case STATES.LAND:
      squash = Math.max(a.squash, 0); stretch = 0; armLift = 0.2;
      break;
    case STATES.HARD_LAND:
      squash = Math.max(a.squash, 0.6); armLift = 0.45; tilt = face * 0.05;
      break;
    case STATES.DRAW_START: {
      const u = clamp(a.stateT / 0.09, 0, 1);
      lean = -face * 0.1 * (1 - u); armSwing = -0.35 * (1 - u); tipBend = -0.14 * (1 - u);
      eyeY = 0.2;
      break;
    }
    case STATES.DRAW_LOOP: {
      const rhythm = Math.sin(W.time * 26);
      lean = face * 0.12; armSwing = 0.5 + rhythm * 0.22; tipBend = 0.18 + rhythm * 0.06;
      press = 0.12; eyeY = 0.35; eyeX = face * 0.5; squash = 0.03 * Math.abs(rhythm);
      break;
    }
    case STATES.DRAW_STOP:
      lean = face * 0.03; armSwing = 0.1; tipBend = 0.05 * (1 - a.stateT / 0.12); break;
    case STATES.DRAW_FAIL: lean = -face * 0.05; armLift = 0.3; eyeX = -face * 0.4; break;
    case STATES.ERASE_START:
      lean = face * 0.12; press = 0.15; squash = 0.18; sleeveFlex = 0.2; eyeY = 0.3; break;
    case STATES.ERASE_LOOP:
      scrub = Math.sin(W.time * 21);
      lean = face * 0.1 + scrub * 0.05; press = 0.2; squash = 0.12 + 0.05 * Math.abs(scrub);
      slide = scrub * 0.035; sleeveFlex = 0.25 + 0.1 * scrub; eyeY = 0.35; eyeX = face * 0.5;
      break;
    case STATES.ERASE_STOP:
      lean = face * 0.02; press = 0.05; squash = 0.1 * Math.exp(-a.stateT * 6); sleeveFlex = 0.1;
      break;
    case STATES.LOW_DUST:
      squash = 0.08 * Math.sin(W.time * 5); sleeveFlex = 0.3; press = 0.05; break;
    case STATES.LOOK_PARTNER: {
      const dx = (self.char.pencil === a ? self.char.eraser.x - a.x : self.char.pencil.x - a.x);
      eyeX = clamp(dx * 0.8, -1, 1); lean = clamp(dx * 0.02, -0.05, 0.05); tilt = -eyeX * 0.02;
      break;
    }
    case STATES.HURT:
      squash = 0.5 * Math.exp(-a.stateT * 5); tilt = -face * 0.2; eyeY = -0.4; armLift = 0.6; break;
    case STATES.DEATH: {
      const u = clamp(a.stateT / 0.9, 0, 1);
      tilt = face * 1.25 * easeIn(u); squash = 0.5 * u; stretch = 0; armLift = 0.9;
      eyeY = 0.3; break;
    }
    case STATES.RESPAWN: {
      const u = clamp(a.stateT / 0.65, 0, 1);
      stretch = 0.3 * (1 - u); squash = 0.4 * Math.exp(-u * 3); armLift = 0.7 * (1 - u);
      break;
    }
    case STATES.VICTORY: {
      const b = Math.abs(Math.sin(W.time * 9));
      stretch = 0.06 + b * 0.06; squash = (1 - b) * 0.2; armLift = 0.9;
      tilt = Math.sin(W.time * 4.5) * 0.06; eyeX = 0;
      break;
    }
    case STATES.DOOR_ENTER: lean = face * 0.2; squash = 0.2 * Math.exp(-a.stateT * 3); break;
    case STATES.DOOR_EXIT: stretch = 0.2 * Math.exp(-a.stateT * 4); break;
    case STATES.PORTAL_ENTER: stretch = 0.4 * Math.sin(clamp(a.stateT / 0.42, 0, 1) * Math.PI); tilt = 0.3; break;
    case STATES.PORTAL_EXIT: stretch = 0.3 * (1 - clamp(a.stateT / 0.42, 0, 1)); break;
    case STATES.LEVEL_START: {
      const u = clamp(a.stateT / 0.6, 0, 1);
      squash = 0.35 * (1 - u); armLift = 0.5 * (1 - u); eyeX = Math.sin(W.time * 2) * (1 - u);
      break;
    }
    case STATES.LEVEL_COMPLETE: stretch = 0.1; armLift = 0.8; lean = 0; break;
    default: break;
  }

  // Follow-through: the body keeps a little of the last motion, then settles (§10).
  a.lean = approach(a.lean, lean, dt, a.state === STATES.HARD_LAND ? 22 : 12);
  a.tilt = approach(a.tilt, tilt, dt, 10);
  a.stretch = approach(a.stretch, stretch, dt, 14);
  a.armSwing = approach(a.armSwing, armSwing, dt, 16);
  a.armLift = approach(a.armLift, armLift, dt, 12);
  a.eyeX = approach(a.eyeX, eyeX, dt, 9);
  a.eyeY = approach(a.eyeY, eyeY, dt, 8);
  a.tipBend = approach(a.tipBend, tipBend, dt, 13);
  a.sleeveFlex = approach(a.sleeveFlex, sleeveFlex, dt, 11);
  a.press = approach(a.press, press, dt, 12);
  a.scrub = scrub;
  a.slide = approach(a.slide, slide, dt, 14);

  // Walking sells itself through the feet, not a translation (§78): the phase drives the legs.
  a.step = a.walk;
  a.stepPhase = a.walk % TAU;

  // Blinking on an irregular but lively schedule (§13).
  a.blinkT -= dt;
  a.blinkLeft = Math.max(0, a.blinkLeft - dt);
  if (a.blinkT <= 0) {
    a.blinkLeft = BLINK_DUR;
    a.blinkT = BLINK_MIN + Math.random() * BLINK_SPAN;
  }
  a.blinking = a.blinkLeft > 0;
  // Eyes follow what matters: the partner's tool, the direction of travel, or nothing in particular.
  const lookTarget = ctx.partnerTool ? clamp(a.eyeX, -1, 1)
    : ctx.moving ? a.face * 0.9
    : Math.sin(W.time * 0.85 + (kind === 'pencil' ? 0 : 2.1)) * 0.6;
  a.look = approach(a.look, lookTarget, dt, 6);
}

export { easeOut, easeIn, easeInOut, easeOutBack, spring };
