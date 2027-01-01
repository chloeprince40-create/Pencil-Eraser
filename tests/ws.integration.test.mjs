// Integration tests against a running server. Skipped unless PE_BASE is set, e.g.
//   PE_BASE=http://127.0.0.1:8787 npm test
// Each test uses a fresh room code so runs do not interfere.
import { test, after } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.PE_BASE;
const skip = !BASE ? "set PE_BASE to run integration tests" : false;
const WS_BASE = BASE ? BASE.replace(/^http/, "ws") : "";
let counter = 0;
const newCode = () => {
  const c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  let n = Date.now() + (counter++) * 7919;
  for (let i = 0; i < 4; i++) { s += c[n % c.length]; n = Math.floor(n / c.length) + i * 13; }
  return s;
};
const uid = () => "pid-" + Math.random().toString(36).slice(2, 12) + "-" + Date.now().toString(36);

const opened = [];
after(() => {
  for (const c of opened) { try { c.ws.close(); } catch (e) {} }
  // Client WebSocket handles can keep Node alive after the tests finish; exit once the summary is out.
  setTimeout(() => process.exit(), 500);
});

function open(code) {
  const ws = new WebSocket(`${WS_BASE}/ws/${code}`);
  const handle = { ws };
  opened.push(handle);
  const msgs = [];
  ws.onmessage = (e) => { try { msgs.push(JSON.parse(e.data)); } catch (err) { msgs.push({ raw: e.data }); } };
  const ready = new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error("ws error"));
  });
  const closed = new Promise((resolve) => { ws.onclose = (e) => resolve(e); });
  handle.msgs = msgs; handle.ready = ready; handle.closed = closed;
  return handle;
}
async function waitFor(c, pred, ms = 3000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const hit = c.msgs.find(pred);
    if (hit) return hit;
    await new Promise((r) => setTimeout(r, 20));
  }
  return null;
}
const send = (c, obj) => c.ws.send(typeof obj === "string" ? obj : JSON.stringify(obj));

async function joinTv(code, token = "tok-" + uid()) {
  const tv = open(code);
  await tv.ready;
  send(tv, { type: "hello", v: 2, role: "tv", code, token });
  const w = await waitFor(tv, (m) => m.type === "welcome");
  assert.ok(w, "TV got welcome");
  return { tv, token };
}
async function joinPhone(code, playerId) {
  const p = open(code);
  await p.ready;
  send(p, { type: "hello", v: 2, role: "phone", code, playerId });
  const w = await waitFor(p, (m) => m.type === "welcome");
  assert.ok(w, "phone got welcome");
  return { p, welcome: w };
}

test("health endpoint answers", { skip }, async () => {
  const r = await fetch(`${BASE}/health`);
  assert.equal(r.status, 200);
});

test("TV joins and the welcome reports protocol 2", { skip }, async () => {
  const code = newCode();
  const { tv } = await joinTv(code);
  const w = tv.msgs.find((m) => m.type === "welcome");
  assert.equal(w.role, "tv");
  assert.equal(w.protocol, 2);
  tv.ws.close();
});

test("a phone cannot claim the TV role without the room token", { skip }, async () => {
  const code = newCode();
  const { tv } = await joinTv(code);
  const impostor = open(code);
  await impostor.ready;
  send(impostor, { type: "hello", v: 2, role: "tv", code });
  const err = await waitFor(impostor, (m) => m.type === "error");
  assert.ok(err, "impostor gets an error");
  assert.equal(err.code, "unauthorized", "a TV hello without a token is refused");
  await impostor.closed;
  tv.ws.close();
});

test("a second TV with a different token is refused even after the first TV drops", { skip }, async () => {
  const code = newCode();
  const first = await joinTv(code, "first-token-1234");
  first.tv.ws.close();
  await new Promise((r) => setTimeout(r, 200));
  const second = open(code);
  await second.ready;
  send(second, { type: "hello", v: 2, role: "tv", code, token: "other-token-9999" });
  const err = await waitFor(second, (m) => m.type === "error");
  assert.equal(err && err.code, "code_taken");
});

test("the bound TV can come back with the same token", { skip }, async () => {
  const code = newCode();
  const first = await joinTv(code, "keep-token-5555");
  first.tv.ws.close();
  await new Promise((r) => setTimeout(r, 200));
  const again = open(code);
  await again.ready;
  send(again, { type: "hello", v: 2, role: "tv", code, token: "keep-token-5555" });
  assert.ok(await waitFor(again, (m) => m.type === "welcome" && m.role === "tv"));
  again.ws.close();
});

test("unsupported protocol versions are refused", { skip }, async () => {
  const code = newCode();
  const p = open(code);
  await p.ready;
  send(p, { type: "hello", v: 99, role: "phone", code });
  const err = await waitFor(p, (m) => m.type === "error");
  assert.equal(err && err.code, "protocol");
});

test("invalid frames get an error reply and are not relayed", { skip }, async () => {
  const code = newCode();
  const { tv } = await joinTv(code);
  const { p } = await joinPhone(code);
  send(p, "{broken json");
  send(p, { type: "toPhone", payload: { type: "x" } });   // TV-only type from a phone
  send(p, { type: "draw", stroke: [{ x: "a", y: 1 }] });
  send(p, { type: "select", level: 999 });
  await new Promise((r) => setTimeout(r, 300));
  const errors = p.msgs.filter((m) => m.type === "error" && m.code === "invalid");
  assert.ok(errors.length >= 3, "phone got error replies: " + errors.length);
  const relayed = tv.msgs.filter((m) => m.type === "phone");
  assert.equal(relayed.length, 0, "nothing invalid reached the TV");
  p.ws.close(); tv.ws.close();
});

test("oversized phone frames are rejected", { skip }, async () => {
  const code = newCode();
  const { tv } = await joinTv(code);
  const { p } = await joinPhone(code);
  send(p, JSON.stringify({ type: "input", pad: "x".repeat(70 * 1024) }));
  const err = await waitFor(p, (m) => m.type === "error" && m.reason === "too_large");
  assert.ok(err, "too_large reported");
  assert.equal(tv.msgs.filter((m) => m.type === "phone").length, 0);
  p.ws.close(); tv.ws.close();
});

test("input flooding is rate limited, valid input still relays", { skip }, async () => {
  const code = newCode();
  const { tv } = await joinTv(code);
  const { p } = await joinPhone(code);
  for (let i = 0; i < 300; i++) send(p, { type: "input", seq: i, left: true });
  await new Promise((r) => setTimeout(r, 400));
  const limited = p.msgs.filter((m) => m.type === "error" && m.reason === "rate_limited");
  assert.ok(limited.length > 0, "some frames rate limited");
  const relayed = tv.msgs.filter((m) => m.type === "phone").length;
  assert.ok(relayed >= 50 && relayed < 300, "burst passes, flood is cut: " + relayed);
  p.ws.close(); tv.ws.close();
});

test("duplicate input sequence numbers are dropped", { skip }, async () => {
  const code = newCode();
  const { tv } = await joinTv(code);
  const { p } = await joinPhone(code);
  send(p, { type: "input", seq: 1, left: true });
  send(p, { type: "input", seq: 1, left: true });
  send(p, { type: "input", seq: 0, left: true });
  send(p, { type: "input", seq: 2, right: true });
  await new Promise((r) => setTimeout(r, 300));
  const seqs = tv.msgs.filter((m) => m.type === "phone").map((m) => m.msg.seq);
  assert.deepEqual(seqs, [1, 2]);
  p.ws.close(); tv.ws.close();
});

test("ping gets a pong", { skip }, async () => {
  const code = newCode();
  const { tv } = await joinTv(code);
  const { p } = await joinPhone(code);
  send(p, { type: "ping" });
  assert.ok(await waitFor(p, (m) => m.type === "pong"));
  p.ws.close(); tv.ws.close();
});

test("a phone that drops and reconnects with its playerId keeps its slot", { skip }, async () => {
  const code = newCode();
  const { tv } = await joinTv(code);
  const other = await joinPhone(code);          // takes slot 0
  const pid = uid();
  const first = await joinPhone(code, pid);     // takes slot 1
  assert.equal(first.welcome.slot, 1, "second phone slot");
  assert.equal(first.welcome.resumed, false, "a first-time join is not marked as a resume");
  first.p.ws.close();
  await waitFor(tv, (m) => m.type === "peer_drop");
  // The other phone takes nothing new; slot 1 stays reserved for pid.
  const back = await joinPhone(code, pid);
  assert.equal(back.welcome.slot, 1, "same slot after reconnect");
  assert.equal(back.welcome.playerId, pid);
  assert.equal(back.welcome.resumed, true, "the reserved slot is reported as a resumed session");
  other.p.ws.close(); back.p.ws.close(); tv.ws.close();
});

test("a third phone is refused while two are connected", { skip }, async () => {
  const code = newCode();
  const { tv } = await joinTv(code);
  const a = await joinPhone(code);
  const b = await joinPhone(code);
  const c = open(code);
  await c.ready;
  send(c, { type: "hello", v: 2, role: "phone", code });
  const err = await waitFor(c, (m) => m.type === "error");
  assert.equal(err && err.code, "room_full");
  a.p.ws.close(); b.p.ws.close(); tv.ws.close();
});
