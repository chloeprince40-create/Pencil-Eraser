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

---

# The sheet is the authority

The reference sheet the user supplies is the cast's art authority, ahead of every written
description and ahead of every earlier sheet. It has been redrawn three times; the current sheet —
bright yellow pencil, salmon eraser, thick black hose, big white mittens — is the one the build
matches, and it is committed at `art-pass/reference-sheet.png`.

| Area | Sheet |
|------|-------|
| Pencil body | A plain bright barrel (58 units wide, 94 tall), a soft horizontal ramp from `#FDD24F` through `#FCC018` to `#E8890A`. No sash, band, stripe or decal. |
| Pencil tip | Half the pencil's height: a pale peach wood cone (`#FCCC90`) whose hem is a sharp **W** across the barrel, then a big graphite cap (`#3C3030`) that continues the cone's own taper to a rounded point — its base is the cone's width, not a small nib. |
| Eraser body | One slab (72 wide, 100 tall, 20-unit corners): salmon cap over the top 34% with a straight colour break, copy paper below. No band, ears or label. |
| Limbs | Thick near-black hose — 8.5 units on the arms, 9 on the legs — drawn *behind* the body, with the mitten in front of it. |
| Hands | A big white mitten (scale 1.0 of the shared glove path): one pocket, a thumb bump, a narrow cream cuff. No fingers. |
| Feet | A chunky sneaker 22 units tall: a coloured upper, a big white toe box, a white sole and a white ankle pad. |
| Faces | Two large solid ink ovals — no catchlight, no sclera — a wide open mouth with a big tongue, two cheeks on the eraser only. **No brows anywhere.** |
| Ink | A warm near-black `#1E1613`, 4 units on the body, 2.6 on detail (the sheet's line is ~4% of the barrel). |

The expression set follows the sheet's own grid: the resting open smile, `^ ^` happy eyes,
`> <` squeeze, a one-eye wink (left eye shut, right eye open), the small `o` of surprise, and the
walk / cheer / draw-on-the-floor / wipe poses.

Structural consequences, recorded in `docs/DECISIONS.md`:

* the eraser's cap **is** his sleeve, so the customiser's seven sleeves tint the cap and the default
  `pearl` is the sheet salmon (`COLORS.cap`);
* the characters carry their own ink colour (`character-kit.js` `INK`) instead of the app's navy,
  because the sheet's line is warm black;
* the pencil's barrel is 58 wide, the eraser's slab 72; the tip is half the pencil's height and the
  graphite is a cap, not a nib.

`art-pass/sheet-match.png` is the pose board, `art-pass/sheet-compare.png` stacks the reference over
this build, and `scripts/preview-sheet.mjs` draws both. `tests/sheet-match.test.mjs` holds the
palette, the mitten and no-fingers rules, the "no sash, no band" rule and both silhouettes.
