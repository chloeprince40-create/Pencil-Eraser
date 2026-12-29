var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/room.js
var Room = class {
  static {
    __name(this, "Room");
  }
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.sql = state.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS room_meta (code TEXT PRIMARY KEY, created_at INTEGER)");
    this.tv = null;
    this.phones = /* @__PURE__ */ new Map();
    this.reservations = /* @__PURE__ */ new Map();
    this.nextPlayerId = 1;
  }
  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();
    server.addEventListener("message", (e) => this.onMessage(server, e.data));
    server.addEventListener("close", () => this.onClose(server));
    server.addEventListener("error", () => this.onClose(server));
    this.send(server, { type: "connected" });
    return new Response(null, { status: 101, webSocket: client });
  }
  onMessage(ws, raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch (e) {
      return;
    }
    if (!msg) return;
    if (msg.type === "hello") {
      this.handleHello(ws, msg);
      return;
    }
    const info = this.phones.get(ws);
    if (info && info.role === "phone") {
      if (msg && msg.type === "input") {
      }
      if (this.tv) {
        this.send(this.tv, { type: "phone", slot: info.slot, playerId: info.playerId, msg });
      }
      return;
    }
    if (ws === this.tv) {
      if (msg.type === "toPhone") {
        const payload = msg.payload;
        if (msg.to === "all") {
          for (const s of this.phones.keys()) this.send(s, payload);
        } else if (msg.to === "phone0" || msg.to === "phone1") {
          const slot = msg.to === "phone0" ? 0 : 1;
          for (const [s, info2] of this.phones) {
            if (info2.slot === slot) this.send(s, payload);
          }
        }
      } else if (msg.type === "broadcast") {
        for (const s of this.phones.keys()) this.send(s, msg.payload);
      }
    }
  }
  handleHello(ws, msg) {
    const role = msg.role === "tv" ? "tv" : "phone";
    const now = Date.now();
    if (role === "tv") {
      if (this.tv && this.tv !== ws && msg.token !== this.tvToken) {
        this.send(ws, { type: "error", code: "code_taken" });
        try { ws.close(1e3, "code_taken"); } catch (e) {}
        return;
      }
      this.tvToken = msg.token;
      if (this.tv && this.tv !== ws) {
        try {
          this.tv.close(1e3, "replaced");
        } catch (e) {
        }
      }
      this.tv = ws;
      ws._role = "tv";
      try {
        this.sql.exec("INSERT OR REPLACE INTO room_meta (code, created_at) VALUES (?, ?)", [msg.code || "ROOM", now]);
      } catch (e) {
      }
      this.send(ws, { type: "welcome", role: "tv", code: msg.code });
      for (const i of this.phones.values()) this.send(ws, { type: "peer_join", slot: i.slot, playerId: i.playerId });
      for (const s of this.phones.keys()) this.send(s, { type: "tv_ready" });
      return;
    }
    let playerId = msg.playerId;
    for (const [s, i] of this.phones) {
      if (playerId && i.playerId === playerId && s !== ws) {
        this.phones.delete(s);
        this.reservations.set(playerId, { slot: i.slot, expires: now + 60000 });
        try { s.close(1e3, "replaced"); } catch (e) {}
      }
    }
    let slot = null;
    if (playerId && this.reservations.has(playerId)) {
      const r = this.reservations.get(playerId);
      if (r.expires > now && !this.slotTaken(r.slot, ws)) {
        slot = r.slot;
      }
    }
    if (slot === null) {
      const used = new Set([...this.phones.values()].map((p) => p.slot));
      for (let i = 0; i < 2; i++) {
        if (!used.has(i)) {
          slot = i;
          break;
        }
      }
    }
    if (slot === null) {
      this.send(ws, { type: "error", code: "room_full" });
      try {
        ws.close(1e3, "room_full");
      } catch (e) {
      }
      return;
    }
    if (!playerId) {
      playerId = crypto.randomUUID();
    }
    const info = { role: "phone", slot, playerId, connectedAt: now };
    this.phones.set(ws, info);
    ws._role = "phone";
    this.reservations.delete(playerId);
    this.send(ws, { type: "welcome", role: "phone", slot, playerId, character: slot === 0 ? "pencil" : "eraser" });
    if (this.tv) {
      this.send(this.tv, { type: "peer_join", slot, playerId });
    } else {
      this.send(ws, { type: "waiting_tv" });
    }
  }
  slotTaken(slot, excludeWs) {
    for (const [s, info] of this.phones) {
      if (s !== excludeWs && info.slot === slot) return true;
    }
    return false;
  }
  onClose(ws) {
    if (ws === this.tv) {
      this.tv = null;
      for (const s of [...this.phones.keys()]) {
        this.send(s, { type: "tv_gone" });
        try {
          s.close(1e3, "tv_gone");
        } catch (e) {
        }
        this.phones.delete(s);
      }
      return;
    }
    const info = this.phones.get(ws);
    if (info) {
      this.phones.delete(ws);
      this.reservations.set(info.playerId, { slot: info.slot, expires: Date.now() + 6e4 });
      if (this.tv) {
        this.send(this.tv, { type: "peer_drop", slot: info.slot, playerId: info.playerId });
      }
    }
  }
  send(ws, obj) {
    try {
      ws.send(JSON.stringify(obj));
    } catch (e) {
    }
  }
};

// src/worker.js
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/ws/")) {
      const code = (url.pathname.split("/")[2] || "").toUpperCase();
      if (!/^[A-Z0-9]{4}$/.test(code)) {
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
  }
};
export {
  Room,
  worker_default as default
};
//# sourceMappingURL=worker.js.map
