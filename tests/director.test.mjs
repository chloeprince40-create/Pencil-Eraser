// The stage engine (§7): the rules actors follow, tested on small stages built with the same
// `stage()` the real levels use. Each test drives game.js's own step loop, so what is proved here is
// what the TV runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stage } from '../levels.js';
import { densifyPolyline } from './harness.mjs';
import { initState, step } from '../game.js';
import {
  createDirector, stepActors, rubActors, bodyBox, WARN, JAM_FREEZE, JAM_COST, WET_REACH,
  INKWELL_EVERY, BODY_HALF, BODY_TOP,
} from '../director.js';

const DT = 1 / 60;

function mk(actors, ink = 10, dust = 10) {
  return Object.assign(stage(90, 'Test Stage', 24, [], ink, dust), { actors });
}

// Hold still for `seconds` and return the state.
function hold(L, seconds) {
  const s = initState(L);
  for (let i = 0; i < Math.round(seconds / DT); i++) step(s, {}, DT);
  return s;
}

test('a stage without actors runs exactly as before', () => {
  const s = initState(mk([]));
  assert.equal(s.dir.actors.length, 0);
  assert.equal(s.dir.wells.length, 0);
  for (let i = 0; i < 120; i++) step(s, {}, DT);
  assert.equal(s.dead, false);
});

test('every attack warns for at least 1.5 s before its hit box exists', () => {
  const L = mk([{ kind: 'drop', x: 12, w: 2, every: 5, jam: true }]);
  const s = initState(L);
  const a = s.dir.actors[0];
  let warned = 0;
  for (let i = 0; i < Math.round(5 / DT); i++) {
    step(s, {}, DT);
    if (a.phase === 'warn') { warned += DT; assert.equal(a.box, null, 'no hit box while warning'); }
    if (a.phase === 'fall') break;
  }
  assert.ok(warned >= WARN - 0.02, `warned only ${warned.toFixed(2)} s`);
  assert.ok(WARN >= 1.5, 'the spec fixes the warning at 1.5 s');
});

test('hit boxes are 0.05 smaller than the art on every side', () => {
  const box = bodyBox({ x: 10, y: 11 });
  assert.equal(box.x0, 10 - BODY_HALF + 0.05);
  assert.equal(box.x1, 10 + BODY_HALF - 0.05);
  assert.equal(box.y0, 11 - BODY_TOP + 0.05);
  assert.equal(box.y1, 11 - 0.05);
});

test('ink jams a drop for 3 s and uses up ink within 0.6, with no refund', () => {
  const L = mk([{ kind: 'drop', x: 12, w: 2, every: 5, jam: true }]);
  const s = initState(L);
  const a = s.dir.actors[0];
  // An umbrella above the heads, at y 9.6 as stage 3 asks.
  s.inkStrokes.push(densifyPolyline([[11, 9.6], [13, 9.6]]));
  const before = s.inkStrokes[0].length;
  const inkBefore = s.meters.pencil;
  let jammedAt = -1;
  for (let i = 0; i < Math.round(5 / DT); i++) {
    step(s, {}, DT);
    if (a.frozen > 0) { jammedAt = i * DT; break; }
  }
  assert.ok(jammedAt > 0, 'the drop jammed on the ink');
  assert.ok(Math.abs(a.frozen - JAM_FREEZE) <= JAM_FREEZE - 1.9, 'frozen for about 3 s');
  const left = s.inkStrokes[0].length;
  assert.ok(left < before, 'ink was used up');
  const gap = before - s.inkStrokes[0].length;
  assert.ok(gap >= 3 && gap <= 9, `${gap} points eaten, about a 0.6 blob`);
  assert.ok(s.inkStrokes[0].every((q) => Math.abs(q.y - 9.6) < 1e-9), 'only the touched line changed');
  assert.equal(s.meters.pencil, inkBefore, 'no refund for ink an actor eats');
});

test('a frozen actor cannot hit anyone until it comes free', () => {
  // §7: jamming means stuck. A stuck staple is what makes stage 4's dash to the doors possible.
  const L = mk([{ kind: 'fly', from: [22, 10.5], to: [1, 10.5], speed: 5, every: 3, r: 0.25, jam: true }]);
  const s = initState(L);
  const a = s.dir.actors[0];
  // Ink at the spawn point, where the pencil can reach it from the corridor.
  s.inkStrokes.push(densifyPolyline([[21.8, 10.5], [22.0, 10.5]]));
  for (let i = 0; i < 120; i++) step(s, {}, DT);
  assert.ok(a.frozen > 0, 'the staple stuck in the ink');
  assert.ok(a.views.some((v) => v.x > 21), 'it is stuck at the spawn point, not over the cast');
  s.players.pencil.x = a.views[a.views.length - 1].x - 0.1;
  s.players.eraser.x = s.players.pencil.x;
  for (let i = 0; i < 30; i++) step(s, {}, DT);
  assert.equal(s.dead, false, 'walking into a frozen staple is safe');
});

test('floor bridges never jam anything', () => {
  const L = mk([{ kind: 'drop', x: 12, w: 2, every: 5, jam: true }]);
  const s = initState(L);
  const a = s.dir.actors[0];
  // A bridge on the floor, drawn at foot level, must keep working as a bridge.
  s.inkStrokes.push(densifyPolyline([[11, 11], [13, 11]]));
  for (let i = 0; i < Math.round(4 / DT); i++) step(s, {}, DT);
  assert.equal(a.frozen, 0, 'a floor bridge does not jam');
  assert.equal(s.inkStrokes[0].length, 11, 'the bridge is untouched');
});

test('rubbing kills a wet actor within 1.5 tiles', () => {
  const L = mk([{ kind: 'fly', from: [12, 9.6], to: [18, 9.6], speed: 0.3, every: 60, r: 0.4, wet: true }]);
  const s = initState(L);
  for (let i = 0; i < 60 * 3; i++) step(s, {}, DT);
  const a = s.dir.actors[0];
  assert.equal(a.dead, false);
  const far = rubActors(s, { x: a.pos.x + WET_REACH + 2, y: a.pos.y });
  assert.equal(far.killed, 0, 'a rub outside 1.5 does nothing');
  const near = rubActors(s, { x: a.box.x1 + WET_REACH - 0.2, y: a.pos.y });
  assert.equal(near.killed, 1, 'a rub within 1.5 of the body destroys it');
  assert.equal(a.dead, true);
});

test('a chase wall kills whoever is left of it', () => {
  const L = mk([{ kind: 'chase', x0: 0.5, speed: 6, delay: 0 }]);
  const s = initState(L);
  for (let i = 0; i < 60 * 4; i++) step(s, {}, DT);
  assert.equal(s.dead, true);
});

test('the inkwell pays +2 ink and +1 dust once every 10 s, only when the stage needs one', () => {
  const withWell = mk([{ kind: 'drop', x: 20, w: 1, every: 9, jam: true }], 10, 10);
  const s = initState(withWell);
  assert.equal(s.dir.wells.length, 1, 'one well on a 24-wide stage');
  assert.equal(s.dir.wells[0].x, 3);
  s.players.pencil.x = 3.5;
  s.meters.pencil = 1; s.meters.eraser = 1;
  step(s, {}, DT);
  assert.equal(s.meters.pencil, 3, '+2 ink');
  assert.equal(s.meters.eraser, 2, '+1 dust');
  step(s, {}, DT);
  assert.equal(s.meters.pencil, 3, 'no second payout in the same breath');
  // Wait out the cooldown, holding the pencil on the spot.
  const s2 = initState(withWell);
  s2.players.pencil.x = 3.5;
  s2.meters.pencil = 1;
  for (let i = 0; i < Math.round((INKWELL_EVERY + 0.2) / DT); i++) { s2.players.pencil.x = 3.5; step(s2, {}, DT); }
  assert.equal(s2.meters.pencil, 5, 'a second payout after 10 s');
  const noWell = initState(mk([]));
  assert.equal(noWell.dir.wells.length, 0, 'no well without a jam or wet actor');
});

test('a 48-wide stage carries a second inkwell at x 26', () => {
  const L = Object.assign(stage(91, 'Wide', 48, [], 8, 8), { actors: [{ kind: 'drop', x: 40, w: 1, every: 9, jam: true }] });
  const d = createDirector(L);
  assert.deepEqual(d.wells.map((w) => w.x), [3, 26]);
});

test('a boss keeps both doors locked until it falls', () => {
  const L = Object.assign(stage(92, 'Boss', 24, [], 14, 8, 150), {
    actors: [{
      kind: 'boss', hits: 3, jam: true, wet: true,
      phase1: { kind: 'fly', from: [22, 10.4], to: [2, 10.4], speed: 4, every: 4 },
      phase2: { kind: 'fly', from: [2, 10.4], to: [22, 10.4], speed: 4, every: 4, offset: 2, twin: true },
      phase3: { kind: 'drop', x: 12, w: 2.4, every: 3 },
      weak: { x: 12, y: 9.25 },
    }],
  });
  const s = initState(L);
  const a = s.dir.actors[0];
  assert.equal(s.dir.doorsLocked, true);
  // Stand both bodies in the doors: the stage must not be won while the boss lives.
  s.players.pencil.x = 21.5; s.players.eraser.x = 20.5;
  for (let i = 0; i < 30; i++) step(s, {}, DT);
  assert.equal(s.won, false, 'doors stay locked');
  // Three hits, the way §9 describes: ink the rivet, wait for the daze, rub it.
  for (let hit = 0; hit < 3; hit++) {
    a.dazed = 0; a.frozen = 0; a.t = 0;
    a.x = 12; a.y = 10.4;
    a.dazed = JAM_FREEZE;
    const r = rubActors(s, { x: a.x, y: a.def.weak.y });
    assert.equal(r.hits, 1, `hit ${hit + 1} landed`);
  }
  assert.equal(a.hits, 3);
  step(s, {}, DT);
  assert.equal(s.dir.doorsLocked, false, 'the doors unlock when it falls');
});

test('stepActors is a no-op on a stage with no actors', () => {
  const s = initState(mk([]));
  const before = JSON.stringify(s.players);
  stepActors(s, DT);
  assert.equal(JSON.stringify(s.players), before);
});
