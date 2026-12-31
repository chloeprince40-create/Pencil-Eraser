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

// ---------------------------------------------------------------- the stage builder (§8.1)
// Copied from the Midnight Reel spec, unchanged in behaviour: a 12-row stage with a solid border,
// doors in the last three tiles of the floor row, and beats that stamp walls, doors, gates and
// scissor pits. `stage()` is the only way a Midnight Reel stage is built.
//   ['P',x] paper door   ['I',x] dried-ink door   ['T',x] timed door
//   ['G',x,plateX,'p'|'e'] gate + plate           ['S',x,w] scissor pit
export function stage(id, name, w, beats, ink, dust, par = 90) {
  const g = Array.from({ length: 12 }, (_, y) => Array.from({ length: w }, (_, x) =>
    (y === 0 || y === 11 || x === 0 || x === w - 1) ? '#' : '.'));
  const switches = [];
  for (const [k, x, a, b] of beats) {
    if (k === 'S') { for (let i = 0; i < a; i++) g[11][x + i] = '^'; continue; }
    for (let y = 1; y <= 10; y++) g[y][x] = '#';
    if (k === 'P' || k === 'I') for (let y = 8; y <= 10; y++) g[y][x] = k.toLowerCase();
    if (k === 'T') g[10][x] = 't';
    if (k === 'G') {
      g[10][x] = 'g'; g[11][a] = '=';
      switches.push({ id: switches.length + 1, plate: [a, 11], owner: b === 'p' ? 'pencil' : 'eraser', gates: [[x, 10]] });
    }
  }
  return {
    id, name, tag: '', par, width: w, height: 12,
    tiles: g.map((r) => r.join('')),
    pencilStart: [1, 11], eraserStart: [2, 11], pencilDoor: [w - 3, 11], eraserDoor: [w - 4, 11],
    switches, ink, dust,
  };
}

// The 24-wide reels are all 24 tiles; par is 90 s, or 150 s for a boss (§8, §9).
// Actors are §7 descriptors; a level without them behaves exactly as it did before.
const REEL_I = [
  // Reel I, stage 1 — the film leader counts you in. No actors, and no tag: §8's own words are in
  // the comment, not invented copy.
  // A huge "3" sits on the paper wall; rubbing it flips to "2", crossing the pit to "1", both doors
  // to "ACTION!". A sweeping clock wipe in the background.
  Object.assign(stage(1, 'Countdown Leader', 24, [['P', 7], ['S', 13, 3]], 7, 5), {
    exit: 'IR',
    actors: [],
  }),
  // Stage 2 — a giant toothy sharpener spitting wood curls; it grinds up each block it passes.
  Object.assign(stage(2, 'Run From the Sharpener', 24, [['S', 6, 3], ['P', 13], ['S', 17, 2]], 11, 5), {
    exit: 'WALK',
    actors: [{ kind: 'chase', x0: -4, speed: 0.45, delay: 6, art: 'sharpener' }],
  }),
  // Stage 3 — a grumpy coffee mug stomps the plate; Tilly draws an ink umbrella over Mo while he
  // holds it. Stomps leave coffee rings.
  Object.assign(stage(3, 'Mug Stomp', 24, [['P', 5], ['G', 12, 8, 'e'], ['S', 17, 2]], 9, 5), {
    exit: 'WIPE',
    actors: [{ kind: 'drop', x: 8.5, w: 2.5, every: 5, offset: 0, jam: true, art: 'mug' }],
  }),
  // Stage 4 — a stapler gunslinger; paper walls stop staples, so erasing one too early removes your
  // shield.
  Object.assign(stage(4, 'Staple Storm', 24, [['P', 6], ['S', 10, 2], ['P', 16]], 8, 8), {
    exit: 'SPLAT',
    actors: [{ kind: 'fly', from: [22, 10.5], to: [1, 10.5], speed: 5, every: 3, offset: 0, r: 0.25, jam: true, art: 'staple' }],
  }),
  // Stage 5 — the boss. One sister charges in phase 1, both charge in phase 2, and in phase 3 they
  // join for a chop at whoever is nearer. Jam the rivet, then rub it: three hits, doors unlock.
  Object.assign(stage(5, 'The Snip Sisters', 24, [], 14, 8, 150), {
    exit: 'IR',
    boss: 'The Snip Sisters',
    actors: [{
      kind: 'boss', name: 'The Snip Sisters', hits: 3, wet: true, jam: true,
      phase1: { kind: 'fly', from: [22, 10.4], to: [2, 10.4], speed: 4, every: 4 },
      phase2: { kind: 'fly', from: [2, 10.4], to: [22, 10.4], speed: 4, every: 4, offset: 2, twin: true },
      phase3: { kind: 'drop', x: 12, w: 2.4, every: 3 },
      weak: { x: 12, y: 9.25 },
    }],
  }),
];

export const LEVELS = [
  ...REEL_I,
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
