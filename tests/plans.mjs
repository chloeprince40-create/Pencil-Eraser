// Test plans: what a careful pair of players does, step by step. The harness plays them with the
// game's own physics (tests/harness.mjs), so a plan is a proof the stage can be won.
//
// Midnight Reel stages 1–5 use `plan(beats, w)` from spec §8.1, generated from the same beats the
// level was built from. Stages 6–15 still carry the hand-written Long Desk plans.
export function plan(beats, w) {
  const out = [];
  for (const [k, x, a, b] of [...beats].sort((m, n) => m[1] - n[1])) {
    if (k === 'P' || k === 'I') out.push({ goto: { p: x - 2.6, e: x - 1.6 } }, { rubV: [x + 0.5, 10.4, 8.6] });
    else if (k === 'S') {
      let s = x - 0.4;
      const end = x + a + 0.4;
      out.push({ goto: { p: x - 0.6 } });
      while (s < end - 0.05) {
        const t = Math.min(end, s + 2.3);
        out.push({ stroke: [s + (s === x - 0.4 ? 0.4 : 0), t] });
        if (t < end) out.push({ goto: { p: t - 0.3 } });
        s = t;
      }
      out.push({ goto: { p: end + 0.6 } }, { goto: { e: end + 0.4 } });
    } else if (k === 'T') out.push({ goto: { p: x - 0.6, e: x - 0.6 } }, { waitGate: 1.6 }, { goto: { p: x + 1.6, e: x + 1.6 } });
    else if (k === 'G') {
      const o = b;
      const m = o === 'p' ? 'e' : 'p';
      out.push({ goto: { [o]: a + 0.5 } }, { goto: { [m]: x + 0.5 } }, { goto: { [o]: x + 1.6 } }, { goto: { [m]: x + 1.6 } });
    }
  }
  out.push({ goto: { p: w - 2.5, e: w - 3.5 } }, { wait: 0.5 });
  return out;
}

// rub targets stay at least 1.6 tiles from ink that has to survive (a rub erases a 1.5 radius).
// Nothing is blocked any more: stage 4 is won by inking the stapler's own spawn point. A jammed
// actor is stuck while frozen (§7), so a staple that flies into ink at x 22 waits there and the
// corridor is clear for the dash to the doors.
export const BLOCKED = {};

// Stage 4 helpers: read the staple's own views so the plan can wait for a clear corridor, the way a
// player watches the gunslinger's rhythm before running.
const staple = (s) => s.dir.actors[0];
const corridorClear = (s) => (staple(s).views || []).every((v) => v.phase === 'warn' || v.x > 23 || v.x < 15);
const stapleFrozen = (s) => staple(s).frozen > 0;

// Reel II helpers. The plane and the tunnel sign both read their own views, and the yarn balls
// read their freeze: a jammed arm stops dead for three seconds, and re-inking it pins it again.
const plane = (s) => s.dir.actors.find((a) => a.kind === 'fly');
const armFrozen = (i) => (s) => s.dir.actors[i].frozen > 0;
const sign = (s) => s.dir.actors.find((a) => a.kind === 'fly');
// Start the last run only once a sign has just swept past the door, leaving a full 7 s to the next.
const signPassed = (s) => (sign(s).views || []).some((v) => v.phase === 'charge' && v.x < 34 && v.x > 28);
const boss = (s) => s.dir.actors[0];

// Reel III helpers. The sandbags and the clock's hands are handled like reel II's actors; Old Tock
// swings its own pendulum, so both the pin and the bird trap are aimed from the state.
const bag = (i) => (s) => s.dir.actors[i];
const bird = (s) => s.dir.actors.find((a) => a.kind === 'fly');
const birdPassed = (s) => (bird(s).views || []).some((v) => v.phase === 'charge' && v.x < 16 && v.x > 12);
const pendulumPin = { drawAt: (s) => [[boss(s).x, 9.2], [boss(s).x, 9.9]] };
const birdTrap = { drawAt: (s) => { const x = s.players.pencil.x + 4.6; return [[x, 10.3], [x + 0.5, 10.3]]; } };
const tockLoop = [
  pendulumPin, birdTrap,
  { until: (s) => boss(s).dazed > 0, max: 10 },
  { goto: { e: 14.4 } }, { rubAt: (s) => ({ x: boss(s).x, y: 9.25 }) },
  { goto: { e: 12.6 } },
];

// Reel IV helpers. The Blot's walls appear when the Pencil gets past them, the T-square blades fall
// on a three-second bar, and the Compass King's legs sweep a circle: the plan inks what the stage
// swings into and rubs what it leaves behind.
const bladeJammed = (i) => (s) => s.dir.actors[i].frozen > 0.4;
const compassLoop = [
  { draw: [[11.4, 9.5], [12.6, 9.5]] },
  { until: (s) => boss(s).dazed > 0, max: 10 },
  { goto: { e: 10.3 } }, { rubAt: () => ({ x: 12, y: 9.25 }) },
  { goto: { e: 8.8 } },
];

// Reel V helpers. The marbles run a band of the floor on a three-second cycle, so the plan waits for
// one to be leaving and then crosses in the gap; the Snapback's drum keeps the beat at his own spot.
const buttonUp = (i) => (s) => {
  const a = s.dir.actors[i];
  const every = a.def.every || 4, off = a.def.offset || 0;
  const u = (((a.t + off) % every) + every) % every;
  return u < 1.45 - 0.7 || u > every - 0.4;
};
const marble = (s) => s.dir.actors.find((a) => a.kind === 'fly');
const marbleLeaving = (s) => (marble(s).views || []).some((v) => v.phase === 'fly' && v.x < 16.6);
const snapLoop = [
  { draw: [[12, 9.2], [12, 10.5]] },
  { until: (s) => boss(s).dazed > 0, max: 10 },
  { goto: { e: 10.6 } }, { rubAt: (s) => ({ x: boss(s).x, y: 9.25 }) },
  { goto: { e: 9.6 } },
];

// Reel VI helpers. The finale's phases all turn on the same spot, so one loop fights all three.
const blotLoop = [
  { draw: [[12, 9.2], [12, 10.5]] },
  { until: (s) => boss(s).dazed > 0, max: 12 },
  { goto: { e: 10.6 } }, { rubAt: (s) => ({ x: boss(s).x, y: 9.25 }) },
  { goto: { e: 9.6 } },
];

export const PLANS = {
  // Reel I, stages 1–5 (§8.1 / §8.2). Stages 3 and 5 add the co-op moves the stage text asks for:
  // an ink umbrella over the plate, and ink on the rivet then a rub.
  1: plan([['P', 7], ['S', 13, 3]], 24),
  2: plan([['S', 6, 3], ['P', 13], ['S', 17, 2]], 24),
  3: [
    { goto: { p: 2.4, e: 3.4 } }, { rubV: [5.5, 10.4, 8.6] },          // paper door at 5
    { goto: { p: 6.4 } },
    { draw: [[6.8, 9.6], [8.6, 9.6]] }, { draw: [[8.8, 9.6], [9.9, 9.6]] },  // the ink umbrella
    { goto: { e: 8.5 } },                                              // Mo holds the plate
    { goto: { p: 12.5 } }, { goto: { e: 13.6 } }, { goto: { p: 13.6 } }, // the gate at 12
    { goto: { p: 16.4 } }, { stroke: [16.9, 18.9] },                    // the scissor pit at 17
    { goto: { p: 19.0 } }, { stroke: [19.0, 19.6] },
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Stage 4: erase the near paper door, bridge the pit, wait for the corridor to be clear, open the
  // far door, ink the spawn point at 22, wait for a staple to stick there, then run for the doors.
  4: [
    { goto: { p: 4.6, e: 5.5 } }, { rubV: [6.5, 10.4, 8.6] },
    { goto: { p: 9.4, e: 8.4 } }, { stroke: [9.5, 11.6] },
    { goto: { p: 15.2, e: 15.5 } },
    { until: corridorClear, max: 6 },
    { rubV: [16.5, 10.4, 8.6] },
    { goto: { p: 16.6 } },
    { draw: [[21.8, 10.5], [22.0, 10.5]] },
    { until: stapleFrozen, max: 4 },
    { goto: { p: 21.2, e: 20.6 } },
    { wait: 0.5 },
  ],
  // The boss: ink the rivet line, wait for the daze, rub the wet rivet, three times (§9).
  5: [
    { goto: { p: 11.4, e: 12.4 } },
    { draw: [[11.9, 9.6], [14.4, 9.6]] },
    { until: (s) => s.dir.actors[0].dazed > 0, max: 12 },
    { rubAt: (s) => ({ x: s.dir.actors[0].x, y: 9.3 }) },
    { draw: [[11.9, 9.6], [14.4, 9.6]] },
    { until: (s) => s.dir.actors[0].dazed > 0, max: 12 },
    { rubAt: (s) => ({ x: s.dir.actors[0].x, y: 9.3 }) },
    { draw: [[11.9, 9.6], [14.4, 9.6]] },
    { until: (s) => s.dir.actors[0].dazed > 0, max: 12 },
    { rubAt: (s) => ({ x: s.dir.actors[0].x, y: 9.3 }) },
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Stage 6 is the §8.1 plan, unchanged: the sticky notes come down over the pit as their own bridge.
  6: plan([['S', 5, 3], ['G', 13, 9, 'p'], ['I', 17]], 24),
  // Stage 7: pin a plane over the pit (the jam eats the ink, so the walkway is clear again), bridge,
  // then run the corridor while the pinned plane keeps the next one back.
  7: [
    { goto: { p: 4.6, e: 5.5 } }, { rubV: [6.5, 10.4, 8.6] },
    { goto: { p: 10.2, e: 9.4 } },
    { draw: [[10.6, 10.5], [13.0, 10.5]] },
    { until: (s) => plane(s).frozen > 0, max: 6 },
    { stroke: [10.4, 12.6] }, { stroke: [12.6, 14.9] },
    { until: (s) => (plane(s).views || []).every((v) => v.phase === 'warn' || v.x > 19 || plane(s).frozen > 0), max: 6 },
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Stage 8: the paper walls are the shield — signs stop at the first solid, so the roof is only
  // dangerous once the far door is rubbed out. The last run waits for a sign to sweep past.
  8: [
    { goto: { p: 7.6, e: 6.6 } }, { stroke: [8.7, 9.4] }, { stroke: [9.4, 11.3] },
    { goto: { p: 15.6, e: 15.0 } }, { rubV: [17.5, 10.4, 8.6] },
    { goto: { p: 23.4, e: 22.6 } }, { stroke: [24.6, 26.9] }, { stroke: [26.9, 28.4] },
    { goto: { p: 33.7, e: 33.3 } },
    { until: signPassed, max: 9 },
    { rubV: [35.5, 10.4, 8.6] },
    { goto: { p: 45.4, e: 44.4 } }, { wait: 0.5 },
  ],
  // Stage 9: both yarn balls are pinned with ink drawn above the walking band, so nobody is swept
  // while the pair cross. The second one is re-inked from inside the gate pocket.
  9: [
    { goto: { p: 3.0, e: 2.6 } },
    { draw: [[4.4, 8.2], [4.4, 9.7]] },
    { until: armFrozen(0), max: 6 },
    { stroke: [4.8, 7.4] }, { stroke: [7.4, 8.4] },
    { goto: { p: 10.3, e: 10.1 } },
    { draw: [[12.0, 8.2], [12.0, 9.7]] },
    { until: armFrozen(1), max: 6 },
    { rubV: [11.4, 10.4, 8.6] },
    { goto: { p: 15.2, e: 15.0 } },
    { draw: [[12.0, 8.2], [12.0, 9.7]] },
    { until: armFrozen(1), max: 5 },
    { waitGate: 1.6 },
    { goto: { p: 17.8, e: 17.4 } },
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Stage 10, the boss (§9): whistle, train, belt, then pins at 6, 12 and 18. Ink the cap badge's
  // lane, wait out the daze, rub the badge, three times.
  10: [
    { goto: { p: 2.6, e: 2.2 } },
    { draw: [[2.9, 9.6], [4.7, 9.6]] },
    { until: (s) => boss(s).dazed > 0, max: 14 },
    { goto: { p: 3.2, e: 3.8 } }, { rubAt: (s) => ({ x: boss(s).x, y: 9.25 }) },
    { draw: [[4.2, 9.6], [6.0, 9.6]] },
    { until: (s) => boss(s).dazed > 0, max: 14 },
    { goto: { p: 3.2, e: 3.8 } }, { rubAt: (s) => ({ x: boss(s).x, y: 9.25 }) },
    { draw: [[4.2, 9.6], [6.0, 9.6]] },
    { until: (s) => boss(s).dazed > 0, max: 14 },
    { goto: { p: 3.2, e: 3.8 } }, { rubAt: (s) => ({ x: boss(s).x, y: 9.25 }) },
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Reel III, stage 11: two sandbag drops over a plate. Ink an umbrella across both fall lines first
  // — the bag jams in the air, the plate is safe, and the pair can do the gate at 11 underneath.
  11: [
    { goto: { p: 2.6, e: 4.4 } }, { rubV: [5.5, 10.4, 8.6] },
    { goto: { p: 6.8 } },
    { draw: [[7.7, 9.4], [9.3, 9.4]] }, { draw: [[7.7, 8.7], [9.3, 8.7]] },
    { goto: { e: 8.5 } },
    { goto: { p: 11.8 } },
    { goto: { e: 12.6 } },
    { goto: { p: 13.4 } },
    { stroke: [13.6, 14.6] }, { stroke: [14.6, 16.4] },
    { draw: [[15.5, 9.4], [16.5, 9.4]] },
    { goto: { p: 17.6, e: 17.2 } }, { rubV: [18.5, 10.4, 8.6] },
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Stage 12 is the §8.1 plan: the clock's hour hand ticks across the floor and the pair walk on
  // the beat it is not pointing at them.
  12: plan([['S', 6, 2], ['S', 15, 2], ['P', 19]], 24),
  // Stage 13: the cuckoo house door at 15 is the shield — the birds stop at it. Cross the first
  // timed gate, bridge the pit, then erase the far door only when a bird has just swept past.
  13: [
    { goto: { p: 4.3, e: 4.1 } },
    { waitGate: 1.6 }, { goto: { p: 7.6, e: 7.4 } },
    { goto: { p: 8.6 } }, { stroke: [8.7, 9.6] }, { stroke: [9.6, 11.5] }, { stroke: [11.5, 12.4] },
    { goto: { p: 13.6, e: 13.2 } },
    { until: birdPassed, max: 8 },
    { rubV: [15.5, 10.4, 8.6] },
    { goto: { p: 16.6, e: 16.4 } },
    { waitGate: 1.2 },
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  14: plan([['P', 8], ['S', 14, 3], ['G', 24, 20, 'p'], ['S', 29, 4], ['P', 38]], 48),
  // Stage 15, Old Tock (§9): pin the pendulum where it hangs lowest, keep a trap out for the cuckoo,
  // and rub the keyhole while the clock is dazed. The pin and the trap are aimed from the state,
  // because in its last phase the clock walks left while the pendulum speeds up.
  15: [
    { goto: { p: 12.2, e: 12.6 } },
    ...tockLoop, ...tockLoop, ...tockLoop,
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Stage 16: each of the Blot's walls only exists because the Pencil advanced past it, and each one
  // comes down with a rub from the Eraser — the pencil walks into its own trap twice.
  16: [
    { goto: { p: 3.4, e: 4.4 } }, { rubV: [6.5, 10.4, 8.6] },
    { goto: { p: 7.4, e: 5.6 } },
    { goto: { p: 8.4 } },
    { goto: { e: 8.0 } }, { rubV: [9.5, 10.4, 8.2] },
    { goto: { p: 10.8, e: 11.2 } }, { rubV: [12.5, 10.4, 8.6] },
    { goto: { p: 12.9 } },
    { goto: { e: 12.4 } }, { rubV: [14.5, 10.4, 8.2] },
    { goto: { p: 15.4, e: 14.6 } },
    { stroke: [16.0, 17.9] }, { goto: { p: 17.6 } }, { stroke: [17.9, 19.4] },
    { goto: { p: 20.0, e: 19.8 } },
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Stage 17: the needle turns over the pit and the pair bridge it anyway — the needle is the
  // tempting answer, the bridge is the safe one.
  17: plan([['P', 4], ['S', 8, 4], ['G', 18, 14, 'p']], 24),
  // Stage 18: a dab of ink in each blade's column. The blade falls into it, jams for three seconds
  // and hangs there, which is what buys the run underneath.
  18: [
    { goto: { p: 3.6, e: 4.4 } },
    { draw: [[4.85, 9.4], [5.15, 9.4]] },
    { until: bladeJammed(0), max: 5 },
    { goto: { p: 6.4, e: 6.2 } },
    { rubV: [8.5, 10.4, 8.6] },
    { draw: [[10.35, 9.4], [10.65, 9.4]] },
    { until: bladeJammed(1), max: 5 },
    { goto: { p: 11.5, e: 11.3 } },
    { stroke: [11.6, 13.9] }, { goto: { p: 13.7 } }, { stroke: [13.6, 14.4] },
    { goto: { p: 14.3, e: 14.1 } },
    { draw: [[14.85, 9.4], [15.15, 9.4]] },
    { until: bladeJammed(2), max: 5 },
    { goto: { p: 16.4, e: 16.2 } },
    { waitGate: 1.6 }, { goto: { p: 19.4, e: 19.2 } },
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Stage 19 is the §8.1 plan: the glue halves the walk, so the pair simply walk twice as long.
  19: plan([['S', 7, 4], ['I', 16], ['S', 23, 4], ['G', 34, 30, 'e'], ['S', 38, 3]], 48),
  // Stage 20, The Compass King (§9): stay out of the body, ink the circle the leg turns through, and
  // rub the crown screw while he is dazed. The legs never reach the doors, so the fight is fought
  // from the left and won from the left.
  // Stage 20, The Compass King (§9): stay out of the body, ink the circle the leg turns through, and
  // rub the crown screw while he is dazed. The legs never reach the doors, so the fight is fought
  // from the left and won from the left.
  20: [
    { goto: { p: 9.2, e: 8.8 } },
    ...compassLoop, ...compassLoop, ...compassLoop,
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Stage 21: the marbles run the near half over the second pit. Wait for one to be on its way out,
  // then bridge and cross in the gap.
  21: [
    { goto: { p: 4.6, e: 4.4 } },
    { stroke: [5.6, 7.9] }, { goto: { p: 7.7 } }, { stroke: [7.7, 8.7] },
    { goto: { p: 9.4, e: 9.2 } },
    { goto: { e: 12.2 } }, { rubV: [13.5, 10.4, 8.6] },
    { goto: { p: 12.9, e: 12.7 } },
    { goto: { p: 14.6 } },
    { until: marbleLeaving, max: 6 },
    { stroke: [16.9, 19.2] },
    { goto: { p: 19.9 } },
    { until: marbleLeaving, max: 6 },
    { goto: { e: 19.6 } },
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Stage 22 is the §8.1 plan: the belt carries both ways, and a plan that walks on the belt is right
  // half the time, which is enough with the pads and the gates where they are.
  22: plan([['P', 4], ['G', 9, 6, 'p'], ['S', 12, 3], ['G', 18, 15, 'e']], 24),
  // Stage 23: cross the first button on its beat, bridge the four-tile pit while it is down, then the
  // second button, then the ink door.
  23: [
    { goto: { p: 3.4, e: 3.8 } },
    { until: buttonUp(0), max: 6 }, { goto: { p: 6.6, e: 6.2 } },
    { rubV: [7.5, 10.4, 8.6] },
    { goto: { p: 8.6, e: 8.2 } },
    { stroke: [10.4, 12.6] }, { goto: { p: 12.4 } }, { stroke: [12.4, 14.6] },
    { goto: { p: 14.6, e: 14.2 } },
    { until: buttonUp(1), max: 6 }, { goto: { p: 17.2, e: 17.0 } },
    { rubV: [18.5, 10.4, 8.6] },
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Stage 24 is the §8.1 plan again: the tape dispenser is slower than the pair, and the glue costs
  // them half a step each but never the run.
  24: plan([['P', 6], ['G', 13, 10, 'e'], ['S', 16, 3]], 24),
  // Stage 25, The Snapback Big Band (§9): a dab that crosses both the drum's line and the notes' lane,
  // stand off the beat, and rub the knot while he is dazed.
  // Stage 25, The Snapback Big Band (§9): a dab that crosses both the drum's line and the notes' lane,
  // stand off the beat, and rub the knot while he is dazed.
  25: [
    { goto: { p: 10.0, e: 9.6 } },
    ...snapLoop, ...snapLoop, ...snapLoop,
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
  // Stage 26: the lights are out, so the way through is the way the Pencil already inked. A dab in
  // front of the doors stops the Blot's own drops where nothing else is lit.
  26: [
    { goto: { p: 3.4, e: 4.4 } },
    { draw: [[18.9, 10.4], [19.6, 10.4]] },
    ...plan([['S', 5, 3], ['P', 12], ['S', 16, 2]], 24),
  ],
  // Stage 27: the reel runs backwards. A line of ink in the staples' own lane stops the clip where the
  // paper wall used to stop it in stage 4.
  27: [
    { goto: { e: 2.2 } },
    { draw: [[3.6, 10.4], [5.8, 10.4]] },
    ...plan([['S', 8, 3], ['P', 15]], 24),
  ],
  // Stage 28 is the §8.1 plan across the 48: the flood is slow enough to stay ahead of.
  28: plan([['P', 7], ['S', 13, 3], ['I', 22], ['S', 28, 3], ['P', 37]], 48),
  // Stage 29 is the §8.1 plan too: the strip carries the pair backwards, so every step takes longer.
  29: plan([['S', 6, 3], ['P', 13], ['G', 21, 17, 'p'], ['T', 28], ['I', 33], ['S', 37, 4]], 48),
  // Stage 30, the finale (§9): all three phases turn on the same spot, so one dab and one rub, three
  // times. The doors are the last thing and the flood never reaches them.
  30: [
    { goto: { p: 10.0, e: 9.6 } },
    ...blotLoop, ...blotLoop, ...blotLoop,
    { goto: { p: 21.5, e: 20.5 } }, { wait: 0.5 },
  ],
};
