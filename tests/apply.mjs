// Mirrors app.js applyStrokeToState: the phone sends a whole stroke when it is released.
import { eraseInkCircle, erasePaperTiles } from '../game.js';
export function applyStroke(state, slot, stroke) {
  if (!Array.isArray(stroke) || stroke.length === 0) return;
  const who = state.players[slot === 0 ? 'pencil' : 'eraser'];
  const far = (pt) => Math.hypot(pt.x - who.x, pt.y - who.y) > 3;
  if (slot === 0) {
    const active = []; state.inkStrokes.push(active);
    let ink = Number(state.meters.pencil) || 0; let prev = null;
    for (let i = 0; i < stroke.length; i++) {
      const pt = { x: Number(stroke[i].x) || 0, y: Number(stroke[i].y) || 0 };
      if (far(pt)) break;
      if (!prev) { active.push(pt); prev = pt; continue; }
      const seg = Math.max(0.01, Math.hypot(pt.x - prev.x, pt.y - prev.y));
      if (ink >= seg - 1e-9) { active.push(pt); ink = Math.max(0, ink - seg); prev = pt; } else break;
    }
    state.meters.pencil = ink;
  } else {
    let dust = state.meters.eraser, prev = null;
    for (let i = 0; i < stroke.length; i++) {
      const pt = { x: Number(stroke[i].x) || 0, y: Number(stroke[i].y) || 0 };
      const cost = prev ? Math.hypot(pt.x - prev.x, pt.y - prev.y) : 0;
      if (far(pt) || dust <= 0 || cost > dust) break;
      eraseInkCircle(state, pt.x, pt.y, 1.5); erasePaperTiles(state, pt.x, pt.y, 1.5);
      dust -= cost; prev = pt;
    }
    state.meters.eraser = dust;
  }
}
