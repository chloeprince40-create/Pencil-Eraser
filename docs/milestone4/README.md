# Milestone 4 — flow, transitions, camera, HUD, sound (§6)

Part of the Midnight Reel build order. This milestone is about making a reel play as one continuous
cartoon: the stage start, the six exits, the wide-stage camera, the clock, and the cartoon effects.

## What is here

| File | What it shows |
| --- | --- |
| `flow.png` | The stage start card (`Reel I · Scene 3 · Mug Stomp`), the iris opening, and all six exit transitions caught mid-way: IR, WALK, WIPE, SPLAT, FLIP, DROP. |

Drawn by `scripts/preview-flow.mjs`, straight from `flow.js`, so the sheet cannot drift from the code.

## Landed

**`flow.js` (new)** — the §6.1/§6.2 clock and geometry, with nothing in it that touches the game state:

* the stage start is 2.5 s: title card 1.2 s, iris on the hero prop 0.5 s, camera pull back 0.8 s, and
  any press skips it (the simulation is held until it is done);
* the title card reads `Reel III · Scene 2 · The Clock Falls`, with the scene number taken from the
  stage's place in its own reel;
* clear = high five, stars stamped for 1.5 s on the live stage, then the exit; no results panel
  mid-reel;
* death = ghosts, iris in and out, playing again inside 1.5 s;
* the six exits are the spec's own list, and every reel I stage names one: stage 2 walks through,
  stage 3 wipes with its mug, stage 4 splats, and the rest use the iris;
* a new stage builds in with tiles dropping left to right, 25 ms apart, each squashing on landing;
* `playReelPlan()` runs stages back to back and reports when a reel ends, so results appear per reel.

**`camera.js` (new)** — §6.3 as rules: 24 columns on screen, a 1.5-tile dead zone around the players'
midpoint, clamped to the stage, players held within 20 tiles of each other, impact shake of 0.15 tile
for 180 ms, a 1.15× push-in for clears and boss entrances, letterbox bars for cutscenes, and the
checkpoint "first floor cell after column 24".

**`audio-manager.js`** — the eight §6.4 effects, all synthesised from the existing primitives, nothing
loaded: `boing`, `slide_whistle`, `clock_tick`, `train`, `gasp`, `applause`, `splat`, `projector`.
`app.js` plays the projector on every stage start, the gasp on a death, the applause on a clear, and
the stage's own exit transition over the picture.

**`styles.css`** — the timer in the `.hudTime` slot is now a round alarm clock (face, rim, two bells,
a hand), and the two meters are shaped as vessels. Ids and percentages are untouched, so `check-hud`
still reads the same numbers.

`npm test` — 303 pass, 0 fail (16 new in `tests/flow-camera.test.mjs`).

## Still to do in §6

* **HUD dials.** The clock is done; the "ink bottle that drains" and "crumb jar" are shaped vessels
  around the existing bars, not yet the drawn dials §6.4 describes. They need a proper art pass with a
  browser in the loop: the HUD is DOM, so the headless previews cannot show it.
* **Phone pads.** §6.4 wants the pads to draw every §7 actor in the same place as the TV and to
  vibrate on a hazard warning. The pad already draws the board; the actors and the buzz are next.
* **Camera wiring for wide stages.** The rules are implemented and tested, but no stage is wider than
  24 yet — reel I is all 24. It gets wired in when *Pinboard Express* (48) arrives in reel II.
* **Hazards on the beat.** §6.4 asks for hazards to act exactly on the music beat. Actor cycles are
  the spec's own 3, 4 and 5 second `every` values, which do not divide any reel's BPM, so snapping
  them to beats would retime every stage. That needs a decision before it is built.
