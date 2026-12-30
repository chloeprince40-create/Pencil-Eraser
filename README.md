# Pencil & Eraser

A couch co-op game for one TV and two phones. One phone is the pencil, the other is the eraser. You draw ink lines and rub them away so the two characters can reach their doors.

## How to play

1. Open the TV page on the big screen: `https://pencil-eraser.chloeprince40.workers.dev/?mode=tv`
2. Open the phone page on both phones: `https://pencil-eraser.chloeprince40.workers.dev/?mode=phone`
3. Type the room code shown on the TV into both phones and press Join.
4. Phone 1 is the pencil: hold the pad to draw ink. Phone 2 is the eraser: hold the pad to rub ink away. Both pads take freehand lines.
5. The arrows walk your character. Ink and eraser dust are limited and do not refill, so spend them carefully.
6. Levels unlock in order. Level 1 is open from the start, and each level opens when the one before it is cleared. A level you have already cleared always stays open. Pick an open level from "Choose a level" on the TV, or press "Next level" after a clear. Cleared levels keep their stars and best time.

The TV can also be opened with `?mode=none` for a plain screen with no phone controls.

## Run it locally

```bash
npm install
npx wrangler dev
```

Then open `http://localhost:8787/?mode=tv` on the computer and `http://<your-lan-ip>:8787/?mode=phone` on the phones.

## Deploy

The game runs as one Cloudflare Worker: static files from the repo root plus a Durable Object (`Room`) that relays messages between the TV and the phones.

```bash
CLOUDFLARE_API_TOKEN=<your token> CLOUDFLARE_ACCOUNT_ID=<your account id> npx wrangler deploy
```

## Layout

- `index.html` – the page for both the TV and the phones (the `mode` parameter picks the view)
- `app.js` – the whole client: TV view, phone pads, level select, win screen, sound, translations
- `game.js` – the level state and turn loop: start, step, win and death, stars
- `physics.js` – collision, walking, ink, portals, switches, falling tiles (no dependency on `game.js`)
- `levels.js` – the level layouts. 12 are built (chapters I and II); the target is 30 in six chapters of five, with level 30 as the final puzzle. Chapters III–VI are planned in `worlds.js` (see `docs/PROGRESS.md`).
- `level-validator.js` – checks level data: tile codes, sizes, starts, doors, switches, portals
- `worlds.js` – the six worlds and which level IDs belong to each
- `save-manager.js` – progress by level ID (`pe_save_v2`), with migration from the v1 keys
- `audio-manager.js` – procedural music (menu and six world tracks) and sound effects, with music, effects and interface volumes. Synthesised in the browser, so there are no audio files and no copyrighted material
- `gamepad.js` – TV gamepad input (Gamepad API): the stick and D-pad move the Pencil (pad 0) and the Eraser (pad 1), and Start pauses. Drawing and rubbing stay on the phones
- `protocol.js` – the message format between the TV, the phones and the room
- `worker.js` – the Worker source: the `Room` Durable Object (TV and phone relay, join rules, heartbeat) and the asset handler
- `tests/` – unit tests (protocol, level validation, worlds, save migration, level solvability, collision, one test group per mechanic), a physics regression digest in `tests/golden/`, and a WebSocket integration suite
- `scripts/validate-levels.mjs` – `npm run validate:levels`, the level report

## Tests

```bash
npm test                                   # unit tests, level validation, save migration, solvability, collision, mechanics, particle caps, physics digest
npm run validate:levels                    # prints the level validation report (exit 1 on an error)
npm run build                              # wrangler deploy --dry-run: bundles the Worker and checks the config, uploads nothing
PE_BASE=http://127.0.0.1:8787 npm run test:live   # also runs the WebSocket tests against a running server (npx wrangler dev)
```

## Protocol

Protocol version 2 (`PROTOCOL_VERSION` in `protocol.js`). The client sends `v: 2` in `hello`; the server answers `welcome` with `protocol: 2`. Version 1 clients (no `v`) still connect. Phone frames are validated and rebuilt field by field, capped at 64 KB (TV frames 512 KB), and rate limited per connection. Input frames carry `seq`; duplicates are dropped. The TV binds the room to its token on first join, and a TV without a matching token is refused.

The game files are the exact code that is live in the current build.
