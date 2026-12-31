# Milestone 10 — Everything You Wear, and Everything You Find

Two things were still missing from §5 and §8's last beat: the wardrobe a pair earns across thirty
stages, and the thirty lost frames that pay for it — and, before either, the ending the picture was
always walking towards. This milestone lands all three.

## The ending (§8, last beat)

`ending.js` is a timeline, not a cutscene. `ENDING_BEATS` is seven contiguous beats totalling
11.2 s, and `endingAt(t)` is a pure function of the ending's own clock, so node can assert the beat
order and the painter reads the very same function.

| t (s) | Beat | What happens |
|---|---|---|
| 0.0–1.2 | blank | the stage bleaches out to blank paper |
| 1.2–2.8 | door | Tilly draws the outline of a door, stroke by stroke, with the nib on the live end |
| 2.8–4.2 | rub | Mo rubs away the last drop of Blot; the eraser crosses it and the crumbs fly |
| 4.2–6.0 | walk | the pair walk into the frame, and the door takes them |
| 6.0–7.0 | iris | the iris closes on them |
| 7.0–8.8 | title | **THE END**, on the closed iris |
| 8.8–11.2 | rewrite | an eraser takes the words away from the right while a pencil writes **Beginning** from the left |

The last beat is the point of the picture: for a moment the card reads both, and the results panel
says *Beginning* instead of *Made it!*. The finale (stage 30) holds its card until the ending has
played; every other stage is untouched.

Proof: `docs/milestone10/screens/ending-1..5-*.png`, `tests/ending.test.mjs` (8 tests).

## The wardrobe (§5)

Seven slots were added, on both leads, keeping every existing slot and ID:

| Slot | Options and their price in lost frames | Where it shows |
|---|---|---|
| gloves | white 0, mitten 2, boxing 6, magician 12, gold 30 | the hands, in every pose |
| shoes | classic 0, sneakers 3, galoshes 7, skates 14 (wheels turn), clown 20 | the feet, in every walk cycle |
| topper | + bowler 4, aviator 8 (scarf flaps), chef 10, pirate 16, crown 24 | the crown anchor, alongside the paper boat |
| eyes | pie 0, star-struck 5, monocle 11, shades 18 | the face; a blink still blinks |
| trail | dust 0, music notes 5, stars 9, paper planes 15, film strip 25 | behind a walking character, and on the stage |
| ghost | angel 0, paper boat 6, balloon 13, tiny Blot 22 | the death ghost that floats up |
| dance | high five 0, tap dance 4, conga shuffle 10, hat toss 17, bow 26 | the customiser's stage, and any celebration |

The old slots are still bought with stars. A part is priced in exactly one purse, and
`priceOf(role, layer, value)` is the one place that says which — so the hats are frames while the
paper boat beside them is stars, in the same layer.

An old saved look has none of the new slots; `cleanLook` fills each with the first option, which is
always the free one, so an old save wears exactly what it wore before.

## The lost frames (§5)

Every stage hides one film cell: 0.6 of a tile, glowing, at floor level, in the corner past the last
door (`frame: [width - 1.5, 10.5]`, set by `stage()` for all thirty).

- **Found by touching.** `collectFrame` in `game.js` takes it when either body comes within half a
  tile. There is no simulation event and no state change beyond `state.frame.found`, so the physics
  digest is *unchanged by this whole milestone* — the feature is provably cosmetic plus a save field.
- **Kept by the save.** `save-manager.js` records it per level (`frame: bool`, additive to the v2
  format). A clear never costs it, a retry never loses it, and a v2 save written before frames
  existed loads as "no frames yet".
- **It is a detour, not a souvenir.** A normal winning run never picks it up — proved for all thirty
  plans. Getting it means one player crosses its own exit (which alone never wins), walks to the
  corner, and comes back: 27 of the 30 stages are proved that way through the real physics; the
  other three (13, 15, 27) sit behind timed gates or a flying staple the harness cannot time.
- **It is spent.** Thirty frames buy the entire §5 wardrobe, and the last thing it buys is the
  golden gloves — exactly the 30 stages there are.

Proof: `docs/milestone10/screens/stage1-lost-frame.png`, `tests/customise.test.mjs` (14 tests).

## The phone customiser

- Eleven tabs, in the order the parts layer: Body, Colour, Face, Eyes, Gloves, Shoes, Hat, Sticker,
  Trail, Ghost, Dance.
- The stage spins: a paper disc with a turning film-strip ring, drawn in the canvas so it animates
  with the rest.
- A locked card is a **silhouette** with its price: the shape of what you are missing, filled flat.
- Tapping a part makes the character hop, try it on and pose; the three motion slots audition
  properly — the ghost floats, the dance loops, the trail streams behind a short walk.
- **Surprise me** changes three slots at once, choosing only among parts this pair has earned, and
  keeps the body, which is the choice a player has paid the most for.
- The hint line is the pair's purse: frames found and stars earned.

## Where it lives

- **`ending.js`** (new) — the seven-beat timeline, `doorOutline`, `drawEnding`.
- **`protocol.js`** — `SHARED_SLOTS`, the five hats on both topper lists, `DEFAULT_LOOK` filled in.
- **`unlocks.js`** — `FRAME_PRICES`, `priceOf`, `currencyOf`, `FRAME_STEPS`, `frameStepsCrossed`,
  and two-purse `isUnlocked` / `unlockedParts` (the old star-only call sites still work).
- **`characters.js`** — glove styles, shoe styles, five hats, four eye styles, `drawTrail`,
  `drawGhostSprite`, `dancePose`.
- **`save-manager.js`** — `recordFrame`, `hasFrame`, `framesFound`, the additive `frame` field.
- **`levels.js`** / **`level-validator.js`** — `frame` on every stage, and the rule that it must be a
  cell with floor under it, reachable from the start.
- **`game.js`** — `collectFrame`, called once per step just before the door check.
- **`actor-art.js`** — `drawLostFrame`, the glowing cell (also used by `scripts/preview-stage.mjs`).
- **`app.js`** / **`index.html`** / **`styles.css`** — the eleven tabs, silhouette cards, the hop,
  Surprise me, the purse line, the death ghost, the stage trail, the frame in the world, the clear
  screen's frame line and frame-unlock card, and the ending wired to the finale.

## Verification

```
npm test                 410 pass / 0 fail     (396 + 14 customiser)
node tests/golden/write-digest.mjs   unchanged — 90 digests, no physics change at all
npm run validate:levels   30 levels, 0 errors, 0 warnings
node scripts/check-hud.mjs          PASS
node scripts/audit-animation.mjs    33/33
node scripts/smoke-client.mjs       ok
```

## Open

- The three stages whose frame detour the harness cannot time (13, 15, 27) are proved reachable by
  the validator, not by a run. A patient player waits for the gate window; the harness cannot.
- The 48-wide camera is still fit-all (stages 8, 14, 19, 28, 29), the ruler-mark zoom on 19 is still
  open, and `ride` is still unused.
- The customiser's eleven tabs are a long scroll on a small phone; the tab strip scrolls, but a
  second row of grouped tabs would read better.
