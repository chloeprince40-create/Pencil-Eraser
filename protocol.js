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

const PHONE_TYPES = new Set(["input", "draw", "rub", "select", "retry", "next", "pauseToggle", "pause", "ping", "skin", "ready"]);

// Character looks a phone can choose. Each role has its own bodies; accessories are shared.
export const LOOKS = Object.freeze({ pencil: Object.freeze(["yellow", "graphite", "red"]), eraser: Object.freeze(["pink", "white", "blue", "mint"]) });
export const ACCESSORIES = Object.freeze(["none", "bow", "glasses", "sticker", "crown"]);
// True when a body belongs to the role's list (the TV also checks the slot's role).
export function isLookFor(role, body) { return !!LOOKS[role] && LOOKS[role].includes(body); }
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
      // Looks are picked from fixed lists, so the TV never draws an unknown body or accessory.
      if (typeof msg.body !== "string" || !Object.values(LOOKS).some((list) => list.includes(msg.body))) return { ok: false, reason: "bad_body" };
      if (!ACCESSORIES.includes(msg.accessory)) return { ok: false, reason: "bad_accessory" };
      return { ok: true, value: { type: "skin", body: msg.body, accessory: msg.accessory } };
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
