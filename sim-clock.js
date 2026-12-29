// sim-clock.js — fixed-step clock for the TV simulation.
// The physics always advances in SIM_STEP (1/60 s) increments, so a level plays the same whatever
// the TV's frame rate. A slow frame runs several steps; a fast frame runs none or one. Real time
// added per frame is capped, so a long pause (a backgrounded tab) does not replay minutes of game.
// Pure logic, no DOM, so it can be tested in Node.

export const SIM_STEP = 1 / 60;
export const MAX_FRAME_S = 0.25;        // most real time one frame may add to the clock
export const MAX_STEPS_PER_FRAME = 15;  // at 1/60 s this is the same 0.25 s cap, in steps

export function createSimClock() {
  let acc = 0;
  return {
    // Adds one frame of real time and returns how many fixed steps to run now.
    advance(frameSeconds) {
      const d = Number.isFinite(frameSeconds) && frameSeconds > 0 ? Math.min(frameSeconds, MAX_FRAME_S) : 0;
      acc += d;
      let n = 0;
      while (acc >= SIM_STEP - 1e-9 && n < MAX_STEPS_PER_FRAME) { acc -= SIM_STEP; n++; }
      // If the cap was hit, drop the rest of the backlog rather than running it on later frames.
      if (n === MAX_STEPS_PER_FRAME && acc > SIM_STEP) acc = 0;
      return n;
    },
    // Forget any leftover time (paused, new level, level select), so play does not catch up.
    reset() { acc = 0; },
    get pending() { return acc; },
  };
}
