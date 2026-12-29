# Audit: inventory, fixes and open items

Last updated for the stage 2 work on this branch (core split, validation, progress). Stage 1 items are
kept below for reference.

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

- Levels 16–30 and worlds 4–6 (their IDs are reserved in `worlds.js`).
- `elements.js` (the 18-element environmental system). The existing tile codes are the only environment objects.
- `animation-manager.js`. Audio (`audio-manager.js`) and gamepad (`gamepad.js`) have a first pass (Stage 5). Performance has its first pass (Stage 4).
- Frontend redesign: menus, world map, level select, HUD, victory and defeat screens, accessibility settings.
- Phone controller redesign (Pencil and Eraser skins, haptics, calibration, orientation).
- Stars and collectibles per level, secrets, cosmetics, world rewards.
- Boss level (level 30).
- Stage 1 decision on level gating: resolved. See "Level locks" above.

## Tests

- `npm test`: 150 unit tests (stage 6 adds 6 fixed-step clock tests; stage 4 adds 3 particle-cap and 1 reconnect-delay test; stage 5 adds 6 audio and 6 gamepad tests) (protocol, level validation, worlds, save migration and locks, level solvability and delay robustness, collision, mechanics) and the physics digest.
- `PE_BASE=<url> npm run test:live`: adds the WebSocket integration tests. Last run in stage 4: 145 of 145 against a local `wrangler dev`.
