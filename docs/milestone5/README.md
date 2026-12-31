# Milestone 5 — Reel II: The Pinboard Express (stages 6–10)

Reel I ended with the Snip Sisters. Reel II is the train shuffle at 144 BPM, and it is where the
stage engine has to grow up: every stage in this reel is built out of an actor the engine did not
have, and each of the five asks for something the last four did not.

## What landed

| Stage | Name | Beats | ink/dust | Exit | The new thing |
|---|---|---|---|---|---|
| 6 | Notes Come Unstuck | `S 5 3`, `G 13 9 p`, `I 17` | 10/5 | FLIP | `tiles`: sticky notes fall over the pit, `on 2 / off 5`, and remember the tile they covered |
| 7 | Paper Plane Post | `P 6`, `S 11 4` | 12/5 | WIPE | `fly` paper plane, speed 4, every 3.5, `jam` + `step` |
| 8 | Pinboard Express (48) | `S 9 2`, `P 17`, `S 25 3`, `P 35` | 14/9 | WALK | `zone` belt v −0.8 across the whole roof; tunnel signs at speed 7 |
| 9 | Yarn Swing | `S 5 3`, `P 11`, `T 16` | 11/5 | DROP | two jammable `hand` yarn balls, periods 3 and 2.4 |
| 10 | Conductor Tack | — (boss) | 14/8 | IR | the §9 boss: whistle → train, then belt, then pins at 6/12/18 |

All five are won by the hand-tuned plans in `tests/plans.mjs`, played by the same headless physics
the TV runs:

- 6 — `t 12.4` (the §8.1 plan, unchanged: the notes are the bridge)
- 7 — `t 20.8` (pin a plane, bridge, run the corridor)
- 8 — `t 25.7` (the paper walls are the shield; wait for a sign to sweep past the far door)
- 9 — `t 11.3` (pin both balls, re-ink the second from the gate pocket)
- 10 — `t 23.5` (ink, daze, rub the cap badge, three times)

## Engine work this milestone

- **`director.js`**
  - `tiles` actors keep the base tile of every cell they cover, so an "off" phase restores a pit
    instead of clearing it to air.
  - `hand` arms are jammable: the 0.15-padded box round the arm is offered to `inkContact`, a hit
    spends the ink and freezes the sweep for `JAM_FREEZE`.
  - boss phases can bring actors with them (`phase.plus`), once each — a boss that dazes and returns
    must not stack a second belt on the first.
  - drop phases can name their own spots (`phase.xs`), which is how "pins at 6, 12, 18 in turn" works.
  - `standableUnder()`: a frozen `step` fly is a surface (wired into `game.js` so a body that walks
    into one is lifted onto it).
  - belts never push a body into a wall. They used to: a body carried into a solid could not walk out
    again, which is exactly what phase 2's belt did to the pair during the boss.
- **`actor-art.js`** — a `yarn` arm ends in a wound ball of thread rather than the bare hook the hand
  art draws, so stage 9 reads as a wrecking ball.
- **`levels.js`** — `REEL_II` (stages 6–10) with `exit` codes; the old drafts of 6–10 are gone.

## Still open in this reel

- **The 48-wide stage is drawn fit-all, not panned.** `camera.js` has the rules and the tests; the TV
  still builds one board bitmap the size of the frame, so stage 8 shows all 48 columns at once. The
  fix is a full-stage board bitmap blitted at the camera offset, and it is the same change the wide
  stages in reels III–V need.
- **`ride` is unused.** A frozen plane is standable, but stage 7 is solved by pinning a plane instead
  of riding one — the pinned plane is 0.8 tiles wide, so riding it across a 4-tile pit would need the
  pit narrower or the plane wider. Recorded here rather than quietly redesigned.
- Boss art is still the shared `boss` drawing; Conductor Tack deserves his own cap and coach.

## Proof

`docs/milestone5/screens/stage6..10.png`, from `node scripts/preview-stage.mjs <n> <out> 6`.

```sh
npm test              # 298 pass / 0 fail
npm run validate:levels
node scripts/preview-stage.mjs 9 /tmp/s9.png 6
```
