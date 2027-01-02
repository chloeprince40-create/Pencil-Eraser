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
//   ['U',x,w,row] ruler shelf (a one-way ledge the pair can stand on)
export function stage(id, name, w, beats, ink, dust, par = 90) {
  const g = Array.from({ length: 12 }, (_, y) => Array.from({ length: w }, (_, x) =>
    (y === 0 || y === 11 || x === 0 || x === w - 1) ? '#' : '.'));
  const switches = [];
  for (const [k, x, a, b] of beats) {
    if (k === 'S') { for (let i = 0; i < a; i++) g[11][x + i] = '^'; continue; }
    // A ruler laid across the page: one-way shelf, solid from above, climbable from below.
    if (k === 'U') { for (let i = 0; i < a; i++) g[b][x + i] = 'u'; continue; }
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
    // §5: one lost frame per stage — a glowing film cell 0.6 of a tile across, in the corner past the
    // last door, so a pair has to walk past its exit to pick it up before the frame ends.
    frame: [w - 1.5, 10.5],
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
  Object.assign(stage(1, 'Countdown Leader', 24, [['P', 7], ['S', 13, 3], ['U', 13, 3, 9]], 7, 5), {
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
    // No ink bottle on this early stage: the black bottle read as an unexplained object, and the
    // stage is winnable with its own ink budget (proved by the level 3 playthrough test).
    noWells: true,
    actors: [{ kind: 'drop', x: 8.5, w: 2.5, every: 6, offset: 0, jam: true, art: 'mug' }],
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
  Object.assign(stage(7, 'Paper Plane Post', 24, [['P', 6], ['S', 11, 4], ['U', 11, 4, 9]], 12, 5), {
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


// ---------------------------------------------------------------- Reel III: Midnight Theatre
// Stage 12's showpiece (§8.2) is level data plus one scripted clock: showpiece.js owns the timeline,
// the level owns the actors the timeline switches on.
const REEL_III = [
  // Stage 11 — spotlights on the pair; sandbags come down on both cues.
  Object.assign(stage(11, 'Curtain Up', 24, [['P', 5], ['G', 11, 8, 'e'], ['S', 14, 2], ['P', 18]], 8, 8), {
    exit: 'IR',
    actors: [
      { kind: 'drop', x: 8.5, w: 1.2, every: 4, jam: true, art: 'sandbag' },
      { kind: 'drop', x: 16, w: 1.2, every: 4, offset: 2, jam: true, art: 'sandbag' },
    ],
  }),
  // Stage 12 — The Clock Falls (§8.2). The HUD clock comes off the dashboard, bounces, and swells
  // into the stage's own background; its hour hand then ticks across the floor between the pits,
  // its minute hand joins at 25 s, and at 45 s it strikes twelve.
  Object.assign(stage(12, 'The Clock Falls', 24, [['S', 6, 2], ['U', 6, 2, 9], ['S', 15, 2], ['P', 19]], 12, 6), {
    exit: 'DROP',
    showpiece: 'clock',
    actors: [
      { kind: 'hand', pivot: [11.5, 4], len: 6.9, min: -60, max: 60, step: 15, every: 0.5, jam: true, art: 'tick' },
      { kind: 'spin', pivot: [11.5, 4], len: 5, degPerSec: 24, kill: true, jam: true, at: 25, art: 'minute' },
      { kind: 'drop', x: 4, w: 1, every: 3, at: 45, jam: true },
      { kind: 'drop', x: 10, w: 1, every: 3, offset: 1, at: 45, jam: true },
      { kind: 'drop', x: 17, w: 1, every: 3, offset: 2, at: 45, jam: true },
    ],
  }),
  // Stage 13 — the cuckoo houses slam their doors on the waltz bar, and the birds come out wet.
  // `tgHalf` is one bar of reel III's 108 BPM waltz (1.667 s), so the doors are on the music.
  Object.assign(stage(13, 'Cuckoo Chorus', 24, [['T', 6], ['S', 9, 3], ['P', 15], ['T', 18]], 11, 5), {
    exit: 'SPLAT',
    tgHalf: (3 * 60) / 108,
    actors: [{ kind: 'fly', from: [22, 10.4], to: [1, 10.4], speed: 4, every: 4, jam: true, wet: true, art: 'bird' }],
  }),
  // Stage 14 — a pop-up book closing behind you: the whole 48 is one long fold, and the wall of the
  // page comes forward from behind.
  Object.assign(stage(14, 'The Fold-Up', 48, [['P', 8], ['S', 14, 3], ['G', 24, 20, 'p'], ['S', 29, 4], ['P', 38]], 18, 9), {
    exit: 'WALK',
    actors: [{ kind: 'chase', x0: -4, speed: 0.5, delay: 8, art: 'fold' }],
  }),
  // Stage 15 — Old Tock (§9): a grandfather clock with legs. Phase 1 is the pendulum, phase 2 adds
  // the cuckoo, phase 3 walks him left while the pendulum speeds up. The keyhole is the weak spot.
  Object.assign(stage(15, 'Old Tock', 24, [], 14, 8, 150), {
    exit: 'IR',
    boss: 'Old Tock',
    actors: [{
      kind: 'boss', name: 'Old Tock', hits: 3, jam: true, wet: true, art: 'clock',
      phase1: { kind: 'pendulum', x: 16, pivotY: 2, len: 8.5, min: -60, max: 60, period: 5 },
      phase2: {
        kind: 'pendulum', x: 16, pivotY: 2, len: 8.5, min: -60, max: 60, period: 5,
        plus: [{ kind: 'fly', from: [22, 10.4], to: [1, 10.4], speed: 4, every: 4, jam: true, art: 'bird' }],
      },
      phase3: { kind: 'pendulum', x: 16, pivotY: 2, len: 8.5, min: -60, max: 60, period: 3, walk: 0.3, minX: 4 },
      weak: { x: 16, y: 9.25 },
    }],
  }),
];

const REEL_IV = [
  // Stage 16 — the Blot leans in and draws walls the moment the Pencil gets past them: the walls at
  // 9 and 14 only exist because the pencil advanced, and only a rub takes them away. (Both walls sit
  // on the solid half of the stage on purpose: a rub 1.5 tiles from a bridge would take the bridge
  // with it, and an ink bridge that erases itself is not a puzzle, it is a bug.)
  Object.assign(stage(16, 'The Blot Draws Back', 24, [['I', 6], ['I', 12], ['S', 16, 3]], 10, 8), {
    exit: 'FLIP',
    actors: [
      { kind: 'blot', afterX: 7.5, cells: [[9, 8], [9, 9], [9, 10]], art: 'blot' },
      { kind: 'blot', afterX: 12.5, cells: [[14, 8], [14, 9], [14, 10]], art: 'blot' },
    ],
  }),
  // Stage 17 — a compass needle turns over the pit at 30°/s: jam it, stand on it, or bridge the pit.
  Object.assign(stage(17, 'Compass Carousel', 24, [['P', 4], ['S', 8, 4], ['G', 18, 14, 'p']], 12, 5), {
    exit: 'WIPE',
    actors: [{ kind: 'spin', pivot: [10, 11], len: 2.2, degPerSec: 30, jam: true, step: true, art: 'needle' }],
  }),
  // Stage 18 — three T-square blades chopping in musical order: 5, 10.5, 15 on a three-second beat,
  // each a second further round the bar.
  Object.assign(stage(18, 'T-Square Chop', 24, [['P', 8], ['S', 12, 2], ['T', 17]], 9, 5), {
    exit: 'SPLAT',
    actors: [
      { kind: 'drop', x: 5, w: 0.8, every: 3, offset: 0, jam: true, art: 'blade' },
      { kind: 'drop', x: 10.5, w: 0.8, every: 3, offset: 1, jam: true, art: 'blade' },
      { kind: 'drop', x: 15, w: 0.8, every: 3, offset: 2, jam: true, art: 'blade' },
    ],
  }),
  // Stage 19 — measure twice: glue at 18..21 and 42..44, and a rolling pencil that only runs from
  // 46 to 27, so the far half of the 48 is the quiet half.
  Object.assign(stage(19, 'Measure Twice', 48, [['S', 7, 4], ['I', 16], ['S', 23, 4], ['G', 34, 30, 'e'], ['S', 38, 3]], 20, 6), {
    exit: 'DROP',
    actors: [
      { kind: 'zone', x0: 18, x1: 21, zoneKind: 'glue' },
      { kind: 'zone', x0: 42, x1: 44, zoneKind: 'glue' },
      { kind: 'fly', from: [46, 10.6], to: [27, 10.6], speed: 3, every: 5, jam: true, step: true, r: 0.35, art: 'pencil' },
    ],
  }),
  // Stage 20 — The Compass King (§9): one leg spinning at 40°/s, then circles that harden into ink
  // for six seconds at a time, then both legs turning against each other. The crown screw is the
  // weak spot.
  Object.assign(stage(20, 'The Compass King', 24, [], 14, 8, 150), {
    exit: 'IR',
    boss: 'The Compass King',
    actors: [{
      kind: 'boss', name: 'The Compass King', hits: 3, jam: true, wet: true, art: 'compass',
      phase1: { kind: 'legs', x: 12, pivotY: 6, legs: [{ len: 5, degPerSec: 40, dir: 1 }] },
      phase2: {
        kind: 'legs', x: 12, pivotY: 6, legs: [{ len: 5, degPerSec: 40, dir: 1 }],
        rings: { cells: [[15, 8], [15, 9], [15, 10]], live: 6, every: 12 },
      },
      phase3: {
        kind: 'legs', x: 12, pivotY: 6,
        legs: [{ len: 5, degPerSec: 40, dir: 1 }, { len: 5, degPerSec: 40, dir: -1, start: 180 }],
      },
      weak: { x: 12, y: 9.25 },
    }],
  }),
];

const REEL_V = [
  // Stage 21 — a marble machine clanks behind and the marbles run the near half of the floor, right
  // over the second pit. A jammed marble is a step, which is the other way to cross it. The lane stops
  // at 15.5, short of the paper door at 13: a marble that has stopped at a wall must not be released
  // onto the pair the moment the door is rubbed away.
  Object.assign(stage(21, 'Marble Run', 24, [['S', 6, 3], ['U', 6, 3, 9], ['P', 13], ['S', 17, 2]], 12, 5), {
    exit: 'IR',
    actors: [{ kind: 'fly', from: [22, 10.6], to: [15.5, 10.6], speed: 5.5, every: 3, r: 0.4, jam: true, step: true, art: 'marble' }],
  }),
  // Stage 22 — the drawer's battery throws its lever every six seconds and the whole floor changes
  // its mind. The pads and the gates only work in one direction, so the belt is the clock.
  Object.assign(stage(22, 'Battery Belt', 24, [['P', 4], ['G', 9, 6, 'p'], ['S', 12, 3], ['G', 18, 15, 'e']], 10, 5), {
    exit: 'WALK',
    actors: [{ kind: 'zone', x0: 1, x1: 22, zoneKind: 'belt', v: 1, flip: { period: 6, v: 1 }, art: 'battery' }],
  }),
  // Stage 23 — two giant buttons on a four-second beat, off by two, and every stomp jumps the drawer.
  Object.assign(stage(23, 'Button Bounce', 24, [['P', 7], ['S', 11, 4], ['U', 11, 4, 9], ['I', 18]], 11, 8), {
    exit: 'WIPE',
    actors: [
      { kind: 'drop', x: 5, w: 1.5, every: 4, offset: 0, jam: true, art: 'button' },
      { kind: 'drop', x: 15.5, w: 1.5, every: 4, offset: 2, jam: true, art: 'button' },
    ],
  }),
  // Stage 24 — three patches of glue and a tape dispenser rolling up behind you: the glue is half
  // speed, which is exactly enough for the chase to catch what the glue holds.
  Object.assign(stage(24, 'Sticky Situation', 24, [['P', 6], ['G', 13, 10, 'e'], ['S', 16, 3]], 10, 8), {
    exit: 'SPLAT',
    actors: [
      { kind: 'zone', x0: 2, x1: 5, zoneKind: 'glue' },
      { kind: 'zone', x0: 7, x1: 9, zoneKind: 'glue' },
      { kind: 'zone', x0: 20, x1: 22, zoneKind: 'glue' },
      { kind: 'chase', x0: -5, speed: 0.4, delay: 10, art: 'tape' },
    ],
  }),
  // Stage 25 — The Snapback Big Band (§9): a drum drop on the beat, then the band snaps and its notes
  // fly across the arena at five tiles a second, then both at once, at 160 BPM. The knot on the
  // bandleader's tail is the weak spot.
  Object.assign(stage(25, 'Snapback Big Band', 24, [], 14, 8, 150), {
    exit: 'IR',
    boss: 'Snapback Big Band',
    actors: [{
      kind: 'boss', name: 'Snapback Big Band', hits: 3, jam: true, wet: true, art: 'band',
      // The drum keeps the beat on his own spot, which is also the only place the pair can reach the
      // knot: the answer is to stand off the beat, not to outrun it. Phase 3 doubles the tempo.
      phase1: { kind: 'chop', every: 3, w: 1.4, xs: [12] },
      phase2: { kind: 'fly', from: [24, 10.4], to: [1, 10.4], speed: 5, every: 4, jam: true, art: 'note' },
      phase3: {
        kind: 'chop', every: 2.2, w: 1.4, xs: [12],
        plus: [{ kind: 'fly', from: [24, 10.4], to: [1, 10.4], speed: 5, every: 4, jam: true, art: 'note' }],
      },
      weak: { x: 12, y: 9.25 },
    }],
  }),
];

const REEL_VI = [
  // Stage 26 — the lights go out. The pair can only see a circle around themselves, but every line the
  // Pencil has drawn stays lit, so the way through is the way you already inked. The ink Blot's own
  // drops guard the last stretch in front of the doors, where nothing else is lit.
  Object.assign(stage(26, 'Lights Out', 24, [['S', 5, 3], ['P', 12], ['S', 16, 2]], 12, 5), {
    exit: 'IR',
    actors: [
      { kind: 'dark', radius: 2.5 },
      { kind: 'fly', from: [22, 10.5], to: [19.2, 10.5], speed: 3, every: 4, wet: true, jam: true, art: 'droplet' },
    ],
  }),
  // Stage 27 — the reel runs backwards: the staples come from the left, out of the pair's own corner,
  // so the shield they used in stage 4 is now behind them. The clip starts at 3.4 rather than in the
  // border wall, because a fly that spawns inside a wall never moves at all.
  Object.assign(stage(27, 'Rewind!', 24, [['S', 8, 3], ['P', 15]], 9, 5), {
    exit: 'FLIP',
    actors: [{ kind: 'fly', from: [3.4, 10.5], to: [22, 10.5], speed: 5, every: 3, jam: true, art: 'staple' }],
  }),
  // Stage 28 — a wave of ink with the Blot surfing it. The 48 is long because the wave is slow.
  Object.assign(stage(28, 'The Ink Flood', 48, [['P', 7], ['S', 13, 3], ['I', 22], ['S', 28, 3], ['P', 37]], 17, 11), {
    exit: 'WALK',
    actors: [{ kind: 'chase', x0: -5, speed: 0.55, delay: 10, art: 'inkwave' }],
  }),
  // Stage 29 — the floor is a film strip running backwards through the earlier reels, and the splicer
  // blades come down on it.
  Object.assign(stage(29, 'Cutting Room Floor', 48, [['S', 6, 3], ['P', 13], ['G', 21, 17, 'p'], ['T', 28], ['I', 33], ['S', 37, 4]], 18, 9), {
    exit: 'DROP',
    actors: [
      { kind: 'zone', x0: 1, x1: 46, zoneKind: 'belt', v: -0.6, art: 'strip' },
      { kind: 'drop', x: 10, w: 0.8, every: 6, offset: 0, jam: true, art: 'blade' },
      { kind: 'drop', x: 25, w: 0.8, every: 6, offset: 2, jam: true, art: 'blade' },
      { kind: 'drop', x: 43, w: 0.8, every: 6, offset: 4, jam: true, art: 'blade' },
    ],
  }),
  // Stage 30 — the finale (§9 and §8's ending). The Blot hops on the cutting mat, then the arena folds
  // into the clock and its hand swings while wet droplets fly, then the lights go out and the flood
  // comes for them.
  Object.assign(stage(30, 'The Blot', 24, [], 16, 10, 150), {
    exit: 'IR',
    boss: 'The Blot',
    finale: true,
    actors: [{
      kind: 'boss', name: 'The Blot', hits: 3, jam: true, wet: true, art: 'blot',
      phase1: { kind: 'chop', every: 3, w: 1.6, xs: [12] },
      phase2: {
        kind: 'pendulum', x: 12, pivotY: 2, len: 6.5, min: -60, max: 60, period: 3,
        plus: [{ kind: 'fly', from: [24, 10.4], to: [1, 10.4], speed: 4, every: 2.6, wet: true, art: 'droplet' }],
      },
      phase3: {
        kind: 'chop', every: 3, w: 1.6, xs: [12],
        plus: [
          { kind: 'dark', radius: 3 },
          { kind: 'chase', x0: -4, speed: 0.3, delay: 0, art: 'inkwave' },
        ],
      },
      weak: { x: 12, y: 9.25 },
    }],
  }),
];

export const LEVELS = [
  ...REEL_I,
  ...REEL_II,
  ...REEL_III,
  ...REEL_IV,
  ...REEL_V,
  ...REEL_VI,
  /* ---------------------------------------------------------------- Draft II: Marginalia */





];

export default LEVELS;
