# Phase 1 approval sheet

The overhaul spec (§15) puts a gate here: **the character sheet is signed off before Phase 2**.
This folder is the evidence for that gate.

| File | What it shows |
|------|----------------|
| `lookbook.png` | Every body, colour, face, topper and sticker the game ships, with its star price, drawn by the real `characters.js` |
| `characters.png` | Tilly and Mo in all eight expressions, solid-black silhouettes, 64 px / 32 px, motion poses, HUD portraits |
| `level1-mock.png` | One static level in The Long Desk style: mat surface, play sheet, corrugated card walls, pink-dotted paper, safety-scissor hazard, zip-pouch doors |
| `level1-play.png` | The same level rendered by the live board renderer with Tilly and Mo standing on it |
| `level13-board.png` | Region III (Pop-up Theatre) to prove the region palette drives the board, not a hard-coded look |

Regenerate any of them:

```bash
node scripts/preview-lookbook.mjs docs/phase1/lookbook.png
node scripts/preview-characters.mjs docs/phase1/characters.png
node scripts/preview-mock.mjs docs/phase1/level1-mock.png 1
node scripts/preview-board.mjs 13 docs/phase1/level13-board.png 200
```

## What to check before approving

1. No black outlines, hatching, gloss, gradients or vignette anywhere on the cast or the objects.
2. The only lines are player ink, faces, and the printed mat grid (under 20% opacity).
3. Tilly (1.20 tiles) and Mo (0.86 tiles) are told apart at 32 px and as solid black silhouettes.
4. Rubbable paper (pink dots), fixed ink, crumbling paper and wall card are told apart without colour.
5. Role colours never appear as scenery: every yellow/pink object carries a white emblem.
6. Toppers stay inside 1.35 tiles above the crown on every body (asserted in `tests/looks.test.mjs`).

## Decisions this sheet assumes

These were the open questions in the brief. The code has already taken a position on each; say so
if you want it reversed.

| # | Question | Current position |
|---|----------|------------------|
| 1 | Reverse the old "no hats" rule from `docs/THEME.md` §6? | **Yes** — anchored toppers are part of the new identity, drawn on the crown anchor |
| 2 | Names Tilly / Mo, and the new chapter names? | **Yes** — used in the UI, the docs and the level copy |
| 3 | Replace the Red Pen story with the journey home? | **Yes** — the desk is the obstacle; the ending is the open pencil case |
| 4 | Rewrite taglines and briefs that mention margins or pages? | **Yes** — level tags and `brief` strings now talk about the desk, the sheet and the clip |

## Known gaps (not blockers for approval)

- Regions IV–VI have palettes and props but no levels yet, so they are seen only in the map shell.
- The phone look panel is built and gated, but has only been checked headlessly (`MODE=phone
  node scripts/smoke-client.mjs`); a real-phone screenshot still needs a human.
- Region surfaces use one flat colour each; per-region card grain (cork, plum, blueprint) is a
  Phase 2 polish item.
