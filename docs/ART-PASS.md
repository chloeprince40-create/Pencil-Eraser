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

## The reference sheet, carried onto the live build

The live build (`main`, force-synced from the verified build) refactored the cast into
`character-body.js` / `character-face.js` / `character-extras.js` and moved it to crayon-and-pencil
materials. That refactor is kept; what came across from the reference sheet on top of it is the
sheet's *colour and its plainness*:

| Area | Live build | Now |
|------|-----------|-----|
| Barrel | Orange-yellow with three facet panels split by ink seams and a diagonal deep-teal sash | Bright honey `#FCC018` with one soft gloss streak down the left third — no seams, no sash |
| Mo | Cream slab with a horizontal teal band across the middle and folded corner flaps | Plain cream `#FCF0D8` slab, salmon cap `#FC8484` over the top third, no band |
| Ink | `#2A1B12` warm brown | `#1E1613`, the sheet's near-black |
| Limbs | `#4A3120` dark brown | `#221B18` near-black hose, so they read as the sheet's thick line |
| Wood / graphite | `#EAC490` / `#3A2C24` | `#FCCC90` / `#3C3030`, with the sheet's `#6C6054` streak |
| Hands | Cream `#F7EAD0` | The sheet's white `#FDFAF2` |
| Shoes | Cream sole, teal canvas | White `#FDFAF2` sole and toe cap on the same canvas |
| Face | Solid oval eyes with a glint, plus brows | Solid ink, no glint, **no brows**: the eye shapes and the mouth carry the expression |

The crayon grain, the sketchy wobble, the scalloped paint edge, the chunky sneaker and the mitten
paws all stay — they are the live build's hand and they already match the sheet's silhouette.
