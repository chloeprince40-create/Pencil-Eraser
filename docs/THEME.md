# DRAFTS — the world bible

The game is not set on a desk with paper tiles. It is set **inside a manuscript that is still
being edited**. The screen is a page. The page has rules, margins, struck-out words and notes in
the margin. Pencil and Eraser are the two editorial acts that keep a draft alive.

> **Insertion** is the Pencil's job. **Deletion** is the Eraser's. A draft only moves forward when
> both happen, which is why the game is co-op.

Everything below follows from that sentence. If a piece of art, a sound, a symbol or a piece of UI
cannot be explained as *a mark on a manuscript*, it does not belong in the game.

---

## 1. The fiction

A manuscript is being prepared for a final proof. Between drafts it has been marked up: words
inserted, words struck, whole paragraphs shuffled into the margin. Something in the document has
decided it is finished — it is **the Red Pen** — and it is closing the manuscript down, page by
page. Pencil and Eraser are the last two marks still moving in it. Each level is a passage they
have to get through before the revision lands.

The chapters are the state of the document, not places:

| # | Chapter | What the page looks like |
|---|---------|--------------------------|
| I | **The First Pass** | clean ruled paper, a few graphite marks |
| II | **Marginalia** | notes crowding the margins, arrows, numbered insertions |
| III | **The Struck Page** | long red strikethroughs, whole passages deleted |
| IV | **The Red Pen** | heavy red correction, the editor's hand is present |
| V | **Rewrite** | pasted slips of paper over the old text, seams everywhere |
| VI | **Final Proof** | almost everything struck out; the page is going blank |

The finale is a page with nothing left on it but the two of them.

## 2. The marks are the iconography

No generic game symbols. Every signal in the world is a real editorial mark:

| Game element | Mark it wears |
|---|---|
| Pencil door (goal) | a drawn doorway with a **caret** (`^`, "insert here") above it |
| Eraser door (goal) | a **rubbed hole** in the page, torn fibres, dust at the edge |
| Spike / hazard | a **struck-through** line — red slash with a graphite underline |
| Pressure plate | an **ink stamp** square, the kind a proof is initialled with |
| Gate | a **paper clip** holding two pages shut |
| Dried ink wall | a **blot** that soaked through the page from the other side |
| Crumbling paper | a **pasted slip** that lifts after a beat |
| Bounce pad | a **coiled spring** from a notebook binding |
| Portal pair | **cross-reference marks** (`↔` and the number of its twin) |
| Timed clip | a **binder clip** with a countdown printed on it |
| One-way ledge | a **fold** in the paper — you can come up through it, not down |

The symbols must look drawn, not printed: two strokes that do not quite meet, a slight wobble, a
spot where the nib pressed harder.

## 3. Materials and palette

A manuscript has four materials. Nothing else is allowed on screen.

| Material | Use | Colour |
|---|---|---|
| Paper | backgrounds, tiles, doors, UI panels | `#FFFCF2` → `#F6E6C4`, shadow `#D9C49A` |
| Graphite | outlines, text, the Pencil, structure | `#2A2A30`, mid `#5A5A66`, pale `#9A9AA6` |
| Correction red | the Red Pen, hazards, gates, warnings | `#C4362F`, deep `#8E1F1B` |
| Eraser dust | erasures, soft particles, death | `#F3D3DC`, `#E9B9C7` |

Ruled lines are `rgba(90,120,160,.18)`; the margin rule is `rgba(196,54,47,.45)`. The desk is a
blotter, not a varnished table: keep it muted so the page stays the brightest thing on screen.

No rainbow, no neon, no saturated toy colours. If a screen needs emphasis, it gets **red**, because
red is what the editor uses.

## 4. Movement language

The whole scene behaves like a drawing that is not finished, and it is what makes the game feel
alive without expensive assets:

- characters **wobble** at rest, and their outlines redraw slightly out of register (two passes,
  a hair apart);
- landings **squash** the body and shake loose a puff of the material it is made of;
- ink **spreads** a fraction of a pixel while it settles, then holds;
- eraser dust **rises** and fades rather than falls;
- doors, gates and plates **wobble on the spot** like they were drawn there;
- UI panels are **drawn in** (a stroke that traces the border) rather than fading in;
- camera breathing is small; impacts kick the frame, and the page settles.

## 5. Sound

One instrument family per material, so a player can hear which chapter they are in with their eyes
closed:

| Chapter | Instruments | Percussion |
|---|---|---|
| I The First Pass | piano, pencil tap | paper ticks |
| II Marginalia | plucked strings, page turns | soft brushes |
| III The Struck Page | low strings, dry wood | struck paper |
| IV The Red Pen | brass, detuned music box | typewriter keys |
| V Rewrite | marimba, tape hiss | torn paper |
| VI Final Proof | one piano note, room tone | almost nothing |

Effects follow the same rule: **scratch** (graphite), **rub** (eraser on paper), **tear**, **clip
snap**, **stamp thump**, **page turn**. No synthetic "game" bleeps; if it does not sound like it
happened in a stationery drawer, it is wrong.

The menu track is the same manuscript theme played clean — before the edits start.

## 6. Customisation: models, not dress-up

The mistake to avoid is "hat + glasses + accessory", which produces combinations that look bizarre
because they were never designed to be a character. A pencil and an eraser are *objects with
types*, so the player chooses a **model**, and a model changes silhouette, material, particles and
idle motion together:

**Pencil models** — HB, mechanical (metal barrel, clicker, tiny lead tube), carpenter (flat oval
body, wide chisel lead), charcoal (matte black, sheds dust), coloured (stained tip, pigment
flecks), red-and-blue checking pencil (two leads), gold (engraved bands).

**Eraser models** — pink school (block, sharp corners), kneaded (soft blob, squashes when it
walks), vinyl (hard, sharp, clean edges), chalk (dusty board eraser, leaves a trail), ink eraser
(dark, slightly greasy sheen), art black (matte, worn asymmetrically).

Within a model, only choices that model actually has: lead grade for graphite models, wear for the
eraser, wrap/tape for the barrel. Nothing that is not part of a pencil.

## 7. Definition of done for a chapter

A chapter is themed when all of these are true — the checklist a reviewer runs:

1. the page's state matches the chapter (marks, struck text, margin crowding);
2. the tiles read as paper/slip/blot, never as generic blocks;
3. both doors are marks from the table above;
4. the chapter's hazard is an editorial mark, and its sound matches its material;
5. the music is that chapter's family, and the SFX are that family's friction sounds;
6. the HUD shows the draft number, and the level select groups by chapter;
7. every icon in the level's tip card is a mark the player has already seen on the page.
