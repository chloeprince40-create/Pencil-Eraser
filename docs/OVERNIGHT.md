# Overnight pass, 2026-12-30

Goal: make Ink & Rubber feel like a finished console co-op game, staying fully copyright free.
Every drawing, sound and font is original or generated in the project.

## What changed this pass

- **Title screen.** The TV room screen is now a full-stage title page: large logo, the two cast cards,
  the room code on a taped paper card, a page counter, and one clear primary action. The in-play HUD
  is hidden on menus.
- **Menu clarity.** Level cards show a short line of story (`tag` on each level). Chapter headings
  have printed numerals and rules. The level count is now 15: chapters I, II and III are complete.
- **Live ink.** The TV draws the pencil's wet stroke and the eraser's trail while the finger is still
  moving, not only when it lifts. The pad stays anchored where the stroke began, so the ink follows
  the hand even if the character moves.
- **Safer strokes.** Very long scribbles are thinned before they are sent, so a stroke is never
  rejected whole by the room limit.
- **Music.** The title theme is a new original, bouncy stationery-pop tune in C major: glockenspiel
  hook, marimba lead, electric-piano comping, walking bass and a crisp pop kit. Still synthesised,
  so there are no music files and no copyrighted material.
- **Set-piece levels.** Three new levels close chapter III:
  - 13 **The Clockmaker's Page** — a giant clock face on the page, with moving hands; the paper
    hour hand, the pendulum pit and the escapement gate are the three co-op beats.
  - 14 **A Fold in Time** — the page folds at the crease; a portal pair crosses the fold.
  - 15 **The Cuckoo's Hour** — a cuckoo clock chalet, a pendulum and a timed clip at the door.
- **Phone join screen.** The phone now opens on a proper branded card with the two character heads,
  the room code and one Join button.

## Verified

- `npm test`: 236 pass, 0 fail.
- `npm run validate:levels`: 15 levels, 0 errors, 0 warnings.
- New levels have written intended solutions and pass the one-role-only co-op checks.
- TV title screen, level select and level 13 render were checked at 1600x900 in a real browser.
- Phone join screen was checked at 412x896 in a real browser.

## Still open

- Chapters IV to VI (16–30), including the Red Pen finale, are still planned.
- The repo push credential is still invalid, so these changes are deployed from the local checkout and
  are not yet on GitHub `main`. Reconnect GitHub in Freebuff to save them to the repo.
- A two-phone playthrough on real hardware is still the final check.
