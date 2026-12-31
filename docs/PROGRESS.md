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
