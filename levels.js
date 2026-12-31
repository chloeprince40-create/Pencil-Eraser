// Level definitions for Pencil & Eraser.
//
// Design rules for this set (rewritten from the old 30 corridor levels):
//   • every level is a conversation between the two roles: the eraser clears paper that the pencil
//     cannot pass, and the pencil lays ink that the eraser cannot cross without. No level can be
//     finished by one of them alone (tests/levels.test.mjs proves this by re-playing each plan with
//     the eraser's rubs, and then with the pencil's strokes, removed);
//   • levels are built from a handful of co-operative moves, then recombined:
//       Handshake     – the eraser opens a paper wall for the pencil.
//       Loan          – the pencil inks a bridge over a pit for the eraser.
//       Hold          – one player stands on a stamp pad so a paper clip (gate) lifts for the other.
//       Propping      – a body standing in a lifted clip keeps it lifted after the pad is released.
//       Refund        – the eraser rubs old ink to give the pencil its graphite back.
//       Timing        – both must cross a timed clip in the same window.
//       Ramp          – the pencil inks a slope the eraser climbs, never a straight line.
//   • doors sit on the lowest floor: the simulation resets a player that falls below its door row.
//   • a gate lifts while its pad is held OR while a body stands inside the clip, so a player can
//     prop a clip open for the other and step out of it afterwards.
//
// Tiles: '#' wall, '.' air, 'p' paper (eraser only), 'f' crumbling paper, 'i' fixed ink,
// '=' / 'o' stamp pad (pressure plate), 'g' paper-clip gate, '^' spike, 'b' bounce pad,
// 'u' one-way shelf, 'n' / 'm' portal pair, 't' timed clip.

export const LEVELS = [
  /* -------------------------------------------------------------- Draft I: The First Pass */
  // 1 Shake Hands — paper column + staple pit
  {
    id: 1, name: 'Shake Hands', tag: 'Two strangers, one cutting mat.', par: 45, width: 16, height: 9,
    tiles: [
      '################',
      '#..............#',
      '#..............#',
      '#..............#',
      '#..............#',
      '#.....p........#',
      '#.....p........#',
      '#.....p........#',
      '#######^^^######',
    ],
    pencilStart: [2, 8], eraserStart: [3, 8],
    pencilDoor: [14, 8], eraserDoor: [13, 8],
    switches: [], ink: 6, dust: 5,
  },

  // 2 Call and Answer — paper, then the pencil holds the stamp pad for the eraser
  {
    id: 2, name: 'Call and Answer', tag: 'One holds the sheet open.', par: 60, width: 16, height: 9,
    tiles: [
      '################',
      '#......#.......#',
      '#......#.......#',
      '#......#.......#',
      '#......#.......#',
      '#..p...#.......#',
      '#..p...#.......#',
      '#..p...g.......#',
      '######=##^^^####',
    ],
    pencilStart: [1, 8], eraserStart: [4, 8],
    pencilDoor: [2, 8], eraserDoor: [13, 8],
    switches: [{ id: 1, plate: [6, 8], owner: 'pencil', gates: [[7, 7]] }], ink: 6, dust: 4,
  },

  // 3 Stepping Stone — the pencil bridges the pit; the eraser holds the pad and peels the paper
  {
    id: 3, name: 'Stepping Stone', tag: 'Borrow a line, return the favour.', par: 60, width: 16, height: 9,
    tiles: [
      '################',
      '#..........#...#',
      '#..........#...#',
      '#..........#...#',
      '#..........#...#',
      '#.........p#...#',
      '#.........p#...#',
      '#.........pg...#',
      '#####^^^#=######',
    ],
    pencilStart: [2, 8], eraserStart: [3, 8],
    pencilDoor: [14, 8], eraserDoor: [1, 8],
    switches: [{ id: 1, plate: [9, 8], owner: 'eraser', gates: [[11, 7]] }], ink: 6, dust: 6,
  },

  // 4 Ramp Up — ink ramp onto a stamp block, the eraser holds the pad, the pencil props the clip
  {
    id: 4, name: 'Ramp Up', tag: 'Draw the way up.', par: 70, width: 16, height: 9,
    tiles: [
      '################',
      '#...........#..#',
      '#...........#..#',
      '#...........#..#',
      '#...........#..#',
      '#....p......#..#',
      '#....p......#..#',
      '#....p...#=.g..#',
      '################',
    ],
    pencilStart: [1, 8], eraserStart: [2, 8],
    pencilDoor: [14, 8], eraserDoor: [6, 8],
    switches: [{ id: 1, plate: [10, 7], owner: 'eraser', gates: [[12, 7]] }], ink: 5, dust: 5,
  },

  // 5 Ink Loan — three pits, the eraser must rub the first bridges to pay for the last
  {
    id: 5, name: 'Ink Loan', tag: 'Spend ink now, earn it back.', par: 80, width: 16, height: 9,
    tiles: [
      '################',
      '#..............#',
      '#..............#',
      '#..............#',
      '#..............#',
      '#..............#',
      '#..............#',
      '#..............#',
      '###^^##^^##^^###',
    ],
    pencilStart: [1, 8], eraserStart: [2, 8],
    pencilDoor: [14, 8], eraserDoor: [13, 8],
    switches: [], ink: 5, dust: 6,
  },

  /* ---------------------------------------------------------------- Draft II: Marginalia */
  // 6 Dried Ink — a pit for the pencil's bridge, a dried-ink wall only the eraser can peel
  {
    id: 6, name: 'Dried Ink', tag: 'Some marks only the eraser can lift.', par: 70, width: 16, height: 9,
    tiles: [
      '################',
      '#..............#',
      '#..............#',
      '#..............#',
      '#..............#',
      '#.......i......#',
      '#.......i......#',
      '#.......i......#',
      '####^^##########',
    ],
    pencilStart: [1, 8], eraserStart: [2, 8],
    pencilDoor: [14, 8], eraserDoor: [13, 8],
    switches: [], ink: 5, dust: 5,
  },

  // 7 Two-Way Street — paper, pit, dried ink
  {
    id: 7, name: 'Two-Way Street', tag: 'Every favour runs both ways.', par: 90, width: 16, height: 9,
    tiles: [
      '################',
      '#..............#',
      '#..............#',
      '#..............#',
      '#..............#',
      '#...p......i...#',
      '#...p......i...#',
      '#...p......i...#',
      '#######^^#######',
    ],
    pencilStart: [1, 8], eraserStart: [2, 8],
    pencilDoor: [14, 8], eraserDoor: [13, 8],
    switches: [], ink: 5, dust: 7,
  },

  // 8 Timed Turn — pits either side, paper in the middle, a timed clip between
  {
    id: 8, name: 'Timed Turn', tag: 'The clip will not wait.', par: 80, width: 16, height: 9,
    tiles: [
      '################',
      '#..............#',
      '#..............#',
      '#..............#',
      '#..............#',
      '#......p.......#',
      '#......p.......#',
      '#......p.t.....#',
      '####^^#####^^###',
    ],
    pencilStart: [2, 8], eraserStart: [1, 8],
    pencilDoor: [14, 8], eraserDoor: [13, 8],
    switches: [], ink: 6, dust: 5,
  },

  // 9 Spring Cleaning — pad launch onto the stamp block, pit bridged by the pencil, paper to peel
  {
    id: 9, name: 'Spring Cleaning', tag: 'Bounce, bridge, begin again.', par: 90, width: 16, height: 9,
    tiles: [
      '################',
      '#............#.#',
      '#............#.#',
      '#............#.#',
      '#............#.#',
      '#..p.........#.#',
      '#..p.........#.#',
      '#..p......#=.g.#',
      '#####^^#b#######',
    ],
    pencilStart: [1, 8], eraserStart: [2, 8],
    pencilDoor: [14, 8], eraserDoor: [12, 8],
    switches: [{ id: 1, plate: [11, 7], owner: 'eraser', gates: [[13, 7]] }], ink: 6, dust: 5,
  },

  // 10 Hand Over Hand — the eraser holds the pad, the pencil walks into the clip to prop it open
  {
    id: 10, name: 'Hand Over Hand', tag: 'Hold the clip. Pass the weight.', par: 90, width: 16, height: 9,
    tiles: [
      '################',
      '#........#.....#',
      '#........#.....#',
      '#........#.....#',
      '#........#.....#',
      '#..p.....#.....#',
      '#..p.....#.....#',
      '#..p.....g.....#',
      '####=^^#########',
    ],
    pencilStart: [1, 8], eraserStart: [2, 8],
    pencilDoor: [14, 8], eraserDoor: [13, 8],
    switches: [{ id: 1, plate: [4, 8], owner: 'eraser', gates: [[9, 7]] }], ink: 6, dust: 5,
  },

  /* --------------------------------------------------------------- Draft III: The Struck Page */
  // 11 Three Keys — paper, pit, pad and clip
  {
    id: 11, name: 'Three Keys', tag: 'Three locks, two hands.', par: 90, width: 16, height: 9,
    tiles: [
      '################',
      '#.........#....#',
      '#.........#....#',
      '#.........#....#',
      '#.........#....#',
      '#...p.....#....#',
      '#...p.....#....#',
      '#...p.....g....#',
      '######^^=#######',
    ],
    pencilStart: [2, 8], eraserStart: [1, 8],
    pencilDoor: [14, 8], eraserDoor: [1, 8],
    switches: [{ id: 1, plate: [8, 8], owner: 'eraser', gates: [[10, 7]] }], ink: 7, dust: 5,
  },

  // 12 The Last Erasure — paper, pit, dried ink, pad and a clip the pencil must prop
  {
    id: 12, name: 'The Last Erasure', tag: 'The final mark is a shared one.', par: 110, width: 16, height: 9,
    tiles: [
      '################',
      '#...........#..#',
      '#...........#..#',
      '#...........#..#',
      '#...........#..#',
      '#..p.....i..#..#',
      '#..p.....i..#..#',
      '#..p.....i..g..#',
      '#####^^####=####',
    ],
    pencilStart: [1, 8], eraserStart: [2, 8],
    pencilDoor: [14, 8], eraserDoor: [13, 8],
    switches: [{ id: 1, plate: [11, 8], owner: 'eraser', gates: [[12, 7]] }], ink: 7, dust: 8,
  },

  // 13 The Clockmaker's Page — the chapter opens on a clock face. The paper wall is the hour
  // hand, the gate is the escapement, and the pit is the swing of the pendulum.
  {
    id: 13, name: "The Clockmaker's Shelf", tag: 'When the clock falls, the desk becomes its face.', par: 110, width: 24, height: 12,
    setpiece: 'clock',
    tiles: [
      '########################',
      '#......................#',
      '#......................#',
      '#......................#',
      '#.....p................#',
      '#.....p................#',
      '#.....p................#',
      '#.....p................#',
      '#.....p................#',
      '#.....p................#',
      '#......p.......g.......#',
      '#######^^^##=###########',
    ],
    pencilStart: [1, 11], eraserStart: [2, 11],
    pencilDoor: [21, 11], eraserDoor: [20, 11],
    switches: [{ id: 1, plate: [12, 11], owner: 'eraser', gates: [[15, 10]] }], ink: 6, dust: 7,
  },

  // 14 A Fold in Time — the page is folded down the middle. The only way through the fold is the
  // portal, and the escapement gate still needs two pairs of hands.
  {
    id: 14, name: 'A Fold in Time', tag: 'A sheet folds; the desk opens somewhere else.', par: 100, width: 26, height: 12,
    setpiece: 'fold',
    tiles: [
      '##########################',
      '#.....p.......#..........#',
      '#.....p.......#..........#',
      '#.....p.......#..........#',
      '#.....p.......#..........#',
      '#.....p.......#..........#',
      '#.....p.......#..........#',
      '#.....p.......#..........#',
      '#.....p.......#..........#',
      '#.....p.......#..........#',
      '#.....p.....n.#...m..g...#',
      '########^^^########=######',
    ],
    pencilStart: [1, 11], eraserStart: [2, 11],
    pencilDoor: [24, 11], eraserDoor: [23, 11],
    switches: [{ id: 1, plate: [19, 11], owner: 'eraser', gates: [[21, 10]] }], ink: 6, dust: 7,
  },

  // 15 The Cuckoo's Hour — the clock strikes and a small bird escapes its house. The hour is short:
  // the timed clip at the door only opens twice a minute.
  {
    id: 15, name: "The Cuckoo's Hour", tag: 'The house opens on the hour. Be inside when it does.', par: 120, width: 22, height: 12,
    setpiece: 'cuckoo',
    tiles: [
      '######################',
      '#....................#',
      '#....................#',
      '#....p...............#',
      '#....p...............#',
      '#....p...............#',
      '#....p...............#',
      '#....p...............#',
      '#....p...............#',
      '#....p...............#',
      '#....p.......g...t...#',
      '#######^^^#=##########',
    ],
    pencilStart: [1, 11], eraserStart: [2, 11],
    pencilDoor: [20, 11], eraserDoor: [19, 11],
    switches: [{ id: 1, plate: [11, 11], owner: 'eraser', gates: [[13, 10]] }], ink: 6, dust: 7,
  },
];

export default LEVELS;
