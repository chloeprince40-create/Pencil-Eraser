// Shared message routing between the room relay and the TV page.

// Return { slot, msg } when a TV message carries a phone command, else null.
export function extractPhoneMessage(msg) {
  if (!msg || typeof msg !== "object") return null;
  if (msg.type === "phone") {
    const inner = msg.msg || msg.payload || msg;
    return { slot: msg.slot, msg: inner };
  }
  if (msg.type === "input" || msg.type === "next" || msg.type === "select" || msg.type === "pause" || msg.type === "draw" || msg.type === "rub" || msg.type === "retry") {
    return { slot: msg.slot, msg };
  }
  return null;
}

// Copy a phone input message into the TV's per-slot input table.
// World tiles visible across the drawing pad (app.js drawPadPreview uses the same value).
export const PAD_SPAN = 10;

export function padPointToWorld(clientX, clientY, rect, myPos) {
  const scale = rect.width / PAD_SPAN;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  return {
    x: myPos.x + (clientX - cx) / scale,
    y: myPos.y + (clientY - cy) / scale,
  };
}
export function worldToPadPixel(wx, wy, rect, myPos) {
  const scale = rect.width / PAD_SPAN;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  return {
    px: cx + (wx - myPos.x) * scale,
    py: cy + (wy - myPos.y) * scale,
  };
}
export function applyPhoneInput(phoneInputs, slot, msg) {
  if (slot !== 0 && slot !== 1) return false;
  if (!msg || msg.type !== "input") return false;
  phoneInputs[slot] = {
    left: !!msg.left,
    right: !!msg.right,
    draw: !!msg.draw,
    rub: !!msg.rub,
    pause: !!msg.pause,
    drawStroke: Array.isArray(msg.drawStroke) ? msg.drawStroke : [],
    rubStroke: Array.isArray(msg.rubStroke) ? msg.rubStroke : [],
  };
  return true;
}

// ---------------------------------------------------------------------------
// Protocol v2: validation, limits and rate limiting shared by worker.js and tests.
// Existing exports above are unchanged so older clients keep working.
// ---------------------------------------------------------------------------

export const PROTOCOL_VERSION = 2;
export const SUPPORTED_PROTOCOL_VERSIONS = [1, 2];

export const LIMITS = {
  rawBytes: 64 * 1024,        // cap on any single phone WebSocket frame
  tvRawBytes: 512 * 1024,     // TV frames can carry the ink strokes for a level
  inputBytes: 16 * 1024,      // controller input frames
  strokeBytes: 64 * 1024,     // draw / rub frames
  strokePoints: 400,          // points per stroke
  coordAbs: 1000,             // world coordinates outside this are rejected
  idMaxLength: 64,
  tokenMinLength: 4,
  tokenMaxLength: 64,
  maxLevel: 99,
};

const PHONE_TYPES = new Set(["input", "draw", "rub", "select", "retry", "next", "pauseToggle", "pause", "ping", "skin", "ready", "menu"]);

// Customisation layers (spec §7.2). A look is a body plus four attachments, each fixed to an
// authored anchor point in characters.js. The options are Long Desk stationery only: no human
// accessories, no chewed or broken parts.
// §5's slots. Both leads wear the same accessories, so they are listed once and spread into each
// role: gloves, shoes, eyes, trail, ghost and dance. The hat options join the existing `topper` list
// rather than replacing it, so a saved paper boat keeps working.
const HATS = Object.freeze(["bowler", "aviator", "chef", "pirate", "crown"]);
const SHARED_SLOTS = Object.freeze({
  gloves: Object.freeze(["white", "mitten", "boxing", "magician", "gold"]),
  shoes: Object.freeze(["classic", "sneakers", "galoshes", "skates", "clown"]),
  eyes: Object.freeze(["pie", "starstruck", "monocle", "shades"]),
  trail: Object.freeze(["dust", "notes", "stars", "planes", "filmstrip"]),
  ghost: Object.freeze(["angel", "boat", "balloon", "blot"]),
  dance: Object.freeze(["highfive", "tap", "conga", "hattoss", "bow"]),
});

export const LOOK_PARTS = Object.freeze({
  // Layer order is the phone's tab order: body first (the choice that matters most), then colour,
  // face, eyes, gloves, shoes, hat, sticker, and the three things that only show in motion.
  pencil: Object.freeze({
    model: Object.freeze(["hb", "mech", "carpenter", "colour", "charcoal", "redEditor", "artist", "gold"]),
    finish: Object.freeze(["honey", "vermilion", "pine", "midnight", "ebony", "cedar", "cobalt", "burgundy"]),
    face: Object.freeze(["dot", "freckles", "glasses", "sleepy", "gap"]),
    eyes: SHARED_SLOTS.eyes,
    gloves: SHARED_SLOTS.gloves,
    shoes: SHARED_SLOTS.shoes,
    topper: Object.freeze(["none", "boat", "tipcap", "bow", "crest", ...HATS]),
    sticker: Object.freeze(["none", "star", "leaf", "comet", "cloud", "fish"]),
    ink: Object.freeze(["graphite", "blue", "red", "green", "violet", "sepia"]),
    trail: SHARED_SLOTS.trail,
    ghost: SHARED_SLOTS.ghost,
    dance: SHARED_SLOTS.dance,
  }),
  eraser: Object.freeze({
    model: Object.freeze(["school", "vinyl", "kneaded", "charcoal", "chalk", "ink"]),
    sleeve: Object.freeze(["pearl", "vinyl", "monolith", "sage", "cream", "charcoal", "kraft"]),
    face: Object.freeze(["dot", "freckles", "glasses", "sleepy", "gap"]),
    eyes: SHARED_SLOTS.eyes,
    gloves: SHARED_SLOTS.gloves,
    shoes: SHARED_SLOTS.shoes,
    topper: Object.freeze(["none", "boat", "thimble", "button", "tab", ...HATS]),
    sticker: Object.freeze(["none", "star", "leaf", "comet", "cloud", "fish"]),
    trail: SHARED_SLOTS.trail,
    ghost: SHARED_SLOTS.ghost,
    dance: SHARED_SLOTS.dance,
  }),
});

// The names a player sees. Each body changes silhouette, not just colour (spec §7.3).
export const MODEL_LABELS = Object.freeze({
  pencil: Object.freeze({
    hb: 'Classic', mech: 'Clicker', carpenter: 'Builder', colour: 'Crayon',
    charcoal: 'Smudge', redEditor: 'Two-Tone', artist: 'Brush', gold: 'Golden',
  }),
  eraser: Object.freeze({
    school: 'Block', vinyl: 'Snowslab', kneaded: 'Dough',
    charcoal: 'Night', chalk: 'Board', ink: 'Duo',
  }),
});

// A body carries its default colour and its own face, so picking a body is one tap and never
// leaves the character half-dressed. Face, topper and sticker survive a body change (spec §7.5).
export const MODELS = Object.freeze({
  pencil: Object.freeze({
    hb: Object.freeze({ finish: "honey", ink: "graphite" }),
    mech: Object.freeze({ finish: "cobalt", ink: "graphite" }),
    carpenter: Object.freeze({ finish: "cedar", ink: "graphite" }),
    colour: Object.freeze({ finish: "vermilion", ink: "red" }),
    charcoal: Object.freeze({ finish: "ebony", ink: "graphite" }),
    redEditor: Object.freeze({ finish: "burgundy", ink: "red" }),
    artist: Object.freeze({ finish: "pine", ink: "green" }),
    gold: Object.freeze({ finish: "honey", ink: "sepia" }),
  }),
  eraser: Object.freeze({
    school: Object.freeze({ sleeve: "pearl" }),
    vinyl: Object.freeze({ sleeve: "vinyl" }),
    kneaded: Object.freeze({ sleeve: "cream" }),
    charcoal: Object.freeze({ sleeve: "monolith" }),
    chalk: Object.freeze({ sleeve: "kraft" }),
    ink: Object.freeze({ sleeve: "charcoal" }),
  }),
});

// What the player is allowed to choose (spec §7.2). `ink` exists for the Pencil only; the phone
// shows it inside the Colour tab. Everything else the old catalogue exposed stays internal.
export const USER_LAYERS = Object.freeze({
  pencil: Object.freeze(["model", "finish", "face", "topper", "sticker", "ink"]),
  eraser: Object.freeze(["model", "sleeve", "face", "topper", "sticker"]),
});

// The layers a model owns: changing the model rewrites all of them, changing anything else does not.
export function modelPreset(role, model) {
  const set = MODELS[role];
  if (!set) return null;
  const preset = set[model];
  return preset ? { ...preset } : null;
}

// Old saved looks have none of §5's slots: cleanLook fills each one with the first option, which is
// the free one, so an old save wears exactly what it wore before.
export const DEFAULT_LOOK = Object.freeze({
  pencil: Object.freeze({
    model: "hb", finish: "honey", face: "dot", eyes: "pie", gloves: "white", shoes: "classic",
    topper: "none", sticker: "none", ink: "graphite", trail: "dust", ghost: "angel", dance: "highfive",
  }),
  eraser: Object.freeze({
    model: "school", sleeve: "pearl", face: "dot", eyes: "pie", gloves: "white", shoes: "classic",
    topper: "none", sticker: "none", trail: "dust", ghost: "angel", dance: "highfive",
  }),
});
// True when `value` is an option of the role's layer.
export function isLookPart(role, layer, value) {
  const layers = LOOK_PARTS[role];
  return !!layers && Object.prototype.hasOwnProperty.call(layers, layer) && layers[layer].includes(value);
}
// A complete look for the role. Missing or unknown layers take the default, so old saved looks still load.
export function cleanLook(role, look) {
  const layers = LOOK_PARTS[role];
  if (!layers) return null;
  const out = {};
  for (const layer of Object.keys(layers)) {
    const v = look && typeof look === "object" ? look[layer] : undefined;
    out[layer] = layers[layer].includes(v) ? v : DEFAULT_LOOK[role][layer];
  }
  return out;
}
const TV_TYPES = new Set(["toPhone", "broadcast", "ping"]);
const ROLES = new Set(["tv", "phone"]);

export const RATE_CLASSES = {
  input: { rate: 30, burst: 60 },      // controller frames (client sends about 12.5/s)
  stroke: { rate: 20, burst: 40 },     // draw / rub strokes
  control: { rate: 5, burst: 10 },     // select, retry, next, pause
  skin: { rate: 1, burst: 5 },         // look changes (a few per session; one resend on reconnect)
  ping: { rate: 4, burst: 8 },
  room: { rate: 0.5, burst: 5 },       // hello (join / reconnect)
  admin: { rate: 100, burst: 200 },    // TV relay traffic
};

// Phone and TV message types map to a rate class.
export function rateClassFor(type, role) {
  if (role === "tv") return type === "ping" ? "ping" : "admin";
  if (type === "input") return "input";
  if (type === "draw" || type === "rub") return "stroke";
  if (type === "ping") return "ping";
  if (type === "skin") return "skin";
  return "control";
}

function isFiniteCoord(v) {
  return typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= LIMITS.coordAbs;
}

// Returns { ok: true, value } or { ok: false, reason }. `value` is a rebuilt object that
// carries only known fields, so unknown keys cannot reach the TV.
function cleanStroke(stroke) {
  if (!Array.isArray(stroke)) return { ok: false, reason: "stroke_not_array" };
  if (stroke.length > LIMITS.strokePoints) return { ok: false, reason: "stroke_too_long" };
  const out = [];
  for (const p of stroke) {
    if (!p || typeof p !== "object") return { ok: false, reason: "bad_point" };
    if (!isFiniteCoord(p.x) || !isFiniteCoord(p.y)) return { ok: false, reason: "bad_coord" };
    out.push({ x: p.x, y: p.y });
  }
  return { ok: true, value: out };
}

function isBool(v) { return typeof v === "boolean"; }

// Validate one phone frame (already parsed). Returns a clean copy or a reason code.
export function validatePhoneMessage(msg) {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) return { ok: false, reason: "not_object" };
  if (typeof msg.type !== "string" || !PHONE_TYPES.has(msg.type)) return { ok: false, reason: "bad_type" };
  switch (msg.type) {
    case "input": {
      for (const k of ["left", "right", "draw", "rub", "pause"]) {
        if (msg[k] !== undefined && !isBool(msg[k])) return { ok: false, reason: "bad_" + k };
      }
      const out = { type: "input" };
      for (const k of ["left", "right", "draw", "rub", "pause"]) out[k] = !!msg[k];
      for (const k of ["drawStroke", "rubStroke"]) {
        if (msg[k] === undefined) { out[k] = []; continue; }
        const c = cleanStroke(msg[k]);
        if (!c.ok) return c;
        out[k] = c.value;
      }
      if (msg.seq !== undefined) {
        if (!Number.isInteger(msg.seq) || msg.seq < 0 || msg.seq > 2147483647) return { ok: false, reason: "bad_seq" };
        out.seq = msg.seq;
      }
      return { ok: true, value: out };
    }
    case "draw":
    case "rub": {
      const c = cleanStroke(msg.stroke);
      if (!c.ok) return c;
      if (c.value.length === 0) return { ok: false, reason: "empty_stroke" };
      const out = { type: msg.type, stroke: c.value };
      if (msg.id !== undefined) {
        if (typeof msg.id !== "number" && typeof msg.id !== "string") return { ok: false, reason: "bad_id" };
        if (String(msg.id).length > LIMITS.idMaxLength) return { ok: false, reason: "bad_id" };
        out.id = msg.id;
      }
      return { ok: true, value: out };
    }
    case "skin": {
      // Each layer must be one of the role's listed options, so the TV never draws an unknown part.
      // A layer that is absent takes the default: a phone on a cached older page still has a
      // complete look, and old saves keep loading (spec §12.4).
      if (msg.role !== "pencil" && msg.role !== "eraser") return { ok: false, reason: "bad_role" };
      if (!msg.look || typeof msg.look !== "object") return { ok: false, reason: "bad_look" };
      const look = {};
      for (const layer of Object.keys(LOOK_PARTS[msg.role])) {
        const v = msg.look[layer];
        if (v === undefined || v === null) { look[layer] = DEFAULT_LOOK[msg.role][layer]; continue; }
        if (!isLookPart(msg.role, layer, v)) return { ok: false, reason: "bad_part" };
        look[layer] = v;
      }
      return { ok: true, value: { type: "skin", role: msg.role, look } };
    }
    case "select": {
      // Level IDs are 1-based, the same numbering the TV sends in its level messages.
      if (!Number.isInteger(msg.level) || msg.level < 1 || msg.level > LIMITS.maxLevel) return { ok: false, reason: "bad_level" };
      return { ok: true, value: { type: "select", level: msg.level } };
    }
    default:
      return { ok: true, value: { type: msg.type } };
  }
}

export function isValidRoomCode(code) {
  return typeof code === "string" && /^[A-Z0-9]{4}$/.test(code);
}

export function isValidPlayerId(id) {
  return typeof id === "string" && id.length >= 8 && id.length <= LIMITS.idMaxLength && /^[A-Za-z0-9-]+$/.test(id);
}

export function isValidToken(token) {
  return typeof token === "string" && token.length >= LIMITS.tokenMinLength && token.length <= LIMITS.tokenMaxLength;
}

// Parse and size-check one raw WebSocket frame. Returns { ok, msg } or { ok: false, reason }.
export function parseFrame(raw, max = LIMITS.rawBytes) {
  if (typeof raw !== "string") return { ok: false, reason: "not_text" };
  if (raw.length > max) return { ok: false, reason: "too_large" };
  let msg;
  try { msg = JSON.parse(raw); } catch (e) { return { ok: false, reason: "bad_json" }; }
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) return { ok: false, reason: "not_object" };
  return { ok: true, msg };
}

// Token bucket per connection and rate class. `now` is injectable for tests.
export class RateLimiter {
  constructor(classes = RATE_CLASSES) {
    this.classes = classes;
    this.buckets = new Map();
    this.violations = 0;
  }
  take(cls, now = Date.now()) {
    const cfg = this.classes[cls];
    if (!cfg) return false;
    let b = this.buckets.get(cls);
    if (!b) { b = { tokens: cfg.burst, last: now }; this.buckets.set(cls, b); }
    const elapsed = Math.max(0, now - b.last) / 1000;
    b.tokens = Math.min(cfg.burst, b.tokens + elapsed * cfg.rate);
    b.last = now;
    if (b.tokens >= 1) { b.tokens -= 1; return true; }
    this.violations++;
    return false;
  }
}

// Reconnect delay for the client's WebSocket retry loop: exponential backoff from
// 1.2 s, capped at 10 s, with up to 250 ms of jitter so phones do not retry in lockstep.
export const RECONNECT = { baseMs: 1200, capMs: 10000, jitterMs: 250 };
export function reconnectDelayMs(attempt, rand = Math.random) {
  const n = Math.max(0, Math.min(16, Math.floor(Number(attempt) || 0)));
  const exp = Math.min(RECONNECT.capMs, RECONNECT.baseMs * 2 ** n);
  return exp + Math.floor(rand() * RECONNECT.jitterMs);
}
