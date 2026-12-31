# Milestone 3 — the stage engine

Milestone 3 of the Midnight Reel build (§10) is `director.js`: the actor engine, the §8.1 `stage()`
builder, reel I's first five stages, and the one physics-digest regeneration the spec allows.

## What is in this folder

| File | What it shows |
| --- | --- |
| `stage1.png` | Reel I stage 1, *Countdown Leader* — no actors; the paper door at 7 and the scissor pit at 13. |
| `stage2.png` | Stage 2, *Run From the Sharpener* at 15 s — the chase wall has ground its way to the left edge (starts at x −4 after a 6 s delay, 0.45 tiles/s). |
| `stage3.png` | Stage 3, *Mug Stomp* at 6.9 s — the mug sitting on the floor after a stomp, the inkwell at x 3, the paper door at 5 and the gate column at 12. |
| `stage4.png` | Stage 4, *Staple Storm* at 3 s — two staples in the air between the paper walls at 6 and 16. |
| `stage5.png` | Stage 5, *The Snip Sisters* at 3 s — a sister mid-charge, the rivet (the weak spot) at y 9.25, both doors locked. |

The pictures are drawn by `scripts/preview-stage.mjs`, which warms the director to a chosen moment
and draws the board, the inkwells and the actors. They are deterministic: the same command draws the
same frame every time.

## What the tests prove

`npm test` — 286 passing, 0 failing.

* `tests/levels.test.mjs` — stages 1, 2, 3 and 5 are won by their plans through the real `game.js`
  loop; the co-op assertions still hold (stage 3 needs the eraser's rub to open the paper door and
  the pencil's ink for the umbrella and the pit bridge; stage 5 needs both the jam and the rub).
* `tests/director.test.mjs` — the engine's own rules: 1.5 s warnings before any hit box exists,
  hit boxes 0.05 smaller than the art on every side, ink jams for 3 s and eats a 0.6 blob with no
  refund, floor bridges never jam, a rub within 1.5 destroys a wet actor, a chase wall kills whoever
  is left of it, the inkwell pays +2 ink and +1 dust once every 10 s (and only on a stage with a jam
  or wet actor), a 48-wide stage carries a second inkwell at x 26, and a boss keeps both doors locked
  until three hits land.
* `tests/golden/physics.test.mjs` — the digest was regenerated once, for stages 1–5 only. Levels 6–15
  are byte-identical to the previous digest, which is the proof that adding a director changed
  nothing for a level without actors.

## Stage 4, resolved

*Staple Storm* needed one rule, not one number. §7's jam already implies it — stage 7 asks the player
to jam a paper plane over a pit and *ride on it*, so a frozen fly must be something you can touch.
So a frozen actor is now inert: `drop`, `fly` and `boss` stop killing while frozen and start again
when they come free (also decision 17 in `docs/DECISIONS.md`).

That turns stage 4 into a reading of the gunslinger's rhythm, which is what its stage text asks for:

1. erase the near paper door at 6 and bridge the pit at 10–11;
2. wait for the corridor to be clear (the plan watches the staple's own views);
3. open the far door at 16 and ink the stapler's spawn point at x 22;
4. the next staple sticks in that ink, because it spawns right into it;
5. run for the doors at 20.5 and 21.2 while it is stuck.

Won at 18.2 s with 2.2 of 8 ink used and no deaths. The digest moved again for exactly one entry
(`3:1`), because the mug in stage 3 no longer hurts anything while jammed.

### What was wrong before, for the record

The staple's hit box (y 10.3–10.7) always overlaps a standing body (10.16–10.95), the engine has no
jump or climb, and both exits sit inside the lane. That is still true — it is just no longer fatal to
stand next to a staple that has been jammed.
