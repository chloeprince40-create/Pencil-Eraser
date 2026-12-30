# Animation & art direction — where each instruction lives

The brief (`PENCIL & ERASER`, §0–§107) is the specification for this game. This file is the map from
that document to the code, plus an honest list of what is not finished. It is written so a reviewer can
check a section without reading the whole client.

Run the static half of the quality bar at any time:

```
node scripts/audit-animation.mjs     # 32 checks, exits 1 on a failure
npm test                             # the audit also runs as a test
```

## Layers

| Layer | File | What it is |
| --- | --- | --- |
| 1. Concept | `docs/THEME.md`, `levels.js`, `game.js` | Pencil creates, Eraser deletes, both are needed. |
| 2. World | `backdrop.js` | The living manuscript: three depths, marginalia, creases, the marginal doodle. |
| 3. Elements | `app.js` (`draw*Animated`, `drawDoors`, `drawFallTile`, `drawGate`, `drawPlate`, `drawPortal`) | Every level element has idle / activate / deactivate / failure motion. |
| 4. Characters | `animation-manager.js`, `characters.js` | The state machine, pose channels and the two bodies. |
| 5. Camera | `animation-manager.js` (`camera`, `updateCamera`) | Follow, look-ahead, tool and victory push, shake only when earned. |
| 6. Events | `events.js` | One semantic fact per action; every subsystem subscribes. |

## Section map

| § | Where |
| --- | --- |
| §3–§6 density, idle acting, idle gag | `animation-manager.js` (`STATES.IDLE*`, gag timer), `backdrop.js` |
| §7–§15 character states, principles, eyes, partner reactions | `animation-manager.js`, `characters.js` |
| §16 costume purge | `characters.js` (no ears, no hats, no hearts), `protocol.js` (`shape` list) |
| §17–§18 models | `protocol.js` (`MODELS`, `MODEL_LABELS`), `characters.js` (`MODEL_FX`) |
| §19 swap-in / swap-out | `app.js` (`startLookSwap`, `drawLookPreviewFrame`, model cards) |
| §20–§23 paper, parallax, physicality | `backdrop.js`, `app.js` (page flex, ripples) |
| §24 level start | `drawIntroSequence`, `STATES.LEVEL_START`, skippable on first press |
| §25 level end / APPROVED | `drawWinStamp`, `showClear` waits for `cine.win` |
| §26 page turn | `drawPageTurn`, `anim.world.pageTurn` |
| §27–§31 chapter intros | `drawChapterIntro` (one scene per chapter’s own marks) |
| §32–§43 element life cycles | `drawDoors`, `drawSpikesAnimated` (moving corrections), `drawBounceAnimated` (compress → release → recoil), `drawFallTile` (shake → tear), gates/plates/portals via `approach` |
| §44–§45 doodles, foreground | `backdrop.js` (`doodle`, `drawFront`) |
| §46–§47 camera | `animation-manager.js` camera block |
| §48–§51 timing, curves, secondary motion, material-specific motion | `animation-manager.js` (`ease*`, `pose()`), `characters.js` pose channels |
| §52–§53 particles | `fx.js` (`MATERIALS`, pooled caps) |
| §54–§58 UI, menus, buttons, feedback | `index.html` (paper-in panels, press), `app.js` (`uiPress`) |
| §60–§69 audio | `audio-manager.js` (voices, layers, `setIntensity`, `diagnose`) |
| §71–§72 events | `events.js`, `app.js` (`setupEventBus`) |
| §73–§75 priority, blending, turning | `animation-manager.js` (`PRIORITY`, `pose()` blending) |
| §80–§82 death, respawn, victory | `STATES.DEATH` / `RESPAWN` / `VICTORY`, `EV.PLAYER_DEATH` |
| §83, §85 set pieces | `backdrop.js` chapter flavour, `drawChapterIntro` |
| §86–§88 final level and cover | `drawPageCollapse`, `showCover` |
| §89–§93 loading, errors, level select, phone | `#tvLoad`, `#tvOffline`, `showLevelSelect`, phone model cards |
| §94 stale input | `clearInputs()` in `app.js`, `createPadGate()` in `gamepad.js` |
| §95 performance | particle caps, cached board canvas, no per-frame allocation in the draw path |
| §96 no random jitter | enforced by the audit |
| §99 static check | `scripts/audit-animation.mjs` (also a test) |
| §103 art direction | `docs/THEME.md` |
| §61 audio diagnostics | `audio.diagnose()` + `?audio=1` or the `A` key on the TV |

## Not finished (tracked, not hidden)

1. **Levels 13–30.** Only 12 of the 30 planned levels exist. The specification’s chapters III–VI and the
   final level 26–30 set pieces depend on them. Each level also needs a written solution in
   `tests/plans.mjs`, because the suite proves solvability and proves that neither role can finish alone.
   The ending (`showCover`, the collapse) is wired to whatever the last level is, so it already plays
   after level 12 — but the intended chapter arc is not there yet.
2. **Per-chapter set pieces (§83, §85)** beyond the intro scenes and the page flavour in `backdrop.js`.
3. **The 30-second capture review (§105).** The four questions need a human watching a recording; the
   repository can only supply the material to record.
4. **Human listening pass (§61, §65).** The chain is proven to reach the music gate and the diagnostics
   show every gain, but whether the score sits right against the effects is an ear question.
5. **17 more model-specific sound families (§68).** The stationery voices exist; the per-model variation
   for all fourteen models is only partly there.
