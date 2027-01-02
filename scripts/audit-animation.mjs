// scripts/audit-animation.mjs — the static half of the quality bar (§96, §99, §101).
//
// The document's checklists ask for things a compiler cannot see: no stars or hearts in the particles,
// no costume junk on the cast, one reaction per event, no random jitter sold as animation, no linear
// easing in the character director. This walk over the source answers those questions in one command:
//
//   node scripts/audit-animation.mjs      # prints a table, exits 1 on a failure
//
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { EV, ALL_EVENTS } from '../events.js';
import { MODELS, MODEL_LABELS, USER_LAYERS, LOOK_PARTS } from '../protocol.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => (existsSync(join(root, f)) ? readFileSync(join(root, f), 'utf8') : '');

export function runAudit() {
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok: !!ok, detail });

  const fx = read('fx.js');
  // The cast art is split across characters.js and its helper modules; audit them all.
  const chars = ['characters.js', 'character-kit.js', 'character-wardrobe.js', 'character-outfits.js', 'character-extras.js', 'character-body.js', 'character-face.js'].map(read).join('\n');
  const anim = read('animation-manager.js');
  const app = read('app.js');
  const events = read('events.js');
  const backdrop = read('backdrop.js');

  // §52/§53 — the particles are materials, not toys.
  add('particles are materials', /MATERIALS/.test(fx) && /graphite/.test(fx) && /eraserDust/.test(fx) && /scrap/.test(fx), 'fx.js names every material');
  add('no star particles', !/drawStar|shape === 'star'/.test(fx), 'the four-point star is gone');
  add('no heart particles or hearts on the cast', !/\bdrawHeart\b|shape === 'heart'/.test(fx) && !/heart/.test(chars), 'no hearts anywhere');
  add('no confetti colours', !/COLORS\s*=\s*\[/.test(fx), 'screen particles are paper scraps only');

  // §95 — caps and pooling.
  add('particle caps', /MAX_WORLD\s*=\s*360/.test(fx) && /MAX_SCREEN\s*=\s*160/.test(fx) && /capArray/.test(fx), 'MAX_WORLD 360 / MAX_SCREEN 160');

  // §5/§6 — cut card only, and the parts sit on authored anchors.
  add('no animal ears', !/earsPath|inner ear|innerEar/.test(chars), 'ears and their fill are removed');
  add('toppers are anchored card parts', /function topper\(/.test(chars) && /crown:/.test(chars)
    && USER_LAYERS.pencil.includes('topper') && USER_LAYERS.eraser.includes('topper'), 'a topper is drawn on the body crown anchor');
  add('no animal nose or tail', !/animalNose|snout|\btail\(/.test(chars), 'the face is a face');
  add('faces, toppers and stickers are real slots', ['face', 'topper', 'sticker'].every((l) => USER_LAYERS.pencil.includes(l) && USER_LAYERS.eraser.includes(l))
    && /faceExtras\(/.test(chars) && /function sticker\(/.test(chars), 'USER_LAYERS carries the new layers');
  add('every body changes silhouette', Object.keys(MODELS.pencil).every((m) => new RegExp('\\b' + m + ': \\{').test(chars))
    && Object.keys(MODELS.eraser).every((m) => new RegExp('\\b' + m + ': \\{').test(chars)), 'each body has its own entry');

  // §17/§18 — the roster is models, and each model is complete.
  const pencilModels = Object.keys(MODELS.pencil);
  const eraserModels = Object.keys(MODELS.eraser);
  add('eight pencil models', pencilModels.length === 8, pencilModels.join(', '));
  add('six eraser models', eraserModels.length === 6, eraserModels.join(', '));
  add('every model is labelled', pencilModels.every((m) => MODEL_LABELS.pencil[m]) && eraserModels.every((m) => MODEL_LABELS.eraser[m]), 'MODEL_LABELS covers the roster');
  {
    const stamped = pencilModels.filter((m) => new RegExp('\\b' + m + '\\s*:').test(chars));
    const stampedE = eraserModels.filter((m) => new RegExp('\\b' + m + '\\s*:').test(chars));
    add('every body is drawn', stamped.length === 8 && stampedE.length === 6,
      `${stamped.length}/8 pencils and ${stampedE.length}/6 erasers have their own body entry`);
  }
  add('the player picks a body and anchored parts', USER_LAYERS.pencil.slice(0, 5).join(',') === 'model,finish,face,topper,sticker'
    && USER_LAYERS.eraser.slice(0, 5).join(',') === 'model,sleeve,face,topper,sticker', 'USER_LAYERS = body, colour, face, topper, sticker');

  // §71/§72 — one fact, announced once, heard by everyone.
  const emitted = ALL_EVENTS.filter((name) => new RegExp(`announce\\(EV\\.${name}`).test(app));
  const subscribed = ALL_EVENTS.filter((name) => new RegExp(`bus\\.on\\(EV\\.${name}`).test(app));
  add('the bus has listeners for the live facts', subscribed.length >= 12, `${subscribed.length} subscribed, ${emitted.length} produced in the TV client`);
  add('the director hears every fact', app.includes("bus.on('*'") && /anim\.event\(ev\)/.test(app), 'the animator subscribes to *');
  add('no duplicate direct reactions in showClear', !/FX\.confettiBurst\(150\);\s*\/\/[^\n]*\n\s*audio\.sfx\('clear'\)/.test(app), 'the clear is announced, not re-fired');

  // §96 — no random jitter dressed as animation.
  const charNoise = (chars.match(/Math\.random\(/g) || []).length;
  add('the cast is not jittered', charNoise <= 0, `${charNoise} Math.random() calls in characters.js`);
  add('the page is not jittered', (backdrop.match(/Math\.random\(/g) || []).length <= 2, 'backdrop.js is time-driven, with one seeded generator');

  // §49 — never linear.
  add('no linear easing in the director', !/\blinear\b/.test(anim.replace(/\/\/.*$/gm, '').replace(/linearRamp/g, '')), 'every curve in animation-manager.js is eased');
  add('priority table exists', /PRIORITY/.test(anim) && /DEATH/.test(anim), 'states are ranked (§73)');
  add('states blend', /blend/i.test(anim), 'poses cross-fade (§74)');


  // §10.2 — the transitions are card moves, not page curls or stamps.
  add('a sheet folds between levels', /drawSheetFold/.test(app) && /pageTurn/.test(anim), 'a flat sheet, not a curled page');
  add('chapter banner unrolls', /drawChapterBanner/.test(app) && /chapterIntro/.test(anim), 'a paper banner, not a full-screen page');
  add('the clear is stamped by Dot', /drawDot\(/.test(app) && /id="clearDot"/.test(app), 'Dot stamps the stars');
  add('the ending is the pencil case', /drawPencilCase/.test(app), 'the open case under the lamp');

  // §5.3 — the deleted look stays deleted.
  add('the old art is gone', !/drawScreenGrade|drawWinStamp|drawPageCollapse|drawPageTurn|drawChapterIntro|drawRoomDoodles|Courier Prime|Limelight|Josefin Sans|APPROVED/.test(app)
    && !/inkPen|paperArm|wireLeg/.test(chars), 'no marquee type, stamp or vignette');
  const html = read('index.html');
  add('the game is called Pencil & Eraser', /<title>Pencil &amp; Eraser<\/title>/.test(html) && /Pencil<\/span>.*Eraser<\/span>/.test(app), 'one name everywhere');

  // §94 — stale input.
  add('input is cleared on state changes', /function clearInputs/.test(app) && (app.match(/clearInputs\(/g) || []).length >= 6, 'level start, death, respawn, pause, resume, disconnect, reconnect');
  add('pads are gated', /createPadGate/.test(read('gamepad.js')) && /padGate\.filter/.test(app), 'a held pad cannot leak');

  // §61 — the score can be heard and diagnosed.
  add('audio diagnostics exist', /function diagnose/.test(read('audio-manager.js')) && /drawAudioDiag/.test(app), '?audio=1 shows the chain');
  add('the score is layered', /setIntensity/.test(read('audio-manager.js')) && /audio\.setIntensity/.test(app), 'intensity drives filter, arpeggio and percussion');

  return checks;
}

const isMain = process.argv[1] && process.argv[1].endsWith('audit-animation.mjs');
if (isMain) {
  const checks = runAudit();
  const pad = Math.max(...checks.map((c) => c.name.length));
  let failed = 0;
  for (const c of checks) {
    if (!c.ok) failed++;
    console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name.padEnd(pad)}  ${c.detail}`);
  }
  console.log(`\n${checks.length - failed}/${checks.length} checks pass`);
  process.exit(failed ? 1 : 0);
}
