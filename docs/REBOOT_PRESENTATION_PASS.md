## Reboot milestone 4 — cast, Cutting Mat and device surfaces

### Character silhouettes

The default Tilly barrel now uses a softly tapered, six-sided lacquer profile rather than a generic rounded rectangle. Mo's default school-rubber body now has a subtly asymmetric, worn shoulder and a softer lower contour. Existing model keys, look IDs, anchors, face locations, and collision footprints remain unchanged; alternate pencil and eraser models keep their own authored silhouettes.

### Cutting Mat environment

The full-board surface now reads as a layered craft cutting mat: a pressed outer edge, inset face, quiet registration/stitch marks, corner fasteners, and a restrained warm desk-lamp pool. The level sheet and gameplay tiles remain above this backdrop and retain their existing coordinates and collision/render logic.

### TV and phone UI

The HUD tags, meters, phone join panel, draw pad, role meter, and movement buttons receive a tactile studio finish with layered paper surfaces, pressed edges, quieter shadows, and more deliberate responsive sizing. This is a styling pass; element IDs, button semantics, and app event wiring are unchanged.

### Validation

Added source-level regression tests for the signature silhouettes, layered mat and device styling. Tests have not been executed in this session. Before merging, run npm test, npm run validate:levels, npm run build, and npm run smoke:client; then visually inspect the TV board and both phone roles on real target sizes.
