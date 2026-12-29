// Deterministic physics digest. Runs every level with seeded random inputs and strokes and
// hashes the full simulation state each frame. tests/golden/physics.test.mjs compares against
// the committed digest, so any change in movement, collision, ink, portals or switches shows up.
import { initState, step } from "../../game.js";
import { LEVELS } from "../../levels.js";
import { applyStroke } from "../apply.mjs";

export const SEEDS = [1, 2, 3];
export const FRAMES = 1500;
export const DT = 1 / 60;

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fnv(h, s) {
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

function serialize(s) {
  const pl = (p) => [p.x, p.y, p.vx, p.vy, p.onGround, p.dead, p.facing].map((v) => (typeof v === "number" ? v.toFixed(5) : String(v))).join(",");
  const ink = s.inkStrokes.map((st) => st.map((p) => p.x.toFixed(4) + ":" + p.y.toFixed(4)).join(";")).join("|");
  return [
    pl(s.players.pencil), pl(s.players.eraser),
    s.meters.pencil.toFixed(5), s.meters.eraser.toFixed(5),
    [...s.openGates].sort().join(";"), s.tgOpen, s.won, s.dead, s.time.toFixed(4),
    s.grid.map((r) => r.join("")).join("/"), ink, s.events.join(","),
    s.switches.map((w) => (w.open ? 1 : 0)).join(""),
  ].join("#");
}

// Returns { "<level>:<seed>": "<hex hash>" } for every level and seed.
export function runDigests() {
  const out = {};
  for (const L of LEVELS) {
    for (const seed of SEEDS) {
      const rnd = mulberry32(seed * 1000 + L.id);
      const s = initState(L);
      let h = 2166136261;
      let dir = { p: 0, e: 0 };
      for (let f = 0; f < FRAMES; f++) {
        if (rnd() < 0.02) dir.p = [-1, 0, 1][Math.floor(rnd() * 3)];
        if (rnd() < 0.02) dir.e = [-1, 0, 1][Math.floor(rnd() * 3)];
        if (rnd() < 0.01) {
          const slot = rnd() < 0.5 ? 0 : 1;
          const x0 = s.players[slot ? "eraser" : "pencil"].x + (rnd() - 0.5) * 3;
          const y0 = s.players[slot ? "eraser" : "pencil"].y - rnd() * 2;
          const pts = [];
          const n = 2 + Math.floor(rnd() * 12);
          for (let i = 0; i < n; i++) pts.push({ x: x0 + i * 0.2, y: y0 + (rnd() - 0.5) * 0.5 });
          applyStroke(s, slot, pts);
        }
        step(s, {
          pencil: { left: dir.p < 0, right: dir.p > 0 },
          eraser: { left: dir.e < 0, right: dir.e > 0 },
        }, DT);
        if (s.won) break;
        h = fnv(h, serialize(s));
      }
      out[`${L.id}:${seed}`] = h.toString(16);
    }
  }
  return out;
}
