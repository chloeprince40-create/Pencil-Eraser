# Milestone 6 — Reel III: Midnight Theatre (stages 11–15)

Reel III is the waltz (108 BPM, three beats to the bar) and it is where the *stage* stops being a
room and starts being a set piece: sandbags on cue, cuckoo doors that slam on the music, a pop-up
book that closes behind you, a grandfather clock that swings its own pendulum — and, for stage 12,
§8.2's showpiece, where the HUD clock comes off the dashboard and becomes the stage's backdrop.

## What landed

| Stage | Name | Beats | ink/dust | Exit | The new thing |
|---|---|---|---|---|---|
| 11 | Curtain Up | `P 5`, `G 11 8 e`, `S 14 2`, `P 18` | 8/8 | IR | two `drop` sandbags (w 1.2, every 4, offset 2), both `jam` |
| 12 | The Clock Falls | `S 6 2`, `S 15 2`, `P 19` | 12/6 | DROP | the §8.2 showpiece, a ticking `hand`, a lethal `spin` minute hand at 25 s, three numbered falls at 45 s |
| 13 | Cuckoo Chorus | `T 6`, `S 9 3`, `P 15`, `T 18` | 11/5 | SPLAT | wooden `fly` birds, wet paint, and `tgHalf` set to one waltz bar |
| 14 | The Fold-Up (48) | `P 8`, `S 14 3`, `G 24 20 p`, `S 29 4`, `P 38` | 18/9 | WALK | `chase` x0 −4, speed 0.5, delay 8 across the whole 48 |
| 15 | Old Tock | boss | 14/8 | IR | the §9 pendulum boss: pendulum, then cuckoo, then a walk |

Plans, all won through the same headless physics the TV runs:

- 11 — `t 11.7` (ink an umbrella across both fall lines, then do the gate underneath it)
- 12 — `t 14.8` (the §8.1 plan: cross between the ticks of the hour hand)
- 13 — `t 19.5` (the cuckoo house door is the shield; erase it only after a bird sweeps past)
- 14 — `t 26.1` (§8.1 plan; the chase is slow enough to out-walk)
- 15 — `t 15.0` (pin the pendulum, keep a trap out for the cuckoo, rub the keyhole three times)

## Engine work

- **`showpiece.js` (new)** — §8.2 as a pure timeline: rattle, fall, two bounces (each with a stun for
  both characters and a screen shake), swell into the background, then the numerals XII…XI landing one
  per tick, the face waking up and crossing its eyes when the stage's hand is jammed. `drawClockShowpiece`
  renders it in board pixels, so the same code draws the TV frame and `scripts/preview-stage.mjs`.
- **`director.js`** — `at` keeps an actor off the stage until its cue (the minute hand at 25 s, the
  numbered falls at 45 s); a `spin` arm can now `kill` and `jam` (before it was only ever solid);
  `bossPhase` gained a `pendulum` kind — the case is the body, the pendulum is the attack, ink on the
  pendulum is what dazes it, and in its last phase the clock walks left while the pendulum speeds up.
- **`reel.js`** — `barSeconds(levelId)`, so a level can put its gates on its own music.
- **`game.js`** — the timed gates read `level.tgHalf`; the showpiece's stun eats both players' input for
  the beat it lands on, and a `thud` event is raised once per bounce.
- **`app.js`** — the clock is drawn behind the board, the `thud` shakes the screen and fires the
  broken-spring `boing`.
- **`actor-art.js`** — a grandfather clock body with a face, a keyhole weak spot and a swinging brass
  pendulum (Old Tock); a stitched sandbag for drops with `art: 'sandbag'`; a wooden cuckoo with a red
  beak for flies with `art: 'bird'`.
- **`tests/harness.mjs`** — `drawAt(state)`, so a plan can aim ink at a boss that walks.

## Proof

```sh
npm test                       # 301 pass / 0 fail
npm run validate:levels        # 15 levels, 0 errors
node scripts/preview-stage.mjs 12 /tmp/clock.png 8
```

`docs/milestone6/screens/`: stages 11, 13, 14, 15, plus stage 12 at the moment the clock lands and at
the moment its face is awake behind the board.

## Still open

- **The HUD clock does not literally leave the HUD.** It falls from just above the board rather than
  from the dashboard widget's own screen position; the rattle is drawn in the board, not in the HUD.
  Wiring the two needs the HUD's layout to be readable from the render pass.
- **The 48-wide pan is still not wired** (stage 14 joins stage 8 in being drawn fit-all).
- Boss art is per-boss only for Old Tock; the Snip Sisters and Conductor Tack still share the scissors.
- `ride` remains unused (stage 7 pins a plane instead), and hazards still do not snap to the beat.
