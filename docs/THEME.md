# The Midnight Reel — the art bible

The game is not set inside a manuscript. It is set on **one enormous artist's desk** that, at
midnight, becomes a hand-inked cartoon. The Pencil and the Eraser, **Tilly** and **Mo**, sit down to
watch a reel and **the Blot** steals the last frame. They chase him through six reels to get it
back. The game is still called **Pencil & Eraser** everywhere.

> **One rule defines the look: everything is drawn in ink.** Every character, hazard and prop is a
> flat fill inside a 5-unit `#1B1410` outline, with one shadow shape on its right and one small
> white highlight on its upper left. The line boils: three fixed offsets, swapped eight times a
> second.
>
> This is the Midnight Reel build spec (31 Dec 2026) §2–§4. It replaces the Long Desk cut-card
> rules: outlines, gloves, legs, shoes, hats and bosses are required now, not forbidden. §0.7 of
> that spec lists exactly which old assertions were deleted with them.

The desk is still the setting, the six regions are still the reels, and every character is original:
never copy Cuphead or any other studio's cast.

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
- Ink outline, 5 units on characters and hazards (140 units = 1 tile), 3 units on inner detail,
  0.035 of a tile on props, and none in backgrounds.
- One shadow shape on the right of every silhouette and one small white highlight on its upper
  left. No gradients on characters, no `shadowBlur`, no per-frame gradients anywhere.
- The boiling line: three fixed offsets of at most one unit, eight swaps a second, seeded off the
  game clock and frozen under reduced motion.
- Hatching and gloss streaks are still refused: the shadow is one flat shape, the highlight one bar.

### The print (§2.2)

Every frame goes through `film.js`, in screen space, once:

| Pass | Value |
|------|-------|
| Grain | three 256×256 seeded tiles, cycled at 12 fps, alpha 0.06, tiled with one cached pattern |
| Vignette | one cached radial gradient, edge alpha 0.35, rebuilt only when the canvas resizes |
| Gate weave | `sin(t·7.1)·1.2` px across, `sin(t·5.3)·0.8` px down, off under reduced motion |
| Dust | up to 2 specks or scratches a second, each 80 ms, seeded per half-second |
| Flicker | cream at `0.015 + 0.015·sin(23t)` |

Reduced motion drops the weave, the flicker and the dust, and holds one grain tile at half strength:
the print still reads as a print, it just stops moving.

### The six reels (§1, §2.3)

Four layers move against the camera — sky/wall 0.1, far silhouettes 0.3, mid props 0.6, dark
foreground corners 1.2 — and every static layer is cached into an offscreen canvas. Mid props
squash 4% on each beat of the reel's own tempo. Background art has no outlines and no gradients.

| Reel | Far | Mid (alive) | Foreground |
|------|-----|-------------|------------|
| I Cutting Mat, 120 BPM | window, sleepy moon | lamp nods, glue hiccups, sharpener grinds its teeth | ruler end, rolled tape |
| II Pinboard, 144 BPM | cork hills, pinned postcards | sticky notes wave, pushpins blink, yarn poles sag | passing pushpins |
| III Theatre, 108 BPM | red curtains, rooftops | cardboard moon on a string, thimble audience bobbing | thimble heads |
| IV Drafting Table, 96 BPM | white-line city, drawing itself | gears turning, protractor sun rising | T-square edge |
| V Junk Drawer, 160 BPM | drawer walls, huge keyhole | buttons dancing, battery yawning, band twanging | spools |
| VI Under the Lamp, 120→168 | the lamp's cone | projector reels spinning, film strips swaying | pencil case |

Play geometry is themed per reel, always a step darker than its sky: mat slabs, cork blocks with
pins, stage planks, drawing boards, matchboxes, film cans — one ink outline around each group, none
between neighbouring tiles. `p` sheets are taped paper with a torn edge and rub holes cut clean
through to the reel. `^` is a pair of scissors that snap on the beat.

### Line rules

Ink outlines are the house style now. Player ink is still the loudest line on the board; backgrounds
still carry no outlines at all, so the play space reads instantly against the cast.

### Deleted from the old look

`smoothness` rules that banned gloves, legs, shoes and hats. `paperArm`, `wireLeg`, `hatch`, `gloss`,
the Limelight, Courier Prime and Josefin Sans faces, `drawScreenGrade`, the panel tape
pseudo-elements, the APPROVED stamp art and the red strike-through hazard art stay deleted.

## 4. Characters

### Shared design language

| Element | Rule |
|---------|------|
| Body | The stationery object *is* the body. No separate head or torso |
| Outline | 5 units of `#1B1410` around every shape; 3 units on inner detail |
| Arms | Noodle arms: a quadratic limb 11.5 units of cream in a 2.5-unit ink rim, ending in a glove |
| Gloves | One traced silhouette: a 26-wide palm, three fingertip arcs joined by rounded valleys, a thumb bump and a short cuff. Shapes: open, fist, point, grip, splay, thumb |
| Legs | Noodle legs, 13 units of cream in a 2.75-unit rim, from the hip to a bean boot 34 × 13 on a 5-unit sole, with a welt, a toe cap and two laces |
| Eyes | Flat ink ovals, 12.4 × 17.2, with one round catchlight (and a small echo at full detail) |
| Mouth | Six mouths: smile, grin, o, wobble, grit, sly — plus a small x for hurt |
| Cheeks | Two flat rose discs, shown for happy and effort |
| Brows | Two 3-unit arcs, 17.5 units above the eye line, that carry the expression |

Draw order is fixed: back arm → back leg → front leg → body → face → accessories → front arm. The
front arm is last so the glove always reads against the body.

The Pencil's collision box is 0.58 tile wide and 0.89 tall, feet at `y`; the Eraser's box is the
same. Art overlaps ledges the body does not touch.

### Tilly — the Pencil

- **Personality:** eager planner who starts before thinking and is proud of every line.
- **Silhouette:** tall hexagonal barrel drawn as three flat vertical facets, a sharpened wooden cone
  and a slim graphite point with a rounded tip.
- **Size:** 1.20 tiles tall; the collision box is still 0.58 × 0.89 and the art overhangs it.
- **Geometry (local units):** hex barrel 50 wide from −44 to −130, wood cone to −164, graphite tip
  to −172 with a floppy cowlick. Pink eraser end −36 to −44 worn like shorts, ferrule band −44 to
  −54.
- **Face:** eyes at −108; gloves rest at (±42, −62); legs at (±12, −36).
- **Colours:** `#FFC62E` front, `#FFDA6B` left facet, `#D99A00` right facet and edge; wood
  `#E8C39A` with a lit `#F5D6B4` plane and a `#C2946A` shadow plane; point `#3B3543` with a
  `#6E6878` facet; foil `#BFC9D6`.
- **Acting:** leans toward whatever interests her; her point tips like a nodding head
  (`tipBend`).
- **Signature:** pale ringed wood grain on the cone.

### Mo — the Eraser

- **Personality:** calm, patient fixer; sighs, then helps.
- **Silhouette:** rounded slab with the top-right corner worn into a slant.
- **Size:** 0.86 tile tall; the collision box is still 0.72 × 0.89.
- **Geometry (local units):** block 92 wide from −27 up to −114, corners rounded, with the two
  short hose legs and rose sneakers showing under the body. A rose cap covers the top third and
  folds up into one soft point at each outer corner; the inner face of each point is copy paper.
- **Face:** eyes at −82 (just clear of the cap's hem at −84); mouth at −65; band top at −52; gloves
  rest at (±56, −50); legs at (±20, −27).
- **Sleeve:** a thick teal band across the middle (17 units), never crossing the face; its colour is
  the player's chosen sleeve.
- **Colours:** body copy paper `#F7E8D2` with a `#D9C4A6` shadow on the right 22%; cap rose
  `#F0A0AE` with a `#D67C8E` hem; band `#3C8C86` between `#5AA8A0` and `#276A65`.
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
collision box, up to 1.45 tiles in total (Tilly's tip sits at −172). Hide the sticker under 48 px.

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

Finishes: `honey #E9A63C`, `vermilion #F2603B`, `pine #3C9A5F`, `midnight #2E3F7A`,
`ebony #4A4F63`, `cedar #D49A62`, `cobalt #2F6FD6`, `burgundy #9C3D62`.
Sleeves: `pearl #3C8C86`, `vinyl #19A7A0`, `monolith #3B3F55`, `sage #7DB36A`, `cream #FFF0C2`,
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

1. Every character and hazard has its 5-unit ink outline; inner detail is 3 units; backgrounds have
   none.
2. Nothing uses a gradient or `shadowBlur`; shadow is one flat shape on the right, highlight one bar
   on the upper left.
3. Pencil and Eraser read at 32 px, in greyscale, and as solid black silhouettes.
4. Rubbable, fixed, crumbling and wall tiles are told apart without colour.
5. No UI covers a hazard, door, pad or character during play.
6. The game is called "Pencil & Eraser" on every screen and in the page title.
7. A chosen look matches on TV, phone, HUD and end screens.
8. `npm test` passes and the physics digest is unchanged.

## 9. Status

**Milestone 2 of the Midnight Reel is in the tree:** `film.js` is the print above (grain, vignette,
weave, dust, flicker, all seeded and all still under reduced motion), `reel.js` is the six-reel music
clock (120/144/108/96/160 BPM and reel VI's build to 168), and `backdrop.js` paints the four
parallax layers of each reel with cached static layers and mid props that squash on the beat.
`board-renderer.js` no longer paints a blank sheet or a thick frame: the board layer is transparent,
the reel shows through it, blocks are themed per reel and `p` sheets carry torn edges and rub holes.
Proof: `node scripts/preview-reels.mjs` writes `docs/milestone2/reels.png`; `preview-board.mjs`
renders levels 1, 6 and 11 into the same folder.

**Milestone 1 of the Midnight Reel is in the tree:** `characters.js` is the rubber-hose cast above
(noodle limbs, gloves, bean shoes, pie eyes) and `animation-clips.js` is the §4 clip sheet — 18 clips
of hand-held drawings at 12 a second, driven off the animation manager's state table. Proof sheets:
`node scripts/preview-clips.mjs` writes `docs/milestone1/clips-pencil.png`, `clips-eraser.png` and
`faces.png` (eight drawings per clip).

Phase 1 and the Phase 2 restyle are still in the tree:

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

### Actors (§2, §7)

Actors are drawn from Canvas 2D paths only, in the print's palette, with the 3-unit ink outline the
cast uses and no outline inside a shape:

| Actor | Art | Palette |
| --- | --- | --- |
| `chase` | a sharpener's grinding face with square teeth and wood curls | dusty blue face, mustard curls |
| `drop` | a grumpy mug that leaves coffee rings, with a growing floor shadow as its warning | rose body, plum drip |
| `fly` | a staple with two prongs and a dashed warning mark | dusty blue |
| `hand` | a 0.3-thick arm with a ball at the tip | cream arm on a mustard ball |
| `spin` | a solid ink arm, standable, never erasable | ink |
| `zone` | a belt with drifting arrows, or glue that shines until rubbed | teal, plum |
| `tiles` | the block code the actor stamps, flashing for 1.5 s before it changes | mustard |
| `dark` | darkness with a lit circle per character, and every ink line lit | near-black with cream light |
| `boss` | two scissors in bonnets, the rivet at the pivot, dazed stars when it is jammed | teal → plum → tomato as it takes hits |

An inkwell is a small ink bottle with a brass cap at x 3 (and x 26 when 48 wide), ringed by its
cooldown so a player can see when it will pay again.
