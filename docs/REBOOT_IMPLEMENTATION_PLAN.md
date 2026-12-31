# Reboot implementation plan

## Branch and safety

All reboot work lives on reboot/new-art-direction. The main branch is the protected baseline and is not modified by this milestone. Do not merge until the prototype has passed the repository test suite, level validation, client smoke test and manual two-phone/TV review.

## Milestone 1 — identity foundation (this commit)

- Publish the Long Desk reboot art bible.
- Add a detailed implementation sequence and acceptance gates.
- Add additive palette, material, world-art and motion tokens to theme.js.
- Add deterministic keyframe clip primitives and two example acting clips.
- Preserve all existing IDs, legacy theme exports, physics, protocol, save format and level definitions.

## Milestone 2 — first playable vertical slice

1. Capture current level 1 screenshots and animation timings as a baseline.
2. Redesign Tilly and Mo as authored layered character assets while preserving their existing look IDs and anchors.
3. Integrate animation clips into the current animation director through a presentation-only blend layer.
4. Replace generic graphite and rubber feedback with material-specific contact, stroke, scrub, crumb and dust effects.
5. Rebuild the Cutting Mat environment with hero props, layered depth and warm directional light.
6. Redesign the level 1 HUD and phone controller without changing their input contract.
7. Review at target TV size, phone size, reduced motion and low-end performance.

## Milestone 3 — production pipeline

- Establish asset naming, dimensions, export settings, atlas rules and source-file ownership.
- Build reusable material renderers and a small set of high-quality prop families.
- Add ambient environmental animation and scene transitions.
- Add audio families and chapter-specific music arrangements.
- Expand the approved treatment across the remaining regions.

## Milestone 4 — full game pass

- Audit all existing levels and world definitions against actual playable content.
- Update stale documentation only after verifying the source of truth.
- Add remaining content as a separate scope from the visual reboot.
- Run regression tests for physics, protocol, saves, input, rendering and multiplayer.
- Create a release candidate and obtain manual sign-off before merge.

## Engineering guardrails

- Do not change collision dimensions or physics constants as part of visual work.
- Do not rename protocol messages, player roles, saved look IDs or level IDs.
- Keep simulation state authoritative; animation is presentation-only.
- Keep random visual variation seeded or optional so tests and previews remain deterministic.
- Respect reduced-motion settings and avoid per-frame unbounded allocations.
- Add new renderer behaviour behind existing public APIs until a full integration is tested.

## Definition of done for the first vertical slice

- One complete level demonstrates the new character design and world treatment.
- Tilly's draw and Mo's erase actions are visually distinct and satisfying.
- Jump, land, walk, idle and tool-use acting have readable key poses.
- TV and phone UI share the new art language.
- Existing gameplay and two-player synchronisation remain unchanged.
- Automated tests, level validation, build and manual smoke checks pass.
