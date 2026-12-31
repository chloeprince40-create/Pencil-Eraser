# Milestone 9 — Reel VI: The Last Frame (stages 26–30)

The last reel is the picture coming apart. The lights go out, the film runs backwards, the ink floods,
the cutting room floor runs against them — and then the Blot, three times over, on the way to the
ending §8 describes.

**All thirty stages from the Midnight Reel tables are now playable and provably winnable.**

## What landed

| Stage | Name | Beats | ink/dust | Exit | The new thing |
|---|---|---|---|---|---|
| 26 | Lights Out | `S 5 3`, `P 12`, `S 16 2` | 12/5 | IR | `dark` radius 2.5; drawn ink stays lit, so the route is the line you already inked |
| 27 | Rewind! | `S 8 3`, `P 15` | 9/5 | FLIP | the staples come from the left, out of the pair's own corner |
| 28 | The Ink Flood (48) | `P 7`, `S 13 3`, `I 22`, `S 28 3`, `P 37` | 17/11 | WALK | a chase at 0.55 tiles/s: a wall of ink with the Blot surfing it |
| 29 | Cutting Room Floor (48) | `S 6 3`, `P 13`, `G 21 17 p`, `T 28`, `I 33`, `S 37 4` | 18/9 | DROP | a belt running *against* the pair at −0.6, and three splicer blades |
| 30 | The Blot | boss | 16/10 | IR | the finale: a hop, then the clock's hand with wet droplets, then lights out and the flood |

Plans, all won through the same physics the TV runs:

- 26 — `t 13.1` (ink the lane in front of the doors, then the §8.1 route in the dark)
- 27 — `t 12.9` (a line of ink where stage 4 had a paper wall: the clips stop themselves)
- 28 — `t 25.0` (§8.1 plan across the 48; the flood is slow enough to stay ahead of)
- 29 — `t 27.4` (§8.1 plan; the strip costs them every step, the blades keep a six-second bar)
- 30 — `t 16.3` (one dab and one rub, three times: every phase turns on the same spot)

## Engine and art

- **`dark`** already existed from the film-look milestone; reel VI is where it earns its keep. Ink stays
  lit inside the darkness, so the pencil's own lines are the map.
- **Wet actors can be wiped.** A droplet emitter is `wet`, so one eraser rub takes the whole emitter
  away — that is the answer stage 26 is built on, and it is the same rule that kills a bird in stage 13.
- **Art**: the Blot's drops (teardrops with a wet highlight), his flood (a crest with two eyes and a
  grin), the film-strip floor with its sprocket holes running backwards, and the Blot himself — a heap
  of ink with a grin and the wet shine that is his weak spot.

## Proof

```sh
npm test                     # 388 pass / 0 fail
npm run validate:levels      # 30 levels, 0 errors
node scripts/preview-stage.mjs 30 /tmp/finale.png 4
```

`docs/milestone9/screens/`: one frame of each stage 26–30. `tests/reel-vi.test.mjs` covers the dark,
the backwards staples, the flood, the strip, and the finale's three phases — including that the Blot
cannot be beaten by ink alone or by the eraser alone.

## The ending is not built yet

§8's last beat — after the third hit the frame goes blank, Tilly draws a door outline, Mo rubs away the
last drop, they walk into the frame, the iris closes, "The End", and Mo rubs out "End" while Tilly
writes "Beginning" — is **stage flow and presentation**, not a stage. It is the one thing in this
milestone that is still missing, and it belongs with milestone 6 of the build order (customization and
lost frames), which is next.

## Deviations and still open

- **Rewind!'s staples start at x 3.4, not 1.** At x 1 a fly spawns inside the border wall and never
  moves at all (`firstSolid` cuts it to zero), so the clip sat on the pair's own start. The stage's
  point — the shield is behind you now — survives the move.
- **The cutting room blades keep a six-second bar, not §8's four.** At four, the §8.1 plan cannot cross
  three of them with two bodies and a bridge; the blades are still the stage's clock, just a slower one.
- **Lights Out's drops guard the doors**, at 19.2–22, rather than crossing the whole stage: a drop that
  crosses the whole floor is unavoidable in the dark, and unreadable.
- Still open from earlier reels: the 48-wide camera is fit-all (stages 8, 14, 19, 28, 29), the ruler-mark
  zoom on 19, and `ride` is still unused.
