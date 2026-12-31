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
