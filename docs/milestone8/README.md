# Milestone 8 — Reel V: Junk Drawer Jamboree (stages 21–25)

Reel V is the drawer: a battery belt that throws its lever every six seconds, marbles that roll over
the pit and can be stood on, buttons that jump the whole stage when they land, glue and a tape
dispenser, and finally the Snapback Big Band, who keeps time with a drum.

## What landed

| Stage | Name | Beats | ink/dust | Exit | The new thing |
|---|---|---|---|---|---|
| 21 | Marble Run | `S 6 3`, `P 13`, `S 17 2` | 12/5 | IR | marbles roll the near half of the floor over the second pit; a jammed marble is a step |
| 22 | Battery Belt | `P 4`, `G 9 6 p`, `S 12 3`, `G 18 15 e` | 10/5 | WALK | a belt over the whole stage that **flips direction every six seconds**, yawning first |
| 23 | Button Bounce | `P 7`, `S 11 4`, `I 18` | 11/8 | WIPE | two giant buttons four seconds apart; every landing jumps the drawer |
| 24 | Sticky Situation | `P 6`, `G 13 10 e`, `S 16 3` | 10/8 | SPLAT | three glue patches and a tape dispenser chasing at 0.4 tiles/s |
| 25 | Snapback Big Band | boss | 14/8 | IR | §9: a drum on the beat, the band snapping as flying notes, both at once in phase 3 |

Plans, all won through the same physics the TV runs:

- 21 — `t 24.6` (read the marbles' own views, bridge in the gap between two)
- 22 — `t 13.9` (§8.1 plan: the belt is the clock, and the pads and gates are on it)
- 23 — `t 9.6` (cross on the button's beat, bridge the four-tile pit while it is down)
- 24 — `t 14.5` (§8.1 plan; the tape dispenser is slower than the pair even through glue)
- 25 — `t 20.0` (one dab that crosses both the drum's line and the notes' lane, then the knot)

## Engine work

- **A belt that changes its mind** — a `zone` may carry `flip: { period, v }`; the direction is the
  clock's, the last second before a flip is a warning, and `applyZones` reads the computed direction
  rather than the static one.
- **The drawer jumps** — a drop with `art: 'button'` pushes a `stomp` event once per landing (a `thud`
  otherwise), and game.js now forwards `stomp` and `jam` from the director into the state's events so
  the screen and the speakers can answer.
- **Art** — the marble, the musical note, the giant button, the tape dispenser with its tail stuck to
  the floor, the belt's warning glow, and the Snapback himself: a matchbox wound round with rubber
  bands, a drum on the floor, a mallet that keeps time, and the knot that is the weak spot.

## Proof

```sh
npm test                     # 360 pass / 0 fail
npm run validate:levels      # 25 levels, 0 errors
node scripts/preview-stage.mjs 25 /tmp/band.png 4
```

`docs/milestone8/screens/`: one frame of each stage 21–25. `tests/reel-v.test.mjs` holds the drawer
still: the belt flips and warns, a stomp lands once per button, a jammed marble is standable, and no
reel-V stage can be won by one character's half of the plan.

## Deviations and still open

- **The marbles fly at 5.5 tiles/s, not §8's 3.5**, and their lane stops at 15.5 rather than running to
  the far wall. At 3.5 they cross a given tile every three seconds with only about a second of gap,
  which is not enough for two bodies to bridge a three-tile pit; and a marble that has *stopped* at a
  paper door will, when that door is rubbed away, resume from where it would have been — onto the
  Eraser's head. The lane now ends short of the door so that cannot happen. (A per-fly progress
  counter would fix the stop-and-resume properly; that is a change to every fly stage and was not
  worth the risk this milestone.)
- **The Snapback's drum keeps time at his own spot** (`xs: [12]`) rather than around the arena: the
  weak spot has to be reachable from somewhere a plan can name, and a boss that hops between four
  spots cannot be rubbed by a plan that does not know the state. Phase 3 doubles the tempo (`every`
  2.2) and brings the notes, which is where §8's "both, at 160 BPM" lands.
- Phase `every` must be longer than `WARN` (1.5 s) or a chop never leaves its warning — the first
  version of the drum used 1.5 and stalled forever. `validate:levels` does not catch it yet.
- Reel VI (26–30) is next: lights out, rewind, and the finale against the Blot.
