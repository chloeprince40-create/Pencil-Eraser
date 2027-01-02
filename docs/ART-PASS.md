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

The pass above redrew the cast from a written description. This pass redraws it from the reference
sheet the user supplied — six scenes, two leads — and treats that sheet as the art authority, ahead
of every earlier description. If the sheet and an older paragraph disagree, the sheet wins.

| Area | Before | Now (the sheet) |
|------|--------|-----------------|
| Pencil tip | Wood cone with a thin lead splinter | A pale wood collar with a *peeled* hem of four shallow scallops, then a fat graphite cone: 30% of the exposed tip is lead, 12 units wide at its base |
| Pencil body | Straight-sided slab | Widest at the shoulder, tapering to the foot, three flat planes (lit left, front, shaded right) |
| Pencil sash | A thin teal diagonal | A thick teal band, high on the left and low on the right, inked along both edges and clipped to the barrel so no line strays onto the background |
| Limbs | Cream in a heavy ink rim, reading as dark rods | Dark hose — one colour, 8 units on the arms, 9 on the legs, rim at half the body outline |
| Hands | Traced palm with fingertips | White mitten: one pocket, one thumb bump, a turned-back cream cuff, one crease. No fingers anywhere |
| Feet | Bean boots on a welt | Sneakers: a chunky coloured upper, a cream sole that wraps up over the toe, a cream ankle pad, one side stripe, one lace |
| Eraser body | Pink rubber slab with a blue paper sleeve | Copy paper, with a rose cap over the top third and a thick teal band across the middle |
| Eraser cap | A flat band with a cream label | A folded cap that rises into one soft point at each outer corner, cream inside each point — the sheet's silhouette |
| Eraser legs | Hidden behind the block | Short hose legs and rose sneakers under the body, so the block sits on its feet |
| Palette | Pastel honey, blue sleeve, pink rubber | Saturated sheet colours: honey `#E9A63C`, teal `#3C8C86`, rose `#F0A0AE`, copy paper `#F7E8D2`, wood `#EBD6B2`, lead `#33302E` |

Faces follow the sheet too: two solid ink ovals with one catchlight, two rose cheek dots, no brows
unless a pose asks for one, and the sheet's expression set is available to clips and poses —
`eyes: 'squeeze'` (`> <`), `eyes: 'squint'`, the closed-arc `happy` eyes and the open `grin` with its
tongue.

Two structural consequences, both recorded in `docs/DECISIONS.md`:

* the eraser's band **is** the sleeve, so the default sleeve is now the sheet teal (`COLORS.band`);
* the eraser sits 7 units higher off the floor (`bottom` −27 on every body) so his hose legs show.

The comparison board is `art-pass/sheet-match.png`, drawn by `scripts/preview-sheet.mjs`: the eight
sheet scenes (walk, wave, squeeze, wink, jump, grin, draw, wipe) plus the gameplay ladder at
0.5× and 0.85×. `tests/sheet-match.test.mjs` holds the palette, the mitten rule, the no-fingers rule
and the two silhouettes, so the cast cannot drift back.
