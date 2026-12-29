# Audit: inventory, fixes and open items

Scope of this pass: the backend (`worker.js`, `protocol.js`), the client connection code in `app.js`,
and the test setup. The rest of the brief (30 levels, six worlds, element system, frontend redesign,
gamepad, save migration) has not been started. See "Not started" below.

## Verified bugs (fixed)

| # | Area | Problem found in the code | Fix |
|---|------|---------------------------|-----|
| 1 | Security | Any client could claim the TV role by sending `role: "tv"`. With no TV connected there was no check at all. | First TV binds the room to its token (stored in `room_auth`). A later TV must present the same token, even when no TV is connected. A TV hello without a token is refused with `unauthorized` and the socket is closed. |
| 2 | Security | Phone frames were relayed to the TV without validation. Any `type`, NaN/Infinity coordinates, and unbounded stroke arrays went through. | `validatePhoneMessage` in `protocol.js` rebuilds each frame with known fields only. Invalid frames get an `error` reply and are not relayed. |
| 3 | Security | No size or rate limits. | 64 KB phone frame cap, 512 KB TV cap. Token-bucket limits per connection and class (input, stroke, control, ping, room, admin). Sockets that exceed 200 bad frames are closed. |
| 4 | Reconnect | When the TV dropped, every phone was kicked without keeping its slot, so a returning phone could land in the other character's slot. | Slots are reserved for 60 s when the TV drops, as they already were when a phone drops. |
| 5 | Reconnect | A TV reload made a new room code and token, which stranded both phones in the old room. | The TV keeps its room code and token in `sessionStorage` for the life of the tab. Verified in a browser: same code after reload, phone still connected. |
| 6 | Backend | The `room_meta` insert passed its values as one array binding inside a `try/catch`, so a failure would have been silent. I did not confirm whether it ever failed. | Values are passed as separate arguments. The insert is still wrapped in `try/catch` because it is not needed for relaying. |
| 7 | Backend | No heartbeat. A silent socket was never cleaned up. | Durable Object alarm every 10 s closes sockets silent for 30 s and clears expired reservations. The client sends `ping` every 10 s; the server answers `pong`. |
| 8 | Repo | `worker.js` was a pre-built bundle with no source in the repo. | Replaced with a source module that imports `protocol.js`. The deployed Worker has the same behaviour apart from the fixes above. |
| 9 | Client | `?mode=none` TV pages sent `role: "none"`, which the new validation would refuse. | The client sends `role: "tv"` for every non-phone mode. |

## Other items verified in the code

- Stale input: the TV drops phone input after 500 ms without a frame (`runSimulation`). A dropped phone's character stops. Verified in the code, not in a browser.
- Dead code removed from `worker.js`: an empty `if (msg.type === "input") {}` block, the unused `nextPlayerId`, and the unused `env` argument to `fetch`.

## Open items (found, not fixed)

- Any phone can resume a shared pause. This is the decision made in this session.
- Any phone can send `select` for any level, including locked ones. There is no unlock system yet.
- Reservations live in Durable Object memory. A long idle period can evict the room and drop the slot reservations.
- `playerId` is a client-supplied UUID. A phone that knows another phone's `playerId` can reconnect as that phone and kick it. Nothing else in the protocol exposes these IDs to phones.
- Timestamps: relayed messages carry no server time yet. Only `pong` carries a time.
- Level 14 (Tick Tock) only wins in the sim when the start is within about 0.4 s of the gate phase, or after a full 4 s gate cycle. Level 9 has no winning browser run.

## Not started (from the brief)

- 30 levels in six worlds. The repo still has 15 levels.
- `elements.js`, `physics.js`, `level-validator.js`, `worlds.js`, `save-manager.js`, `gamepad.js`, `audio-manager.js`, `animation-manager.js`.
- Frontend redesign: menus, world map, level select, HUD, victory and defeat screens, accessibility settings.
- Gamepad API support.
- Save migration, stars and collectibles per level ID, cosmetics.

## Tests

- `npm test`: 28 tests. 13 protocol tests and 15 level-solvability tests (plans from `tests/plans.mjs`, physics from `game.js`).
- `PE_BASE=<url> npm run test:live`: adds 13 WebSocket integration tests. All pass against a local `wrangler dev`.
- Browser checks run by hand, not part of the repo: pause/resume and replaced-tab checks (7/7), TV reload keeps the room code (pass).
