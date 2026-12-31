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
// A stage an actor makes impossible is named here rather than quietly dropped. `levels.test.mjs`
// asserts these stages stay unwinnable and prints the reason, so the blocker stays visible.
export const BLOCKED = {
  4: 'Staple Storm: the staple flies at y 10.5 with r 0.25, so its hit box (10.3..10.7) sits inside '
    + 'every standing body (10.16..10.95), and the engine has no jump, duck or climb (an ink ramp '
    + 'cannot be walked up). The exit doors at x 20 and 21 are inside the lane, and staples cross '
    + 'every 3 s at 5 tiles/s against a 3 tiles/s walk, so no dash from the last shielded pocket '
    + '(x <= 15.2, behind the paper at 16) reaches a door: the next staple meets the runner at '
    + 'x0 + 5.625 after 1.875 s, while the crossing needs 2.1 s plus the 0.2 s door hold. Ink cannot '
    + 'fix it either: jamming ink must sit in the 10.3..10.7 band, which is inside the no-draw body '
    + 'zone and is solid once drawn, so a jam cannot open a path.',
};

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
  4: plan([['P', 6], ['S', 10, 2], ['P', 16]], 24),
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
  6: [{goto:{p:2.6}},{stroke:[3.4,5.6]},{goto:{p:6.5,e:6.5}},{rubV:[8,6.9,4.6]},{goto:{p:14.4,e:13.4}}],
  7: [{goto:{e:3.4}},{rubV:[4,6.9,3.6]},{goto:{p:6.0}},{stroke:[6.4,8.9]},{goto:{p:9.5,e:9.5}},{rubV:[11,6.9,4.6]},{goto:{p:14.4,e:13.4}}],
  8: [{goto:{p:2.6}},{stroke:[3.4,5.6]},{goto:{p:5.5,e:5.5}},{rubV:[7,6.9,4.6]},{waitGate:1.4},{goto:{p:7.4,e:7.4}},{goto:{p:9.5,e:9.5}},{stroke:[10.4,12.9]},{goto:{p:14.4,e:13.4}}],
  9: [{goto:{e:3.5}},{rubV:[3,6.9,3.6]},{goto:{p:4.4}},{stroke:[4.5,6.6]},{goto:{p:7.5,e:7.5}},{goto:{e:8.2}},{goto:{e:11.3}},{goto:{p:13.3}},{goto:{e:12.4}},{goto:{p:14.4}}],
  10: [{goto:{e:2.6}},{rubV:[3,6.9,3.6]},{goto:{p:2.6}},{stroke:[4.4,6.6]},{goto:{e:4.2}},{goto:{p:9.3}},{goto:{e:10.3}},{goto:{p:14.4,e:13.4}}],
  11: [{goto:{e:3.5}},{rubV:[4,6.9,3.6]},{goto:{p:5.4}},{stroke:[5.5,7.6]},{goto:{e:8.4}},{goto:{p:14.4}},{goto:{e:1.4}}],
  12: [{goto:{e:2.4}},{rubV:[3,6.9,3.6]},{goto:{p:4.2}},{stroke:[4.4,6.6]},{goto:{p:7.5,e:7.5}},{rubV:[9,6.9,4.6]},{goto:{p:10.5}},{goto:{e:11.4}},{goto:{p:12.3}},{goto:{e:13.4}},{goto:{p:14.4}}],
  13: [{goto:{e:5.5}},{rubV:[7,10,4.0]},{goto:{p:6.3}},{stroke:[6.6,9.0]},{goto:{p:8.4}},{stroke:[8.8,11.2]},{goto:{p:11.4}},{goto:{e:11.4}},{goto:{e:12.4}},{goto:{p:15.4}},{goto:{e:15.4}},{goto:{p:21.4,e:20.4}}],
  14: [{goto:{e:5.5}},{rubV:[6,10,3.0]},{goto:{p:6.3}},{stroke:[6.6,9.0]},{goto:{p:8.4}},{stroke:[8.8,11.2]},{goto:{p:11.4}},{goto:{e:11.4}},{goto:{p:19.4,e:19.4}},{goto:{e:19.4}},{goto:{p:21.4}},{goto:{e:21.4}},{goto:{p:24.4,e:23.4}}],
  15: [{goto:{e:4.5}},{rubV:[5,10,3.0]},{goto:{p:5.3}},{stroke:[5.6,8.0]},{goto:{p:7.4}},{stroke:[7.8,10.2]},{goto:{p:10.4}},{goto:{e:11.4}},{goto:{p:13.4}},{goto:{e:13.4}},{waitGate:0.9},{goto:{p:17.4,e:17.4}},{goto:{p:20.4,e:19.4}}],
};
