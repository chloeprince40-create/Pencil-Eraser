# The Long Desk — the art bible

The game is not set inside a manuscript. It is set on **one enormous artist's desk**, seen as a
handmade cut-paper diorama. The Pencil and the Eraser, **Tilly** and **Mo**, were left out of
their case. They cross the desk, region by region, to get home before the lamp clicks off.

> **One rule defines the look: the only lines on screen are the ones the players draw.**
> Every character, platform and panel is a flat piece of cut card. There are no black outlines.
> Graphite lines appear only where the Pencil has drawn, on faces, and in faint printed grids.

This replaces the old manuscript fiction, the Red Pen antagonist and the DRAFTS style. The game is
still called **Pencil & Eraser** everywhere.

## 1. Identity pillars and voice

1. **Cut, stacked, pinned.** Everything is card with a visible thickness.
2. **Your line is the only line.** Player drawing is the most distinct thing on screen.
3. **Two shapes, one team.** A tall pointed Pencil and a short wide Eraser.
4. **Friendly things have faces.** Hazards and mechanisms never do.
5. **Each region is a different material.**

Voice: warm, short and plain. Examples: "Two phones, one desk." — "Rub away the pink-dotted
paper." — "That page got away. Reconnecting."

There is no villain. The obstacle is the desk itself. The finale is the open pencil case under the
lamp: both characters climb in, the zip closes, and the game reads "Home for tonight" while more
desk is still to come.

## 2. The six regions

| Ch. | IDs | Region | Surface | Props | Ambient motion | Light |
|-----|-----|--------|---------|-------|----------------|-------|
| I | 1–5 | **Cutting Mat** | green `#2C7A6B`, faint white grid | offcuts, ruler, glue stick | an offcut curls | bright morning |
| II | 6–10 | **Pinboard** | cork `#C98F57` | sticky notes, pins, photo corners | a note corner lifts | warm noon |
| III | 11–15 | **Pop-up Theatre** | plum `#5B3A6E` | card curtains, stage flats, clock, envelope, cuckoo house | flats sway on hinges | two stage spots |
| IV | 16–20 | **Drafting Table** | blueprint `#1F4E9C` | set squares, compass, tracing paper | compass arm turns | cool, even |
| V | 21–25 | **Junk Drawer** | kraft `#B98A5A` | rubber bands, spools, stamps, tape | a spool rolls slowly | slanted shaft |
| VI | 26–30 | **Under the Lamp** | indigo `#23264F` | pencil case, sketchbook | lamp glow breathes | warm cone |

The play sheet is a pale tint of the region: `#F1F8F4`, `#FFF6E8`, `#F4EEF9`, `#EAF2FF`,
`#FBF1E2`, `#ECECF8`. Its shape varies by region: a rectangle on the mat, a pinned note on the
board, a stage, a taped drawing, a box lid, an open sketchbook. Regions IV–VI have palettes and
sheets now; their props arrive with their levels.

### Depth layers

| Layer | Content | Rule |
|-------|---------|------|
| 0 Surface | desk material | flat, grain only |
| 1 Far props | 3–5 large objects | low contrast, desaturated 40%, no contact shadow |
| 2 Board | a light card sheet framing the level | calm play area: no doodles behind tiles |
| 3 Play | tiles, doors, ink, characters | full saturation, contact shadows |
| 4 Foreground | 1–2 objects cropped by the corners | outside the level grid always |

Set pieces on levels 13–15 sit on layer 1 at no more than 20% contrast. Ambient motion stays under
two moving props per screen, under 4°, period 6 s or longer, and never on layer 2.

## 3. Art direction

### Construction rules

- Build each object from **1 to 4 flat shapes**.
- Give each shape a **thickness edge**: the same silhouette in the darker shade, offset 4% of a
  tile downward.
- Give each object **one contact shadow**: offset (6%, 9%) of a tile, `rgba(28,36,64,.22)`,
  drawn as a filled path. Never use per-frame `shadowBlur`.
- Light comes from the **upper left** on every screen.
- Cut edges are smooth. **Torn edges are reserved for things the Eraser can rub.**
- Apply grain at 4–6% opacity to card. Apply no grain to faces.
- No outlines, hatching, gloss streaks, gradients on characters, or full-screen vignette.

### Line rules

Lines are allowed for **player ink**, **faces**, and **printed grids on a background surface at
under 20% opacity**. Nowhere else.

### Deleted from the old look

`inkPen` outlines, `paperArm`, `wireLeg`, `shoe`, `hatch`, `gloss`, the Limelight, Courier Prime and
Josefin Sans faces, `drawScreenGrade`, the panel tape pseudo-elements, the APPROVED stamp art and
the red strike-through hazard art. Do not bring them back.

## 4. Characters

### Shared design language

| Element | Rule |
|---------|------|
| Body | The stationery object *is* the body. No separate head or torso |
| Arms | Two short rounded card tabs, each joined by a visible brass split pin. No hands, fingers or gloves |
| Feet | Two small half-discs tucked directly under the body. No legs, no shoes |
| Eyes | Two solid graphite ovals in the upper third, spaced one eye-width apart, each with one white dot. No lids, no lashes, no whites |
| Mouth | One small shape, swapped per expression |
| Cheeks | Two flat discs in a darker body shade, shown for happy and effort |
| Brows | Hidden by default; appear only for focus, worry and frustration |

The Pencil's collision box is 0.58 tile wide and 0.89 tall, feet at `y`; the Eraser's box is the
same. Art overlaps ledges the body does not touch.

### Tilly — the Pencil

- **Personality:** eager planner who starts before thinking and is proud of every line.
- **Silhouette:** tall hexagonal barrel drawn as three flat vertical facets, a wide wooden cone and
  a blunt graphite point.
- **Size:** 0.54 tile wide × 1.20 tall. The barrel top is at 0.89 (the collision top); only the
  cone and point extend above it.
- **Face:** eyes at 70% of body height.
- **Base:** a flat foil band. No pink rubber end: the Pencil does not carry its own eraser.
- **Colours:** `#FFC62E` front, `#FFDA6B` left facet, `#D99A00` right facet and edge; wood
  `#F2C9A0`; point `#25304A`; foil `#AEBBCD`.
- **Acting:** leans toward whatever interests her; her point tips like a nodding head
  (`tipBend`).
- **Signature:** pale ringed wood grain on the cone.

### Mo — the Eraser

- **Personality:** calm, patient fixer; sighs, then helps.
- **Silhouette:** rounded slab with the top-right corner worn into a slant.
- **Size:** 0.72 tile wide × 0.86 tall.
- **Face:** on the bare rubber, eyes at 72% of height.
- **Sleeve:** paper wrap over the lower 38%, never crossing the face.
- **Colours:** rubber `#FF8FA3`, side `#E8677F`, top `#FFB8C4`; sleeve `#2F5BEA` with a white
  stripe.
- **Acting:** squashes like rubber and settles slowly.
- **Signature:** the worn corner; its crumb bumps grow after each rub and reset per level
  (cosmetic only).

### Supporting cast

**Sharp**, a round pencil sharpener, presents tips: mint disc body, a shaving curl for hair and an
open-eyed sleepy smile. **Dot**, a rubber stamp, celebrates a clear: wooden knob head, lilac pad,
hops and leaves a print. Scissors, clips, stamp pads and sticky notes have no faces.

### Expressions

The names are shared with `animation-manager.js` and do not change.

| Expression | Eyes | Mouth | Extra |
|------------|------|-------|-------|
| idle | ovals | small arc | — |
| happy | upward arcs | wide arc | cheeks |
| cheer | upward arcs | open half-disc | arms up |
| curious, eager | tall ovals | small o | lean in |
| focus | short ovals | flat | brows level, cheeks |
| confused | one tall, one short | wavy | one brow up |
| startled | round, 120% | open o | body stretch |
| frustrated | short ovals | small down arc | brows in |
| hurt | closed flat bars | wobble | no crosses, no spirals |

### Animation per character

Driven from the existing pose channels: `squash`, `stretch`, `tilt`, `press`, `breath`,
`armLift`, `tipBend`, `sleeveFlex`, plus `walk`, `tool`, `cheer`, `look`.

| Action | Tilly | Mo |
|--------|-------|-----|
| Idle loop | 2.4 s sway, ±2° | 3.2 s breath, 2% squash |
| Idle variation (every 6–10 s) | doodles a tiny loop in the air | brushes a crumb off the sleeve |
| Walk | quick rocking waddle, ±6° | low roll-hop, 6% squash on contact |
| Jump / land | stretch 8%, land squash 6% | stretch 10%, land squash 18%, two wobbles |
| Tool use | tips forward about 25°, scribbles with the whole body | leans and scrubs side to side |
| Empty resource | looks at her point, shoulders drop | pats sleeve, shrugs |
| Fail | folds flat like card and drops out of view | same |
| Respawn | unfolds from the start position | same |
| At own door | faces partner and waits | same |
| Both at doors | high tap with the partner | same |

The fold-flat replaces the old death spin. Respawn timing does not change.

### Small-size recognition

| Drawn height | Show |
|--------------|------|
| 64 px and up | all detail |
| 32–63 px | body, facets or sleeve, eyes, mouth, arms |
| under 32 px | silhouette, two colours, eyes |

**The silhouettes must be identifiable when filled solid black.** Toppers may extend above the
collision box, up to 1.35 tiles in total. Hide the sticker under 48 px.

## 5. Customization

A look is a **body** plus four attachments, each fixed to an authored anchor point. This reverses
the old "no hats" rule: anchored toppers are part of the new identity, and every body carries the
six anchors `face`, `crown`, `decal`, `armL`, `armR`, `feet`.

| Slot | Layer key | Anchor | Options |
|------|-----------|--------|---------|
| Body | `model` | — | 8 Pencil, 6 Eraser |
| Colour | `finish` / `sleeve` | — | existing IDs, new values |
| Face | `face` | face centre | dot, freckles, round glasses, sleepy-smile, gap-tooth |
| Topper | `topper` | crown | none + per character |
| Sticker | `sticker` | barrel or sleeve | none, star, leaf, comet, cloud, fish |

- **Pencil toppers:** paper boat hat, clip-on tip cap, washi bow, binder-clip crest.
- **Eraser toppers:** paper boat hat, thimble, button pin, leaf-shaped page tab.
- **Pencil only — ink colour** (`ink`): graphite, blue, red, green, violet, sepia. It changes the
  drawn line and the pencil point together.
- Sleepy-smile keeps the eyes open with a softer mouth; never reintroduce heavy lids.
- Do not expose `bite`, `worn`, `collar`, `stamp`, `grade`, `tip`, `barrel`, `cap`, `length` or
  `wrap`; they are internal presets or ignored.

### Bodies

IDs never change, so old saves and tests stay valid. All fourteen bodies draw with their own
silhouette; `tests/looks.test.mjs` renders every body with every face, topper and sticker.

| Pencil ID | Label | Silhouette | Default colour |
|-----------|-------|------------|----------------|
| `hb` | Classic | hexagonal barrel | sunflower |
| `mech` | Clicker | cylinder, top button, side clip, grip bands | cobalt |
| `carpenter` | Builder | wide flat barrel, chisel point | kraft wood |
| `colour` | Crayon | paper-wrapped crayon, rounded point | tomato |
| `charcoal` | Smudge | thick irregular charcoal stick in a paper grip | slate |
| `redEditor` | Two-Tone | red and blue halves, points at top | red/blue |
| `artist` | Brush | soft tuft point, narrow waist | leaf green |
| `gold` | Golden | hex barrel with foil facets | `#F2B705` |

| Eraser ID | Label | Silhouette |
|-----------|-------|------------|
| `school` | Block | slab with worn corner |
| `vinyl` | Snowslab | crisp long rectangle, one slanted end |
| `kneaded` | Dough | soft asymmetric blob |
| `charcoal` | Night | tall rounded square, slate |
| `chalk` | Board | wide wooden back with a felt base |
| `ink` | Duo | two-colour wedge |

Dough and Snowslab may break the 0.72 width by at most 0.06 tile. Collision stays identical for
every body.

### Unlocks

Total stars come from the existing save (45 with 15 levels).

| Stars | Unlock |
|-------|--------|
| 0 | Classic, Block, Clicker, Snowslab, all colours, dot face, 1 sticker |
| 3 | paper boat hat, freckles |
| 8 | Builder, Dough, 2 stickers |
| 14 | Crayon, Night, round glasses |
| 20 | Smudge, Board, second topper |
| 27 | Two-Tone, Duo, gap-tooth, remaining stickers |
| 35 | Brush, sleepy-smile, remaining toppers |
| 45 | Golden |

The TV's `looks` broadcast includes the unlocked list. The TV ignores a locked choice; a saved
look that is now locked stays usable.

### Phone customize screen

Preview at 34% of viewport height, idling; test buttons for walk, tool and cheer; five tabs
(ink colour sits inside Colour); cards three per row, at least 96 px square, each drawing the real
combination. Selected: 4 px cobalt ring, white check badge, card raised 4 px. Locked: silhouette
plus "Needs 8 stars"; tapping wiggles the card and the preview does not change. Swap: old part
slides off in 120 ms, new part drops onto its anchor in 180 ms with one squash. "Ready" is pinned
to the bottom. The same look appears on the TV, pad, HUD portraits, level-cleared screen and final
cover.

## 6. Gameplay objects

Each object must be identifiable by shape without colour.

| Code | Object | Look | Feedback |
|------|--------|------|----------|
| `#` | Wall | stacked corrugated card, dark region shade, merged across tiles | none |
| `p` | Rubbable paper | white card, torn edge, pink dotted inner border | crumbs, edge retreats |
| `f` | Crumbling | tissue with perforations | perforations open, then it flutters down |
| `i` | Fixed marker | solid navy marker slab, rounded ends | none |
| Player ink | Drawn line | graphite stroke with grain | wet sheen 300 ms, then matte |
| `=` `o` | Stamp pad | low tin; pencil icon on yellow, eraser icon on pink | sinks 8% |
| `g` | Gate | large paper clip | slides up with a click |
| `^` | Hazard | open safety scissors, rounded blue handles, points up | snip every 2.4 s; no gore |
| `b` | Bounce | rubber band across two pins | stretch and snap |
| `u` | One-way ledge | ruler with tick marks and up chevrons | small dip |
| `n` `m` | Portal pair | two envelopes with matching stamp shapes | flap opens; character folds in |
| `t` | Timed gate | binder clip with a shrinking ring | ring turns red in the last second |
| Pencil door | Goal | yellow zip pouch, pencil emblem | unzips |
| Eraser door | Goal | pink zip pouch, eraser emblem | unzips |

Both doors replace the old drawn arch and dark hole. Doors are never blank arches or holes.

## 7. Visual design system

The Canvas copy of these values is `theme.js`; the DOM copy is the `:root` block in `styles.css`.
Change a token in both places, never in one.

### Colour

| Token | HEX | Use |
|-------|-----|-----|
| `--graphite` | `#25304A` | text, faces, ink |
| `--paper` | `#FFFFFF` | panels |
| `--paper-shade` | `#DDE3EE` | panel thickness |
| `--pencil` / `-hi` / `-lo` | `#FFC62E` / `#FFDA6B` / `#D99A00` | Pencil |
| `--eraser` / `-hi` / `-lo` | `#FF8FA3` / `#FFB8C4` / `#E8677F` | Eraser |
| `--action` / `-lo` | `#2F5BEA` / `#1F3FB0` | primary buttons |
| `--go` | `#1E8A5A` | ready, success |
| `--alert` | `#D63B3B` | danger, errors |
| `--mat` | `#2C7A6B` | chapter I, default background |
| `--lamp` | `#FFD978` | glow, stars on indigo |

Region colours are in section 2. **Yellow means Pencil and pink means Eraser** across plates,
doors, meters and headers; never use either for scenery. Always pair them with an icon.
Alternative body colours change the character only; role markers stay yellow and pink, shown as a
small base disc under each character.

Finishes: `honey #FFC62E`, `vermilion #F2603B`, `pine #3C9A5F`, `midnight #2E3F7A`,
`ebony #4A4F63`, `cedar #D49A62`, `cobalt #2F6FD6`, `burgundy #9C3D62`.
Sleeves: `pearl #2F5BEA`, `vinyl #19A7A0`, `monolith #3B3F55`, `sage #7DB36A`, `cream #FFF0C2`,
`charcoal #555A6B`, `kraft #B98A5A`.

### Typography

- **Display:** Bricolage Grotesque 700–800 for titles, numbers and buttons.
- **Body:** Atkinson Hyperlegible 400/700 for everything else; it stays legible across a room.
- Scale at 1080p: 24, 32, 44, 60, 96, 140. Phone: 14, 16, 20, 28, 40.
- Sentence case. No tracked all-caps labels. No text shadows.
- Line height 1.25 for headings, 1.45 for body.
- Await `document.fonts.ready` before drawing text to Canvas.

### Shape, edge, shadow

- Radii: panel 20 px, button 14 px, tag 8 px. One corner of each panel is folded (24 px).
- Borders: none. Separate with value contrast and thickness.
- Thickness: 6 px on TV panels and buttons, 4 px on phone.
- Shadow: `0 10px 0 rgba(28,36,64,.18)` for panels; none for text.
- Spacing steps: 4, 8, 12, 16, 24, 32, 48, 64.
- Text contrast reaches 4.5:1; large text and controls 3:1.

### Components

| Component | Rules |
|-----------|-------|
| Primary button | cobalt, white text, 6 px `-lo` edge, 64 px TV / 56 px phone |
| Secondary button | white, navy text, shade edge |
| Disabled | flat `#DDE3EE`, text `#6B748C`, no edge |
| Focus | 4 px ring: `#25304A` on light, `#FFD978` on dark |
| Panel | white, folded corner, one pin only on notes |
| Tag | card label with a punched hole |
| Icon | filled cut shapes on a 24 px grid, 2 px radius, no strokes |

### Motion

| Token | Value | Use |
|-------|-------|-----|
| press | 80 ms ease-out | buttons |
| quick | 160 ms `cubic-bezier(.2,.8,.2,1)` | hover, meters |
| place | 260 ms `cubic-bezier(.2,1.25,.4,1)` | cards arriving |
| travel | 420 ms ease-in-out | screen changes |

Card moves on hinges and pins; rubber squashes, wood and card barely do. One overshoot at most,
no looping bounce on UI. Honors `prefers-reduced-motion` in CSS and in Canvas: no shake, parallax,
ambient props or falling chips; folds and pans become 120 ms fades.

## 8. Review checklist

1. No black outlines, gloves, wire legs, shoes, heavy lids or marquee type anywhere.
2. Only player ink, faces and faint printed grids are lines.
3. Pencil and Eraser read at 32 px, in greyscale, and as solid black silhouettes.
4. Rubbable, fixed, crumbling and wall tiles are told apart without colour.
5. No UI covers a hazard, door, pad or character during play.
6. The game is called "Pencil & Eraser" on every screen and in the page title.
7. A chosen look matches on TV, phone, HUD and end screens.
8. `npm test` passes and the physics digest is unchanged.

## 9. Status

Phase 1 and the Phase 2 restyle are both in the tree:

- `theme.js` and `styles.css` carry the Long Desk tokens and the two typefaces.
- `characters.js` draws Tilly, Mo, Sharp and Dot as flat cut card with authored anchors; all
  fourteen bodies, five faces, nine toppers and six stickers render.
- `protocol.js` and `unlocks.js` own the five look slots and the star gates, with absent layers
  defaulting for old saves.
- `board-renderer.js` draws the surface, far props, play sheet, corrugated card walls, pink-dotted
  paper, fixed ink and the ruler shelf, for the TV, the phone pad and the level thumbnails.
- `app.js` draws the objects as card (stamp pads with emblems, safety scissors, binder clips,
  rubber bands, zip-pouch doors, chalk-ring portals), the five screens, the customiser and the
  clear/cover cinematics.
- `docs/phase1/` holds the approval sheet: lookbook, expressions, silhouettes, a static mock and
  two live board renders.

Preview scripts:

- `node scripts/preview-lookbook.mjs [out.png]` — every body, colour, face, topper and sticker
  with its star price.
- `node scripts/preview-characters.mjs [out.png]` — expressions, silhouettes, sizes, motion.
- `node scripts/preview-mock.mjs [out.png] [levelId]` — one static level mock in the new style.
- `node scripts/preview-board.mjs [levelId] [out.png] [frames]` — the live board, no browser.
