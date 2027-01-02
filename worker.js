// Cloudflare Worker: static assets plus the `Room` Durable Object that relays
// messages between the TV and up to two phones. Validation, limits and rate
// limits live in protocol.js so the client and the server share one rulebook.
import {
  PROTOCOL_VERSION,
  SUPPORTED_PROTOCOL_VERSIONS,
  LIMITS,
  parseFrame,
  validatePhoneMessage,
  isValidRoomCode,
  isValidPlayerId,
  isValidToken,
  RateLimiter,
  rateClassFor,
} from "./protocol.js";

const RESERVE_MS = 6 * 60 * 60 * 1000;   // a phone keeps its slot for the whole evening after dropping
const HEARTBEAT_MS = 10000;    // alarm period for liveness sweeps
const SILENT_MS = 30000;       // a socket silent this long is treated as dropped
const MAX_BAD_FRAMES = 200;    // after this many rejected frames the socket is closed
const MAX_ERROR_REPLIES = 20;  // error replies per socket, so errors cannot be used to flood

export class Room {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.sql = state.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS room_meta (code TEXT PRIMARY KEY, created_at INTEGER)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS room_auth (k TEXT PRIMARY KEY, v TEXT)");
    this.tv = null;             // WebSocket of the TV, or null
    this.conns = new Map();     // every socket -> connection record
    this.phones = new Map();    // phone socket -> connection record (role "phone")
    this.reservations = new Map(); // playerId -> { slot, expires }
  }

  // ---- storage helpers -------------------------------------------------------
  getAuth(k) {
    const rows = this.sql.exec("SELECT v FROM room_auth WHERE k = ?", k).toArray();
    return rows.length ? rows[0].v : null;
  }
  setAuth(k, v) {
    this.sql.exec("INSERT OR REPLACE INTO room_auth (k, v) VALUES (?, ?)", k, v);
  }

  // ---- socket lifecycle ------------------------------------------------------
  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();
    const conn = {
      ws: server,
      role: null,
      slot: null,
      playerId: null,
      lastSeen: Date.now(),
      limiter: new RateLimiter(),
      lastSeq: -1,
      bad: 0,
      errors: 0,
    };
    this.conns.set(server, conn);
    server.addEventListener("message", (e) => this.onMessage(server, e.data));
    server.addEventListener("close", () => this.onClose(server));
    server.addEventListener("error", () => this.onClose(server));
    this.send(server, { type: "connected", protocol: PROTOCOL_VERSION });
    this.ensureAlarm();
    return new Response(null, { status: 101, webSocket: client });
  }

  onMessage(ws, raw) {
    const conn = this.conns.get(ws);
    if (!conn) return;
    conn.lastSeen = Date.now();
    const parsed = parseFrame(raw, conn.role === "tv" ? LIMITS.tvRawBytes : LIMITS.rawBytes);
    if (!parsed.ok) return this.reject(conn, parsed.reason);
    const msg = parsed.msg;
    if (msg.type === "hello") return this.handleHello(conn, msg);
    if (!conn.role) return this.reject(conn, "not_joined");
    if (msg.type === "ping") {
      if (!this.allow(conn, "ping")) return;
      return this.send(ws, { type: "pong", t: Date.now() });
    }
    if (conn.role === "tv") return this.onTvMessage(conn, msg);
    return this.onPhoneMessage(conn, msg);
  }

  // ---- rate limits and rejection --------------------------------------------
  allow(conn, cls) {
    if (conn.limiter.take(cls)) return true;
    this.reject(conn, "rate_limited");
    return false;
  }

  reject(conn, reason) {
    conn.bad++;
    if (conn.errors < MAX_ERROR_REPLIES) {
      conn.errors++;
      this.send(conn.ws, { type: "error", code: "invalid", reason });
    }
    if (conn.bad >= MAX_BAD_FRAMES) {
      try { conn.ws.close(1008, "flood"); } catch (e) {}
      this.onClose(conn.ws);
    }
  }

  // ---- messages from phones ---------------------------------------------------
  onPhoneMessage(conn, msg) {
    const v = validatePhoneMessage(msg);
    if (!v.ok) return this.reject(conn, v.reason);
    const out = v.value;
    if (!this.allow(conn, rateClassFor(out.type, "phone"))) return;
    if (out.type === "input" && out.seq !== undefined) {
      // Duplicate or out-of-order input is dropped; the socket is ordered, so this only guards replays.
      if (out.seq <= conn.lastSeq) return;
      conn.lastSeq = out.seq;
    }
    if (!this.tv) return;
    this.send(this.tv, { type: "phone", slot: conn.slot, playerId: conn.playerId, msg: out });
  }

  // ---- messages from the TV (only the bound TV may send these) ----------------
  onTvMessage(conn, msg) {
    if (msg.type === "toPhone") {
      if (!this.allow(conn, "admin")) return;
      if (!msg.payload || typeof msg.payload !== "object") return this.reject(conn, "bad_payload");
      if (msg.to === "all") {
        for (const s of this.phones.keys()) this.send(s, msg.payload);
      } else if (msg.to === "phone0" || msg.to === "phone1") {
        const slot = msg.to === "phone0" ? 0 : 1;
        for (const [s, p] of this.phones) if (p.slot === slot) this.send(s, msg.payload);
      } else {
        return this.reject(conn, "bad_target");
      }
      return;
    }
    if (msg.type === "broadcast") {
      if (!this.allow(conn, "admin")) return;
      if (!msg.payload || typeof msg.payload !== "object") return this.reject(conn, "bad_payload");
      for (const s of this.phones.keys()) this.send(s, msg.payload);
      return;
    }
    return this.reject(conn, "bad_type");
  }

  // ---- join ------------------------------------------------------------------
  handleHello(conn, msg) {
    if (conn.role) return this.reject(conn, "already_joined");
    if (!this.allow(conn, "room")) return;
    if (msg.v !== undefined && !SUPPORTED_PROTOCOL_VERSIONS.includes(msg.v)) {
      this.send(conn.ws, { type: "error", code: "protocol", supported: SUPPORTED_PROTOCOL_VERSIONS });
      try { conn.ws.close(1002, "protocol"); } catch (e) {}
      return this.onClose(conn.ws);
    }
    if (msg.code !== undefined && msg.code !== null && !isValidRoomCode(msg.code)) return this.reject(conn, "bad_code");
    if (msg.role === "tv") return this.joinTv(conn, msg);
    if (msg.role === "phone" || msg.role === undefined) return this.joinPhone(conn, msg);
    return this.reject(conn, "bad_role");
  }

  joinTv(conn, msg) {
    if (!isValidToken(msg.token)) {
      // A TV hello without a usable token is an unauthorized join attempt: refuse and close.
      this.send(conn.ws, { type: "error", code: "unauthorized", reason: "bad_token" });
      try { conn.ws.close(1008, "unauthorized"); } catch (e) {}
      return this.onClose(conn.ws);
    }
    // The first TV to join binds the room to its token. A later TV must present the same token,
    // even when no TV is connected, so a phone that learns the room code cannot take over the TV.
    const bound = this.getAuth("tv_token");
    if (bound === null) {
      this.setAuth("tv_token", msg.token);
    } else if (bound !== msg.token) {
      this.send(conn.ws, { type: "error", code: "code_taken" });
      try { conn.ws.close(1000, "code_taken"); } catch (e) {}
      return this.onClose(conn.ws);
    }
    if (this.tv && this.tv !== conn.ws) {
      const old = this.tv;
      this.tv = null;
      try { old.close(1000, "replaced"); } catch (e) {}
      this.conns.delete(old);
    }
    conn.role = "tv";
    this.tv = conn.ws;
    try {
      this.sql.exec("INSERT OR REPLACE INTO room_meta (code, created_at) VALUES (?, ?)", msg.code || "ROOM", Date.now());
    } catch (e) {}
    this.send(conn.ws, { type: "welcome", role: "tv", code: msg.code, protocol: PROTOCOL_VERSION });
    for (const p of this.phones.values()) this.send(conn.ws, { type: "peer_join", slot: p.slot, playerId: p.playerId });
    for (const s of this.phones.keys()) this.send(s, { type: "tv_ready" });
    this.ensureAlarm();
  }

  joinPhone(conn, msg) {
    if (msg.playerId !== undefined && msg.playerId !== null && !isValidPlayerId(msg.playerId)) {
      return this.reject(conn, "bad_player_id");
    }
    const now = Date.now();
    this.expireReservations(now);
    let playerId = msg.playerId || crypto.randomUUID();
    // A reconnect that arrives before the old socket is gone replaces it.
    for (const [s, p] of [...this.phones]) {
      if (p.playerId === playerId && s !== conn.ws) {
        this.phones.delete(s);
        this.conns.delete(s);
        this.reservations.set(playerId, { slot: p.slot, expires: now + RESERVE_MS });
        try { s.close(1000, "replaced"); } catch (e) {}
      }
    }
    let slot = null;
    const r = this.reservations.get(playerId);
    const resumed = !!(r && r.expires > now);
    if (resumed) {
      // The player's own slot is held for them. Any stale socket still sitting in it (a phone that
      // dropped without closing cleanly) is evicted so the player always gets their character back.
      for (const [s, p] of [...this.phones]) {
        if (p.slot === r.slot && s !== conn.ws) {
          this.phones.delete(s);
          this.conns.delete(s);
          try { s.close(1000, "replaced"); } catch (e) {}
        }
      }
      slot = r.slot;
    }
    if (slot === null) {
      const used = new Set([...this.phones.values()].map((p) => p.slot));
      for (let i = 0; i < 2; i++) {
        if (!used.has(i)) { slot = i; break; }
      }
    }
    if (slot === null) {
      this.send(conn.ws, { type: "error", code: "room_full" });
      try { conn.ws.close(1000, "room_full"); } catch (e) {}
      return this.onClose(conn.ws);
    }
    this.reservations.delete(playerId);
    conn.role = "phone";
    conn.slot = slot;
    conn.playerId = playerId;
    this.phones.set(conn.ws, conn);
    this.send(conn.ws, {
      type: "welcome",
      role: "phone",
      slot,
      playerId,
      resumed,
      character: slot === 0 ? "pencil" : "eraser",
      protocol: PROTOCOL_VERSION,
    });
    if (this.tv) {
      this.send(this.tv, { type: "peer_join", slot, playerId });
    } else {
      this.send(conn.ws, { type: "waiting_tv" });
    }
    this.ensureAlarm();
  }

  slotTaken(slot, excludeWs) {
    for (const [s, p] of this.phones) {
      if (s !== excludeWs && p.slot === slot) return true;
    }
    return false;
  }

  expireReservations(now) {
    for (const [id, r] of this.reservations) {
      if (r.expires <= now) this.reservations.delete(id);
    }
  }

  // ---- leave -----------------------------------------------------------------
  onClose(ws) {
    const conn = this.conns.get(ws);
    if (!conn) return;
    this.conns.delete(ws);
    if (ws === this.tv) {
      this.tv = null;
      const now = Date.now();
      for (const [s, p] of [...this.phones]) {
        // Keep each phone's slot so it returns to the same character when the TV comes back.
        this.reservations.set(p.playerId, { slot: p.slot, expires: now + RESERVE_MS });
        this.phones.delete(s);
        this.conns.delete(s);
        this.send(s, { type: "tv_gone" });
        try { s.close(1000, "tv_gone"); } catch (e) {}
      }
      return;
    }
    if (this.phones.get(ws) === conn) {
      this.phones.delete(ws);
      this.reservations.set(conn.playerId, { slot: conn.slot, expires: Date.now() + RESERVE_MS });
      if (this.tv) this.send(this.tv, { type: "peer_drop", slot: conn.slot, playerId: conn.playerId });
    }
  }

  // ---- heartbeat -------------------------------------------------------------
  ensureAlarm() {
    this.state.storage.getAlarm().then((t) => {
      if (t === null) return this.state.storage.setAlarm(Date.now() + HEARTBEAT_MS);
    }).catch(() => {});
  }

  async alarm() {
    const now = Date.now();
    for (const [ws, conn] of [...this.conns]) {
      if (now - conn.lastSeen > SILENT_MS) {
        try { ws.close(1001, "timeout"); } catch (e) {}
        this.onClose(ws);
      }
    }
    this.expireReservations(now);
    if (this.conns.size > 0 || this.reservations.size > 0) {
      await this.state.storage.setAlarm(now + HEARTBEAT_MS);
    }
  }

  send(ws, obj) {
    try {
      ws.send(JSON.stringify(obj));
    } catch (e) {}
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/ws/")) {
      const code = (url.pathname.split("/")[2] || "").toUpperCase();
      if (!isValidRoomCode(code)) {
        return new Response("Bad room code", { status: 400 });
      }
      const id = env.ROOMS.idFromName(code);
      const stub = env.ROOMS.get(id);
      return stub.fetch(request);
    }
    if (url.pathname === "/health") {
      return new Response("ok", { headers: { "content-type": "text/plain" } });
    }
    return env.ASSETS.fetch(request);
  },
};
