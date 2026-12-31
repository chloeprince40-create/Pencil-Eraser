# The Long Desk — reboot art bible

Status: approved direction for the first visual prototype  
Scope: presentation and content direction; existing gameplay, physics, save data and multiplayer protocol remain authoritative.

## Creative promise

Pencil & Eraser is a magical miniature universe built from the tools and scraps of an artist's desk. It should feel like a handcrafted stop-motion set photographed with the warmth and clarity of a premium animated short: tactile materials, expressive acting, readable silhouettes and purposeful staging.

The identity is not generic cartoon stationery and is not an imitation of Cuphead. The reference is the discipline behind memorable animation: unmistakable silhouettes, authored poses, strong timing, controlled exaggeration and a coherent world.

## Five non-negotiable pillars

1. **Handmade scale.** Every environment is a miniature set. Paper has thickness and fibres; cardboard has cut edges; cork is porous; metal catches a restrained highlight; rubber compresses.
2. **Character acting.** Tilly and Mo communicate with posture, eye direction, anticipation and follow-through, not only facial expressions.
3. **Create versus erase.** The two-player mechanic must be visible in the material language: graphite is deposited, rubber physically removes it, and both actions leave readable evidence.
4. **Cinematic clarity.** Lighting, camera and effects support the play space. Gameplay silhouettes and hazards always win over decoration.
5. **Six distinct places.** Every region has a recognisable palette, key prop, ambient motion and lighting signature.

## Identity palette

| Role | Colour |
| --- | --- |
| Deep ink / primary contrast | #24283D |
| Warm paper | #F5E9D1 |
| Paper highlight | #FFF8EA |
| Graphite | #55545B |
| Tilly / pencil yellow | #F6C85F |
| Mo / eraser pink | #F18CA5 |
| Poppy accent | #E85D4A |
| Desk teal | #286D68 |
| Magic lavender | #9C83C7 |
| Mechanical brass | #C69B55 |
| Night environment | #20243F |
| Lamp light | #FFD98A |

Use warm paper and dark ink as the neutral foundation. Yellow and pink identify the protagonists, not every object. Poppy, teal, lavender and brass are accents with semantic jobs. Maintain contrast on TV at a distance and on small phone screens.

## Character direction

### Tilly — the pencil

- Tall, lively and slightly asymmetrical; the sharpened wooden point is her signature silhouette.
- Warm yellow lacquer, visible wood at the tip and a graphite point that can flex during drawing.
- Face has large readable eyes, mobile brows and a mouth with clear shape changes.
- Arms and feet are short but expressive; hands and feet must have readable contact poses.
- Personality: inventive, enthusiastic, impulsive, sometimes overconfident.
- Acting signature: excitement makes her graphite point quiver and leave a tiny accidental mark.

### Mo — the eraser

- Soft rounded rectangular body with a subtly worn corner; the outline must read as rubber even at thumbnail size.
- Pink rubber with a distinct paper sleeve. Small crumbs and edge wear are material details, not noise.
- Face is calm and observant; eye direction and tiny pauses carry dry humour.
- Personality: steady, clever, quietly funny and dependable.
- Acting signature: compresses nearly flat during a big erase, pauses, then springs back as rubber dust drifts down.

### Shared acting rules

- Give every action an anticipation, a readable key pose, and a follow-through.
- Let the partner react to important actions. Reactions are short and never block control.
- Idle acting is sparse and character-specific; avoid constant bobbing.
- Feet contact the ground; the body leads a turn; arms and accessories settle after the torso.
- Cosmetics preserve the base silhouette and never reduce readability.

## Material language

| Material | Visual treatment | Motion / effect |
| --- | --- | --- |
| Graphite | Matte dark grey, fine irregular grain | Smudge, powder, short-lived airborne flecks |
| Rubber | Soft pink, rounded worn edges | Compression, friction, crumbs and fine dust |
| Paper | Warm ivory, subtle fibre and layered cut edge | Fold, flutter, peel and fibre burst |
| Cork | Warm porous brown | Tiny granular impact and pin response |
| Wood | Warm directional grain | Firm contact, light dust |
| Metal | Cool muted reflection, restrained highlight | Brief ring, vibration, tiny glint |
| Ink | Deep blue-black, denser than graphite | Pool, spread and dry |

Do not put a glossy gradient on every object. Material distinction comes from shape, edge, texture, highlight behaviour and sound. Use texture sparingly and deterministically; never create visual noise over the play plane.

## World signatures

| Region | Palette / lighting | Hero prop | Ambient motion |
| --- | --- | --- | --- |
| I — Cutting Mat | Desk teal, warm paper, broad warm studio light | Ruler bridge and giant sharpener | Paper offcuts curl and drift |
| II — Pinboard | Cork, pink notes, afternoon side light | Pinned note platforms | Note corners lift; elastic strings sway |
| III — Pop-up Theatre | Plum, lavender, poppy; theatrical spots | Folding cardboard stage | Curtains breathe; scenery flats hinge |
| IV — Drafting Table | Blueprint blue, pale tracing paper, brass | Rotating set-square / compass | Compass arms turn with measured rhythm |
| V — Junk Drawer | Kraft wood, warm amber, poppy | Rubber-band trampoline | Spools roll; buttons rattle in compartments |
| VI — Under the Lamp | Deep indigo, lamp gold, lavender | Open pencil case | Dust motes cross a breathing cone of light |

## Composition and rendering rules

- Use three depth layers: far environment, gameplay plane, restrained foreground.
- Keep gameplay plane clean. Never place a high-contrast prop or particle over a character, hazard, door or player-created mark.
- Light direction must be consistent within a scene. Contact shadows anchor characters and props.
- Use cut edges and material-specific texture to imply handmade construction; avoid a universal black outline.
- Give large props a recognisable silhouette before adding detail.
- Build one level to final quality before scaling the treatment across a world.
- Prefer authored vector/raster assets for hero shapes and procedural rendering for responsive marks, dust and small variation.

## Animation and effects bar

- Walk and run cycles must show contact, passing and lift; body bob alone is not a walk cycle.
- Jump includes anticipation, launch, apex, fall, compression and recovery.
- Draw includes lean-in, tip contact, stroke, pressure response and release.
- Erase includes press, scrub, progressive removal and rubber recoil.
- Impacts are material-specific. A paper landing is not a metal landing.
- Camera shake is brief and tied to impact; camera movement must not create discomfort.
- Provide reduced-motion behaviour for camera, ambient motion and repeated particles.

## UI and sound

The TV menu, HUD, level select and phone controller belong to the same desk universe. Use paper labels, pencil marks, rubber stamps and stationery-inspired controls, but preserve high legibility and large touch targets.

Sound is tactile and close: graphite scratch, rubber friction, paper flick, cork tap, wooden clack and muted metal chime. Each region receives a distinct arrangement built around a shared musical motif. No sound should mask communication or important gameplay cues.

## Production gates

A scene is not approved until:
- Tilly and Mo read instantly at actual gameplay scale.
- Drawing and erasing are legible with sound off.
- Material differences are visible without relying only on colour.
- The play plane remains clear on a television and a phone.
- The scene has one memorable hero prop and one ambient movement.
- Reduced-motion mode remains readable and attractive.
