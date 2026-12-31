# Milestone 2 — character and material vertical slice

## Implemented in this branch

### Tilly
- Added a narrow lacquer catchlight that follows the pencil barrel.
- Added restrained wood-grain cuts on the exposed sharpened section.
- Added a tiny lead-point response during non-reduced-motion animation.
- Kept the existing model geometry, role ID, look IDs, anchors and collision footprint.

### Mo
- Added a soft inset rubber bevel highlight.
- Added a worn-corner mark and subtle compression crease on the high-detail pass.
- The wear response can scale with the existing rub count.
- Kept the existing model geometry, role ID, look IDs, anchors and collision footprint.

### Material effects
Added dedicated profiles for graphite stroke dust, rubber crumbs, wood shavings and paper fibres. They reuse the existing bounded particle pool and renderer; no new unbounded effect system was introduced.

### Coverage
- Extended character renderer source-level coverage for both material signature passes.
- Added FX profile tests for shape, drag and lifetime differences.
- Added a vertical-slice Canvas render test for both characters and a bounded-particle test.
- Added the vertical-slice test file to the standard npm test script.

## Still required before calling the vertical slice complete

This is the first character/material pass, not yet the finished level-one art overhaul. Remaining work:
1. Replace or substantially redraw the full Tilly and Mo silhouettes and facial acting with reviewed production artwork.
2. Integrate authored animation clips into the director with state-safe blending and pose review.
3. Build the Cutting Mat scene with layered depth, hero props and directional lighting.
4. Redesign the TV HUD and phone controller in the same visual language.
5. Run npm test, level validation, production build and manual TV/two-phone checks.

## Safety
No gameplay mechanics, physics, collision dimensions, saved-look IDs, level IDs or multiplayer protocol were intentionally changed.