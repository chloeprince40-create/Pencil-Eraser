# Audit: inventory, fixes and open items

Last updated for stage 9 (original theme "DRAFTS", model-based customisation, stationery effects).
Earlier stages are kept below for reference, newest first.

## Stage 9: theme, customisation, sound

The game is now set inside a manuscript that keeps being rewritten (`docs/THEME.md`). Everything the
player sees is a mark on that page; everything they hear is a friction sound of paper, graphite,
rubber, wood or wire.

### Done (branch `arena/8675b6d9-pencil-eraser`, PR #22)
- **The page carries the chapter.** Ruled sheet, red margin, folded corner on a blotter; the draft
  number is in the HUD. `paintPageState` adds the state of the chapter to the sheet: I is clean,
  II grows margin notes and numbered insertions, III adds struck passages, IV rings phrases and
  adds the editor's hand, V pastes slips over the old text, VI washes the page out. Deterministic
  per level, so a board always looks the same.
- **Walls and ink read as one mass.** `paintWall` and `paintInkTile` share `inkEdge`: one
  continuous fill per mass, an outline only where the mass meets the page, wobbling by a pixel or
  two, plus drips and grain. There is no per-tile gradient restart and no gloss, so a wall is no
  longer a grid of blocks. Level ink tiles wear a wet pool instead of the white sheen the pencil's
  own strokes use.
- **Every symbol is an editorial mark**: drawn doorway + caret (pencil door), rubbed hole with a
  pale bloom (eraser door), struck-through line (hazard), ink stamp pad with the owner's initial
  (plate), paper clip (gate), fold in the page (one-way ledge), notebook spring (bounce), cross
  reference (portal), binder clip (timed gate), pasted slip (falling tile).
- **Characters are objects with models, not dress-up.** `MODELS` in `protocol.js` holds seven
  pencils (HB, mechanical, carpenter, charcoal, coloured, red-and-blue checking, gilded) and six
  erasers (pink school, kneaded, vinyl, chalk, ink eraser, art black). Choosing a model applies the
  whole preset; the layers a model owns are its silhouette, material, stamp and particles.
  `MODEL_FX` in `characters.js` draws what the layers cannot: a clicker on the mechanical pencil, a
  sheen on the gilded barrel, dust on charcoal, a wider body for the carpenter, a matte grit for
  the kneaded eraser and crumbs under the chalk one. The eraser sleeve now wraps the base of the
  rubber instead of printing across the face, and its stamp sits on the sleeve.
- **Effects are stationery, not bleeps.** `audio-manager.js` gained five physical voices
  (`thock`, `scratch`, `rubNoise`, `snap`, `pageTurn`) and every effect was rebuilt from them:
  graphite is grains of filtered noise, the eraser is a low rub, a plate is a stamp thump, a gate
  is a clip biting, a page turn is a swish with a landing, and only the music box (`chime`) and the
  closing revision (`clear`) are pitched. The sound panel now auditions each effect on its own, so
  "I do not like the sound" can name the sound.

### Not verified
- **Nobody has heard the new effects or the music.** They are built from the AudioContext graph and
  checked by tests only; a person must listen on the TV (Sound → the effect buttons).
- **Chapters III–VI are drawn but not played.** Levels 11–12 exist and show chapter III; IV–VI have
  no levels yet, so their page state is only checked through the preview script.

## Stage 8: playtest feedback (nine points, released build)

### Round 2 playtest feedback (seven points): status
- **2. Creepy characters.** Done in part: the eyes are plain dot eyes with sparkles (no white ring, no heavy lid). Checked in a screenshot at normal size only; a zoomed review is still needed.
- **3. Animation while drawing and rubbing.** Done, not browser-verified: the phone reports the pad as held (`draw` for the Pencil, `rub` for the Eraser). The TV bobs the Pencil while it writes and scrubs the Eraser side to side. These flags are visual only; the physics reads left, right and the strokes.
- **Round 3 (same feedback).** While a tip card is up, the level holds still: the simulation and the clock stop, but no pause card is shown and phones get no pause message (`tipHoldsLevel` in `app.js`; checked in the browser: the clock stays at 0.0 s for the 4.2 s card, and the overlay never becomes `pause`). Everything on the board is now stationery: walls are kraft cardboard boxes with tape, portals are envelopes, the exit is a manila folder, pressure plates are ink stamp pads, scissors have wider blades and finger loops. Tip texts for the envelope and the ink pad were updated (EN and FR). Physics is unchanged (`physics.js` not touched).
- **6. Tutorial cards for new elements.** Done: the first time a level uses an element (or a button), a card shows on the TV for about 4 seconds, in English and French. Seen kinds are kept in `pe_tips_seen` on this device. Checked in the browser (card shown on level 2 for scissors). Tests in `tests/decor.test.mjs`.
- **7. Stationery elements.** Done for every element: scissors (spikes), rubber band (bounce pads), ruler (one-way ledges), binder clip (timed gates), paper clip (gates), sticky note (falling tiles), masking tape (ledges), envelopes (portals), a manila folder (exit door) and ink-stamp pads (plates). Checked in the browser on levels 13, 17, 23, 25 and 29 (portals, plates) with no page errors. The scissors have wider blades and finger loops.
- **1. Music.** Melodies rewritten for the menu and the six worlds (commit `b31fc0f`). Each is a 32-step, singable phrase with rests, and keeps its track's tempo, key, timbre and chords. A test checks the shape. **Not listened to:** the melodies were checked by data only, so a person must listen to them before they are called done.
- **4. Stuck between ink and blocks.** Fixed (commit `41ae420`). A body with ink 0.49–0.84 tile to its side was stuck, moving about 0.05 tile. `wedgesBody` in `game.js` now refuses a stroke point that would leave less than 0.35 tile of room. **This is a physics change:** some strokes that used to be accepted are now refused, and the digest was regenerated (45 of 90 entries). Test: `tests/wedge.test.mjs`.
- **5. Looks on the main menu.** Done (commit `7f9fd80`). After joining, each phone shows a customize page with a full-body preview, colour swatches, accessory chips and a Ready button. The in-level look dialog is removed. The TV room screen shows both characters in their chosen looks and their Ready state, and the level starts only when both players are ready. New in this round: a red pencil, a mint eraser and a crown accessory. Checked in the browser (two phones and a TV): the level waits for one Ready, then counts down after both.


- **Follow-ups (after PR #15).** Level 3 plate: a switch may now name several plate tiles (`plates`); standing on any of them opens the gate. Level 3 uses two tiles, (10,8) and (11,8), and the physics digest changed only for level 3 (entries 3:1–3:3). Desk props: the board fits 76% of the canvas height (was 90%), and props are 0.5 tile with a 0.3 tile offset (was 0.26 and 0.2), measured on the TV canvas (1248×596 at 1280×720). Ink budgets on levels 4, 14, 16, 18, 20, 29, 30 were not changed: the intended solutions need 0.2–2.6 tile of ink against budgets of 3–5, so ink does not explain the first-attempt failures. Cause still open. Music: a person must listen to the new melodies. Gamepad: not tested here.

### Done
- **Ink no longer traps characters (point 3).** Strokes are refused when they cross a character's body zone, and the test checks every segment, not only the points. Regression test in `tests/collision.test.mjs` (test 20). The `physics-digest.json` golden file changed for 87 of 90 entries: seeded random input drew strokes that cross the bodies, and those are now refused. Movement itself did not change.
- **Closed smile (point 4).** Both characters use a closed curve; the open mouth is gone.
- **Ground shadow follows position (point 7).** The shadow under each character is drawn on the floor below it and fades as the gap grows; it is hidden while airborne. The dark band `drawShadowBand` is terrain shading under ledges and does not follow characters.
- **Eraser has a dust budget (point 1, groundwork).** `dustBudget(level)` (default 4) meters the eraser. Levels 1–15 now need the rub to win (checked with `tests/harness.mjs` without rub steps).
- **Ink budget (point 2, part).** The default ink dropped from 5 to 4. Levels 1–15 set their own ink.
- **Levels 1–15 redone (points 5 and 6), 16×9 grids.** Level 12 needed a plan change after the browser run (both characters stop short of the second gate; a timed gate crushes a body that overlaps it). Each level has a written plan in `tests/plans.mjs`. Every plan is checked by the solvability and start-delay tests (0.3, 1.1, 2.7 and 3.9 s), and the eraser's rub is required on each level. Level 3 is a new plate-and-gate design (the eraser holds the plate), so the stage 7 note on level 3 no longer applies.
- **Customisation (point 8).** The phone's Look dialog sets body colour and accessory. The TV's HUD portraits and the phone's role icon and pad use the chosen body colours. The phone sends its look again when the TV reconnects (`tv_ready`), so a reloaded TV gets the looks back.

- **Skin messages have their own rate class.** `rateClassFor('skin')` returns `skin` (1 per second, burst 5), so look changes no longer share the control budget.
- **One stroke is at most 2.5 tiles of line (point 2).** `MAX_STROKE_INK` in `game.js` cuts a stroke at 2.5 tiles of line, so a straight line of normal length (for example a four-tile bridge) needs two strokes with the Pencil moved between them. Levels 3–5 plans were split to match. Test: `tests/mechanics.test.mjs`.
- **Levels 16–30 redone (points 5, 6).** 16×9 grids, par 60, and each level needs the Eraser to win. Level 30 (the boss) is built from two columns, a portal, an ink bridge over a spike pit, and a last paper wall at the door. Each redone level is in `tests/plans.mjs` and checked by the solvability tests.

### Not done
- **Ink budgets on levels 16–30.** Each level sets its own budget (3–5 tiles). They have not been tuned in a browser.
- **Looks in storage.** Looks are kept in localStorage (`pe_look_pencil`, `pe_look_eraser`), not in `save-manager.js`. Accessories are not drawn on the HUD portraits.
- **Looks stay in localStorage (decision).** Looks are a device preference (`pe_look_pencil`, `pe_look_eraser`), not level progress, so they are not in `save-manager.js` and need no save migration.
- **Ground shadow under overhangs (`drawShadowBand`).** Left as terrain shading. The character shadow already follows position (`groundGap`).

- **A stroke that starts below the floor counts once it enters the level.** `applyStrokeToState` (game.js) skips leading points outside the level instead of stopping at the first one; once a stroke has started, leaving the level still ends it. Tests in `tests/mechanics.test.mjs`. The change alters the physics digest for 16 entries (seeded plays of levels 4, 9, 10, 15, 16, 20, 21, 22, 23, 24, 25, 28, 29); all 30 plans still win in the test suite. The digest was regenerated. Browser: a rub that starts below the floor spends dust (4 → 3.19), and the rub and reload checks still pass.

- **Desk props (point 9, decoration).** The repo has only the label "effects and decoration", not the wording of point 9. I took it as the earlier standard "levels must be more decorated": each level gets two stationery props (clip, pencil stub, sticky note, coffee ring, rubber band, tape) on the desk at two sheet corners, chosen by the level id. Drawn once into the cached board, behind the tiles. Their positions are kept outside the grid (`decor.js`, `tests/decor.test.mjs` for all 30 levels at four screen sizes). Physics and the digest are unchanged. Limit: the board fills about 92% of the width, so the desk margin is 36–50 px at 1280×720 and the props are small. Bigger props need a smaller board fit, a layout decision that was not made. No new effects were added.

### Browser (stage 8 final, `tests/plans.mjs` at `f1082d4`, two phones, copy on port 8806)
- Levels 1–11 (seeded from nothing): all won. Attempts: L4 needed 2 (first attempt failed at 18.8 s). Pause on phone 0, resume on phone 1: passed. No page errors.
- Levels 12–30 (levels 1–11 seeded as cleared): all won within 4 attempts, no page errors. First-attempt failures: L14 (117.5 s), L16 (51.5 s and 10.2 s), L18 (7.5 s), L29 (98.9 s), L30 (106.2 s), and L20 (34.3 s, old timed-gate layout, then the new layout). Causes not found. Later attempts won.
- Level 20 had a timed-gate layout that failed all four attempts in the browser (sim passed). It was replaced by a four-tile spike pit crossed in two ink strokes. The browser then won on attempt 2 with the default tolerance, and levels 21–30 ran with `TOL=0.45`, the setting of the final stage 8 run.
- Looks, two phones and a TV (`/tmp/browser/look_check.mjs`, not in the repo): Pencil picks Graphite with Bow; the TV shows it; the TV is reloaded and shows it again (the room code survives). No page errors.
- Rub and phone reload (`/tmp/browser/rub_reload_check.mjs`, not in the repo): the Eraser's rub spends dust on the TV (4 to 1.66). The Eraser's phone is reloaded and rejoins as the eraser on the same slot; the TV sees two phones; no pause overlay is left; a second rub spends dust again. No page errors.
- Level 3 plate: not widened. Level 3 won on the first browser attempt (87.6 s), so there is no evidence it needs it.
- Partner look: the TV now broadcasts a `looks` message (both characters' looks) after a change and when a phone joins. The Eraser's pad draws the Pencil in the look the TV shows. Before this, the pad drew the partner in the default look. Fixed and checked in the browser.

### Browser (earlier, levels 1–15 on `cffbe55`)
- Two-phone playthrough of levels 1–15 on a copy of the tree (`/tmp/pe-v13`, not committed), with plans from `tests/plans.mjs` and the browser script `playthrough_v13.mjs` (kept outside the repo). Final run: levels 1–15 all won on attempt 1 (L1 63 s, L2 78 s, L3 89 s, L4 64 s, L5 101 s, L6–10 31–38 s, L11 33 s, L12 42 s, L13 78 s, L14 33 s, L15 33 s). Pause from one phone and resume from the other passed.
- Look: a graphite look set on phone 0 reaches the TV on join; after a TV reload (same room code) the TV has the look again, from the phone's resend on `tv_ready`. Found and fixed while checking: the TV HUD portraits were drawn once at start and did not update when the look changed.
- Test-rig fixes (not game changes): the browser script had no `draw` step, so level 3 failed in the browser until it was added. Pad tolerance is now `TOL` (0.45 in the final run, 0.1 by default) because a 0.1 tolerance made the pad oscillate near a target. Level 12 needed a new harness step, `waitNextGate`, so that a pocket between two timed gates waits for the next open window.

## Stage 7: levels 16–30, worlds 4–6 and the final-tree browser run (brief items 12, 15)

### Done

- `levels.js` has 30 levels. Levels 16–30 are new. Par: 16–25 at 30, 26–29 at 40, 30 at 45.
- Level 30, "The Final Erasure", is the puzzle boss. (Superseded in stage 8: the level was redone at 16×9 with columns, a portal, an ink bridge and a last wall. It still uses only existing mechanics.)
- `worlds.js`: worlds 4–6 (The Red Pen, Rewrite, Final Proof) are `available`. **They use existing mechanics only.** The brief's new elements for those worlds are not built (see "Still not started").
- Validator rule (`level-validator.js`): a door above its own start row is an error. Level 18 had its door one row up. The player was reset at once (`fellTooFar`), so the level could not be solved. The door moved to the start row, and the validator now rejects this layout.
- Changes made after the first browser runs, each traced to a cause:
  - Levels 16, 24, 26, 30 (pit edge): the first ink stroke ended at the pit edge (x 5.0), and a small pencil drift dropped the pencil. Each plan now uses two strokes, ending at 5.5 and 7.
  - Level 17 (plate): the eraser overshot its target (9.20 against 8.65), so the plate at x 8–9 released early. The plate moved to [10,4].
  - Level 20 (timed gate): the walk crossed the gate in one long step and failed. The plan now waits beside the gate.
  - Level 23 (two timed gates): gates three tiles apart with no waiting pocket killed the pencil. A pocket was added.
  - Level 25 (plate): the plate moved to [10,4] and a wall was extended to x 11.
  - Level 29 (rub): the eraser's rub (radius 1.5 at x 7.5) erased the ink bridge under it. The bridge now ends at x ≤ 6.0.
  - Level 24 and 29: the eraser's door moved to [7,4]. Timed-gate plans for 20, 23, 24, 28 and 29 wait beside each gate.
  - Level 21 (rebuilt, not retuned): the portal moved to the right and the eraser's door moved to x 5, so the eraser stops before the portal and only the pencil uses it. The old plan had failed 3 of 3 in one run and won once in another, and the cause was never found, so the layout was changed rather than the timing.

### Tested

- `npm test`: 197 of 197. The physics digest has 90 entries. Entries changed in this stage: levels 17 and 25 (earlier edits) and level 21 (rebuilt). Level 21 was re-baselined in `tests/golden/physics-digest.json`. Levels 1–15 and 16–30 are otherwise unchanged in the digest.
- `npm run validate:levels`: 30 levels, 0 errors, 0 warnings.
- `tests/levels.test.mjs`: every plan 1–30 is solved in the simulator at its recorded timings (90 of 90).
- `tests/level-validator.test.mjs`: 20 tests, including the door-above-start rule.
- `tests/worlds.test.mjs`: the world table covers levels 1–30, all `available`.
- `PE_BASE=<url> npm run test:live` on the final tree: 210 of 210. This includes the WebSocket integration tests, which were last run in stage 4.
- Browser checks on the final tree (preview on `wrangler dev`, port 8804):
  - Pause, two phones: phone 0 pauses, phone 1 resumes (`review_checks_v5`, 7 of 7). Phone 0 resumes its own pause.
  - A replaced phone tab does not reconnect, and the newer tab holds the connection.
  - TV reload keeps the room code, and the phone stays connected.
  - Rub: the wall is gone on both pads after a rub (level 1).
  - Phone reload mid-level: phone 1 rejoins and keeps its slot.

### Browser: full two-phone run of levels 1–30 in one pass (final tree)

Run with no seeded progress, a 70 s walk limit per step, and up to 4 attempts per level. The TV was 426 × 240.

- **All 30 levels were won within 4 attempts.** 24 of 30 were won on attempt 1.
- No page errors.
- Pause, rub and reload checks passed in this run.

| Level | First attempt | Result |
|---|---|---|
| 3 | failed (235.6 s) | attempt 2 failed (233.0 s), attempt 3 won (27.3 s) |
| 4 | failed (128.9 s) | attempt 2 won (79.0 s) |
| 5 | failed (159.9 s) | attempt 2 won (36.2 s) |
| 14 | failed (98.3 s) | attempt 2 won (103.9 s) |
| 25 | failed (213.2 s) | attempts 2 and 3 failed (213.1 s, 146.9 s), attempt 4 won (10.9 s) |
| 30 (boss) | failed (264.8 s) | attempt 2 failed (266.5 s), attempt 3 won (198.0 s) |

Other levels were won on attempt 1. Winning times ranged from 7.8 s (level 27) to 346 s (level 18).

Standalone runs after the full pass:

- Level 21, new layout: 3 of 3 on attempt 1 (39.3 s, 32.8 s, 30.8 s).
- Level 25 alone: attempt 1 won (25.9 s). In the full pass it failed three times first.
- Level 3 alone: attempt 1 won (96.1 s). Two further runs with per-step logs: one won (103.3 s), one failed (234.0 s).

### Not resolved

- **Level 3 (stage 7 note, superseded in stage 8).** Level 3 has been redesigned, so this note describes the old layout only. Old text follows: suspected cause, not confirmed. The pencil holds a one-tile plate at x 2–3 to open a gate at x 6, and the eraser walks past it. In the failing run, the pencil's first walk stopped at x 2.35, which is outside the 0.1 tolerance, so the step ran to its 70 s timeout. The pencil then drifted to x 3.10 during the eraser's walk. That is off the plate, so the gate closed and the eraser stopped at x 5.70. The most likely reason for the drift is that input release lags behind the TV's 500 ms input timeout when the sandbox is loaded. Chromium was using about 170% of 2 CPUs with three pages open during the full run. The level has not been changed. A two-tile plate would give the pencil room to drift, but that changes a level that was already accepted, so it is left for a decision.
- **Level 25 and level 30.** Both failed on early attempts in the full pass and won later. The cause was not found. Level 25 won alone on the first attempt, so the failures look timing-related. Level 30 is the boss, so this matters more: it needed 3 attempts in the single pass.
- **Levels 4 and 8.** Browser failures from stage 4 and stage 6 are still unexplained. Level 4 failed on its first attempt in this run as well.
- **Sandbox load.** The browser test rig is slow (the same level took 27–49 s in earlier runs and 96–103 s here), so timing-sensitive levels fail more often here than they would on a faster machine. This is not yet proven to be the only cause.

## Level locks (decided and built)

- Rule: level 1 is always open. Each other level opens when the level before it is cleared. A cleared level stays open, so no one loses a level they already beat.
- Derived from saved clears (`save-manager.js` `isUnlocked`), so nothing extra is stored.
- Enforced in `startLevel` on the TV, so both the level-select card and a phone `select` go through the same check. Locked cards are disabled and show "Locked".
- The phone `select` message is now 1-based (the same numbering as the TV's level messages), and the protocol rejects 0. Before this, it was 0-based and accepted 0.
- Tests: 59 unit tests (5 new lock tests, one new protocol case).
- Browser (fresh profile, and migrated v1 progress with levels 1 and 5 cleared): only level 1 is open on a fresh device, and levels 1, 2, 5 and 6 are open after migration. A click on a locked card starts nothing. A phone `select` for a locked level is ignored; for an open level it starts.
- The pause/resume checks passed 7/7 in two of three runs. One run failed on "phone 1 resumes what phone 0 paused" and passed on the rerun. The check waits a fixed 600 ms, so it looks timing-sensitive. The pause code is unchanged here, but I have not profiled it.

## Stage 5: audio and gamepad (brief item 13 and the gamepad part of the brief)

### Done

- `audio.js` is now `audio-manager.js`, as the brief names it. No other file referred to the old name.
- Music: a menu track and six world tracks (`menu`, `world1`..`world6`). Each has its own key, tempo, timbre, percussion and melody, and all run through one loop engine and one mix, so they share a game feel. Worlds 4–6 are defined, but no level uses them yet. The TV plays the menu track on the room and level-select screens, and the track of the world the level belongs to during play. Track changes crossfade.
- Volume: three buses (music, effects, interface), saved in `pe_vol`. The TV has a Sound panel, opened from the room screen and from the pause screen.
- Effects: the existing effects, plus `paper`, `sharpen`, `graphite`, `crayon`, `stretch`, `tear`, `collect`, `react`, `button`, `victory`, `defeat`, `ui_move` and `ui_select`. The new effects are synthesised, not copied from any game. Only `death`, `clear`, `plate`, `gate` and similar are wired to gameplay events today. The rest wait for the elements that will trigger them (sharpener, crayon, paper and so on), which are not built.
- Gamepad: `gamepad.js` reads standard-layout pads on the TV. Pad 0 drives the Pencil, pad 1 the Eraser, and Start pauses on press. Drawing and rubbing need a pointer path, so they stay on the phones.

### Tested

- `tests/audio.test.mjs`: track shapes, distinct world identities, effect names, volume clamping, and no-op calls without an AudioContext.
- `tests/gamepad.test.mjs`: dead zone, D-pad, malformed pads, standard-layout filter, Start edge, merge with phone input.

### Not done or not checked

- No listening test has been done on the audio mix. Loudness and clipping have not been measured. The Sound panel has a browser check (open, change, save, reload, back).
- Gamepad input has not been checked in a browser with a real controller.
- Gamepad cannot draw or rub, and it cannot start a game on its own (the game still needs two phones).

## Stage 6: fixed-step simulation clock

- `sim-clock.js` turns real frame time into whole 1/60 s steps. A slow frame runs several steps, so the game runs at real speed on a slow TV. Real time per frame is capped at 0.25 s (15 steps), and the rest is dropped so a backgrounded tab does not replay minutes. Leftover time is cleared on pause, on level select and on level start.
- At 60 fps this is one step per frame, as before, so the golden physics digests are unchanged. Other frame rates now give the same game, which they did not before.
- Browser: level 9 (seeded with 1–8 cleared, default 25 s walk limit) won in 41.6 s. It failed the same limit before this change.
- Tests: `tests/sim-clock.test.mjs` (6 tests): drift-free at 60 fps, real speed at 144 fps, real speed at 20 fps and 5 fps, the frame cap and backlog drop, bad frame times, reset.

## Browser playthrough on the final tree (two phones, levels 1–15)

Run on `/tmp/pe-v9` (a copy of the working tree at `7490fa2`, on `wrangler dev` port 8802), with the TV at 426 x 240 and a 70 s limit per walk. All 15 levels won in one run (level 14 on its second attempt). Pause (phone 0 pauses, phone 1 resumes), rub (wall gone on both pads) and reload (phone 1 rejoins mid-level) all passed. No page errors.

| Levels | Result |
|---|---|
| 1–13, 15 | won on the first attempt |
| 14 | failed the first attempt, won the second |

Before this run, several levels failed in the browser and were traced to this sandbox, not to the levels:

- Level 4 and level 8 lost held directions when the phone page's 80 ms input timer slowed to about 1 Hz under CPU load (2 CPUs). The TV then drops a held input after 500 ms, which is intended. Level 8 failed four times in one full sequence on an earlier build, then passed three solo runs and the full sequence on the final tree. That earlier cause is not fully explained.
- Level 9 and the later levels failed because the TV ran far slower than real time, so a walk outlasted the harness's 25 s limit. With the 70 s limit they win.
- Levels 9–15 were checked separately (seeded with levels 1–8 cleared): all won on the first attempt on the final tree.

**Fixed by the fixed-step clock (see Stage 6):** the TV simulation used to advance by the real frame time, capped at 0.05 s per frame, so a slow TV ran in slow motion. Level 9 failed the default 25 s walk limit for that reason.

## Stage 4: performance, listeners and reconnects (brief item 14)

### Audited (read in code, then checked)

- Listeners: the pad, arrow, heartbeat and input listeners are attached once per page (`initPhone` and `initTv`), so no leak on repeated play. The window `mousemove` and `mouseup` listeners in `setupPad` are also added once.
- Loops: one `tvLoop` and one `padLoop`, each started once with `requestAnimationFrame`. The phone input timer is one 80 ms `setInterval` and the heartbeat is one 10 s `setInterval` per page.
- HUD traffic is already throttled to 10 per second on the TV (`broadcastHud`, 100 ms).

### Fixed

- Reconnect had no backoff: a dropped socket retried every 1.2 s forever. Now `reconnectDelayMs` in `protocol.js` gives 1.2 s, doubling per failed attempt, capped at 10 s, with up to 250 ms of jitter. The attempt counter resets on `welcome`, and a pending retry timer is cleared before a new one is set. A `replaced` close still does not reconnect.
- Particle arrays had no upper bound. `fx.js` now caps world particles at 360 and confetti at 160, dropping the oldest first. `FX.counts()` is a read-only accessor for the tests.

### Checked in a browser

- Server drop: the page goes silent, the Durable Object closes it (1001 `timeout` after 30 s), and the phone reconnects on its own, keeping its slot. Run on a copy of this branch at 8801: passed.
- Live WebSocket suite on the same copy: 145 of 145.

### Not verified or not done in stage 4

- Memory growth over a long session, and the TV frame time under frequent phone input, were not measured in a browser. The earlier measurement (under 0.1 ms per `step`, worst frame about 8.6 ms) is from node, not a browser.
- The headless sandbox has 2 CPUs. Under that load a phone page's 80 ms input timer can drop to about 1 Hz. The TV then releases a held direction after its 500 ms stale-input rule, which is the intended safety behaviour. Level 4 failed several browser runs for this reason. One run with a smaller TV viewport (426 x 240) won; that is not yet enough runs to call it stable. The simulator wins level 4 at every start delay. This is a test-environment limit, not a level or physics bug, but it means two-phone browser results on this box are noisy.

## Stage 3: physics, collision, level validation and tests (brief items 11, 12, 15)

Every bug below was first reproduced with a small probe, then fixed, then covered by a test that fails on the old code (`tests/collision.test.mjs`, `tests/mechanics.test.mjs`).

### Fixed

| # | Area | Problem | Evidence before the fix | Fix |
|---|------|---------|-------------------------|-----|
| S3-1 | Physics | A fast fall could pass through a floor. The whole frame moved in one step, so the test only saw the landing spot. | `dt = 0.1`: the pencil went from feet y 11.9 to 14.1 through a one-tile floor, and reset instead of landing. | `movePlayer` splits the frame into substeps of at most 0.2 tiles (`MAX_SUBSTEP`). |
| S3-2 | Physics | Drawn ink did not block walking. The pencil walked through a vertical ink wall. | Pencil reached x 8.5 through a wall at x 4. | `inkBlocksSide` blocks any ink higher than `STEP_UP` (0.35 tiles) above the feet, which is the same window the surface snap uses. Ramps still walk. |
| S3-3 | Ink and dust | Rubbing was free to start. The first point of each rub cost nothing, so 40 single-dot rubs cost 0 dust. | `applyStroke` run: dust 4 before, 4 after. | Every rub pays `ERASER_DAB_COST` (0.25) before its length. |
| S3-4 | Input | Invalid coordinates were turned into 0 on the TV: `Number(x) \|\| 0`. A stroke with `x: "abc"` was drawn at x = 0. | `app.js` `applyStrokeToState`, before this change | The stroke rules now live in `game.js` (`applyStrokeToState`). Any non-finite or non-numeric point rejects the whole stroke (`bad_coord`). `app.js` and the tests call the same function. |
| S3-5 | Input | A pencil stroke could be drawn outside the level if it was within reach. | Points at x = -0.7 were stored. | The stroke stops at the first point outside the level box. |
| S3-6 | Ink | A single point was stored as a line and cost nothing. | `inkStrokes` gained one-point entries. | A line needs at least two points. |
| S3-7 | Level 14 | The only winning route needed a start within about 0.2 s of the gate's opening, so it was luck. Before the fix it won only with start delays of 0, 0.25 and 3.5 s, out of ten delays from 0 to 4.5 s. | `robust` sweep (`tests/levels.test.mjs` now checks delays 0.3–3.9 s). | Gate moved from x 5 to x 3, so both players cross it while it is open. The plan waits for the second gate with `waitGate`. Level 14 wins at every tested delay. |
| S3-8 | Validation | A start or door inside a wall, spike, one-way ledge or portal was only a warning. Both players could start in one cell. A door walled off by permanent walls was not detected. | Validator warnings before this change. | Now errors. Doors may sit behind paper or in a portal exit. Reachability is a flood fill through non-wall cells, with portal pairs linked. |
| S3-9 | Validation | Checkpoints were not validated (the field did not exist). | n/a | Optional `checkpoints` are validated as feet lines when present. |
| S3-10 | Validation | Levels were not validated before they loaded. | `app.js` `startLevel` | `startLevel` validates each level once, and refuses to start one that fails. |

### Verified without a bug

- Walls stop walking at both 60 fps and 10 fps frame steps.
- Landing on floors, and erasing the paper under a player drops them to the next surface.
- Spikes kill. Ink within 0.6 tiles of the player protects them, so ink drawn over spikes is a bridge that costs ink, which is the intended puzzle.
- Portals: a blocked destination does not fire, and the arrival lock stops the player from bouncing back (`tests/mechanics.test.mjs`).
- Falls reset the players to their start tiles and keep the ink. A death restarts the level and clears the board. Both are the current design and both are tested. Levels have no checkpoint objects yet, so respawn is at the start.
- There are no moving platforms in the game. The moving-looking parts are falling floors (`f`) and one-way ledges (`u`), and both are tested.
- Every shipped level is solvable by its written plan, and still wins after the player waits first.

### Changed on purpose

- The physics digest was regenerated. All 45 entries changed. The eraser dab cost changes the dust meter, which is part of the digest, in every seeded run that rubs, and substepping, ink walls and the level 14 gate change the rest.
- `tests/apply.mjs` now re-exports the real `applyStrokeToState`. It used to be a mirror that could drift from `app.js`.

### Not verified or not done in stage 3

- Items 13 (audio) and 14 (performance and loop and listener audit) were not started in this stage.
- The validator's reachability cannot prove a drawing puzzle solvable. Solvability is still shown only by the written plans, which are checked by simulation.
- Checking every way to bypass each puzzle was not done. The verified part is that drawing cannot leave the level.
- Browser: `review_checks` passed 7/7 in five runs in this session. Its pause check still uses fixed 600 ms waits, so it is not deterministic by design. The lock checks passed. A full two-phone clear of all 15 levels was not run; the scripted run still fails on level 1 in this sandbox.
- Gamepad, boss and most new elements are not built, so their tests do not exist yet.

### Commands

- `npm test`: 132 unit tests (stage 4 adds 3 particle-cap tests and 1 reconnect-delay test). Adds `collision.test.mjs` and `mechanics.test.mjs` to the list.
- `npm run validate:levels`: prints the validator report for all levels; exits 1 on an error.
- `npm run build`: `wrangler deploy --dry-run`, which bundles the Worker and checks the config without uploading. It is the build check, not a deploy.
- `npm run dev` and `npm run deploy`: unchanged. Deploy was not run.

## Stage 2: verified in this pass

### Fixed

| # | Area | Problem | Evidence | Fix |
|---|------|---------|----------|-----|
| S2-1 | State | Stars and best times were keyed by array position, but cleared levels were keyed by level ID. Reordering or inserting a level would have attached old progress to the wrong level. | `app.js` before this change: `starsByLevel[currentLevel]`, `bestTimes[i]` next to `clearedLevelIds` | `save-manager.js` stores everything by level ID (`pe_save_v2`). v1 data is migrated using the level table. In a browser, the level-select cards show the same stars and times on the old and new builds for the same v1 data, and the new build writes the v2 key. |
| S2-2 | State | `pe_unlocked` was written on every clear but never read. Levels are not locked. | `grep unlockedLevel`: only writes | Removed from the v2 schema. The v1 key is left in place. |
| S2-3 | Dead code | `tileCode`, `inkSlope`, `cloneLevel`, `DEFAULT_W`, `DEFAULT_H` (`game.js`); `parseJSON` and the `locked` string in both languages (`app.js`). None was referenced. | grep for each name | Removed. |
| S2-4 | Structure | `game.js` mixed collision, ink, portals and switches with the level flow. | 622 lines in one file | Split into `physics.js` (geometry and movement, no import from `game.js`) and `game.js` (state, step, stars). `game.js` re-exports the functions the client and tests use, so their imports did not change. |

### Corrected from stage 1

- The stage 1 audit said "any phone can select locked levels". That was wrong. Levels are never locked, so selecting any level is the intended behavior. The phone `select` message is still accepted from any phone; that is the same "any phone can control" rule as the shared pause.

### Verified without a bug

- Physics split: a seeded regression digest over all 15 levels (3 seeds, 1500 frames each, random walks and strokes) matches the pre-split code. A deliberate 0.01 change to walk speed makes the digest fail. (`tests/golden/`)
- Level data: `level-validator.js` reports no errors or warnings for the 15 shipped levels.
- Worlds: the three shipped worlds cover IDs 1–15 with no gaps or overlaps.
- Performance (node, 1200 frames per level, random input): average `step` cost is under 0.1 ms per level. The slowest single frame is about 8.6 ms (level 7), which is inside a 60 fps frame budget. Cost grows with the number of ink segments, because `distToStrokes` is linear in segments and called several times per frame. This is an open item.

### Not verified in a browser this stage

- A full two-phone clear that calls `progress.recordClear` in `showClear`. The scripted playthrough (`playthrough.mjs`) fails on level 1 in this sandbox, and the committed baseline fails the same way (same attempt timings and checks), so the failure is not from this change. The clear path is covered by unit tests of `recordClear` and by reading the call site.

## Stage 1 (backend and protocol), for reference

| # | Area | Problem found | Fix |
|---|------|---------------|-----|
| 1 | Security | Any client could claim the TV role. With no TV connected there was no check at all. | First TV binds the room to its token (stored in `room_auth`). A later TV must present the same token, even when no TV is connected. A TV hello without a token is refused with `unauthorized` and the socket is closed. |
| 2 | Security | Phone frames were relayed to the TV without validation. Any `type`, NaN/Infinity coordinates, and unbounded stroke arrays went through. | `validatePhoneMessage` in `protocol.js` rebuilds each frame with known fields only. Invalid frames get an `error` reply and are not relayed. |
| 3 | Security | No size or rate limits. | 64 KB phone frame cap, 512 KB TV cap. Token-bucket limits per connection and class. |
| 4 | Reconnect | When the TV dropped, every phone was kicked without keeping its slot. | Slots are reserved for 60 s when the TV drops. |
| 5 | Reconnect | A TV reload made a new room code and token, which stranded both phones. | The TV keeps its room code and token in `sessionStorage`. Verified in a browser: same code after reload, phone still connected. |
| 6 | Backend | The `room_meta` insert passed its values as one array binding inside a `try/catch`, so a failure would have been silent. I did not confirm whether it ever failed. | Values are passed as separate arguments. The insert is still wrapped in `try/catch` because it is not needed for relaying. |
| 7 | Backend | No heartbeat. A silent socket was never cleaned up. | Alarm every 10 s closes sockets silent for 30 s and clears expired reservations. The client sends `ping` every 10 s; the server answers `pong`. |
| 8 | Repo | `worker.js` was a pre-built bundle with no source in the repo. | Replaced with a source module. |
| 9 | Client | `?mode=none` TV pages sent `role: "none"`, which the new validation would refuse. | The client sends `role: "tv"` for every non-phone mode. |

Stage 1 open items still apply: a shared pause that any phone can toggle (decided); reservations live in Durable Object memory; `playerId` is client-supplied; relayed messages carry no server time; level 14 wins in the sim only within a narrow timing window; level 9 has no winning browser run.

## Still not started (from the brief)

- Brief elements (`elements.js`): GraphiteDust, PencilShavings, Sharpener, EraserDust, CorrectionFluid, ColorPlatform, Crayon, MarkerTrail, Paintbrush, PaperClip, RubberBand, Ruler, StickyNote, MagnifyingGlass, LivingDrawing, IncompleteDrawing, PaperTear and DoodleCreature. Worlds 4–6 and the boss use existing mechanics only, so these are not needed by the current levels, but the brief still asks for them.
- `animation-manager.js`. Audio (`audio-manager.js`) and gamepad (`gamepad.js`) have a first pass (Stage 5). Performance has its first pass (Stage 4).
- Frontend redesign: menus, world map, level select, HUD, victory and defeat screens, accessibility settings.
- Phone controller redesign (Pencil and Eraser skins, haptics, calibration, orientation).
- Stars and collectibles per level, secrets, cosmetics, world rewards.
- Boss mechanics: level 30 is a puzzle built from existing mechanics. The separate boss mechanic is not built.
- Stage 1 decision on level gating: resolved. See "Level locks" above.

## Tests

- `npm test`: 197 unit tests (stage 7 adds the level 16–30 tests, the validator's door-above-start rule and the worlds table tests; stage 6 adds 6 fixed-step clock tests; stage 4 adds 3 particle-cap and 1 reconnect-delay test; stage 5 adds 6 audio and 6 gamepad tests) (protocol, level validation, worlds, save migration and locks, level solvability and delay robustness, collision, mechanics) and the physics digest.
- `PE_BASE=<url> npm run test:live`: adds the WebSocket integration tests. Last run in stage 7: 210 of 210 (the unit tests plus the WebSocket integration tests) against a local `wrangler dev` on the final tree.
