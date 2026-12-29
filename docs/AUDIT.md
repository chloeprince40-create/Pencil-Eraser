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
- `audio-manager.js`, `animation-manager.js`, `gamepad.js`.
- Frontend redesign: menus, world map, level select, HUD, victory and defeat screens, accessibility settings.
- Phone controller redesign (Pencil and Eraser skins, haptics, calibration, orientation).
- Stars and collectibles per level, secrets, cosmetics, world rewards.
- Boss level (level 30).
- Stage 1 decision on level gating: resolved. See "Level locks" above.

## Tests

- `npm test`: 59 unit tests (protocol, level validation, worlds, save migration and locks, level solvability) and the physics digest.
- `PE_BASE=<url> npm run test:live`: adds 13 WebSocket integration tests. All pass against a local `wrangler dev`.
