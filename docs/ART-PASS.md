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

The reference sheet the user supplied is the cast's art authority, ahead of every earlier written
description. It has been redrawn once since: the first sheet was a busy, sash-and-band design, the
current one is flat and simple, and **the current sheet wins**. If a paragraph below disagrees with
`art-pass/reference-sheet.png`, the sheet wins.

| Area | Sheet |
|------|-------|
| Pencil body | A plain honey barrel, taller than wide (0.62), shoulders barely narrower than the foot, one soft horizontal ramp — lit left, shaded right. **No sash, no band, no stripes.** |
| Pencil tip | A pale wood cone with a shallow three-scallop hem across the barrel, then one smaller graphite nib: the nib's base is ~62% of the wood's top, and the lead is a soft `#3B3B3B`, not black |
| Limbs | Thin dark hose — 5.5 units on the arms, 6.5 on the legs, rim at 0.4 of the body outline — passing *behind* the body, so no ink pocket shows at the shoulder |
| Hands | A white mitten: one pocket, one thumb bump, a turned-back cream cuff, one crease. No fingers anywhere |
| Feet | Small sneakers: a chunky coloured upper, a white sole that wraps up over the toe, a white ankle pad, one side stripe, one lace |
| Eraser body | One soft pill, copy paper below and a rose cap over the top 40%, with a shallow bowed colour break in ink. **No band, no ears, no label.** |
| Faces | Two solid ink ovals with one catchlight, two rose cheek dots, no brows unless a pose asks, a small open mouth with a tongue |
| Palette | Honey `#F2AE3B`, wood `#F7E3C8`, lead `#3B3B3B`, hose `#2A2320`, mitten `#FFFCF5`, teal `#4FA8A2`, rose `#F2919D`, copy paper `#FBEEDC` |

The expression set follows the sheet's own grid: the resting open smile, `^ ^` closed happy eyes,
`> <` squeeze, a one-eye wink (left eye shut, right eye open), the small `o` of surprise, and the
walk / cheer / draw-on-the-floor / wipe poses.

Structural consequences, recorded in `docs/DECISIONS.md`:

* the eraser's cap **is** his sleeve, so the customiser's seven sleeves tint the cap and the default
  `pearl` is the sheet rose (`COLORS.cap`);
* the pencil's barrel widened from 50 to 58 units and the eraser's pill narrowed from 92 to 78, both
  to the sheet's proportions — the collision boxes are untouched, since they were never the art;
* the character outline dropped from 5 to 4 units (detail 3 → 2.6), because the sheet's line is
  thinner than the old pass's.

`art-pass/sheet-match.png` is the pose board, `art-pass/sheet-compare.png` stacks the reference over
this build, and `scripts/preview-sheet.mjs` draws both. `tests/sheet-match.test.mjs` holds the
palette, the mitten and no-fingers rules, the "no sash, no band" rule and the two silhouettes, so the
cast cannot drift.
