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


// ---------------------------------------------------------------- Reel II: The Pinboard Express
const REEL_II = [
  // Stage 6 — sticky notes flutter down over the pit as a free but crumbling bridge; the giant Blot
  // has already inked a door shut at 17, so Mo has to rub it out.
  Object.assign(stage(6, 'Notes Come Unstuck', 24, [['S', 5, 3], ['G', 13, 9, 'p'], ['I', 17]], 10, 5), {
    exit: 'FLIP',
    actors: [{ kind: 'tiles', cells: [[5, 11], [6, 11], [7, 11]], code: 'f', on: 2, off: 5 }],
  }),
  // Stage 7 — paper planes fly the post room; jam one over the pit and ride it across.
  Object.assign(stage(7, 'Paper Plane Post', 24, [['P', 6], ['S', 11, 4]], 12, 5), {
    exit: 'WIPE',
    actors: [{ kind: 'fly', from: [22, 10.5], to: [7, 10.5], speed: 4, every: 3.5, r: 0.4, jam: true, step: true, art: 'plane' }],
  }),
  // Stage 8 — the whole stage is a train roof, carried along by a belt, with tunnel signs flashing past.
  Object.assign(stage(8, 'Pinboard Express', 48, [['S', 9, 2], ['P', 17], ['S', 25, 3], ['P', 35]], 14, 9, 180), {
    exit: 'WALK',
    actors: [
      { kind: 'zone', x0: 1, x1: 46, zone: 'belt', v: -0.8 },
      { kind: 'fly', from: [46, 10.4], to: [1, 10.4], speed: 7, every: 7, r: 0.35, jam: true, art: 'sign' },
    ],
  }),
  // Stage 9 — two yarn balls swing over the pit; the first is the wrecking ball, the second keeps time.
  Object.assign(stage(9, 'Yarn Swing', 24, [['S', 5, 3], ['P', 11], ['T', 16]], 11, 5), {
    exit: 'DROP',
    actors: [
      { kind: 'hand', pivot: [6.5, 3], len: 7.5, min: -50, max: 50, period: 3, jam: true, art: 'yarn' },
      { kind: 'hand', pivot: [14, 3], len: 7.5, min: -50, max: 50, period: 2.4, jam: true, art: 'yarn' },
    ],
  }),
  // Stage 10 — the boss: a pushpin train driver. Whistle, then the train; a belt in phase 2; pins
  // thrown at 6, 12 and 18 in turn in phase 3. The cap badge is the weak spot.
  Object.assign(stage(10, 'Conductor Tack', 24, [], 14, 8, 150), {
    exit: 'IR',
    boss: 'Conductor Tack',
    actors: [{
      kind: 'boss', name: 'Conductor Tack', hits: 3, jam: true, wet: true,
      phase1: { kind: 'fly', from: [22, 10.4], to: [1, 10.4], speed: 6, every: 5 },
      phase2: {
        kind: 'fly', from: [22, 10.4], to: [1, 10.4], speed: 6, every: 5,
        plus: [{ kind: 'zone', x0: 1, x1: 22, zone: 'belt', v: -1.5 }],
      },
      phase3: { kind: 'drop', xs: [6, 12, 18], w: 0.8, every: 3 },
      weak: { x: 12, y: 9.25 },
    }],
  }),
];

export const LEVELS = [
  ...REEL_I,
  ...REEL_II,
  /* ---------------------------------------------------------------- Draft II: Marginalia */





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
