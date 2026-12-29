// Winning plans for every level, used by tests/levels.test.mjs.
// Steps: goto {p,e}, stroke [x0,x1,(y)] (ink), rub [x,y] (eraser dot), rubV [x,y0,y1], wait seconds,
// waitGate seconds (hold until timed gates are open with at least that long left to cross).
export const PLANS = {
  1: [{ goto: { p: 4.5, e: 4.5 } }, { goto: { p: 8.5, e: 8.5 } }, { rubV: [9.5, 3.5, 1.5] }, { goto: { p: 8.5, e: 10.5 } }],
  2: [{ stroke: [3.5, 6.5] }, { goto: { p: 6.5 } }, { stroke: [6.5, 7.0] }, { goto: { p: 9.5, e: 10.5 } }],
  3: [{ goto: { p: 2.5 } }, { goto: { e: 7.5 } }, { rubV: [8.5, 3.5, 1.5] }, { goto: { e: 10.5 } }],
  4: [{ goto: { p: 4.5 } }, { stroke: [4.5, 7.5, 3] }, { goto: { p: 7.5 } }, { stroke: [7.5, 8.5, 3] }, { goto: { p: 9.5, e: 10.5 } }],
  5: [{ goto: { p: 2.5, e: 6.5 } }, { rub: [7.5, 3.5] }, { goto: { p: 9.5, e: 10.5 } }],
  6: [{ goto: { e: 2.5 } }, { rub: [4.5, 3.5] }, { goto: { e: 5.5 } }, { rub: [7.5, 3.5] }, { goto: { p: 9.5, e: 10.5 } }],
  7: [{ goto: { e: 8.5 } }, { rub: [9.5, 4.5] }, { goto: { p: 9.5, e: 10.5 } }],
  8: [{ stroke: [2.5, 5.5] }, { goto: { p: 5.5 } }, { stroke: [5.5, 6.0] }, { goto: { e: 5.0 } }, { rub: [7.5, 3.5] }, { goto: { p: 9.5, e: 10.5 } }],
  9: [{ goto: { p: 6.5 } }, { stroke: [6.5, 8.5, 4] }, { goto: { p: 9.5, e: 10.5 } }],
  10: [{ goto: { p: 2.5 } }, { goto: { e: 7.5 } }, { rub: [9.5, 3.5] }, { goto: { e: 10.5 } }],
  11: [{ goto: { p: 6.5 } }, { stroke: [6.5, 8.5, 3] }, { goto: { p: 9.5, e: 10.5 } }],
  12: [{ goto: { e: 8.5 } }, { rub: [9.5, 3.5] }, { goto: { e: 10.5 } }, { goto: { p: 8.5 } }, { goto: { p: 10.5 } }, { goto: { p: 9.5 } }],
  13: [{ goto: { p: 2.5, e: 7.5 } }, { rubV: [8.5, 3.5, 1.5] }, { goto: { p: 9.5, e: 10.5 } }],
  14: [{ waitGate: 1.0 }, { goto: { p: 7.2, e: 7.9 } }, { rubV: [8.5, 3.5, 1.5] }, { waitGate: 0.9 }, { goto: { e: 10.4 } }],
  15: [{ goto: { p: 2.5 } }, { goto: { e: 5.5 } }, { rubV: [6.5, 3.5, 1.5] }, { goto: { e: 10.5 } }],
};
