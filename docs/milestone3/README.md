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

## The blocker: stage 4 cannot be finished

*Staple Storm* is built exactly as §8 says (`fly [22,10.5] → [1,10.5], speed 5, every 3, r 0.25,
jam`), and that actor makes the stage impossible. The reason is geometric, not a matter of tuning:

1. The staple flies at y 10.5 with r 0.25, so its hit box is y 10.3–10.7 (0.05 smaller than the art).
   A standing body spans y 10.11–11, hit box 10.16–10.95. They always overlap.
2. The engine has no jump, duck or climb: `physics.js` reads no vertical input, and ink cannot be
   walked up (a ramp starting 0.1 tile above the floor blocks a body dead — measured, see the
   milestone report).
3. Both exits (`pencilDoor [21,11]`, `eraserDoor [20,11]`) sit inside the lane, and the staples start
   at x 22, so standing in a door is fatal every three seconds.
4. Crossing from the last shielded pocket (x ≤ 15.2, behind the paper wall at 16) needs 6.3 tiles at
   `WALK_SPEED` 3 — 2.1 s — plus the 0.2 s the doors need. The next staple, whatever the phase,
   meets a runner at x₀ + 5.625 after 1.875 s. There is no window, and no amount of extra ink or
   dust changes it.
5. Ink cannot fix it either: a jam needs ink in the 10.3–10.7 band, which is inside the no-draw body
   zone and is solid once drawn, so a jam cannot open a path.

The spec's own remedy for an actor that makes a stage impossible — raise ink or dust by up to 3, or
add up to 1 s to a warning — cannot help, because the failure is not a resource shortage. So stage 4
is recorded in `tests/plans.mjs` (`BLOCKED`) with this reasoning, and `levels.test.mjs` asserts it
stays unwinnable rather than quietly skipping it. It needs a decision from the spec's owner:

* move the staple up to y ≤ 9.9 so it flies over a standing body, or
* make a jammed actor inert while frozen (which is what "ride on it" in stage 7 already implies), or
* give the cast a duck.
