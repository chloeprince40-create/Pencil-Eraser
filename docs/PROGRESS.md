# Progress

Last updated: 2026-12-31 (Midnight Reel milestone 0: board preview cast + HUD budgets).

## Midnight Reel (current governing spec)

`Pencil & Eraser: The Midnight Reel` (Freebuff build spec, 31 December 2026) now governs the art
and the build order, and it supersedes `docs/THEME.md` where they disagree: rubber-hose limbs,
gloves, shoes, ink outlines, gradients and bosses are *required* again. Unchanged: protocol
version, room join, look IDs, level IDs 1–30, save data (new fields are additive).

**Milestone 0 (done)**
- `scripts/preview-board.mjs` opens the client's review mode (`?solo=1`), so Tilly and Mo are on
  stage with no phones; previously the TV sat on the room screen and hid them.
- `renderTvHud` divides the meters by `meters.pencilMax` and `dustBudget(level)` instead of the
  constants 5 and 4; the phone HUD and both preview caches use the same budgets.
- `scripts/check-hud.mjs` is the headless probe, wired into the suite as
  `tests/hud-budgets.test.mjs`: 255 pass, `validate:levels` 15 levels / 0 errors.

**Known conflicts to resolve at milestone 1** (spec §0.7 says to delete these assertions, and they
are still in the tree today): `tests/characters.test.mjs` forbids outlines, gloves, legs, shoes and
gradients; `scripts/audit-animation.mjs` still asserts "no boss monster" and the old-art deletion.



## The Long Desk overhaul (this branch)

- **Cast:** `characters.js` rewritten. Tilly (1.20 tiles) and Mo (0.86 tiles), split-pin arm tabs,
  half-disc feet, graphite oval eyes, no outlines. Sharp and Dot added for tips and the clear stamp.
- **Looks:** `protocol.js` now carries five slots (body, colour, face, topper, sticker), plus ink
  colour for the Pencil. `unlocks.js` is new: star prices, gates, steps and the "saved look that is
  now locked stays usable" rule.
- **Board:** `board-renderer.js` rewritten as flat cut card: region surface, printed grid, far props,
  play sheet with one folded corner, corrugated card walls, pink-dotted rubbable paper, fixed ink,
  ruler shelves, and thumbnail/pad variants.
- **Objects:** doors are zip pouches with emblems, hazards are safety scissors, gates are binder
  clips, bounce pads are rubber bands on pins, portals are chalk rings, pads are stamp pads, and the
  page-fold/APPROVED/stamp art is gone.
- **UI:** `index.html` and `styles.css` rebuilt on the spec tokens (folded cards, stack-shadow
  buttons, six region palettes); the TV screens (home, countdown, cover, clear, level select,
  sound, pause) and the phone (join, five-tab customiser with locked cards, pad, controller, more
  sheet) were rewritten around them.
- **Verification:** `npm test` 253 pass, `npm run smoke:client` and `MODE=phone` smoke pass, the
  animation audit passes 34/34, and `docs/phase1/` holds the art approval sheet.

---

Previous baseline: 2026-12-31 (overnight presentation and chapter III pass).
Baseline: `8028bb5` (PR #25 merged into `main`).

## Verified on this branch
- `npm test`: 221 pass, 0 fail. Three test files (`events`, `audio-chain`, `audit`) were not in the `test` script before; they are now, and all pass.
- `npm run test:live` against a local `npx wrangler dev` on port 8812: 207 pass, 0 fail, 0 skipped (includes 13 WebSocket integration tests).
- `npm run validate:levels`: 12 levels, 0 errors, 0 warnings.
- Phone controller at Level 2 (Eraser) looks correct in a real Android Chrome screenshot (uploaded by the user).

## Not verified
- Full playthrough of every level with two phone pages (not run).
- 30-minute frame-time and memory measurement (not run).
- Input delay measurement (not run).
- TV slowness reported by the user on a real TV: not reproduced here; the sandbox cannot measure a TV.
- Death spin-out and pop-up on a real death: code merged, not confirmed in a browser.

## Done in this run
- Title screen rebuilt as a full-stage cast page; HUD hidden on menus.
- Live wet ink on the TV while the phone finger moves; long strokes thinned before sending.
- New original title theme and three set-piece levels (13 clock, 14 fold, 15 cuckoo). Chapter III is now available (15 levels built).
- Level cards carry a short story line; phone join screen branded.
- README level count corrected (12 built, 30 planned).
- Added this file, `docs/DECISIONS.md` and `MORNING_REPORT.md`.

## Attempted, not finished
- Death recovery in a real browser: the probes could not reach a real death on the current levels (the pencil is stopped by walls before the spikes; forcing `gameState.dead` does not follow the real reset path). The spin-out and pop-up code is merged but not confirmed.
- Level layouts: the start positions and wall rows of the first three levels need a closer look before a playthrough probe can be trusted.

## Next, in priority order (from the overnight brief)
1. Priority 1: fix what fails. Start with the user-reported items: TV slowness, death recovery, the eye look, and the pencil artefact. Then run the live tests and a full two-phone playthrough.
2. Priority 1: audit `docs/AUDIT.md` against the code (it describes an older 30-level build).
3. Priority 2: game feel and restart time under two seconds.
4. Priority 3: levels. Chapters III to VI and the Red Pen boss are not built.

## Blocked
- Chapters III to VI: not started. The brief asks for quality over count, so each chapter needs design time, not just layout entry.
- Real TV and real phone checks need a human with the hardware.

## Milestone 1 — the rubber-hose cast and the clip sheet (Midnight Reel, 31 Dec 2026)

- **`characters.js` rewritten to spec §3.** Every shape is a flat fill inside a 5-unit `#1B1410`
  outline with one shadow shape on its right and one white highlight on its upper left. Noodle arms
  and legs (quadratic, 8 units thick) end in white gloves (palm r 11, three fingers and a thumb, a
  flared cuff with two stitch lines) and 30 × 17 bean shoes. Pie eyes are 14 × 21 with an 8 × 13
  pupil and a 40° wedge; brows float 4 units clear; six mouths plus a small x for hurt.
- Tilly: hex barrel 50 wide (−44 → −130), wood cone to −164, graphite tip to −172 with a floppy
  cowlick, pink eraser shorts (−36 → −44), ferrule (−44 → −54). Face at −108.
- Mo: 92-wide block (−20 → −112) with a chewed corner, sleeve overalls to −54 with straps, brass
  buttons, a pocket and crumbs. Face at −82.
- The boiling line is three fixed offsets swapped eight times a second off the game clock, frozen
  under reduced motion. Still no `Math.random()`, no gradient and no `shadowBlur` in the cast.
- **`animation-clips.js` rewritten to spec §4.** `createDrawingClip` holds hand-drawn poses at 12 a
  second and compiles their numeric channels into held tracks; discrete channels (mouth, brow,
  hands, crumbs, burst) ride on the drawing. The sheet is idle 8, walk 8, startWalk 2, stop 4,
  turn 3, hop 11, draw 6, erase 6, empty 6, death 10, respawn 8, door 4, bothDoors 12, partner 4
  and four 16-drawing gags, with `ROLE_CLIPS` saying which role owns what.
- `animation-manager.js` now reads `STATE_CLIPS` and plays the matching clip for each state,
  blending numeric channels and taking the held discrete ones. The two legacy clips are kept for
  compatibility.
- Proof: `node scripts/preview-clips.mjs` writes `docs/milestone1/clips-pencil.png`,
  `clips-eraser.png` and `faces.png` — every clip, eight drawings each.
- Tests: the §0.7 deletions are done (`tests/characters.test.mjs` no-outline test, the
  "no boss monster" audit line), the pie-eye and paint tests now match the new cast, and the topper
  ceiling moved from 1.35 to 1.45 tiles because Tilly's tip is at −172. `npm test` 263 pass / 0 fail.

## Milestone 2 — the print and the six reels (Midnight Reel, 31 Dec 2026)

- **`film.js` (new).** Three 256×256 seeded grain tiles cycled at 12 fps at alpha 0.06 through one
  cached pattern; one cached radial vignette at edge 0.35; gate weave `sin(7.1t)·1.2` /
  `sin(5.3t)·0.8` px; up to two dust specks or scratches a second, 80 ms each, seeded per slot; a
  cream flicker at `0.015 + 0.015·sin(23t)`. Reduced motion drops the weave, dust and flicker and
  holds one grain tile at half strength.
- **`reel.js` (new).** The six reels' titles, tempos (120, 144, 108 waltz, 96, 160, and reel VI
  building 120 → 168), bosses and palettes, plus `beatAt()`/`beatSquash()` — one deterministic beat
  clock that the backdrop, the scissors and (later) the director all share.
- **`backdrop.js` rewritten.** Four layers moving against the camera at 0.1 / 0.3 / 0.6 / 1.2, each
  static layer cached into an offscreen canvas that is 12% wider than the frame so the parallax
  never shows an edge. Per-reel art from the spec table: window and sleepy moon; cork hills and
  pinned postcards; curtains, rooftops and a thimble audience; a white-line city, gears and a
  protractor sun; drawer walls and a keyhole with dancing buttons; the lamp cone, projector and film
  strips. Mid props squash 4% on every beat. No outlines, no gradients, no `Math.random()`.
- **Board layer rebuilt.** The blank sheet and thick frame are gone: `drawBoard(..., 'full')` now
  paints only the play geometry onto a transparent layer over the reel. Solid tiles are themed
  blocks (mat slabs, cork with pins, planks, boards, matchboxes, film cans), one ink outline per
  group and a step darker than the sky so play reads instantly. `p` sheets are taped paper with a
  torn edge and rub holes punched with `destination-out`, so the reel shows through them. `^` snaps
  on the beat and now carries the 5-unit hazard outline.
- **`app.js`** applies the weave to the whole picture, draws the reel behind the cached board,
  paints the near layer in screen space and lays the print over everything before the HUD.
- **`canvas-factory.js` (new)** so `film.js` and `backdrop.js` can cache canvases in the browser and
  in headless proofs (`scripts/preview-reels.mjs` installs @napi-rs/canvas).
- Proof: `docs/milestone2/reels.png` (all six reels, four layers, print applied) and
  `docs/milestone2/board-level{1,6,11}.png` (real levels).
- Tests: `tests/film.test.mjs` and `tests/reel-backdrop.test.mjs`. `npm test` 279 pass / 0 fail.

## Milestone 3 — the stage engine (`director.js`)

Built in §10 order, one milestone at a time. This one is the actor engine, the §8.1 builder, reel I's
first five stages, and the single physics-digest regeneration the spec permits.

- **`director.js` (new)** — all nine §7 actors (`drop`, `fly`, `hand`, `spin`, `tiles`, `chase`,
  `zone`, `dark`, `boss`) on the level's own clock, with each actor's paused time kept separately so
  the same input always produces the same replay. The two co-op rules are here: ink jams (3 s, and a
  0.6 blob of ink is eaten with no refund; floor bridges never jam) and a rub within 1.5 destroys
  anything wet. `step` flies freeze for 8 s. Every attack warns for 1.5 s before its hit box exists,
  hit boxes are 0.05 smaller than the art, and a stage with a jam or wet actor carries an inkwell at
  x 3 (and x 26 when 48 wide) paying +2 ink and +1 dust once every 10 s.
- **`game.js`** — `step()` now runs the actors before the characters move, so belts and glue can
  compare against the pre-move positions; the win check is gated on `dir.doorsLocked`; the eraser's
  rub hands its points to `rubActors`.
- **`levels.js`** — `stage(id, name, w, beats, ink, dust, par)` copied exactly from §8.1, and stages
  1–5 built from their beat rows: 7/5, 11/5, 9/5, 8/8, and the 14/8 boss at par 150.
- **`tests/plans.mjs`** — `plan(beats, w)` copied exactly from §8.1. Stage 3 adds the ink umbrella
  (§8.2's own words: "an ink umbrella at about y 9.6") and stage 5 the jam-then-rub loop; the harness
  gained two honest plan steps, `until` (wait for a window) and `rubAt` (rub the spot the state says).
- **`actor-art.js` (new)** — Canvas 2D drawings for the actors, the inkwell and the darkness pass, in
  the print's palette with ink outlines. `app.js` draws them inside the camera transform, between the
  ink and the cast.
- **`scripts/preview-stage.mjs` (new)** — renders a stage with its actors at a chosen moment, for the
  review images in `docs/milestone3/`.
- Tests: `tests/director.test.mjs` (11 rules), `tests/levels.test.mjs` extended for stages with
  actors and for a blocked stage. `npm test` 286 pass / 0 fail; digest regenerated once, for stages
  1–5 only — levels 6–15 are byte-identical to before.
- **Stage 4, resolved by a rule, not a number.** A frozen actor is inert (decision 17), so §7's jam
  now reads the way stage 7 needs it to. *Staple Storm* is won by inking the stapler's spawn point
  and running while the staple is stuck: 18.2 s, 2.2 ink, no deaths. The digest moved once more, for
  `3:1` only. `BLOCKED` is empty.

## Milestone 4 — flow, transitions, camera, HUD, sound (§6)

- **`flow.js` (new)** — the stage start (2.5 s: card 1.2, iris 0.5, pull back 0.8, any press skips),
  the reel·scene title card, clear (high five + stars 1.5 s, then the exit), death (iris in/out inside
  1.5 s), the six exits (`IR`, `WALK`, `WIPE`, `SPLAT`, `FLIP`, `DROP`) with a drawing each, the
  25 ms build-in, and `playReelPlan()` for stages back to back with results only at a reel's end.
- **`camera.js` (new)** — §6.3 as rules: 24 columns, 1.5-tile dead zone, clamp, 20-tile separation,
  0.15-tile/180 ms shake, 1.15× push-in, letterbox, checkpoint after column 24.
- **`audio-manager.js`** — the eight §6.4 effects (`boing`, `slide_whistle`, `clock_tick`, `train`,
  `gasp`, `applause`, `splat`, `projector`), all synthesised. The app plays them on the stage start, a
  death, a clear and the stage's own exit.
- **`app.js`** — the stage start holds the simulation and can be skipped; the stage's exit code draws
  over the picture instead of a single page fold.
- **`styles.css`** — the timer is a round alarm clock in `.hudTime`; the meters are vessel-shaped.
- Proof: `docs/milestone4/flow.png` (card, iris, six exits) from `scripts/preview-flow.mjs`.
- Tests: `tests/flow-camera.test.mjs` (16). `npm test` 303 pass / 0 fail.
- **Open in §6:** the ink-bottle and crumb-jar dial art (needs a browser in the loop), the phone pads
  drawing actors and buzzing on a warning, camera wiring for the first 48-wide stage, and a decision on
  snapping hazards to the beat.

## Milestone 5 — Reel II: The Pinboard Express (stages 6–10)

- **`levels.js`** — `REEL_II`: 6 Notes Come Unstuck (FLIP), 7 Paper Plane Post (WIPE), 8 Pinboard
  Express, 48 wide (WALK), 9 Yarn Swing (DROP), 10 Conductor Tack (IR). The old drafts of 6–10 are
  deleted, so the 15-level list is now 1–10 from the reel tables and 11–15 still the Long Desk drafts
  standing in for reel III.
- **`director.js`** — `tiles` actors restore the base tile they covered; `hand` arms can be jammed
  with ink; boss phases carry their own actors (`plus`, once each) and their own drop spots (`xs`);
  `standableUnder()` makes a frozen `step` fly a surface; belts refuse to push a body into a wall.
- **`actor-art.js`** — `art: 'yarn'` draws a wound ball at the tip of the arm.
- **`game.js`** — a body that walks into a frozen step fly is lifted onto it.
- **`tests/plans.mjs`** — hand-tuned plans for 6–10, all won: 12.4 / 20.8 / 25.7 / 11.3 / 23.5 s.
  `tests/golden/physics-digest.json` regenerated for the five new stages.
- Proof: `docs/milestone5/screens/stage6..10.png`; notes in `docs/milestone5/README.md`.
- Tests: `npm test` 298 pass / 0 fail, `validate:levels` 15 levels 0 errors.
- **Open:** the 48-wide board is still drawn fit-all (the §6.3 pan needs a full-stage bitmap), `ride`
  is unused (stage 7 pins a plane instead of riding one), boss art is still shared, and reel III
  (11–15, including §8.2 *The Clock Falls*) is next.

## Milestone 6 — Reel III: Midnight Theatre (stages 11–15)

- **`levels.js`** — `REEL_III`: 11 Curtain Up (IR), 12 The Clock Falls (DROP, `showpiece: 'clock'`),
  13 Cuckoo Chorus (SPLAT, `tgHalf` = one waltz bar), 14 The Fold-Up, 48 wide (WALK), 15 Old Tock (IR).
  The last Long Desk drafts are gone: all fifteen stages now come from the reel tables.
- **`showpiece.js` (new)** — §8.2's clock: rattle, fall, two bounces (stun + shake), swell into the
  background, numerals landing one per tick, a face that crosses its eyes when the hand is jammed.
- **`director.js`** — actor `at` cues, a `spin` arm that can kill and be jammed, and a `pendulum` boss
  phase (the case is the body, the arm is the attack, `walk` for the last phase).
- **`reel.js`** — `barSeconds()`; **`game.js`** — per-level `tgHalf` and the showpiece's stun;
  **`app.js`** — the clock behind the board, `thud` → shake + `boing`.
- **`actor-art.js`** — Old Tock's clock body and pendulum, the sandbag, the wooden cuckoo.
- **`tests/harness.mjs`** — `drawAt(state)`.
- Plans 11–15 all win: 11.7 / 14.8 / 19.5 / 26.1 / 15.0 s. Digest regenerated.
- Proof: `docs/milestone6/screens/`; notes in `docs/milestone6/README.md`.
- Tests: `npm test` 301 pass / 0 fail (incl. `tests/showpiece.test.mjs`, 8).
- **Open:** the HUD clock falls from above the board rather than off the dashboard widget itself, the
  48-wide pan is still unwired (stages 8 and 14), boss art covers Old Tock only, and reel IV (16–20)
  is next.

## Milestone 7 — Reel IV: Blueprint Blues (stages 16–20)

- **`levels.js`** — `REEL_IV`: 16 The Blot Draws Back (FLIP), 17 Compass Carousel (WIPE), 18 T-Square
  Chop (SPLAT), 19 Measure Twice, 48 wide (DROP), 20 The Compass King (§9, IR).
- **`director.js`** — the `blot` actor (walls drawn when the *pencil* crosses them, permanent once
  rubbed), the `legs` boss phase (arms turning round the boss's own pivot, optional six-second rings
  that clear when he dies), and one shared `setCells`/`captureCells` path for tiles, blots and rings.
- **`actor-art.js`** — the Blot's hand, the Compass King's case and dial, the T-square blade, the
  compass needle, the rolling pencil.
- **`tests/reel-iv.test.mjs`** — eleven mechanism tests, including proof that no reel-IV stage can be
  won by the eraser alone.
- Plans 16–20 all win: 10.8 / 13.9 / 14.9 / 32.1 / 14.8 s. Digest regenerated (60).
- Proof: `docs/milestone7/screens/`; notes and deviations in `docs/milestone7/README.md`.
- Tests: `npm test` 332 pass / 0 fail; `validate:levels` 20 levels, 0 errors.
- **Open:** the ruler-mark camera zoom (19) is not wired and the 48-wide camera is still fit-all
  (stages 8, 14, 19); background scenery (gears, spotlights) is still flat art; reel V (21–25) is next.

## Milestone 8 — Reel V: Junk Drawer Jamboree (stages 21–25)

- **`levels.js`** — `REEL_V`: 21 Marble Run (IR), 22 Battery Belt (WALK), 23 Button Bounce (WIPE),
  24 Sticky Situation (SPLAT), 25 Snapback Big Band (§9, IR).
- **`director.js`** — a belt that flips and warns (`flip: { period, v }`, `applyZones` reads it), and a
  `stomp` event once per landing for drops with `art: 'button'`.
- **`game.js`** — forwards the director's `stomp` and `jam` into the state's events.
- **`app.js`** — `case 'stomp'` (shake + button click) and `case 'jam'` (pop).
- **`actor-art.js`** — marble, musical note, giant button, tape dispenser, belt warning glow, and the
  Snapback's matchbox body, drum, mallet and knot.
- **`tests/reel-v.test.mjs`** — eight tests: the belt flips and warns, a stomp lands once per button,
  a jammed marble is standable, the band's phases, and no reel-V stage is winnable by one half of a plan.
- Plans 21–25 all win: 24.6 / 13.9 / 9.6 / 14.5 / 20.0 s. Digest regenerated (75).
- Proof: `docs/milestone8/screens/`; deviations in `docs/milestone8/README.md`.
- Tests: `npm test` 360 pass / 0 fail; `validate:levels` 25 levels, 0 errors.
- **Open:** marbles fly at 5.5 rather than 3.5 tiles/s and their lane stops short of the paper door (a
  stopped fly resumes from where it would have been — see DECISIONS #40); phase `every` must exceed
  `WARN` and the validator does not check it; reel VI (26–30) is next.

## Milestone 9 — Reel VI: The Last Frame (stages 26–30)

- **`levels.js`** — `REEL_VI`: 26 Lights Out (dark 2.5 + the Blot's drops), 27 Rewind! (staples from the
  left), 28 The Ink Flood, 48 wide (a slow chase), 29 Cutting Room Floor, 48 wide (a belt running
  against the pair + three splicer blades), 30 The Blot (the finale: hop → the clock's hand and wet
  droplets → lights out and the flood).
- **`actor-art.js`** — the Blot's teardrop, his flood crest, the film-strip floor running backwards,
  and the Blot himself with a grin and a wet shine for a weak spot.
- **`tests/reel-vi.test.mjs`** — eight tests: the dark keeps both lights, wet rubs take the emitter,
  Rewind! really is reversed, and the finale cannot be beaten by ink alone or by the eraser alone.
- Plans 26–30 all win: 13.1 / 12.9 / 25.0 / 27.4 / 16.3 s. Digest regenerated (90).
- **All thirty Midnight Reel stages are now built and provably winnable.**
- Proof: `docs/milestone9/screens/`; deviations in `docs/milestone9/README.md`.
- Tests: `npm test` 388 pass / 0 fail; `validate:levels` 30 levels, 0 errors.
- **Next:** the ending itself (blank frame, drawn door, iris, "The End" → "Beginning") and the build
  order's last milestone (customization and lost frames). Open: the 48-wide camera is still fit-all
  (stages 8, 14, 19, 28, 29), the ruler-mark zoom on 19, and `ride` is unused.

## Milestone 10 — Everything You Wear, and Everything You Find

- **`ending.js`** (new) — the §8 ending as a seven-beat pure timeline (blank, door, rub, walk, iris,
  THE END, Beginning) plus the painter; the finale waits for it and the card says *Beginning*.
- **`protocol.js` / `unlocks.js`** — seven §5 slots on both leads (gloves, shoes, five hats joined to
  the topper list, eyes, trail, ghost, dance), priced in **lost frames** beside the star-priced old
  slots: `priceOf`, `currencyOf`, `FRAME_PRICES`, `FRAME_STEPS`, two-purse `isUnlocked`/`unlockedParts`.
- **`characters.js`** — glove and shoe styles, five hats, four eye styles, `drawTrail`,
  `drawGhostSprite`, `dancePose`; the death ghost and the walking trail are drawn in the stage.
- **`levels.js` / `save-manager.js` / `game.js`** — one lost frame per stage in the corner past the
  last door, `collectFrame`, `recordFrame`/`hasFrame`/`framesFound`, shown on the clear screen.
- **`app.js` / `index.html` / `styles.css`** — eleven customiser tabs, silhouette cards, the tap-hop,
  Surprise me, the purse line, the spinning stage, the frame line on the clear screen.
- **`tests/ending.test.mjs`** (8) and **`tests/customise.test.mjs`** (14): the beat order, the prices
  against §5's table, the old-save migration, every part drawing on every body, and — through the
  real physics — that no winning run grabs a frame while 27 detours do.
- Proof: `docs/milestone10/screens/` (five ending frames, both slot sheets, the pair in the full
  wardrobe, stage 1's lost frame); notes in `docs/milestone10/README.md`.
- Tests: `npm test` 410 pass / 0 fail; `validate:levels` 30 levels, 0 errors, 0 warnings;
  `check-hud` PASS; `audit-animation` 33/33; digest **unchanged at 90** — no physics change.
- **Open:** the 48-wide camera is still fit-all (8, 14, 19, 28, 29), the ruler-mark zoom on 19, `ride`
  unused, the three frame detours the harness cannot time (13, 15, 27), and eleven customiser tabs are
  a long scroll on a small phone.

