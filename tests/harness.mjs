// Headless level runner shared by the solvability tests and the level design checks.
// It plays a plan against the same physics the TV uses (game.js), frame by frame at 1/60 s.
//
// Plan steps (each is an object with one key):
//   { goto: { p?: x, e?: x } }        walk the pencil and/or eraser to x (feet on the floor)
//   { stroke: [x0, x1] | [x0, x1, y] } pencil lays a flat line from x0 to x1 (at its feet, or at y)
//   { draw: [[x, y], ...] }           pencil lays a polyline (the pencil must already be within reach)
//   { drawAt: (state) => [[x, y]] }   the same, aimed from the state (a boss that walks, a bird)
//   { rub: [x, y] }                   eraser rubs one dot
//   { rubAt: (state) => ({x, y}) }    eraser rubs a spot the plan works out from the state
//   { rubV: [x, y0, y1] }             eraser rubs a vertical line from y0 down to y1
//   { rubLine: [[x, y], ...] }        eraser rubs a polyline
//   { wait: seconds }                 hold still
//   { waitGate: seconds }             hold still until the timed gates are open for at least this long
//   { until: (state) => bool, max }    hold still until the state says so (a safe window, a dazed boss)
import { initState, step, TG_HALF, applyStrokeToState } from '../game.js';

export const DT = 1 / 60;

// Points along a polyline every `step` tiles, as a finger would produce them.
export function densifyPolyline(points, step = 0.2) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i], [bx, by] = points[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k < n; k++) out.push({ x: ax + (bx - ax) * k / n, y: ay + (by - ay) * k / n });
  }
  const [lx, ly] = points[points.length - 1];
  out.push({ x: lx, y: ly });
  return out;
}

export function runLevel(level, plan, opts = {}) {
  const s = initState(level);
  const bad = [];
  let t = 0;
  let frames = 0;
  const frame = (pIn, eIn) => {
    const pen = s.players.pencil, era = s.players.eraser;
    step(s, { pencil: pIn, eraser: eIn }, DT); t += DT; frames++;
    if (opts.trace && frames % opts.trace === 0) console.log(`  t=${t.toFixed(1)} p=${pen.x.toFixed(2)},${pen.y.toFixed(2)} e=${era.x.toFixed(2)},${era.y.toFixed(2)} ink=${s.meters.pencil.toFixed(2)} in=${JSON.stringify(pIn)}${JSON.stringify(eIn)} ev=${s.events.join(',')}`);
    for (const ev of s.events) {
      if (ev === 'fall' || ev === 'death') {
        bad.push(ev + '@' + t.toFixed(2) + ' p=' + pen.x.toFixed(2) + ',' + pen.y.toFixed(2) + ' e=' + era.x.toFixed(2) + ',' + era.y.toFixed(2));
      }
    }
    return !s.won;
  };
  const pen0 = () => s.players.pencil, era0 = () => s.players.eraser;
  const dir = (cur, tgt) => (Math.abs(cur - tgt) < 0.12 ? 0 : (tgt > cur ? 1 : -1));
  const holdStill = (n) => { for (let k = 0; k < n; k++) frame({}, {}); };
  for (const st of plan) {
    if (st.goto) {
      const g = st.goto;
      for (let k = 0; k < 900; k++) {
        const pen = pen0(), era = era0();
        const pd = g.p != null ? dir(pen.x, g.p) : 0, ed = g.e != null ? dir(era.x, g.e) : 0;
        const pDone = g.p == null || (pd === 0 && pen.onGround), eDone = g.e == null || (ed === 0 && era.onGround);
        if (pDone && eDone) break;
        if (!frame({ left: pd < 0, right: pd > 0 }, { left: ed < 0, right: ed > 0 })) break;
      }
    } else if (st.rubV) {
      const [x, y0, y1] = st.rubV; const pts = [];
      for (let y = y0; y >= y1 - 1e-6; y -= 0.2) pts.push({ x, y });
      applyStrokeToState(s, 1, pts);
      holdStill(6);
    } else if (st.rubLine) {
      const pts = densifyPolyline(st.rubLine);
      applyStrokeToState(s, 1, pts);
      holdStill(6);
    } else if (st.rubAt) {
      const q = st.rubAt(s);
      applyStrokeToState(s, 1, [{ x: q.x, y: q.y }]);
      holdStill(5);
    } else if (st.rub) {
      applyStrokeToState(s, 1, [{ x: st.rub[0], y: st.rub[1] }]);
      holdStill(5);
    } else if (st.drawAt) {
      // A polyline worked out from the state, the way a player aims at a boss that walks.
      const pts = densifyPolyline(st.drawAt(s));
      applyStrokeToState(s, 0, pts);
      holdStill(6);
    } else if (st.draw) {
      const pts = densifyPolyline(st.draw);
      applyStrokeToState(s, 0, pts);
      holdStill(6);
    } else if (st.wait) {
      holdStill(Math.round(st.wait * 60));
    } else if (st.waitNextGate) {
      // Hold still until the timed gates have closed and opened again with at least st.waitNextGate seconds left.
      // Use this in a pocket between two gates that share a timer: crossing the first gate uses up the open window.
      let sawClosed = !s.tgOpen;
      for (let k = 0; k < 60 * 12; k++) {
        if (!s.tgOpen) { sawClosed = true; frame({}, {}); continue; }
        const half = s.level.tgHalf || TG_HALF;
        const left = half - (s.time % (2 * half));
        if (sawClosed && left >= st.waitNextGate) break;
        frame({}, {});
      }
    } else if (st.waitGate) {
      // Hold still until the timed gates are open and have at least st.waitGate seconds left.
      for (let k = 0; k < 60 * 12; k++) {
        const half = s.level.tgHalf || TG_HALF;
        const left = half - (s.time % (2 * half));
        if (s.tgOpen && left >= st.waitGate) break;
        frame({}, {});
      }
    } else if (st.until) {
      for (let k = 0; k < Math.round((st.max || 12) * 60); k++) {
        if (st.until(s)) break;
        if (!frame({}, {})) break;
      }
    } else if (st.stroke) {
      // Pencil stands still and lays a flat line along its feet level (or at y), as a player would.
      const [x0, x1] = st.stroke;
      const y = st.stroke.length > 2 ? st.stroke[2] : pen0().y;
      const pts = [];
      for (let x = x0; x <= x1 + 1e-6; x += 0.2) pts.push({ x: Math.min(x, x1), y });
      applyStrokeToState(s, 0, pts);
      holdStill(7);
    }
    if (s.won || bad.length) break;
  }
  holdStill(40);
  const pen = pen0(), era = era0();
  return {
    won: s.won, t: +t.toFixed(1), bad: bad.slice(0, 3),
    p: [pen.x.toFixed(2), pen.y.toFixed(2)], e: [era.x.toFixed(2), era.y.toFixed(2)],
    ink: +s.meters.pencil.toFixed(2), inkUsed: +(s.meters.pencilMax - s.meters.pencil).toFixed(2),
    dust: +s.meters.eraser.toFixed(2),
    // §5: whether the run picked up the stage's lost frame.
    frame: !!(s.frame && s.frame.found),
  };
}

// The same plan without any eraser rubbing. A level that needs the eraser must not be won this way.
export function withoutRubs(plan) {
  return plan.filter((st) => !(st.rub || st.rubAt || st.rubV || st.rubLine));
}

// The same plan without any of the pencil's ink. A level that needs the pencil must not be won this way.
export function withoutStrokes(plan) {
  return plan.filter((st) => !(st.stroke || st.draw || st.drawAt));
}
