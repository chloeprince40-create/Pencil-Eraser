# Decisions

Decisions made without asking, during the overnight run. Each one can be reversed.

1. **Keep `main`'s characters and TV presentation** (option A, chosen by the user). The death fix and the stage 1 home layout were reapplied on top. The old eye colour change was dropped because `main` replaces the character art.
2. **README level count follows the code, not the brief.** The README now says 12 levels are built and 30 are the target. Chapters III–VI stay `planned` in `worlds.js` until their levels pass validation and a playthrough.
3. **Document files live in `docs/`** (`PROGRESS.md`, `DECISIONS.md`). `MORNING_REPORT.md` lives at the repository root, as the brief asks.
4. **No new levels this run until the Priority 1 bugs are fixed.** The brief says to fix what fails before adding content.

## The Long Desk overhaul

5. **The four owner questions are answered "yes" in code**, as recorded in
   `docs/phase1/README.md`: toppers are allowed again, Tilly/Mo and the new chapter names stand,
   the story is the journey home rather than the Red Pen, and the level taglines/briefs were
   rewritten to talk about the desk instead of margins and pages.
6. **Locked looks are gated twice.** The phone refuses to apply a locked card, and the TV ignores a
   locked part in any later `skin` message. The first look a slot sends is accepted whole, so a
   saved look that later becomes locked keeps working.
7. **The backdrop no longer draws manuscript marginalia.** The board renderer owns the surface and
   far props; `backdrop.js` is reduced to region props at low contrast, one paper fragment in front
   and a landing ring, so the only lines on screen stay the players' ink.
8. **Old art is deleted, not hidden.** `drawSetpiece`, `paintDeskProp`, `paintPageState`, the
   manuscript door arch, the red strike-through spikes and the APPROVED/pages arts are removed;
   `scripts/audit-animation.mjs` fails if any of them comes back.

## The Midnight Reel (31 Dec 2026)

9. **Ink outlines are the house style now.** The build spec (§2.1, §3) requires a 5-unit `#1B1410`
   outline, gloves, legs, shoes, hats and bosses; rule 4 says that spec wins over the Long Desk
   bible. The bans on outlines, gloves, shoes and legs are deleted from `tests/characters.test.mjs`
   and from `scripts/audit-animation.mjs`, as §0.7 lists, and `docs/THEME.md` is rewritten to match.
10. **Clips are drawings, not curves.** §4 asks for hand-held drawings at 12 a second, so
    `createDrawingClip` authors poses and the manager plays them off the existing state machine.
    Physics stays at 60 Hz and remains the source of truth: clips only bend the pose channels.
11. **The topper ceiling moved to 1.45 tiles.** §3 puts Tilly's graphite tip at −172, already 1.23
    tiles up; the old 1.35-tile card ceiling could not hold a hat on top of it.
12. **The board is a transparent layer over the reel.** §2.3 replaces the blank sheet and the thick
    frame, and the `p` sheets have to "show rub holes". Both fall out of one decision: `drawBoard`
    paints only geometry, `backdrop.js` paints everything behind it, and rub holes are cut with
    `destination-out` straight through to the reel.
13. **Blocks are one outline per group, and always darker than the sky.** A shared edge between two
    solid tiles gets no outline (§2.3 asks for one shape), and every reel's block face is a step
    darker than its own sky so platforms read at a glance (§2.1's "play objects stand out").
14. **One beat clock, in `reel.js`.** The backdrop squash, the scissors snap and the future director
    warnings all read `beatAt(levelId, time)` off the level clock, so a replay is identical and no
    music engine has to be running for the art to move.
15. **The §8.1 builder and `plan()` are copied, not paraphrased.** `stage()` in `levels.js` and
    `plan()` in `tests/plans.mjs` keep the spec's names, arguments, defaults and output shape, so a
    later reader can diff them against §8.1 and see that nothing drifted.
16. **The director owns its own clock.** Actor time advances by `dt` unless that actor is frozen;
    level time keeps running. Positions are a function of those two numbers alone, which is what
    makes a replay identical and the golden digest meaningful.
17. **A frozen actor is inert.** §7 says a jammed actor freezes, and stage 7 asks the player to jam a
    paper plane over a pit and ride on it — a frozen fly therefore has to be a thing you can touch.
    So freezing means stuck, not hovering blade: `drop`, `fly` and `boss` stop killing while frozen
    and start again when they come free. This is what makes stage 4 winnable (ink the stapler's own
    spawn point, and the staple waits there while the pair run for the doors) without changing a
    single number the spec gives for the stage.
18. **Boss phases read the phase table, not a boss-only script.** Phase 1 charges one sister for
    `speed × (every − warning)` tiles, phase 2 sends the twin from the opposite side two seconds
    behind, phase 3 chops at the nearer player. Jamming the body dazes it for 3 s, the rivet sits at
    y 9.25 on the pivot, and a rub within 1.5 of it takes a hit. Three hits unlock both doors.
19. **A stage an actor makes impossible is recorded, not hidden.** `tests/plans.mjs` keeps a
    `BLOCKED` map for exactly that case, and `levels.test.mjs` would assert such a stage stays
    unwinnable rather than silently skipping it. It is empty: with decision 17 in place every reel I
    stage is winnable, stage 4 included.
20. **Previews warm the actor clock; play does not.** `app.js` builds a preview director and runs it
    15 s forward behind a `ghost` flag so a still frame shows the sharpener on the board rather than
    every actor waiting at its mark. Live play never sets that flag.
21. **The flow is data, not draw calls.** `flow.js` holds the timings, the exit list and the build-in
    spacing as plain numbers and pure functions, and draws its own transitions from that data. A test
    can therefore assert "the stage start is 2.5 s" without a canvas, and `scripts/preview-flow.mjs`
    renders the sheet from the same code the game runs.
22. **A stage names its own exit.** `exit` on a level (`IR`, `WALK`, `WIPE`, `SPLAT`, `FLIP`, `DROP`)
    is read through `exitCodeOf()`, with the iris as the fallback, so the reel's rhythm is level data
    rather than a chain of special cases in the TV loop.
23. **The camera ships as rules before it ships as pixels.** `camera.js` implements §6.3 in tile units
    and is tested that way; the TV keeps its existing follow until a stage is actually wider than 24
    columns, because there is nothing for the wide camera to do in reel I and a second camera in the
    live loop would be untested code on the critical path.
24. **A belt carries, but never into a wall.** `applyZones` moves a body by `v × dt` with no
    collision test, so a belt could push a body a half tile inside a solid — where every step toward
    the open board still overlapped the solid, and the body was stuck for the rest of the stage. The
    push is now refused when the destination collides. Found by the stage 10 boss, whose phase 2 belt
    is the first belt that pushes toward a wall.
25. **A boss phase brings its actors once.** `phase.plus` is keyed by hit count and phase kind, so the
    belt appears when phase 2 starts and never again — a dazed-and-returning boss used to add a second
    belt every time it came back, and two −1.5 belts beat a 3 tile/s walk.
26. **Reel II's plans are shaped by what each stage gives you.** Stage 6 is still the §8.1 plan
    because the falling notes *are* the bridge. Stage 7 pins a plane (the jam eats its own ink, so the
    walkway clears), stage 8 uses the paper walls as a shield and waits for a sign to sweep past the
    far door before rubbing it, stage 9 pins both yarn balls above the walking band and re-inks the
    second one from inside the gate pocket, stage 10 runs the §9 loop. The patterns are documented in
    `tests/plans.mjs` beside each plan.
27. **The yarn ball is a ball.** The shared hand art ends in a small mustard hook, which on a stage
    about a wrecking ball reads as a fishing line. `art: 'yarn'` now draws a wound ball of thread; the
    rule is that an actor named as an object in the level data should look like that object.
28. **A set piece is a timeline, not a cutscene.** §8.2 is thirty seconds of scripted chaos, so it
    lives in `showpiece.js` as a pure function of the stage clock: the state, the stun, the shake and
    the numeral count can all be asserted in node, and the drawing reads the same function the tests
    do. Nothing about it is frame-rate dependent, and the golden digest still covers the stage.
29. **The stage clock is the music clock.** Reel III is a waltz, and §8's cuckoo doors "slam on the
    waltz beat", so a level can name its own `tgHalf` and `reel.js` derives it from the reel's BPM and
    meter (`barSeconds`). Two seconds was never a musical number; one bar of 108 in three is.
30. **An actor can wait for its cue.** `at` is a property of any actor descriptor: before the cue it
    holds no box and no view, so the minute hand at 25 s and the numbered falls at 45 s cannot touch
    anybody early, and no special-case code exists in `stepActors` for the showpiece.
31. **A swinging boss is a phase, not a new actor kind.** Old Tock's pendulum is `kind: 'pendulum'`
    inside `bossPhase`, because everything §9 requires of it — the jam, the daze, the weak spot, the
    doors staying locked — is already the boss's contract. The case is the body; the arm is the
    attack; `walk` moves the body while the pendulum keeps its own period.
32. **A plan may aim at the state.** `drawAt(state)` joins `rubAt(state)` in the harness: Old Tock
    walks left in its last phase, so a plan that inks a fixed tile would pin nothing. The step is
    still a plan — it draws ink from the pencil, which the pencil-alone test still removes.
33. **The villain draws through the grid, not through a new physics.** The Blot owns cells exactly
    the way the tiles do (`captureCells` + `setCells`), so a wall he draws is an ordinary `i` tile:
    collision, the eraser's own dab and the renderer all already understand it. What is new is only
    *when* it appears (the pencil's x) and that a rub marks the actor spent — a wall that could
    redraw would make the eraser's answer temporary, and a temporary answer is not an answer.
34. **A boss phase may be a set of legs.** §9's Compass King is described by what he stands on and
    what it sweeps, so `legs` takes a list of arms with their own lengths, speeds and directions. The
    phase also owns his circles: cells that harden for six seconds out of twelve. The one thing the
    phase does not own is the wall outliving him — the boss clears its rings on death, because a
    six-second wall frozen at its worst moment would seal the exit of a won stage.
35. **Deviating from the table is allowed when the table contradicts the stage.** §8 puts the Blot's
    second wall at x 20, which is the Eraser's door; and both walls have to stand on solid ground,
    because a rub erases ink within 1.5 tiles and would take an ink bridge with it. The stage text is
    the rule; the table's coordinates are an approximation of it.
36. **The reach of an answer is measured before it is drawn.** Stage 18's answer is a dab of ink in
    each blade's column rather than a roof over the walkway: the same idea as the mug's umbrella, at
    a fifth of the ink, because `MAX_STROKE_INK` makes roofs expensive and `JAM_FREEZE` makes a dab
    as good as a wall. A plan is a proof of what a careful player can afford.
37. **A belt's direction is state, not scenery.** The battery belt flips every six seconds, so the
    direction lives on the actor and `applyZones` reads it, rather than reading the level's static
    `v`. The flip also has a warning second, because a hazard a player cannot see coming is a coin
    toss. Same reasoning as the sandbag's shadow.
38. **A stomp is an event the game answers.** The drawer jumps under a landing button, so the landing
    pushes one event per cycle, and `game.step` forwards the director's `stomp` and `jam` into the
    state's own event list — the place the screen, the speakers and the plans all already read.
39. **A boss that moves cannot be the target of a plan.** The Snapback's weak spot has to be
    reachable from a spot a plan can name, so the drum keeps its beat in one place and the *phase*
    brings the variety (notes, then notes faster). A boss that hops between four positions looks
    better and cannot be proved winnable by a plan that does not know where he will be.
40. **A stopped fly is a bug waiting to be released.** Stage 21's marbles stop at the paper door;
    when the door is rubbed away the fly's position is recomputed from its own age, so it resumes
    from where it *would* have been — instantly, onto the Eraser's head. Until a per-fly progress
    counter lands, a lane that ends short of a door is the honest fix, and the deviation is written
    down in the milestone notes rather than hidden.
41. **Darkness is a lit-line puzzle, not a fog.** `dark` hides the stage but not the ink, so the
    Pencil's own lines are the map. That makes the eraser's answer in stage 26 a *route* decision as
    much as a timing one, and it is why the stage's drop emitter guards the doors where nothing else
    is lit rather than the whole floor.
42. **Wet means one rub takes the emitter.** A `wet` fly dies when the eraser rubs its box, and a fly
    actor owns all its views — so wiping one droplet wipes the emitter. That is generous for a
    projectile, but it is the same rule that has killed birds since stage 13, and stage 26 is built
    on it: the dark is the obstacle, the drops are the thing you answer once.
43. **A fly never spawns inside a wall.** `from: [1, 10.5]` puts the first step of the flight inside
    the border tile, so the "stops at solid tiles" scan cuts it to zero and the clip never moves —
    which in Rewind! meant a staple parked on the pair's start. Starting it at 3.4 costs nothing and
    is the difference between a hazard and a bug.
44. **The finale is a stage; the ending is not.** The Blot's three phases are play (they can be planned,
    proved and digested), so they are stage 30. The blank frame, the drawn door, the iris and the two
    words are *presentation* — they belong with the flow milestone, and separating them keeps the
    physics digest honest about what is simulated.
45. **The ending is a timeline, not a cutscene.** `endingAt(t)` is pure, so the eight ending tests
    assert the beat order, the clamping and the last frame without a canvas, and the painter reads the
    same function. A cutscene that can only be watched is a cutscene nobody can prove.
46. **The last beat of the film is not a results panel.** The finale holds its card for all 11.2 s of
    the ending and then says *Beginning*, because the picture ends on the rewrite, not on a score.
47. **A part is priced in exactly one purse, and the price lives by the part.** Stars still buy the
    bodies and colours; lost frames buy the accessories. Priced per *layer* would have made the whole
    topper slot a frame slot and broken the paper boat a saved look already wears — so `priceOf(role,
    layer, value)` answers per part, and the old star-only helpers keep working for old call sites.
48. **The lost frame is in the corner past the last door, and it costs a walk back.** Past the doors
    means nothing on the way to the exit collects it for free; a detour means one player crosses its
    own exit while the other stays short of its door, because only *both* doors win. The placement is
    computed by `stage()` (`width - 1.5`, floor level) rather than hand-picked, so all thirty stages
    share one rule the validator can check.
49. **A pickup does not belong in the physics digest.** Collecting touches `state.frame.found` and
    pushes no simulation event, so the committed 90 digests are byte-identical after this milestone —
    which is the cleanest possible proof that §5 changed no physics.
50. **A locked part is a silhouette, not a greyed-out stranger.** Filling the drawing flat through
    `source-in` shows the shape a player is saving for, which is the only thing a locked card can
    usefully promise.
51. **A glove is one traced silhouette, not a pile of circles.** Stroking each finger as its own
    circle and then filling them leaves the hand reading as a fluffy blob at the join card's 180 px,
    and at 40 px it reads as a starfish. The hand is now a single closed path — a palm, three
    fingertip arcs joined by shallow valleys, one thumb bump — filled then inked at 0.4 × the body
    outline. The outline weight drops on the small parts (hands 0.4, cuffs 0.34, limbs 0.5–0.55)
    because a 5-unit line round a 4-unit finger is not a line, it is a hole.
52. **The sharpened end is a cone and a point, not a cone and a cap.** A graphite triangle in the top
    8 units of the envelope read as a black bean on a party hat. The tip region is now split 2:1 —
    wood from the barrel to `crown + 0.36 × (top − crown)`, then a slim lead with a rounded apex — so
    the silhouette says *pencil* before the face does. `crown`, `top`, `wood` and the anchors are
    untouched, so no height, collision box or digest moved.
53. **Mo wears a paper sleeve, not overalls.** The straps and brass buttons read as a backpack from
    the front and cut the block's silhouette in half. A wrap that is two units wider than the block,
    with a folded top edge, a shadowed right side and a cream label, reads as card on rubber — and
    the rubber stays the largest area of the character, which is what makes him an eraser.
54. **The art pass is checked at the size it ships at.** `scripts/preview-leads.mjs` renders the
    join card exactly as `app.js` draws it (two 180 × 260 portraits, `curious`), the 110/78/50/34 px
    ladder the detail thresholds follow, and every glove pose. A redesign that is only looked at
    at 4× is a redesign nobody has seen.
55. **The reference sheet outranks every earlier description of the cast.** Where the prose art
    pass and the sheet disagree — hands, tip, shoes, the eraser's cap — the sheet wins, and the
    disagreements are listed in `docs/ART-PASS.md` rather than argued. The sheet's palette is literal
    constants in `character-kit.js` (`HOSE`, `MITTEN`, `TEAL`, `ROSE`, `COPY_CREAM`, `SHEET_WOOD`,
    `SHEET_LEAD`) so no drawing code owns a hex value of its own.
56. **The eraser's cap is the sleeve.** The sheet draws Mo as one pill: a rose cap over the top 40%
    and copy paper below. The customiser's seven sleeves have to stay visible, so the cap is the
    sleeve colour — the only large area that can carry it. That moves the default `pearl` sleeve from
    teal to the sheet rose and adds `COLORS.cap`: the app's blue stays the button colour, the
    character's cap is its own token.
57. **The eraser stands on his feet, not on his body.** Every eraser body moved its `bottom` from
    −20 to −28 so the hose legs and sneakers read under the pill, as the sheet draws them. Nothing
    else moved: the collision box, the anchors and the 90 physics digests are untouched, because
    the body's silhouette is drawn inside the same envelope and only the floor gap changed.
58. **A shoulder must not leave a pocket.** Drawing the front arm after the body put the hose's ink
    rim on top of the barrel — a dark pocket at the edge. The hose is now drawn *behind* the body and
    the mitten in front of it (`armHose()` / `armGlove()`), which is how the sheet reads and which
    keeps a raised hand on top where it belongs.
59. **The sheet's line is thinner than the old pass's.** `MIDNIGHT.outline.character` drops 5 → 4 and
    `detail` 3 → 2.6, measured off the reference (the barrel's outline is ~4% of its own width).
    The face, the hose, the mittens and the sash-free barrel all read at 40 px with the lighter line;
    the physics digests and colour slots are unaffected, because the outline weight is not simulated.
60. **The third sheet wins, and it is a different style.** The first two sheets were outlines with
    pastel fills; this one is a flat cartoon with thick hose, huge mittens, solid ink eyes and a
    graphite *cap* on a pale cone. Rather than average the three, the newest sheet replaces the
    others outright: its palette (bright `#FCC018` honey, salmon `#FC8484`, peach wood `#FCCC90`,
    warm ink `#1E1613`) is now the only palette in the file.
61. **Characters carry their own ink.** `MIDNIGHT.ink` (`#24283D`) stays the app's navy for UI text
    and chips, but the cast is drawn with `character-kit.js`'s `INK` (`#1E1613`), because a navy line
    around a honey barrel reads as a shadow from another scene. The change is art-only: no colour
    slot, no digest, no collision box.
62. **Eyes are solid, and there are no brows.** The sheet gives the cast two big ink ovals with no
    catchlight and no eyebrows at all — expression lives in the eye *shape* (`^ ^`, `> <`, a wink)
    and the mouth, not in brows. The old catchlight assertions in the tests were retired with it.
