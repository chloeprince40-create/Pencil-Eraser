# The leads, redrawn

A visual pass on Tilly and Mo, judged on the phone join card ("THE LONG DESK", two 180 × 260
portraits) and in-game at the 140-unit tile scale. No gameplay, physics, colour slot, price or
anchor changed: this is `character-outfits.js`, the two leads in `characters.js`, and one optional
`rim` parameter on `noodle()` in `character-kit.js`.

## What was wrong

The join card is the first thing a player sees, and at 180 px the pair read as *paper cut-outs with
cotton balls for hands*. Four things were doing the damage:

| Area | Before | Now |
|------|--------|-----|
| Hands | A palm and three finger circles, each stroked separately: a fluffy blob that turned into a starfish at 40 px | One traced silhouette — palm, three fingertip arcs, shallow valleys, a thumb bump and a cuff |
| Tilly's tip | A graphite triangle in the top 8 units, so the sharpened end read as a black cap on a party hat | A wood cone two-thirds of the tip region and a slim lead with a rounded apex |
| Mo's outfit | Sleeve overalls: two wide straps and brass buttons across the block, reading as a backpack | A paper sleeve two units wider than the block, folded top edge, shadowed side, cream label |
| Boots and limbs | Bean shoes 30 × 11 on a 4-unit sole; limbs 8 units of cream inside a 5-unit ink rim, so they read as dark rods | Boots 34 × 13 on a 5-unit sole with a welt, toe cap and two laces; limbs 13 wide in a 2.75-unit rim, so they read as cream |

The faces also lost a little clutter: the eyelash ticks that read as antennae are gone, the resting
smile is one curve instead of a curve plus a chin line, and the brows sit clear of the barrel's
sharpened rim instead of under it.

## Verification

- `npm test` — 410 tests, 0 failures (the character test now asserts the traced glove: a cuff tone
  is on the canvas and `glovePath` / `fingersOf` exist in `character-outfits.js`).
- `npm run validate:levels` — 30 levels, 0 errors, 0 warnings.
- `node scripts/audit-animation.mjs` — 33/33.
- `node scripts/check-hud.mjs` — pass, including the phone client booting in review mode.
- `npm run smoke:client` — 60 frames + 90 gameplay frames, ok.
- Physics untouched: no `physics.js`, `levels.js`, `game.js` or event change, so the committed
  digest stays at the same 90.

## Looking at it

```
node scripts/preview-leads.mjs /tmp/leads.png
```

Row 1 is the join card at its real size, row 2 is the 110/78/50/34 px ladder (the detail thresholds
are 3 above 64 px, 2 above 32, 1 below), row 3 is every glove pose — `open`, `fist`, `point`,
`grip`, `splay`, `thumb` — at 3.4×.

## The reference sheet, on the live build

The live build draws the cast flat — one ink outline, flat facets, no grain. The reference sheet is
a flat cartoon too, so the look is carried across as colour and shape rather than as a new engine:

| Area | Live build | Now |
|------|-----------|-----|
| Tilly's barrel | `#FFC62E` with a hex right facet, a silver ferrule and a pink eraser at the base | `#FCC018` with the same facet, and *no* ferrule or eraser: the sheet's pencil is one clean barrel into the legs |
| Tilly's tip | A slim lead nib (`0.2 × half` wide) on a short cone | The sheet's wedge — `0.48 × half` wide over a taller cone — so the graphite reads at 32 px |
| Mo's body | Pink rubber `#F18CA5` with a blue paper sleeve over the lower half, a label and crumbs | Copy paper `#FCF0D8`, plain: no sleeve, no label, no crumbs |
| Mo's cap | — | Salmon `#FC8484` over the top 34% with a straight colour break — the sleeve is the cap, so the customiser still tints it |
| Ink | `MIDNIGHT.ink` `#1B1410` (shared with the props) | `#1E1613` for the cast only; the props keep the navy-brown |
| Limbs | Near-white paper gloves, 13 units thick | Near-black hose `#221B18`, so the line reads as the sheet's thick stroke |
| Hands / soles | `#FFFFFF` glove, `#3A2318` sole | The sheet's `#FDFAF2` mitten, white sole and white toe box; Mo's shoes are rose, Tilly's teal |
| Face | Ink ovals *with* a two-dot catchlight, plus brows | Solid ink, no catchlight, **no brows** — the eye shapes and the mouth carry the expression |

Caught on the way: cutting Mo's sleeve block also removed the `c.restore()` that closed his body
clip, which blanked his silhouette tile (`scripts/preview-characters.mjs`, row 3). The clip is
balanced again.
