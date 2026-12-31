# Milestone 7 — Reel IV: Blueprint Blues (stages 16–20)

Reel IV hands the drawing over to the villain. The Blot leans in and draws walls *because* the Pencil
advanced; a compass needle turns over a pit that can be bridged instead; three T-square blades chop on
a three-second bar; a 48-wide ruler stage glues your feet; and the Compass King fights on legs of his
own.

## What landed

| Stage | Name | Beats | ink/dust | Exit | The new thing |
|---|---|---|---|---|---|
| 16 | The Blot Draws Back | `I 6`, `I 12`, `S 16 3` | 10/8 | FLIP | `blot`: walls at 9 and 14 appear when the pencil passes 7.5 / 12.5, and only a rub takes them down |
| 17 | Compass Carousel | `P 4`, `S 8 4`, `G 18 14 p` | 12/5 | WIPE | a slow `spin` needle over the pit: solid, jammable, standable — or just bridge it |
| 18 | T-Square Chop | `P 8`, `S 12 2`, `T 17` | 9/5 | SPLAT | three blades at 5 / 10.5 / 15 on a 3 s bar, off by a second each |
| 19 | Measure Twice (48) | `S 7 4`, `I 16`, `S 23 4`, `G 34 30 e`, `S 38 3` | 20/6 | DROP | glue at 18–21 and 42–44; a rolling pencil that only runs 46 → 27 |
| 20 | The Compass King | boss | 14/8 | IR | §9: one spinning leg, then circles that harden into ink, then two legs turning against each other |

Plans, all won by the same physics the TV runs:

- 16 — `t 10.8` (each wall is drawn after the pencil passes it and rubbed from the far side)
- 17 — `t 13.9` (the §8.1 plan: bridge the pit, take the plate, take the door)
- 18 — `t 14.9` (a dab of ink in each blade's column: the blade falls into it and hangs for three seconds)
- 19 — `t 32.1` (twice as long as a 24-wide stage, because the glue halves the walk)
- 20 — `t 14.8` (ink the circle the leg turns through, rub the crown screw while he is dazed)

## Engine work

- **`blot`** (`director.js`) — a villain actor that owns a row of cells. It draws them when the
  *pencil* crosses its `afterX`, and `rubActors` takes them away and marks it spent, so a rub is a
  permanent answer rather than a race against a redraw.
- **`legs` boss phase** — one or more arms turning round the boss's own pivot at `degPerSec`, each with
  its own direction, and an optional `rings` timer that stamps cells as ink for six seconds out of
  twelve. Ink anywhere on the swept arm dazes him; the body still kills; the circles come down when he
  does (a wall that outlives its boss could seal the exit).
- **`setCells`** now takes its cells explicitly, so the Blot, the tiles and the boss rings all share
  one restore path (`captureCells`) instead of three copies of the same loop.
- **Art** (`actor-art.js`) — the Blot's hand (plum with a cream rim, so it reads on the blueprint
  blue), the Compass King's brass case, crown screw and compass dial, the T-square blade, the compass
  needle and the rolling pencil.

## Proof

```sh
npm test                     # 332 pass / 0 fail
npm run validate:levels      # 20 levels, 0 errors
node scripts/preview-stage.mjs 16 /tmp/blot.png 4
```

`docs/milestone7/screens/`: one frame of each stage 16–20.
`tests/reel-iv.test.mjs` holds the mechanisms still: the wall waits for the pencil, a rub is
permanent, the legs sweep and ink stops them, the circles harden and fall with their boss, and no
reel-IV stage can be won by the eraser alone.

## Deviations and still open

- **The Blot's second wall sits at 14, not 20** (§8's table says `(20, 9..10)`). At 20 it lands on the
  Eraser's own door, and a wall in front of the door is not a puzzle. Both walls are also on the solid
  half of the stage: a rub within 1.5 tiles of an ink bridge takes the bridge with it, which was the
  first version and lost the stage every time.
- **The Compass King's legs need a high pivot** (y 6, length 5). With §9's "spinning leg" hung from the
  ceiling it never reached the floor, so the fight had no threat — the only hazard was his body.
- Stage 19's **ruler-mark camera zoom** (0.6× → 1.3×) is not wired: the 48-wide camera is still fit-all,
  which is the same open item as stage 8 and 14.
- Gears, spotlights and "scenery springs up from flat" are still background sketches rather than
  actors. Reel V (21–25) is next.
