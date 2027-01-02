// app.js — Pencil & Eraser client.
// TV: draws the shared simulation (game.js) as The Long Desk, a cut-paper diorama, with Tilly and
// Mo, paper foley, particle materials, camera motion and a procedural score.
// Phone: a draw pad (pencil) or rub pad (eraser) plus hold-to-move controls and a stationery
// customisation catalogue. The phone UI always stays in English; language is a TV setting only.
import { initState, step, starsFor, dustBudget, inkBudget, applyStrokeToState as applyStrokeToSim } from './game.js';
import { LEVELS } from './levels.js';
import { validateLevel } from './level-validator.js';
import { extractPhoneMessage, applyPhoneInput, padPointToWorld, worldToPadPixel, PAD_SPAN, reconnectDelayMs, LOOK_PARTS, cleanLook, DEFAULT_LOOK, modelPreset, MODELS, MODEL_LABELS, USER_LAYERS } from './protocol.js';
import { audio } from './audio-manager.js';
import { WORLDS, worldOfLevel, chapterLook } from './worlds.js';
import { bus, EV } from './events.js';
import { createBackdrop } from './backdrop.js';
import { drawFilm, filmWeave } from './film.js';
import { drawActors, drawActorDarkness, drawInkwells, drawLostFrame } from './actor-art.js';
import { createDirector, stepActors } from './director.js';
import {
  STAGE_START, startPhase, sceneTitle, exitCodeOf, transitionFor, clearStep,
  drawTransition, drawTitleCard, drawIris,
} from './flow.js';
import { beatAt, reelOf, reelIdOf } from './reel.js';
import { createSaveManager } from './save-manager.js';
import { FX } from './fx.js';
import { drawClockShowpiece } from './showpiece.js';
import { deskProps, levelTipKeys, boardFit } from './decor.js';
import { readGamepads, gamepadIntent, mergeIntent, PressEdge, createPadGate } from './gamepad.js';
import { createSimClock, SIM_STEP } from './sim-clock.js';
import { createAnimator, easeOutBack } from './animation-manager.js';
import {
  drawCharacter, drawPortrait, drawSharp, drawDot, drawGhostSprite, dancePose,
  INK_COLOUR, CHAR_SCALE, CHAR_HEIGHT, CHAR_ANCHORS,
} from './characters.js';
import { COLORS, FONTS } from './theme.js';
import {
  unlockedParts, isUnlocked, costOf, nextStep, stepsCrossed, priceOf, frameStepsCrossed, FRAME_STEPS,
} from './unlocks.js';
import { SOLID, isSolid, MAT, chapterOf, drawBoard } from './board-renderer.js';
import { createAutoZoom, stepAutoZoom } from './camera.js';

const TAU = Math.PI * 2;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const mode = params.get('mode') || (window.innerWidth >= 1000 ? 'tv' : 'phone');

/* ================= preferences (localStorage keys unchanged) ================= */
let playerId = localStorage.getItem('pe_pid') || null;
let lang = localStorage.getItem('pe_lang') || 'en';
let soundOn = localStorage.getItem('pe_sound') !== 'off';
// Progress is keyed by level ID (see save-manager.js). It migrates the v1 keys on first load.
const progress = createSaveManager(localStorage, LEVELS);
progress.load();
function saveLang() { localStorage.setItem('pe_lang', lang); }

/* ================= i18n ================= */
const I18N = {
  en: {
    roomCode: 'Room code', joinHint: 'Open the game on your phone and enter this code.',
    manette1: 'Controller 1', manette2: 'Controller 2',
    startWhen: 'The game starts when both controllers are connected.',
    level: 'Level', time: 'Time', best: 'Best', stars: 'Stars',
    madeIt: 'Made it!', newBest: 'New best time', newUnlock: 'New unlock', homeForTonight: 'Home for tonight',
    beginning: 'Beginning', theEnd: 'The End',
    needsFrames: 'Needs', frames: 'frames', surprise: 'Surprise me', lostFrame: 'Lost frame',
    moreDesk: 'more desk coming', notBuilt: 'Not built yet', clearFirst: 'Clear level {n} first',
    playLevel: 'Play level', noTime: 'No time yet', changeLook: 'Change my look', needsStars: 'Needs',
    hearEffects: 'Hear the effects', partnerChoosing: 'Your partner is choosing…', partnerReady: 'Your partner is ready.',
    dropBodyShort: 'The game is paused. Open Pencil & Eraser on the missing phone, type this code and tap Join.', regionClosed: 'This region is still a closed drawer. Its palette is ready; its levels come next.',
    draw: 'Draw', erase: 'Erase', pause: 'Pause', resume: 'Resume',
    briefTag: "Level",
    brief1: "Mo rubs two paper walls; Tilly waits behind the first.", brief2: "Two scissor rows: draw a bridge over each, 6 ink in total.",
    brief3: "The eraser holds the plate to keep the gate open for the pencil.", brief4: "Ink a bridge over the scissors; they are close together.",
    brief5: "Draw a ramp up to the ledge, then rub the wall.", brief6: "Bounce up off the pad, then rub the wall.",
    brief7: "Drop the note onto the pencil side, then rub the wall.", brief8: "Bounce, then rub the wall.",
    brief9: "Cross the crumbling floor quickly and rub the wall.", brief10: "Cross the crumbling floor and rub the wall.",
    brief11: "Wait for the timed gate to open, then rub the wall.", brief12: "Two timed gates: wait at each one, then rub the wall.",
    brief13: "Clock shelf: rub the paper hand, bridge the pit, prop the clip.", brief14: "Fold: rub the paper hand, bridge the pit, then use the portal.",
    brief15: "Cuckoo: rub the hand, bridge the pit, then cross the timed clip.", brief16: "Draw a bridge over the scissors, then rub the wall.",
    brief17: "The eraser stands on the ink pad to hold three gates open, then rubs the wall.", brief18: "Two bridges over two spike pits, then rub the wall.",
    brief19: "Step into the left portal to come out of the right one, then rub the wall.", brief20: "Two long bridges over the spikes, then rub the wall.",
    brief21: "Rub the first wall, then bridge the spikes with two strokes.", brief22: "Rub each wall in turn: the eraser does both.",
    brief23: "Rub the wall, then step into the portal to get past the other side.", brief24: "Two bridges over the spike pits, then rub the wall.",
    brief25: "Use the left portal to get past the first wall, bridge the spikes, then rub the last wall.", brief26: "Rub the three walls on the way to the door.",
    brief27: "Draw a ramp with one stroke, then walk up it.", brief28: "Rub down the column, then bridge the spikes.",
    brief29: "Rub the first column, use the portal past the second, then bridge the spikes.", brief30: "Rub the first column, use the portal past the second, bridge the spikes, then rub the last wall.",
    look: 'Look', lookColour: 'Colour', lookAccessory: 'Accessory', done: 'Done',
    lookPageTitle: 'Customize', readyBtn: 'Ready', readyTag: 'Ready', choosing: 'Choosing…', waitingPlayer: 'Waiting…',
    readyHint: 'Pick your look, then press Ready on your phone.', lookHintWait: 'Ready! Waiting for the other player…',
    clear: 'Level cleared!', next: 'Next level', select: 'Choose a level', close: 'Close', retry: 'Retry',
    again: 'Play again', theEnd: 'Close the book',
    paused: 'Paused', pauseHint: 'Press Pause on a controller to resume.', musicHint: 'Tap the TV once to start the soundtrack.', dropTitle: 'A player dropped out', dropBody: 'The game is paused. On the missing phone, open Ink & Rubber, type this code and tap Join. The character returns to its own place.', dropWaiting: 'Waiting for', dropBack: 'Back in the game:',
    soundTitle: 'Sound', soundMusic: 'Music', soundSfx: 'Effects', soundUi: 'Interface', back: 'Back',
    soundTest: 'Test', soundLive: 'Audio running', soundLocked: 'Audio locked - press the TV once anywhere',
    soundTestHint: 'A test plays on that channel only. If the music test is silent, the music is muted, not missing.',
    sfxHint: 'Each mark on the page has its own sound. Tap one to hear it before you decide it is wrong.',
    sfx_draw: 'graphite', sfx_rub: 'rub', sfx_paper: 'page', sfx_tear: 'tear',
    sfx_plate: 'stamp', sfx_gate: 'clip', sfx_sharpen: 'sharpen', sfx_clear: 'revision',
    tipScissors: 'Scissors: touch them and the level starts again.', tipBand: 'Rubber band: stand on it to spring up.',
    tipRuler: 'Ruler: a one-way ledge. Stand on it, or jump up through it from below.', tipClipGate: 'Paper clip: a gate that lifts when its button is pressed.',
    tipBinderClip: 'Binder clip: it opens and shuts on a timer.', tipNote: 'Sticky note: it drops a moment after you stand on it.',
    tipTape: 'Masking tape: a ledge you can stand on.', tipHole: 'Envelope: step into one to come out of its twin.',
    tipButton: 'Ink stamp pad: stand on it to lift the paper clip linked to it.', tipTwinStamp: 'Twin stamps: both players must press their pads together to lift the clip long enough to cross.',
    tipStamp: 'An ink stamp: both players can press it to open a path.', tipPaper: 'Paper card: the Eraser can rub it away.', tipGot: 'New',
    connect: 'Connected', join: 'Join', waitingTv: 'Waiting for TV...', enterCode: 'Enter the code shown on the TV.',
    tvGone: 'TV disappeared.', invalidCode: 'Invalid code', menuHint: 'Back to the level menu on the TV.', tryAgain: 'Too many tries. Wait a moment, then try again.', roomFull: 'Room full', noTv: 'No TV with this code. Reload and check it.',
    emptyInk: 'Out of ink', emptyDust: 'Out of dust',
    charPencil: 'Pencil', charEraser: 'Eraser', ink: 'Ink', dust: 'Dust',
    padHint: 'Drag on the pad', locked: 'Locked',
  },
  fr: {
    roomCode: 'Code de la salle', joinHint: 'Ouvre le jeu sur ton téléphone et entre ce code.',
    manette1: 'Manette 1', manette2: 'Manette 2',
    startWhen: 'La partie démarre quand les deux manettes sont connectées.',
    level: 'Niveau', time: 'Temps', best: 'Meilleur', stars: 'Étoiles',
    madeIt: 'C’est fait !', newBest: 'Nouveau record', newUnlock: 'Nouveau débloqué', homeForTonight: 'À la maison pour ce soir',
    beginning: 'Le début', theEnd: 'Fin',
    needsFrames: 'Il faut', frames: 'cellules', surprise: 'Surprends-moi', lostFrame: 'Cellule perdue',
    moreDesk: 'la suite du bureau arrive', notBuilt: 'Pas encore construit', clearFirst: 'Termine le niveau {n} d’abord',
    playLevel: 'Jouer le niveau', noTime: 'Pas encore de temps', changeLook: 'Changer mon look', needsStars: 'Il faut',
    hearEffects: 'Écouter les effets', partnerChoosing: 'Ton partenaire choisit…', partnerReady: 'Ton partenaire est prêt.',
    dropBodyShort: 'Le jeu est en pause. Sur le téléphone manquant, ouvre Pencil & Eraser, entre ce code et touche Rejoindre.', regionClosed: 'Cette région est encore un tiroir fermé. Sa palette est prête ; ses niveaux arrivent.',
    draw: 'Dessiner', erase: 'Gommer', pause: 'Pause', resume: 'Reprendre',
    clear: 'Niveau terminé !', next: 'Niveau suivant', select: 'Choisir un niveau', close: 'Fermer', retry: 'Rejouer',
    again: 'Rejouer', theEnd: 'Fermer le livre',
    paused: 'Pause', pauseHint: 'Appuie sur Pause sur une manette pour reprendre.', musicHint: 'Touche la TV une fois pour lancer la musique.', dropTitle: 'Un joueur s’est déconnecté', dropBody: 'Le jeu est en pause. Sur le téléphone manquant, ouvre Ink & Rubber, entre ce code et touche Rejoindre. Le personnage revient à sa place.', dropWaiting: 'En attente de', dropBack: 'De retour :',
    soundTitle: 'Son', soundMusic: 'Musique', soundSfx: 'Effets', soundUi: 'Interface', back: 'Retour',
    soundTest: 'Essai', soundLive: 'Audio actif', soundLocked: 'Audio bloque - touchez la TV une fois',
    soundTestHint: "Un essai ne joue que sur ce canal. Si l'essai musique est muet, la musique est coupee, pas absente.",
    sfxHint: "Chaque marque sur la page a son propre son. Touchez-en une pour l'entendre avant de la juger.",
    sfx_draw: 'mine', sfx_rub: 'gomme', sfx_paper: 'page', sfx_tear: 'dechirure',
    sfx_plate: 'tampon', sfx_gate: 'trombone', sfx_sharpen: 'taille', sfx_clear: 'revision',
    tipScissors: 'Ciseaux : si vous les touchez, le niveau recommence.', tipBand: 'Élastique : posez-vous dessus pour rebondir.',
    tipRuler: 'Règle : une marche à sens unique. Posez-vous dessus, ou sautez à travers par en dessous.', tipClipGate: 'Trombone : une porte qui se lève quand son bouton est pressé.',
    tipBinderClip: 'Pince à dossier : elle s\'ouvre et se ferme à intervalles.', tipNote: 'Post-it : il tombe peu après que vous vous êtes posé dessus.',
    tipTape: 'Scotch de masquage : une marche sur laquelle vous pouvez vous tenir.', tipHole: 'Enveloppe : entrez dans l\'une pour sortir de sa jumelle.',
    tipButton: 'Tampon encreur : posez-vous dessus pour lever le trombone qui lui est lié.', tipTwinStamp: 'Tampons jumeaux : les deux joueurs doivent appuyer ensemble pour lever le trombone assez longtemps pour passer.',
    tipStamp: 'Un tampon encreur : les deux joueurs peuvent l\'actionner pour ouvrir un passage.', tipPaper: 'Carte de papier : la Gomme peut l\'effacer.', tipGot: 'Nouveau',
    connect: 'Connecté', join: 'Rejoindre', waitingTv: 'En attente de la TV...', enterCode: 'Entre le code affiché sur la TV.',
    tvGone: 'La TV a disparu.', invalidCode: 'Code invalide', menuHint: 'Retour au menu des niveaux sur la TV.', tryAgain: 'Trop d’essais. Attends un instant, puis réessaie.', roomFull: 'Salle pleine', noTv: 'Aucune TV avec ce code. Recharge la page et vérifie-le.',
    emptyInk: 'Plus d\'encre', emptyDust: 'Plus de poussière',
    charPencil: 'Crayon', charEraser: 'Gomme', ink: 'Encre', dust: 'Poussière',
    padHint: 'Glisse sur la feuille', locked: 'Verrouillé',
    briefTag: "Niveau",
    brief1: "La Gomme efface deux murs de papier ; le Crayon attend derrière le premier.", brief2: "Deux fosses à pointes : tracez un pont au-dessus de chacune, 6 d'encre au total.",
    brief3: "La Gomme tient le tampon pour garder la porte ouverte au Crayon.", brief4: "Tracez un pont au-dessus des pointes ; elles sont serrées.",
    brief5: "Tracez une rampe jusqu'à la corniche, puis gommez le mur.", brief6: "Rebondissez sur l'élastique, puis gommez le mur.",
    brief7: "Lâchez la note du côté du Crayon, puis gommez le mur.", brief8: "Rebondissez, puis gommez le mur.",
    brief9: "Traversez vite le sol qui s'effondre, puis gommez le mur.", brief10: "Traversez le sol qui s'effondre, puis gommez le mur.",
    brief11: "Attendez que la pince minuterie s'ouvre, puis gommez le mur.", brief12: "Deux pinces minuterie : attendez à chacune, puis gommez le mur.",
    brief13: "Horloge : gommez l'aiguille, pontez la fosse, calez la porte.", brief14: "Pli : gommez l'aiguille, pontez la fosse, puis prenez le portail.",
    brief15: "Tenez le tampon, envoyez la Gomme par l'enveloppe, puis gommez le mur.", brief16: "Tracez un pont au-dessus des pointes, puis gommez le mur.",
    brief17: "La Gomme se tient sur le tampon pour garder trois portes ouvertes, puis gomme le mur.", brief18: "Deux ponts au-dessus de deux fosses, puis gommez le mur.",
    brief19: "Entrez dans l'enveloppe de gauche pour ressortir à droite, puis gommez le mur.", brief20: "Deux longs ponts au-dessus des pointes, puis gommez le mur.",
    brief21: "Gommez le premier mur, puis tracez un pont en deux traits.", brief22: "Gommez chaque mur à tour de rôle : la Gomme fait les deux.",
    brief23: "Gommez le mur, puis passez par l'enveloppe pour dépasser l'autre côté.", brief24: "Deux ponts au-dessus des fosses, puis gommez le mur.",
    brief25: "Passez par l'enveloppe de gauche pour dépasser le premier mur, tracez un pont, puis gommez le dernier mur.", brief26: "Gommez les trois murs sur le chemin de la porte.",
    brief27: "Tracez une rampe d'un seul trait, puis montez-la.", brief28: "Gommez la colonne vers le bas, puis tracez un pont au-dessus des pointes.",
    brief29: "Gommez la première colonne, passez par l'enveloppe pour dépasser la seconde, puis tracez un pont.", brief30: "Gommez la première colonne, passez par l'enveloppe, tracez un pont, puis gommez le dernier mur.",
    look: 'Apparence', lookColour: 'Couleur', lookAccessory: 'Accessoire', done: 'OK',
    lookPageTitle: 'Personnaliser', readyBtn: 'Prêt', readyTag: 'Prêt', choosing: 'Choisit…', waitingPlayer: 'En attente…',
    readyHint: 'Choisis ton look, puis appuie sur Prêt sur ton téléphone.', lookHintWait: 'Prêt ! En attente de l’autre joueur…',
  },
};
function T(k) { return (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k; }

/* ================= icons ================= */
const SVG = (inner, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${inner}</svg>`;
const ICON = {
  soundOn: SVG('<path d="M4 9.5h3.6L12 5.8v12.4L7.6 14.5H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18.2 6.5a7.6 7.6 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  soundOff: SVG('<path d="M4 9.5h3.6L12 5.8v12.4L7.6 14.5H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  look: SVG('<path d=\"M4 20l1.2-4.4L15.8 4.9a2 2 0 0 1 2.8 0l.5.5a2 2 0 0 1 0 2.8L8.4 18.8z\" fill=\"currentColor\"/><path d=\"M13.5 7.2l3.3 3.3\" stroke=\"#FFFBF0\" stroke-width=\"1.6\"/>'),
  menu: SVG('<rect x="4" y="4.5" width="6.5" height="6.5" rx="1.6" fill="currentColor"/><rect x="13.5" y="4.5" width="6.5" height="6.5" rx="1.6" fill="currentColor"/><rect x="4" y="13" width="6.5" height="6.5" rx="1.6" fill="currentColor"/><rect x="13.5" y="13" width="6.5" height="6.5" rx="1.6" fill="currentColor"/>'),
  retry: SVG('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M19.5 4.5v4.6h-4.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'),
  pause: SVG('<rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor"/>'),
  play: SVG('<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10-6.5a1 1 0 0 0 0-1.72l-10-6.5A1 1 0 0 0 8 5.5z" fill="currentColor"/>'),
  left: SVG('<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'),
  right: SVG('<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'),
  more: SVG('<circle cx="5.5" cy="12" r="2.4" fill="currentColor"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/><circle cx="18.5" cy="12" r="2.4" fill="currentColor"/>'),
  lock: SVG('<rect x="5" y="10" width="14" height="9" rx="2.4" fill="currentColor"/><path d="M8.4 10V8a3.6 3.6 0 0 1 7.2 0v2" fill="none" stroke="currentColor" stroke-width="2.4"/>'),
  check: SVG('<path d="M5 12.5l4.4 4.4L19 6.8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
};

/* ================= small helpers ================= */
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
function setText(el, v) { if (el && el.textContent !== v) el.textContent = v; }
function setStarHtml(el, n) { if (!el || el.dataset.key === String(n)) return; el.dataset.key = String(n); el.innerHTML = starsHtml(n); }
// Ink-stamp marks instead of stars: three round blot marks that fill as the level is cleared faster.
function starsHtml(n, total = 3) { let s = ''; for (let i = 0; i < total; i++) s += `<span class="mark ${i < n ? 'on' : ''}"></span>`; return s; }
function totalStars() {
  let n = 0;
  for (const L of LEVELS) n += progress.get(L.id).stars;
  return n;
}
// §5: the other purse — the lost film cells found so far, 30 at most.
function framesFound() { return progress.framesFound(); }
function starMarks(n, total = 3) {
  let out = '';
  for (let i = 0; i < total; i++) out += `<span class="mark ${i < n ? 'on' : ''}"></span>`;
  return out;
}
// The short address players type on their phones (spec §9.2).
function joinUrlText() {
  const path = location.pathname.replace(/index\.html$/, '');
  return `${location.origin}${path}?mode=phone`;
}
// Reduced motion is read in JavaScript too, so Canvas honours it (spec §10.3).
const reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let reduceMotion = !!(reduceQuery && reduceQuery.matches);
if (reduceQuery && reduceQuery.addEventListener) reduceQuery.addEventListener('change', (e) => { reduceMotion = !!e.matches; });
function genCode() { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let r = ''; for (let i = 0; i < 4; i++) r += c[Math.floor(Math.random() * c.length)]; return r; }
function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not supported */ } }
// Phone vibration: one short pattern per kind of event (ms on, off, on, ...). Phones buzz; the TV cannot.
const BUZZ = {
  tap: 16, stroke: 24, ready: [30, 70, 30], join: [24, 60, 24], error: [90, 70, 90], menu: 24, pause: 34,
  land: 14, hop: [18, 40, 26], bounce: [50, 35, 50], plate: 26, gate: [32, 55, 32], portal: [20, 40, 20, 40, 20],
  pop: 30, empty: [60, 110, 60], death: [220, 110, 220], fall: [180, 90, 180], clear: [45, 70, 45, 70, 140, 90, 220],
};
function buzz(kind) { if (BUZZ[kind] !== undefined) vibrate(BUZZ[kind]); }
// TV side: tell every phone to play the pattern for an event that just happened in the level.
function buzzPhones(kind) { broadcast({ type: 'buzz', kind }); }
const BUZZ_FOR_EVENT = { hop: 'hop', bounce: 'bounce', plate: 'plate', gate: 'gate', portal: 'portal', pop: 'pop', death: 'death', fall: 'fall', clear: 'clear', empty_ink: 'empty', empty_dust: 'empty' };
function blankInput() { return { left: false, right: false, draw: false, rub: false, pause: false, drawStroke: [], rubStroke: [] }; }

/* ================= audio controls ================= */
function refreshSoundButtons() {
  for (const id of ['tvSoundBtn', 'btnSound']) {
    const b = $(id);
    if (!b) continue;
    b.innerHTML = soundOn ? ICON.soundOn : ICON.soundOff;
    b.classList.toggle('off', !soundOn);
    b.setAttribute('aria-label', soundOn ? 'Sound on' : 'Sound off');
  }
}
const VOL_KEY = 'pe_vol';
function loadVolumes() {
  try { const v = JSON.parse(localStorage.getItem(VOL_KEY) || 'null'); return v && typeof v === 'object' ? v : undefined; } catch (e) { return undefined; }
}
function saveVolumes() {
  try { localStorage.setItem(VOL_KEY, JSON.stringify(audio.getVolumes())); } catch (e) { /* storage full or blocked */ }
}
// Music track for a level: each world has its own track. Menus and level select use 'menu'.
function trackForLevel(i) {
  const L = LEVELS[i]; if (!L) return 'menu';
  const w = worldOfLevel(L.id, WORLDS);
  return w ? 'world' + w.id : 'menu';
}
function currentTrack() { return (!gameState || levelSelect) ? 'menu' : trackForLevel(currentLevel); }
function setSound(on) {
  soundOn = !!on;
  localStorage.setItem('pe_sound', soundOn ? 'on' : 'off');
  audio.setEnabled(soundOn);
  if (soundOn && mode === 'tv' && started) audio.startMusic(currentTrack());
  refreshSoundButtons();
}
// Browsers only allow audio after a gesture: unlock on any first press.
// The TV plays music whenever sound is on: on the room screen, the level select, and in play.
// Browsers block audio until the first press, so the first press starts it.
function ensureMusic() {
  if (mode === 'tv' && soundOn && !musicHold) audio.startMusic(currentTrack());
  refreshMusicHint();
}
// The TV shows a one-line prompt until the browser lets sound run: a press on the TV itself unlocks it.
function refreshMusicHint() {
  const hint = $('tvMusicHint');
  if (!hint || mode !== 'tv') return;
  const show = soundOn && !audio.running;
  hint.hidden = !show;
  if (show) setText(hint, T('musicHint'));
}
setInterval(() => {
  // Browsers silently block Web Audio until the first gesture on this page. As soon as the
  // context is running, start the score even if the first press happened before the TV was ready.
  if (mode === 'tv' && soundOn && !musicHold && audio.running && !audio.playing) audio.startMusic(currentTrack());
  refreshMusicHint();
}, 600);
function armAudio() {
  const unlock = () => { audio.unlock(); ensureMusic(); };
  // Coming back to a backgrounded tab is the most common way music goes silent: re-open the chain.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { audio.unlock(); ensureMusic(); }
  });
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
  window.addEventListener('touchstart', unlock, true);
}

/* ================= session state ================= */
let ws = null, roomCode = '', slot = null;
let peerCount = 0, started = false;
const peerSlots = new Set();
// Phones that have pressed Ready on their customize page. The level starts when both have.
const readySlots = new Set();
// The TV keeps its room code and token for the life of the tab, so a reload rejoins the same room.
const tvToken = sessionStorage.getItem('pe_tvtoken') || (() => { const t = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); sessionStorage.setItem('pe_tvtoken', t); return t; })();
const PROTOCOL_VERSION = 2;
let phoneSeq = 0;
let phoneInputs = { 0: blankInput(), 1: blankInput() };
let lastPhoneInput = { 0: null, 1: null };
let lastPhoneInputTime = { 0: 0, 1: 0 };
let pausedByUser = false, pausedByDrop = false, userPause = false, musicHold = false;
let dropTimeAt = 0;   // the level clock when a player dropped, so the pause adds no time
let overlayKind = '';
let lastHudAt = 0, lastStepAt = 0, lastRubSfx = 0, lastEmptySfx = 0;
let gameState = null;
let currentLevel = 0, levelStart = 0, clearScreen = false, levelSelect = false;
// §6.1/§6.2: when the stage start began, whether a press skipped it, and when the clear began.
let stageStartAt = 0, stageStartSkipped = false, clearAt = 0;
let endingDone = false;            // §8: the finale plays its ending before the results card
let frameSaved = false;            // §5: the stage's lost frame has been written to the save this run
let introAt = 0; // when the current level was entered: the page reveal and entrance pops count from here
let inkBorn = []; // time each ink stroke first appeared on the TV, by stroke index (for the draw-on)
let previewCache = null;
const gateVis = new Map();   // "x,y" -> eased open amount 0..1
const plateVis = new Map();  // "x,y" -> eased press amount 0..1
let prevFallKeys = new Set();
let lastTime = performance.now();
let frameDt = 1 / 60;
function syncHooks() {
  window.__pe = { mode, peerCount, started, overlayKind, level: currentLevel, levelStarted: !!gameState, music: audio.playing, musicTrack: audio.track, musicRunning: audio.running, skin: { pencil: { ...SKIN.pencil }, eraser: { ...SKIN.eraser } }, volumes: audio.getVolumes(),
    audioLocked: !audio.running, start: (i) => startLevel(i),
    // QA hooks: the director's own state, so cinematics and camera can be checked without guessing.
    anim, cine: () => ({ ...cine }), introT: () => anim.world.introT, chapterIntro: () => anim.world.chapterIntro };
  window.gameState = gameState;
}

/* ================= overlays ================= */
const overlay = $('tvOverlay');
function setOverlay(html, kind = '') { overlay.innerHTML = html; overlayKind = kind; document.body.dataset.screen = kind || 'play'; }
function hideOverlay() { setOverlay('', ''); }

function broadcast(payload) { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'broadcast', payload })); } catch (e) { /* ignore */ } }

function bindLangButtons() {
  const enb = $('langEnBtn'), frb = $('langFrBtn');
  const apply = (next) => {
    lang = next;
    saveLang();
    audio.sfx('ui_select');
    if (overlayKind === 'pause') showPaused();
    else if (overlayKind === 'select') showLevelSelect();
    else showRoomCode();
  };
  if (enb) enb.onclick = () => apply('en');
  if (frb) frb.onclick = () => apply('fr');
}
// One character on the room screen: its look as the TV shows it, and whether its phone is ready.
function castCard(kind, slot) {
  const joined = peerSlots.has(slot), ready = readySlots.has(slot);
  const label = !joined ? T('waitingPlayer') : ready ? `${T('readyTag')} ✓` : T('choosing');
  return `<div class="castCard"><canvas class="castCv" data-kind="${kind}" width="180" height="210"></canvas><div class="castName">${kind === 'pencil' ? T('charPencil') : T('charEraser')}</div><span class="pill ${ready ? 'ok' : 'wait'}">${label}</span></div>`;
}
function drawRoomCast() {
  document.querySelectorAll('.castCv').forEach((cv) => drawCharacterPreview(cv, cv.dataset.kind, SKIN[cv.dataset.kind]));
}
function showRoomCode() {
  const tiles = roomCode.split('').map((ch, i) => `<span class="codeTile" style="--i:${i}">${ch}</span>`).join('');
  const done = LEVELS.filter((L) => progress.get(L.id).cleared).length;
  const stars = totalStars();
  const castCard = (kind, slot) => {
    const joined = peerSlots.has(slot), ready = readySlots.has(slot);
    const label = !joined ? T('waitingPlayer') : ready ? `${T('readyTag')} ✓` : T('choosing');
    const name = kind === 'pencil' ? 'Tilly' : 'Mo';
    const role = kind === 'pencil' ? T('charPencil') : T('charEraser');
    return `<div class="castCard"><canvas class="castCv" data-kind="${kind}" width="220" height="280"></canvas>
      <div class="castName">${name}</div>
      <span class="pill ${ready ? 'ok' : 'wait'}">${role} · ${label}</span></div>`;
  };
  setOverlay(`
    <div class="homeStage">
      <div class="homeCast homeCastP">${castCard('pencil', 0)}</div>
      <div class="homeCenter">
        <div class="logo homeLogo"><span class="wordP">Pencil</span> <span class="amp">&amp;</span> <span class="wordE">Eraser</span></div>
        <p class="homeTagline">Get home before the lamp clicks off.</p>
        <section class="homeCode">
          <div class="codeLabel">${T('roomCode')}</div>
          <div class="codeTiles">${tiles}</div>
          <div class="joinUrl">${joinUrlText()}</div>
        </section>
        <div class="homeBar">
          <button class="btn primary" id="roomSelectBtn" type="button">${T('select')}</button>
          <button class="btn secondary" id="roomSoundBtn" type="button">${T('soundTitle')}</button>
          <button class="chip langChip ${lang === 'en' ? 'on' : ''}" id="langEnBtn" type="button">EN</button>
          <button class="chip langChip ${lang === 'fr' ? 'on' : ''}" id="langFrBtn" type="button">FR</button>
        </div>
      </div>
      <div class="homeCast homeCastE">${castCard('eraser', 1)}</div>
    </div>`, 'room');
  drawRoomCast();
  const rsb = $('roomSelectBtn'); if (rsb) rsb.onclick = () => showLevelSelect();
  const rsn = $('roomSoundBtn'); if (rsn) rsn.onclick = () => showSound('room');
  audio.setTrack('menu');
  ensureMusic();
  bindLangButtons();
}
function showCountdown(n) {
  audio.sfx('tap');
  const L = LEVELS[currentLevel];
  const wd = worldOfLevel(L.id, WORLDS);
  setOverlay(`
    <div class="countPanel">
      <span class="tag">${wd ? wd.chapter + ' · ' : ''}${L.name}</span>
      <div id="countdownNum">${n}</div>
    </div>`, 'countdown');
}

// §86: the last level is not a boss. The manuscript has nothing left to hold it together, so the page
// tears into strips and the writing falls off it.

// §88: the closing cover. The last page is turned and the manuscript is shut: a cover that reads
// PENCIL & ERASER, with the two of them standing on it.
// §9.10: the journey ends in the open pencil case under the lamp.
function showCover() {
  levelSelect = false;
  clearScreen = true;
  currentLevel = LEVELS.length - 1;
  audio.setTrack('menu');
  ensureMusic();
  audio.sfx('victory');
  const stars = totalStars();
  setOverlay(`
    <div class="panel coverPanel">
      <div class="logo homeLogo"><span class="wordP">Pencil</span> <span class="amp">&amp;</span> <span class="wordE">Eraser</span></div>
      <p class="coverSub">Every region crossed. Every mark accounted for.</p>
      <canvas id="coverCase" class="coverCase" width="560" height="300" aria-hidden="true"></canvas>
      <div class="homeStats">${starMarks(Math.round((stars / Math.max(1, LEVELS.length * 3)) * 3), 3)} ${stars} of ${LEVELS.length * 3} stars</div>
      <p class="coverNote">${T('homeForTonight')}${LEVELS.length < 30 ? ' — ' + T('moreDesk') : ''}</p>
      <div class="pillRow">
        <button class="btn primary" id="coverAgainBtn" type="button">${T('again')}</button>
        <button class="btn secondary" id="coverSelectBtn" type="button">${T('select')}</button>
      </div>
    </div>`, 'cover');
  const cc = $('coverCase');
  if (cc) drawPencilCase(cc.getContext('2d'), cc.width, cc.height, 1, performance.now() / 1000);
  const ab = $('coverAgainBtn'); if (ab) ab.onclick = () => startLevel(0);
  const sb = $('coverSelectBtn'); if (sb) sb.onclick = () => showLevelSelect();
  broadcast({ type: 'vibrate' });
}

function showClear() {
  hideTips();
  const L = LEVELS[currentLevel];
  const t = gameState.time;
  const st = starsFor(L, t);
  const beforeTotal = totalStars();
  const rec = progress.recordClear(L.id, { time: t, stars: st });
  const afterTotal = totalStars();
  const crossed = stepsCrossed(beforeTotal, afterTotal);
  const hasNext = currentLevel < LEVELS.length - 1;
  // §5: this run's lost frame, and the ones it just bought — the clear screen is where a pair sees
  // that the corner they walked to was worth it.
  const foundFrame = !!(gameState.frame && gameState.frame.found);
  const framesNow = framesFound();
  const frameCrossed = frameStepsCrossed(framesNow - (foundFrame ? 1 : 0), framesNow);
  const frameLine = foundFrame
    ? `<p class="frameFound">⬛ ${T('lostFrame')} · ${framesNow}/${LEVELS.length}</p>`
    : '';
  const frameUnlock = frameCrossed.length
    ? `<div class="unlockCard frameUnlock"><div><b>${T('newUnlock')}</b><span>${frameCrossed[frameCrossed.length - 1].parts.map((p) => labelOf(OPT_LABELS, p.split('.')[1])).join(', ')}</span></div></div>`
    : '';
  setOverlay(`
    <div class="panel clearPanel">
      <div class="kicker">${L.finale ? T('theEnd') : L.name}</div>
      <h1>${L.finale ? T('beginning') : T('madeIt')}</h1>
      <div class="clearStars">
        <canvas id="clearDot" width="160" height="160" aria-hidden="true"></canvas>
        <div class="starsBig stars anim">${[0, 1, 2].map((i) => `<span class="mark ${i < st ? 'on' : ''}" style="animation-delay:${0.18 + i * 0.18}s"></span>`).join('')}</div>
      </div>
      <div class="resultRow">
        <div class="resultBox"><span>${T('time')}</span><b>${t.toFixed(1)}s</b></div>
        <div class="resultBox"><span>${T('best')}</span><b>${rec.after.bestTime.toFixed(1)}s</b></div>
        <div class="resultBox"><span>${T('stars')}</span><b>${afterTotal}/${LEVELS.length * 3}</b></div>
      </div>
      ${rec.newBest ? `<p class="newBest">${T('newBest')}</p>` : ''}
      ${frameLine}
      ${frameUnlock}
      ${crossed.length ? `<div class="unlockCard"><canvas id="unlockCv" width="110" height="130" aria-hidden="true"></canvas>
        <div><b>${T('newUnlock')}</b><span>${crossed[crossed.length - 1].label}</span></div></div>` : ''}
      <div class="pillRow">
        ${hasNext ? `<button class="btn primary" id="tvNextBtn" type="button">${T('next')}</button>`
          : `<button class="btn primary" id="tvNextBtn" type="button">${T('homeForTonight')}</button>`}
        <button class="btn secondary" id="tvRetryBtn2" type="button">${T('retry')}</button>
        <button class="btn secondary" id="tvSelectBtn" type="button">${T('select')}</button>
      </div>
    </div>`, 'clear');
  const dc = $('clearDot');
  if (dc) drawDot(dc.getContext('2d'), dc.width / 2, dc.height * 0.42, dc.width * 0.9, {}, { time: performance.now() / 1000 });
  const uc = $('unlockCv');
  if (uc) {
    const shown = unlockPreview(crossed.length ? crossed[crossed.length - 1].stars : 0);
    drawPortrait(uc.getContext('2d'), shown.kind, shown.look, uc.width, uc.height, { expression: 'happy' }, { time: performance.now() / 1000 });
  }
  const nb = $('tvNextBtn'); if (nb) nb.onclick = () => nextLevel();
  const rb2 = $('tvRetryBtn2'); if (rb2) rb2.onclick = () => retryLevel();
  const sb = $('tvSelectBtn'); if (sb) sb.onclick = () => showLevelSelect();
  clearScreen = true;
  broadcast({ type: 'vibrate' });
  broadcastHud();
}
// The drawing of whatever the last star step unlocked, for the clear screen (spec §9.9).
function unlockPreview(stars) {
  const look = { ...cleanLook('pencil', SKIN.pencil) };
  if (stars >= 45) return { kind: 'pencil', look: { ...look, model: 'gold', finish: 'honey' } };
  if (stars >= 35) return { kind: 'pencil', look: { ...look, model: 'artist', finish: 'pine', face: 'sleepy' } };
  if (stars >= 27) return { kind: 'pencil', look: { ...look, model: 'redEditor', finish: 'burgundy', face: 'gap' } };
  if (stars >= 20) return { kind: 'pencil', look: { ...look, model: 'charcoal', finish: 'ebony', topper: 'tipcap' } };
  if (stars >= 14) return { kind: 'pencil', look: { ...look, model: 'colour', finish: 'vermilion', face: 'glasses' } };
  if (stars >= 8) return { kind: 'pencil', look: { ...look, model: 'carpenter', finish: 'cedar', sticker: 'leaf' } };
  return { kind: 'pencil', look: { ...look, topper: 'boat', face: 'freckles' } };
}

/* Miniature picture of a level for the level-select cards. */
function drawThumb(cv, L) {
  drawBoard(cv.getContext('2d'), L, null, chapterLook(chapterOf(L.id)), 'thumb', { width: cv.width, height: cv.height });
}

function showLevelSelect() {
  hideTips();
  audio.setTrack('menu');
  ensureMusic();
  levelSelect = true;
  clearScreen = false;
  const startWorld = worldOfLevel((LEVELS[currentLevel] || LEVELS[0]).id, WORLDS);
  mapRegion = startWorld ? startWorld.id : 1;
  setOverlay(`
    <div class="panel mapPanel">
      <div class="mapHead">
        <h2>${T('select')}</h2>
        <div class="mapStars">${starMarks(Math.round((totalStars() / Math.max(1, LEVELS.length * 3)) * 3), 3)} ${totalStars()} of ${LEVELS.length * 3} stars</div>
      </div>
      <div id="regionTabs" class="regionTabs"></div>
      <div class="mapBody">
        <div id="mapPath" class="mapPath"></div>
        <div id="mapCard" class="mapCard"></div>
      </div>
      <div class="pillRow">
        <button class="btn secondary" id="closeSelect" type="button">${T('close')}</button>
        <button class="btn ghost" id="soundSelect" type="button">${T('soundTitle')}</button>
      </div>
    </div>`, 'select');
  renderMap();
  const cb = $('closeSelect'); if (cb) cb.onclick = () => { levelSelect = false; hideOverlay(); };
  const ss = $('soundSelect'); if (ss) ss.onclick = () => showSound('select');
}/* The desk map (spec §9.3): one region per page, five stops joined along a path. */
let mapRegion = 1, mapFocus = 0;
function renderMap() {
  const tabs = $('regionTabs'), path = $('mapPath'), card = $('mapCard');
  if (!tabs || !path || !card) return;
  tabs.innerHTML = '';
  for (const w of WORLDS) {
    const has = LEVELS.some((L) => L.id >= w.first && L.id <= w.last);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'regionTab' + (w.id === mapRegion ? ' on' : '');
    b.textContent = `${w.chapter} · ${w.name}`;
    if (!has) { b.disabled = true; b.title = 'Not built yet'; }
    b.onclick = () => { if (!has) return; mapRegion = w.id; mapFocus = 0; audio.sfx('tap'); renderMap(); };
    tabs.appendChild(b);
  }
  const world = WORLDS.find((w) => w.id === mapRegion) || WORLDS[0];
  const ids = [];
  for (let id = world.first; id <= world.last; id++) ids.push(id);
  path.innerHTML = '';
  const stops = ids.map((id) => LEVELS.find((L) => L.id === id) || null);
  const firstOpen = Math.max(0, stops.findIndex((L) => L && progress.isUnlocked(L.id)));
  if (!stops[mapFocus]) mapFocus = Math.min(stops.length - 1, Math.max(0, firstOpen));
  stops.forEach((L, i) => {
    const open = !!(L && progress.isUnlocked(L.id));
    const cleared = !!(L && progress.get(L.id).cleared);
    const st = L ? progress.get(L.id).stars : 0;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mapStop' + (open ? '' : ' locked') + (i === mapFocus ? ' on' : '') + (cleared ? ' cleared' : '');
    b.disabled = !open;
    b.setAttribute('aria-label', L ? `Level ${L.id}, ${L.name}` : 'Not built yet');
    b.innerHTML = `<span class="stopNum">${L ? L.id : '·'}</span>
      <span class="stopDots">${[0, 1, 2].map((k) => `<i class="${k < st ? 'on' : ''}"></i>`).join('')}</span>`;
    b.onclick = () => {
      if (!open) return;
      if (i === mapFocus) {
        levelSelect = false;
        audio.sfx('tap');
        startLevel(LEVELS.findIndex((x) => x.id === L.id));
        return;
      }
      mapFocus = i;
      audio.sfx('tap');
      renderMap();
    };
    path.appendChild(b);
  });
  const L = stops[mapFocus];
  card.innerHTML = '';
  if (!L) {
    card.innerHTML = `<h3>${T('notBuilt')}</h3><p class="mapLock">${T('regionClosed')}</p>`;
    return;
  }
  const rec = progress.get(L.id);
  const open = progress.isUnlocked(L.id);
  card.innerHTML = `<canvas width="320" height="180" aria-hidden="true"></canvas>
    <h3>${open ? L.name : T('locked')}</h3>
    <div class="mapTag">${open ? (L.tag || '') : T('clearFirst').replace('{n}', String(L.id - 1))}</div>
    <div class="mapMeta"><span class="stars">${starMarks(rec.stars)}</span><span>${rec.bestTime ? T('best') + ' ' + rec.bestTime.toFixed(1) + 's' : T('noTime')}</span></div>
    ${open ? `<button class="btn primary" id="mapPlayBtn" type="button">${T('playLevel')} ${L.id}</button>` : `<p class="mapLock">${T('clearFirst').replace('{n}', String(L.id - 1))}.</p>`}`;
  const th = card.querySelector('canvas');
  if (th) drawThumb(th, L);
  const pb = $('mapPlayBtn');
  if (pb) pb.onclick = () => { levelSelect = false; audio.sfx('tap'); startLevel(LEVELS.findIndex((x) => x.id === L.id)); };
}

// Volume panel (TV). Changes apply live and are saved per device. `back` is 'room' or 'pause'.
// Volume panel (TV). Changes apply live and are saved per device. `back` is 'room', 'pause' or 'select'.
function showSound(back) {
  const v = audio.getVolumes();
  const row = (id, label, val) => `
    <div class="volRow">
      <span>${T(label)}</span>
      <input id="${id}" type="range" min="0" max="100" step="5" value="${Math.round(val * 100)}" aria-label="${T(label)}">
      <output class="volNum" id="${id}Num">${Math.round(val * 100)}%</output>
      <button class="btn ghost volTest" id="${id}Test" type="button">${T('soundTest')}</button>
    </div>`;
  setOverlay(`
    <div class="panel">
      <h2>${T('soundTitle')}</h2>
      <p class="hint">${audio.running ? T('soundLive') : T('soundLocked')}</p>
      ${row('volMusic', 'soundMusic', v.music)}
      ${row('volSfx', 'soundSfx', v.sfx)}
      ${row('volUi', 'soundUi', v.ui)}
      <details class="sfxDisclosure">
        <summary>${T('hearEffects')}</summary>
        <div class="pillRow sfxRow">${['draw', 'rub', 'paper', 'tear', 'plate', 'gate', 'sharpen', 'clear']
          .map((n) => `<button class="btn ghost sfxTest" data-sfx="${n}" type="button">${T('sfx_' + n)}</button>`).join('')}</div>
      </details>
      <div class="pillRow"><button class="btn primary" id="soundBackBtn" type="button">${T('back')}</button></div>
    </div>`, 'sound');
  const bind = (id, bus) => {
    const el = $(id), num = $(id + 'Num'), test = $(id + 'Test');
    if (el) el.oninput = () => {
      const pct = Number(el.value);
      audio.setVolume(bus, pct / 100);
      if (num) num.textContent = pct + '%';
      saveVolumes();
    };
    if (test) test.onclick = () => { audio.unlock(); audio.testBus(bus); };
  };
  bind('volMusic', 'music'); bind('volSfx', 'sfx'); bind('volUi', 'ui');
  document.querySelectorAll('.sfxTest').forEach((b) => {
    b.onclick = () => { audio.unlock(); audio.sfx(b.dataset.sfx); };
  });
  const bb = $('soundBackBtn');
  if (bb) bb.onclick = () => { if (back === 'pause') showPaused(); else if (back === 'select') showLevelSelect(); else showRoomCode(); };
}function showPaused() {
  const missing = [0, 1].filter((sl) => !peerSlots.has(sl)).map((sl) => T(sl === 0 ? 'charPencil' : 'charEraser'));
  const drop = pausedByDrop && missing.length ? `
      <div class="dropBox">
        <h3>${T('dropTitle')}</h3>
        <p class="sub">${T('dropBodyShort')}</p>
        <div class="codeTiles">${roomCode.split('').map((ch, i) => `<span class="codeTile" style="--i:${i}">${ch}</span>`).join('')}</div>
        <p class="sub">${T('dropWaiting')} ${missing.join(' & ')}</p>
      </div>` : '';
  const canResume = !pausedByDrop && peerSlots.size >= 2;
  setOverlay(`
    <div class="panel pausePanel">
      <h2>${T('paused')}</h2>
      ${drop}
      <div class="pauseBtns">
        <button class="btn primary" id="resumeBtn" type="button" ${canResume ? '' : 'disabled'}>${T('resume')}</button>
        <button class="btn secondary" id="retryPausedBtn" type="button">${T('retry')}</button>
        <button class="btn secondary" id="selectPausedBtn" type="button">${T('select')}</button>
        <button class="btn secondary" id="soundPausedBtn" type="button">${T('soundTitle')}</button>
      </div>
    </div>`, 'pause');
  const rb = $('resumeBtn');
  if (rb) rb.onclick = () => {
    if (!canResume) return;
    userPause = false; pausedByUser = false; musicHold = false;
    if (soundOn) audio.startMusic(currentTrack());
    clearInputs('resume');
    broadcast({ type: 'paused', paused: false, user: false });
    hideOverlay();
  };
  const rr = $('retryPausedBtn'); if (rr) rr.onclick = () => retryLevel();
  const sbp = $('selectPausedBtn'); if (sbp) sbp.onclick = () => showLevelSelect();
  const spb = $('soundPausedBtn'); if (spb) spb.onclick = () => showSound('pause');
}
/* ================= network ================= */
let reconnectAttempt = 0;
let reconnectTimer = 0;
function connect(code) {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(proto + '//' + location.host + '/ws/' + code);
  window.ws = ws;
  ws.onopen = () => ws.send(JSON.stringify({ type: 'hello', v: PROTOCOL_VERSION, role: mode === 'phone' ? 'phone' : 'tv', code, playerId, token: tvToken }));
  ws.onmessage = (e) => {
    let msg;
    try { msg = JSON.parse(e.data); } catch (err) { return; }
    onMessage(msg, code);
  };
  ws.onclose = (e) => {
    if (e.reason === 'replaced') return;
    const slip = $('tvOffline');
    if (slip) slip.hidden = false; // §91: the room is gone, and the page says so
    clearInputs('disconnect'); // a phone that dropped must not leave a direction held on the TV
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => connect(code), reconnectDelayMs(reconnectAttempt++));
  };
}
function onMessage(msg, code) {
  if (mode === 'tv' && msg.type === 'error' && msg.code === 'code_taken') {
    ws.onclose = null; ws.close(); roomCode = genCode(); sessionStorage.setItem('pe_room', roomCode); connect(roomCode); return;
  }
  if (msg.type === 'welcome') {
    reconnectAttempt = 0;
    { const slip = $('tvOffline'); if (slip) slip.hidden = true; }
    clearInputs('reconnect');
    if (msg.role === 'tv') { peerSlots.clear(); peerCount = 0; roomCode = code; window.roomCode = roomCode; showRoomCode(); }
    else {
      slot = msg.slot; window.slot = slot;
      playerId = msg.playerId; localStorage.setItem('pe_pid', playerId); try { localStorage.setItem('pe_last_code', code); } catch (e) { /* storage off */ }
      onPhoneWelcome(msg, code);
    }
    return;
  }
  if (mode === 'phone') { onPhoneSideMessage(msg, code); return; }
  // ----- TV side -----
  if (msg.type === 'peer_join') { peerSlots.add(msg.slot); peerCount = peerSlots.size; onPeerJoin(msg.slot); }
  if (msg.type === 'peer_drop') {
    peerSlots.delete(msg.slot); readySlots.delete(msg.slot); peerCount = peerSlots.size;
    if (gameState && !clearScreen && !levelSelect) {
      pausedByDrop = true;
      musicHold = true;
      dropTimeAt = gameState.time;   // the clock held at the last frame both players were there
      if (soundOn) audio.stopMusic();
      if (overlayKind !== 'clear' && overlayKind !== 'select' && overlayKind !== 'sound') showPaused();
    } else if (overlayKind === 'room') showRoomCode();
  }
  const pm = extractPhoneMessage(msg);
  if (pm) handlePhoneMsg(pm.msg, pm.slot);
  syncHooks();
}
function onPeerJoin(joinedSlot) {
  if (peerCount >= 2) {
    const wasDrop = pausedByDrop;
    pausedByDrop = false;
    if (wasDrop) musicHold = false;
    if (wasDrop && soundOn) audio.startMusic(currentTrack());
    // The pause must not cost the pair any level time: the clock goes back to where it stopped.
    if (wasDrop && gameState && Number.isFinite(dropTimeAt) && gameState.time > dropTimeAt) {
      gameState.time = dropTimeAt;
      simClock.reset(); lastTime = performance.now();
    }
    if (overlayKind === 'pause' && !pausedByUser) hideOverlay();
  }
  else if (pausedByDrop && overlayKind === 'pause') showPaused();
  if (!started) showRoomCode();
  broadcastLooks();
  // Restore the live stage on a returning phone rather than leaving it on character selection.
  if (gameState && started && (joinedSlot === 0 || joinedSlot === 1)) broadcastStage();
  maybeStartGame();
}
// Send the live stage to the phones: same level, same ink, same places. A rejoin uses this too.
function broadcastStage() {
  if (!gameState) return;
  broadcastHud();
  const L = LEVELS[currentLevel];
  broadcast({
    type: 'level', level: currentLevel + 1, name: L.name, lang,
    inkStrokes: gameState.inkStrokes,
    pencilPos: { x: gameState.players.pencil.x, y: gameState.players.pencil.y },
    eraserPos: { x: gameState.players.eraser.x, y: gameState.players.eraser.y },
  });
}
function maybeStartGame() {
  if (mode !== 'tv' || started || peerCount < 2 || readySlots.size < 2) return;
  started = true;
  syncHooks();
  audio.startMusic(currentTrack());
  setTimeout(() => {
    let n = 3;
    showCountdown(n);
    const iv = setInterval(() => {
      n--;
      if (n <= 0) { clearInterval(iv); startLevel(currentLevel); }
      else showCountdown(n);
    }, 900);
  }, 400);
}
function applyLevelInfo(m) {
  phoneLevel = m.level || phoneLevel;
  if (m.name) phoneLevelName = m.name;
  if (m.pencilPos) phonePencilPos = m.pencilPos;
  if (m.eraserPos) phoneEraserPos = m.eraserPos;
  if (m.inkStrokes) phoneInkStrokes = m.inkStrokes;
  phoneGrid = null;
  phoneLevelIndex = (m.level || phoneLevel) - 1;
  phoneInputState.pause = false;
  syncPauseButton();
  updatePadLabels();
  showPhoneMsg('');
  if (phoneReady && !$('lookPage').hidden) showLookPage(false);
  drawPadPreview(performance.now());
}
function onPhoneSideMessage(msg, code) {
  switch (msg.type) {
    case 'hud': applyPhoneHud(msg); break;
        // The server passes the TV's broadcast payload straight through, so `looks` arrives unwrapped.
    case 'looks':
      teamLooks = { pencil: msg.pencil, eraser: msg.eraser };
      if (typeof msg.stars === 'number') teamStars = msg.stars;
      if (typeof msg.frames === 'number') teamFrames = msg.frames;
      if (Array.isArray(msg.readySlots)) teamReady = [msg.readySlots.includes(0), msg.readySlots.includes(1)];
      if (!$('lookPage').hidden) renderLookPanel();
      drawPadPreview(performance.now());
      break;
    case 'vibrate': vibrate(220); break;
    case 'broadcast': {
      const p = msg.payload || {};
      if (p.type === 'vibrate') vibrate(220);
      else if (p.type === 'hud') applyPhoneHud(p);
            else if (p.type === 'level') applyLevelInfo(p);
      else if (p.type === 'paused') { phoneInputState.pause = !!p.user; syncPauseButton(); showPhoneMsg(p.paused ? T('paused') : ''); }
      break;
    }
    case 'level': applyLevelInfo(msg); break;
    case 'paused': phoneInputState.pause = !!msg.user; syncPauseButton(); showPhoneMsg(msg.paused ? T('paused') : ''); break;
    // The TV may have reloaded and lost the looks: send this phone's look again.
    case 'tv_ready': showPhoneMsg(''); sendLook(); if (phoneReady) sendReady(); break;
    case 'buzz': buzz(msg.kind); break;
    case 'waiting_tv': showPhoneMsg(T('noTv')); break;
    case 'tv_gone': showPhoneMsg(T('tvGone')); break;
    case 'error':
      if (msg.reason === 'bad_player_id') { // a stored ID from an older build: forget it and join again
        playerId = null; try { localStorage.removeItem('pe_pid'); } catch (e) { /* storage off */ }
        ws.onclose = null; try { ws.close(); } catch (e) { /* already closed */ } connect(code); break;
      }
      if (msg.reason === 'rate_limited') { showPhoneMsg(T('tryAgain')); break; }
      ws.onclose = null; showPhoneMsg(msg.code === 'room_full' ? T('roomFull') : T('invalidCode')); break;
    default: break;
  }
}

/* ================= game flow (TV) ================= */
const appliedStrokeCount = { n: 0 };
const appliedStrokeIds = new Set();
function applyStrokeToState(state, slotNo, stroke) {
  // The rules (reach, bounds, ink and dust cost) live in game.js so the TV and the tests agree.
  const r = applyStrokeToSim(state, slotNo, stroke);
  if (!r.ok) return;
  if (slotNo === 0) {
    if (r.points > 1) {
      audio.sfx('draw');
      const last = state.inkStrokes[state.inkStrokes.length - 1];
      const end = last[last.length - 1];
      FX.worldBurst(end.x, end.y, { count: 5, speed: 1.8, life: 0.5, colors: ['#FFE08A', '#FFFFFF'], size: 2.2, grav: 3, lift: 0.8 });
    }
  } else if (r.points > 0) {
    FX.worldBurst(state.players.eraser.x, state.players.eraser.y, { count: 2, speed: 1.4, life: 0.45, colors: ['#FFFFFF', '#CFE9FF', '#FFD9E6'], size: 2, grav: 6, lift: 0.4 });
    audio.sfx('rub');
    boardDirty = true;
  }
  appliedStrokeCount.n++;
  broadcastHud();
}
function handlePhoneMsg(msg, fromSlot) {
  if (!msg) return;
  const s = (typeof msg.slot === 'number') ? msg.slot : fromSlot;
  if (msg.type === 'skin') { applySkin(s, msg); return; }
  if (msg.type === 'ready') {
    readySlots.add(s); broadcastLooks();
    if (!started) showRoomCode();
    // A player who rejoins mid-level taps Ready after the TV has already sent the stage: send it
    // again so the phone leaves the look page and lands on its pad, on the same level.
    else if (gameState) broadcastStage();
    maybeStartGame(); return;
  }
  if (msg.type === 'input') {
    lastPhoneInput[s] = msg;
    lastPhoneInputTime[s] = Date.now();
    applyPhoneInput(phoneInputs, s, msg);
  }
  if (msg.type === 'draw' || msg.type === 'rub') {
    if (!gameState || pausedByUser || pausedByDrop || clearScreen || levelSelect) return;
    // Each stroke is applied once per level, even if the phone resends it after a reconnect.
    const key = s + ':' + msg.id;
    if (msg.id != null && appliedStrokeIds.has(key)) return;
    if (msg.id != null) appliedStrokeIds.add(key);
    applyStrokeToState(gameState, s, msg.stroke);
  }
  if (msg.type === 'pauseToggle') { userPause = !userPause; clearInputs(userPause ? 'pause' : 'resume'); }
  if (msg.type === 'next') { if (clearScreen) nextLevel(); }
  if (msg.type === 'retry') { if (!clearScreen && !levelSelect && started) startLevel(currentLevel); }
  if (msg.type === 'menu') { if (!levelSelect) showLevelSelect(); }
  // `select` carries a 1-based level ID, the same numbering as the level messages; startLevel checks the range and the lock.
  if (msg.type === 'select' && Number.isInteger(msg.level)) startLevel(msg.level - 1);
}
function retryLevel() { if (started && gameState) { clearInputs('retry'); startLevel(currentLevel); } }

// Each level is validated once, before it is first loaded. A broken level is never started.
const levelChecks = new Map();
function levelIsValid(L) {
  if (!levelChecks.has(L.id)) {
    const r = validateLevel(L);
    if (!r.ok) console.error('Level ' + L.id + ' failed validation:', r.errors);
    levelChecks.set(L.id, r.ok);
  }
  return levelChecks.get(L.id);
}

/* Tutorial cards: the first time a level brings in an element, a short card says what it does.
   Seen kinds are kept on this device. The card does not pause the level. */
const TIP_SEEN_KEY = 'pe_tips_seen';
let tipQueue = [], tipTimer = 0;
function showNextTip() {
  const card = $('tipCard');
  if (!card) return;
  const key = tipQueue.shift();
  if (!key) { card.hidden = true; return; }
  // A level briefing (brief<id>) is read longer than an element card, and is tagged with its level.
  const brief = key.startsWith('brief');
  const sharpCv = $('tipSharp');
  if (sharpCv) {
    const c = sharpCv.getContext('2d');
    c.clearRect(0, 0, sharpCv.width, sharpCv.height);
    drawSharp(c, sharpCv.width / 2, sharpCv.height * 0.56, sharpCv.width * 0.86, {}, { time: performance.now() / 1000, reduceMotion });
  }
  setText($('tipText'), T(key));
  setText($('tipTag'), brief ? `${T('briefTag')} ${key.slice(5)}` : T('tipGot'));
  card.hidden = false;
  clearTimeout(tipTimer);
  tipTimer = setTimeout(showNextTip, brief ? 6500 : 4200);
}
function showNewTips(L) {
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(TIP_SEEN_KEY) || '[]'); } catch (e) { seen = []; }
  // The level briefing comes first, then the cards for any new element the level uses.
  const fresh = [`brief${L.id}`, ...levelTipKeys(L)].filter((k) => !seen.includes(k));
  if (!fresh.length) return;
  try { localStorage.setItem(TIP_SEEN_KEY, JSON.stringify([...seen, ...fresh])); } catch (e) { /* storage off: the card may show again */ }
  tipQueue.push(...fresh);
  if ($('tipCard').hidden) showNextTip();
}
// While a tip card is up the level holds still: the simulation and the clock stop. The pause card is not shown and phones get no pause message.
function tipHoldsLevel() {
  const card = $('tipCard');
  return !!card && !card.hidden && !!gameState && !clearScreen && !levelSelect;
}
function hideTips() {
  tipQueue = []; clearTimeout(tipTimer);
  const card = $('tipCard'); if (card) card.hidden = true;
}
function startLevel(i) {
  // Locked levels never start, whether the TV asks (level select) or a phone sends `select`.
  if (!LEVELS[i] || !progress.isUnlocked(LEVELS[i].id)) return;
  if (!levelIsValid(LEVELS[i])) return;
  const gc = $('gameCanvas');
  if (gc) { gc.classList.remove('enter'); void gc.offsetWidth; gc.classList.add('enter'); }
  currentLevel = i;
  simClock.reset();
  audio.setTrack(trackForLevel(i));
  ensureMusic();
  appliedStrokeIds.clear();
  gameState = initState(LEVELS[i]);
  hideTips();
  showNewTips(LEVELS[i]);
  levelStart = performance.now(); introAt = levelStart; inkBorn = [];
  // §6.1: the stage start runs from here; §6.4: the projector rattles us in.
  stageStartAt = levelStart; stageStartSkipped = false; clearAt = 0; endingDone = false; frameSaved = false;
  audio.sfx('projector');
  clearScreen = false;
  levelSelect = false;
  pausedByUser = false;
  pausedByDrop = false;
  musicHold = false;
  userPause = false;
  clearInputs('level-start');
  gateVis.clear(); plateVis.clear(); prevFallKeys = new Set();
  anim.startLevel({ chapter: chapterOf(LEVELS[i].id) });
  announce(EV.LEVEL_START, { kind: 'level', x: 0, y: 0, power: i });
  FX.reset();
  document.body.dataset.screen = 'play';
  hideOverlay();
  boardDirty = true;
  syncHooks();
  broadcastHud();
  broadcast({
    type: 'level', level: i + 1, name: LEVELS[i].name, lang, inkStrokes: gameState.inkStrokes,
    pencilPos: { x: gameState.players.pencil.x, y: gameState.players.pencil.y },
    eraserPos: { x: gameState.players.eraser.x, y: gameState.players.eraser.y },
  });
}
function nextLevel() {
  if (currentLevel < LEVELS.length - 1) startLevel(currentLevel + 1);
  else showCover(); // the last clear turns the final page and shuts the book (§88)
}
function broadcastHud() {
  try {
    if (!gameState) return;
    const L = LEVELS[currentLevel];
    const paused = pausedByUser || pausedByDrop;
    broadcast({
      type: 'hud', level: currentLevel + 1, name: L.name, meterP: gameState.meters.pencil, meterE: gameState.meters.eraser,
      won: gameState.won, paused, lang, stars: totalStars(), readySlots: [...readySlots],
      pencilPos: { x: gameState.players.pencil.x, y: gameState.players.pencil.y },
      eraserPos: { x: gameState.players.eraser.x, y: gameState.players.eraser.y },
      inkStrokes: gameState.inkStrokes,
      grid: gameState.grid.map((r, y) => r.map((c, x) =>
        (c === 'g' && gameState.openGates.has(x + ',' + y)) || (c === 't' && gameState.tgOpen) ? '.' : c).join('')),
    });
  } catch (e) { /* ignore */ }
}

/* ================= TV renderer ================= */
const canvas = $('gameCanvas');
const ctx = canvas.getContext('2d');
const bgCanvas = document.createElement('canvas');
const bgCtx = bgCanvas.getContext('2d');
const confCanvas = $('confetti');
const confCtx = confCanvas.getContext('2d');
let boardDirty = true;
let dpr = 1;
// The camera frames the pair on its own: closer when they are together on a step, wider when
// they split or the stage is a big one. There is no manual zoom control any more.
const autoZoom = createAutoZoom();
let lastDrawAt = 0;

function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const r = canvas.getBoundingClientRect();
  // Cap the internal canvas resolution so 1080p+ TVs keep a steady 60 fps.
  // CSS stretches the canvas to fill the screen, so the picture is the same.
  const cssW = Math.max(2, r.width), cssH = Math.max(2, r.height);
  const cap = Math.min(1, 1152 / (cssW * dpr), 648 / (cssH * dpr));
  if (cap < 1) dpr *= cap;
  canvas.width = Math.max(2, Math.floor(cssW * dpr));
  canvas.height = Math.max(2, Math.floor(cssH * dpr));
  bgCanvas.width = canvas.width; bgCanvas.height = canvas.height;
  confCanvas.width = Math.floor(window.innerWidth * dpr);
  confCanvas.height = Math.floor(window.innerHeight * dpr);
  boardDirty = true;
}

/* Board origin + tile size: the level is fitted and centred in the canvas. */
function origin() {
  const L = LEVELS[currentLevel];
  const f = boardFit(L, canvas.width, canvas.height);
  return { x: f.ox, y: f.oy, t: f.t };
}
window.origin = origin;

// §6.2: the prop wipe needs the stage's hero prop. A stage says so itself when it has one; an actor's
// own art is the next best answer, and a desk lamp is the desk's.
function heroPropFor(LV) {
  if (LV.prop) return LV.prop;
  const art = (LV.actors || []).map((a) => a.art).find(Boolean);
  return art || 'lamp';
}

// The preview's actors, warmed to the moment a screenshot should show (§7 acts on the beat clock).
const PREVIEW_SECONDS = 15;
function previewDirector(L) {
  const d = createDirector(L);
  if (!d.actors.length) return d;
  // A full state, so the actors still collide with the level's own tiles; `ghost` keeps the
  // stationary preview cast from being killed by what they cannot see coming.
  const shell = initState(L);
  shell.dir = d;
  d.ghost = true;
  for (let i = 0; i < Math.round(PREVIEW_SECONDS * 60); i++) stepActors(shell, 1 / 60);
  d.ghost = false;
  return d;
}

/* What the TV is showing: the live simulation, or a static preview of the level. */
function currentView() {
  if (gameState) return gameState;
  if (!previewCache || previewCache.level !== currentLevel) {
    const L = LEVELS[currentLevel];
    previewCache = {
      level: currentLevel,
      grid: L.tiles.map((r) => r.split('')),
      players: {
        pencil: { x: L.pencilStart[0] + 0.5, y: L.pencilStart[1], vx: 0, onGround: true, dead: false },
        eraser: { x: L.eraserStart[0] + 0.5, y: L.eraserStart[1], vx: 0, onGround: true, dead: false },
      },
      inkStrokes: [], fallTimers: {}, switches: (L.switches || []).map((s) => ({ ...s, open: false })),
      openGates: new Set(),
      meters: { pencil: inkBudget(L), pencilMax: inkBudget(L), eraser: dustBudget(L) }, dead: false,
      // A stage with actors is previewed mid-action: the clock is warmed without a cast, so the
      // sharpener is on the board and the mug is in the air rather than both waiting at their marks.
      dir: previewDirector(L),
    };
  }
  return previewCache;
}

/* ---------- cached board: desk, paper sheet, blocks, doors, spikes ---------- */
/* ---------- cached board: desk, paper sheet, blocks, doors, spikes ---------- */
function rebuildBoard() {
  const L = LEVELS[currentLevel];
  const V = currentView();
  const { x: ox, y: oy, t } = origin();
  bgCtx.setTransform(1, 0, 0, 1, 0, 0);
  bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
  drawBoard(bgCtx, L, V, chapterLook(chapterOf(L.id)), 'full', { ox, oy, t, W: bgCanvas.width, H: bgCanvas.height });
  boardDirty = false;
}
// Both doors are editorial marks, not house doors: the Pencil's is a drawn opening with a caret
// ('insert here') over it, the Eraser's is a hole rubbed through the page. See docs/THEME.md.
const DOOR = {
  pencil: { kind: 'insert', ink: '#2A2A30', inkSoft: '#5A5A66', mark: '#C4362F', paper: '#FFFCF2', shadow: 'rgba(42,42,48,.22)' },
  eraser: { kind: 'delete', ink: '#2A2A30', inkSoft: '#7A6A72', mark: '#8E1F1B', paper: '#F6E6C4', shadow: 'rgba(42,42,48,.20)' },
};

function archPath(c, cx, top, base, w) {
  const r = w / 2;
  c.beginPath();
  c.moveTo(cx - r, base); c.lineTo(cx - r, top + r);
  c.arc(cx, top + r, r, Math.PI, Math.PI * 2, false);
  c.lineTo(cx + r, base); c.closePath();
}
// Bounce pad: a coral cushion with a coiled spring on top.
// Rubber band stretched between two pins: it springs you up.
function paintBounce(c, px, py, t) {
  c.save();
  const y0 = py + t * 0.72;
  c.fillStyle = MAT.inkSoft;
  for (const x of [0.12, 0.88]) { c.beginPath(); c.arc(px + t * x, y0, t * 0.06, 0, TAU); c.fill(); }
  c.lineCap = 'round';
  c.strokeStyle = MAT.red; c.lineWidth = Math.max(3, t * 0.12);
  c.beginPath(); c.moveTo(px + t * 0.12, y0); c.quadraticCurveTo(px + t * 0.5, py + t * 0.25, px + t * 0.88, y0); c.stroke();
  c.strokeStyle = MAT.dust; c.lineWidth = Math.max(1.5, t * 0.035);
  c.beginPath(); c.moveTo(px + t * 0.2, y0 - t * 0.02); c.quadraticCurveTo(px + t * 0.5, py + t * 0.3, px + t * 0.8, y0 - t * 0.02); c.stroke();
  c.restore();
}
// Portal: a manuscript cross-reference. A fold in the page, a red editorial arrow, the twin's number.
// Not a glowing circle. 'n' and 'm' are a pair of marks that send you to each other.
function drawPortal(c, px, py, t, code, now) {
  // A pair of chalk rings punched through the sheet: blue card, white inner ring, a small arrow
  // showing which way it sends you. Flat, no outline, no glow.
  const cx = px + t * 0.5, cy = py + t * 0.56;
  const breath = 1 + (reduceMotion ? 0 : Math.sin((now || 0) * 0.0024 + (code === 'n' ? 0 : 1.4)) * 0.04);
  const r = t * 0.34 * breath;
  softShadow(cx, py + t * 0.96, r * 0.9, t * 0.05);
  c.fillStyle = COLORS.action;
  c.beginPath(); c.ellipse(cx, cy, r, r * 0.82, 0, 0, TAU); c.fill();
  c.fillStyle = shadeHex(COLORS.action, 0.16);
  c.beginPath(); c.ellipse(cx, cy, r * 0.74, r * 0.6, 0, 0, TAU); c.fill();
  c.fillStyle = COLORS.paper;
  c.beginPath(); c.ellipse(cx, cy, r * 0.5, r * 0.4, 0, 0, TAU); c.fill();
  // Arrow: out to the right for 'n', back to the left for 'm'.
  c.fillStyle = COLORS.actionLo;
  const dir = code === 'n' ? 1 : -1;
  c.beginPath();
  c.moveTo(cx + dir * r * 0.42, cy);
  c.lineTo(cx - dir * r * 0.05, cy - r * 0.24);
  c.lineTo(cx - dir * r * 0.05, cy + r * 0.24);
  c.closePath(); c.fill();
}
// Timed gate: barred while shut, a faint dashed frame while open.
// Timed gate: a binder clip while shut (its wire handles hold the sheet), a dashed frame while open.
function drawTimedGate(c, px, py, t, shut) {
  if (shut) {
    softShadow(px + t * 0.5, py + t * 0.94, t * 0.34, t * 0.05);
    cardShape((k) => k.roundRect(px + t * 0.12, py + t * 0.26, t * 0.76, t * 0.6, t * 0.14), '#3A3F4B', '#23262E', t, Math.max(2, t * 0.05));
    c.fillStyle = STEEL;
    c.beginPath(); c.roundRect(px + t * 0.24, py + t * 0.12, t * 0.52, t * 0.14, t * 0.07); c.fill();
    c.fillStyle = 'rgba(255,255,255,.22)';
    c.beginPath(); c.roundRect(px + t * 0.2, py + t * 0.4, t * 0.6, t * 0.07, t * 0.03); c.fill();
  } else {
    // Open: only the two holes the clip left in the paper.
    c.fillStyle = 'rgba(28,36,64,.10)';
    c.beginPath(); c.arc(px + t * 0.34, py + t * 0.5, Math.max(2, t * 0.05), 0, TAU); c.fill();
    c.beginPath(); c.arc(px + t * 0.66, py + t * 0.5, Math.max(2, t * 0.05), 0, TAU); c.fill();
  }
}
// The page's dark masses are ink: a hand-filled block with a rough double outline. Paper ('p') is the
// opposite material - an ivory card with a torn edge and a red delete tick - which is why only the
// Eraser can take it away. See docs/THEME.md for the material rules.

function drawDoor(c, cx, top, t, kind) {
  // A zip pouch pinned to the sheet: the case the character came out of. Role colour + emblem.
  const base = top + t;
  const w = t * 0.66, h = t * 0.92;
  const x0 = cx - w / 2, y0 = base - h;
  const colour = kind === 'pencil' ? COLORS.pencil : COLORS.eraser;
  const edge = kind === 'pencil' ? COLORS.pencilLo : COLORS.eraserLo;
  softShadow(cx, base, w * 0.56, t * 0.07);
  cardShape((k) => k.roundRect(x0, y0, w, h, [t * 0.2, t * 0.2, t * 0.08, t * 0.08]), colour, edge, t, Math.max(2, t * 0.05));
  // Zip: a pale band with teeth, and a little pull tab.
  c.fillStyle = '#FFFFFF';
  c.beginPath(); c.roundRect(x0 + w * 0.12, y0 + h * 0.24, w * 0.72, Math.max(2, t * 0.045), 2); c.fill();
  c.fillStyle = shadeHex(colour, -0.18);
  for (let i = 0; i < 6; i++) c.fillRect(x0 + w * 0.14 + i * w * 0.12, y0 + h * 0.22, Math.max(1.5, w * 0.05), Math.max(3, t * 0.07));
  c.fillStyle = COLORS.lamp;
  c.beginPath(); c.roundRect(x0 + w * 0.78, y0 + h * 0.26, w * 0.16, t * 0.16, t * 0.05); c.fill();
  // Emblem.
  c.fillStyle = '#FFFFFF';
  const ex = cx, ey = y0 + h * 0.66;
  if (kind === 'pencil') {
    c.beginPath();
    c.moveTo(ex - w * 0.16, ey); c.lineTo(ex + w * 0.16, ey);
    c.lineTo(ex + w * 0.16, ey + h * 0.18); c.lineTo(ex, ey + h * 0.32); c.lineTo(ex - w * 0.16, ey + h * 0.18);
    c.closePath(); c.fill();
  } else {
    c.beginPath(); c.roundRect(ex - w * 0.22, ey, w * 0.44, h * 0.3, t * 0.05); c.fill();
    c.fillStyle = colour;
    c.beginPath(); c.roundRect(ex - w * 0.22, ey + h * 0.19, w * 0.44, h * 0.11, [0, 0, t * 0.05, t * 0.05]); c.fill();
  }
}

// Scissors standing open: three pairs of blades, points up, a pivot screw in the middle and finger loops at the base.
// A struck-out line: graphite baseline with three red deletion slashes leaning over it. The hazard
// wears the editor's mark, not a cartoon blade (docs/THEME.md).
function paintSpikes(c, px, py, t) {
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(42,42,48,.72)';
  c.lineWidth = Math.max(1.5, t * 0.05);
  c.beginPath();
  c.moveTo(px + t * 0.06, py + t * 0.84);
  c.quadraticCurveTo(px + t * 0.5, py + t * 0.8, px + t * 0.94, py + t * 0.85);
  c.stroke();
  for (let k = 0; k < 3; k++) {
    const cx = px + (k + 0.5) * (t / 3);
    const lean = t * 0.1;
    c.strokeStyle = k % 2 ? 'rgba(196,54,47,.95)' : 'rgba(142,31,27,.95)';
    c.lineWidth = Math.max(2.2, t * 0.075);
    c.beginPath();
    c.moveTo(cx - lean, py + t * 0.92);
    c.lineTo(cx + lean * 0.55, py + t * 0.12);
    c.stroke();
  }
  c.restore();
}

// ---- The Long Desk object vocabulary (spec §5, §6) ----
// Every object below is flat cut card: a face, a darker edge under it, one soft contact shadow.
// No outlines, no gradients, no sheen. Role colours only ever appear with an emblem.
function shadeHex(colour, amount) {
  const v = (colour || '#000000').replace('#', '');
  const ch = [0, 2, 4].map((n) => parseInt(v.slice(n, n + 2), 16));
  const target = amount < 0 ? 0 : 255;
  const k = Math.abs(amount);
  return '#' + ch.map((n) => Math.max(0, Math.min(255, Math.round(n + (target - n) * k))).toString(16).padStart(2, '0')).join('');
}
const STEEL = '#AEBBCD';
const CARD_EDGE = 'rgba(28,36,64,.22)';

function cardShape(draw, face, edge, t, dy) {
  ctx.save();
  ctx.translate(0, dy);
  ctx.beginPath(); draw(ctx); ctx.fillStyle = edge; ctx.fill();
  ctx.restore();
  ctx.beginPath(); draw(ctx); ctx.fillStyle = face; ctx.fill();
}
function softShadow(cx, cy, rx, ry) {
  ctx.fillStyle = CARD_EDGE;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
}

function drawLedge(c, px, py, t) {
  // A one-way shelf is a ruler laid across the page: stand on it, rise through it.
  softShadow(px + t * 0.5, py + t * 0.34, t * 0.5, t * 0.05);
  cardShape((k) => k.roundRect(px + t * 0.01, py + t * 0.06, t * 0.98, t * 0.22, t * 0.05), COLORS.wood, '#C99C72', t, Math.max(2, t * 0.05));
  c.fillStyle = 'rgba(37,48,74,.4)';
  for (let i = 0; i < 6; i++) c.fillRect(px + t * 0.09 + i * t * 0.15, py + t * 0.06, Math.max(1.5, t * 0.02), i % 2 ? t * 0.08 : t * 0.13);
}
// Pressure plate: an ink stamp pad in a metal tin. Standing on it squashes the pad.
// Gold ink for the Pencil's plates, blue ink for the Eraser's.
function drawPlate(c, px, py, t, owner, v) {
  // A stamp pad: a flat card in the owner's colour, pressed down as it is stood on.
  const press = clamp(v, 0, 1) * t * 0.03;
  const colour = owner === 'eraser' ? COLORS.eraser : COLORS.pencil;
  const edge = owner === 'eraser' ? COLORS.eraserLo : COLORS.pencilLo;
  const x0 = px + t * 0.06, y0 = py + t * 0.52 + press, w = t * 0.88, h = t * 0.4;
  softShadow(px + t * 0.5, py + t * 0.98, t * 0.42, t * 0.05);
  cardShape((k) => k.roundRect(x0, y0, w, h, t * 0.1), colour, edge, t, Math.max(2, t * 0.04));
  // Emblem: a pencil tip for the Pencil, a slab for the Eraser.
  c.fillStyle = '#FFFFFF';
  const cx = x0 + w / 2, cy = y0 + h * 0.5;
  if (owner === 'eraser') {
    c.beginPath(); c.roundRect(cx - t * 0.11, cy - t * 0.06, t * 0.22, t * 0.13, t * 0.03); c.fill();
  } else {
    c.beginPath();
    c.moveTo(cx - t * 0.1, cy - t * 0.04); c.lineTo(cx + t * 0.1, cy - t * 0.04);
    c.lineTo(cx + t * 0.1, cy + t * 0.02); c.lineTo(cx, cy + t * 0.09); c.lineTo(cx - t * 0.1, cy + t * 0.02);
    c.closePath(); c.fill();
  }
}
// Gate: a paper clip standing up. It lifts out of the way when its plate is pressed.
function drawGate(c, px, py, t, v) {
  // A paper clip holding the page shut. Open, only two small holes are left in the paper.
  const open = clamp(v, 0, 1);
  const cy = py + t * 0.5;
  const alpha = 1 - open * 0.9;
  c.save();
  c.globalAlpha = alpha;
  softShadow(px + t * 0.5, py + t * 0.92, t * 0.3, t * 0.045);
  cardShape((k) => k.roundRect(px + t * 0.14, py + t * 0.26, t * 0.72, t * 0.56, t * 0.28), '#DDE3EE', '#B7C0CF', t, Math.max(2, t * 0.04));
  c.fillStyle = COLORS.graphite;
  c.beginPath(); c.roundRect(px + t * 0.24, py + t * 0.36, t * 0.52, t * 0.36, t * 0.18); c.fill();
  c.fillStyle = COLORS.paperShade;
  c.beginPath(); c.roundRect(px + t * 0.32, py + t * 0.44, t * 0.36, t * 0.2, t * 0.1); c.fill();
  c.restore();
  void cy;
}
// Falling tile: a sticky note with a curled corner. It shakes just before it drops.
function drawFallTile(c, px, py, t, amp, now) {
  // Crumbling paper: the card lifts a corner, shakes, then drops out of the sheet.
  const s = Math.sin((now || 0) * 0.02 + px * 0.03) * t * 0.02 * amp;
  const drop = amp * amp * t * 1.4;
  c.save();
  c.globalAlpha = 1 - amp * 0.55;
  c.translate(s, drop);
  softShadow(px + t * 0.52, py + t * 0.96, t * 0.42, t * 0.05);
  cardShape((k) => k.roundRect(px + t * 0.03, py + t * 0.03, t * 0.94, t * 0.94, t * 0.07), COLORS.paper, COLORS.paperShade, t, Math.max(2, t * 0.04));
  c.fillStyle = COLORS.eraser;
  const step = Math.max(5, t * 0.15);
  for (let gx = px + t * 0.16; gx <= px + t * 0.86; gx += step) {
    for (let gy = py + t * 0.16; gy <= py + t * 0.86; gy += step) {
      const edge = gx <= px + t * 0.19 || gx >= px + t * 0.83 || gy <= py + t * 0.19 || gy >= py + t * 0.83;
      if (!edge) continue;
      c.beginPath(); c.arc(gx, gy, Math.max(1.2, t * 0.026), 0, TAU); c.fill();
    }
  }
  // The peeled corner, lifting higher as the tile gives way.
  const f = t * (0.24 + amp * 0.2);
  c.fillStyle = COLORS.paperShade;
  c.beginPath(); c.moveTo(px + t * 0.97, py + t * 0.03 + f); c.lineTo(px + t * 0.97 - f, py + t * 0.03); c.lineTo(px + t * 0.97, py + t * 0.03); c.closePath(); c.fill();
  c.restore();
}
function drawShadowBand(c, px, py, t) {
  // The soft shade a wall casts on the sheet below it. One flat band, never a gradient.
  c.fillStyle = 'rgba(28,36,64,.08)';
  c.fillRect(px, py, t, Math.max(2, t * 0.14));
}

// A set-piece is a drawing that lives on the page behind the tiles: level 13 is a clock face that
// has fallen onto the paper, with its own slow hands. Decoration only; the tiles still decide play.

function drawDynamicTiles(V, now, ox, oy, t) {
  const L = LEVELS[currentLevel];
  const G = V.grid;
  const dt = frameDt;
  for (let y = 0; y < L.height; y++) {
    for (let x = 0; x < L.width; x++) {
      const code = G[y][x];
      const px = ox + x * t, py = oy + y * t;
      const key = x + ',' + y;
      if (code === '.') {
        if (y > 0 && isSolid(G[y - 1][x])) drawShadowBand(ctx, px, py, t);
      } else if (code === 'f') {
        const timer = V.fallTimers ? V.fallTimers[key] : undefined;
        const amp = typeof timer === 'number' ? clamp01(1 - timer / 0.6) : 0;
        drawFallTile(ctx, px, py, t, amp, now);
      } else if (code === 'n' || code === 'm') {
        drawPortal(ctx, px, py, t, code, now);
      } else if (code === 't') {
        drawTimedGate(ctx, px, py, t, !V.tgOpen);
      } else if (code === 'g') {
        const open = V.openGates && V.openGates.has(key) ? 1 : 0;
        const v = approach(gateVis, key, open, dt);
        if (v < 0.98) drawGate(ctx, px, py, t, v);
      } else if (code === '^') {
        // Snapping scissors: they open and close on the beat of the reel (§2.3).
        drawSpikesAnimated(ctx, px, py, t, now, (x * 7 + y * 13) % 5, L.id);
      } else if (code === 'b') {
        // A bounce pad compresses and releases (§42).
        drawBounceAnimated(ctx, px, py, t, key);
      } else if (code === '=' || code === 'o') {
        const sw = (V.switches || []).find((s) => (s.plates && s.plates.length ? s.plates : [s.plate]).some((q) => q && q[0] === x && q[1] === y));
        const owner = sw ? sw.owner : 'pencil';
        const v = approach(plateVis, key, sw && sw.open ? 1 : 0, dt);
        drawPlate(ctx, px, py, t, owner, v);
      }
    }
  }
}
function approach(map, key, target, dt) {
  const cur = map.has(key) ? map.get(key) : target;
  const next = cur + (target - cur) * Math.min(1, dt * 12);
  map.set(key, next);
  return next;
}

/* ---------- ink ---------- */
// The pencil's ink colour (its look): every stroke on the TV uses it.
const INK_TILE = '#1B1410';   // the one ink colour of the Midnight Reel
const INK_COLOURS = { graphite: '#3A2A3F', blue: '#2D5BBF', red: '#C8382F', green: '#2A8A4E', violet: '#7B3FB5' };
// Wet ink: the stroke is drawn on the TV while the finger is still moving, so the line follows
// the hand instead of appearing only after the lift. The settled stroke is applied on release.
function drawWetStroke(ox, oy, t) {
  const c = ctx;
  const line = (pts, col, lw, alpha) => {
    if (!pts || pts.length < 2) return;
    c.save();
    c.globalAlpha = alpha;
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    pts.forEach((pt, i) => { const x = ox + pt.x * t, y = oy + pt.y * t; if (i) c.lineTo(x, y); else c.moveTo(x, y); });
    c.strokeStyle = col; c.lineWidth = lw; c.stroke();
    c.restore();
  };
  if (phoneInputs[0] && phoneInputs[0].draw) line(phoneInputs[0].drawStroke, 'rgba(58,42,63,.72)', Math.max(2, t * 0.3), 0.72);
  if (phoneInputs[1] && phoneInputs[1].rub) line(phoneInputs[1].rubStroke, 'rgba(255,248,232,.9)', Math.max(2, t * 0.4), 0.55);
}

function drawInk(V, ox, oy, t) {
  if (!V.inkStrokes || !V.inkStrokes.length) return;
  const c = ctx;
  c.lineCap = 'round'; c.lineJoin = 'round';
  const pass = (s, lw, col, dx, dy) => {
    c.beginPath();
    s.forEach((pt, i) => {
      const x = ox + pt.x * t + dx, y = oy + pt.y * t + dy;
      if (i) c.lineTo(x, y); else c.moveTo(x, y);
    });
    if (s.length === 1) c.lineTo(ox + s[0].x * t + dx + 0.01, oy + s[0].y * t + dy);
    c.strokeStyle = col; c.lineWidth = lw; c.stroke();
  };
  const main = INK_COLOURS[SKIN.pencil.ink] || INK_COLOURS.graphite;
  const nowMs = performance.now();
  if (inkBorn.length > V.inkStrokes.length) inkBorn.length = V.inkStrokes.length;
  for (let i = 0; i < V.inkStrokes.length; i++) {
    const s = V.inkStrokes[i];
    if (!s || !s.length) continue;
    if (inkBorn[i] === undefined) inkBorn[i] = nowMs;
    // A new stroke grows out from the pencil tip over about 0.2 s, so ink looks written rather than stamped.
    const age = Math.min(1, (nowMs - inkBorn[i]) / 200);
    const pts = age < 1 ? s.slice(0, Math.max(2, Math.ceil(s.length * (1 - (1 - age) * (1 - age))))) : s;
    if (s.fixed) {
      // Ink that belongs to the page is a tile: board-renderer.js draws it as a cut card, so the
      // client must not paint a second dark stroke over the same square.
      continue;
    } else {
      pass(pts, t * 0.36, 'rgba(40,30,50,.2)', 0, t * 0.07);
      pass(pts, t * 0.29, main, 0, 0);
      pass(pts, t * 0.1, main, 0, t * 0.012);
      pass(pts, t * 0.08, 'rgba(255,248,230,.22)', -t * 0.03, -t * 0.04);
    }
  }
  c.lineCap = 'butt'; c.lineJoin = 'miter';
}

/* ---------- characters ---------- */
// The cast is drawn by characters.js (pure canvas, shared with the phones and the preview script).
// app.js only owns the look each player wears and the transform that places them in the world.
const SKIN = { pencil: cleanLook('pencil', null), eraser: cleanLook('eraser', null) };
const anim = createAnimator();
const backdrop = createBackdrop(); // the living manuscript behind and in front of play (§20–23)
let cine = { win: 0, winAt: 0, stamped: false };  // level-end cinematic (§25)
let clearPending = false;                          // the results card waits for the stamp
const padGate = createPadGate();                   // §94: a held pad cannot leak into a new state
let deadPrev = false;                              // death / respawn edge for input clearing
let doorReact = { pencil: 0, eraser: 0 };         // doors breathe and react (§32)
let hazardT = 0, padSquash = new Map();           // hazards move (§43), pads compress (§42)
let devAudio = params.get('audio') === '1';        // §61 audio diagnostics overlay: ?audio=1
const showcase = params.get('anim') === '1';       // developer animation reel: ?mode=tv&anim=1
// Art review hook: ?solo=1 starts a level on the TV with no room and no phones, so the desk can be
// looked at on one screen. It is a design tool, not a play mode: nothing is broadcast.
const soloPreview = params.get('solo') === '1';
const SHOWCASE_REEL = [
  { name: 'idle', vx: 0, ground: true },
  { name: 'walk', vx: 2.6, ground: true },
  { name: 'run', vx: 5.2, ground: true },
  { name: 'jump', vx: 1.2, ground: false, vy: -5 },
  { name: 'draw', vx: 0, ground: true, tool: 'pencil' },
  { name: 'erase', vx: 0, ground: true, tool: 'eraser' },
  { name: 'hurt', vx: 0, ground: true, hurt: true },
  { name: 'victory', vx: 0, ground: true, won: true },
  { name: 'look', vx: 0, ground: true, look: true },
];
let showcaseT = 0, showcaseI = 0;
// The TV owns the truth about looks. A part the team has not earned is ignored, unless it is the
// look the slot arrived with: a saved look that is now locked stays usable (spec §7.4).
const skinSeen = { 0: false, 1: false };
function applySkin(slot, msg) {
  const kind = slot === 0 ? 'pencil' : slot === 1 ? 'eraser' : null;
  if (!kind || !msg || msg.role !== kind) return;
  const look = cleanLook(kind, msg.look);
  if (!look) return;
  const first = !skinSeen[slot];
  skinSeen[slot] = true;
  const stars = totalStars();
  const gated = { ...look };
  for (const layer of Object.keys(gated)) {
    if (first) continue;
    const value = gated[layer];
    if (value !== SKIN[kind][layer] && !isUnlocked(kind, layer, value, stars, framesFound())) gated[layer] = SKIN[kind][layer];
  }
  if (JSON.stringify(gated) === JSON.stringify(SKIN[kind])) return;
  SKIN[kind] = gated;
  drawAllAvatars(); // the HUD portraits show the new look
  if (overlayKind === 'room') drawRoomCast();
  broadcastLooks();
}
// Both looks and the unlocked list go to every phone, so each phone can draw its partner in the
// look the TV shows and gate its own cards (spec §7.4).
function broadcastLooks() {
  broadcast({
    type: 'looks',
    pencil: { ...SKIN.pencil },
    eraser: { ...SKIN.eraser },
    stars: totalStars(),
    frames: framesFound(),
    readySlots: [...readySlots],
    unlocked: {
      pencil: unlockedParts('pencil', totalStars(), framesFound()),
      eraser: unlockedParts('eraser', totalStars(), framesFound()),
    },
  });
}
// The grid the TV is drawing this frame, so shadows can look at the floor below a character.
let currentGrid = null;
// Vertical gap from the feet to the first floor tile below (0 when standing), or null if none is in reach.
function groundGap(p) {
  if (p.onGround) return 0;
  if (!currentGrid) return null;
  const ix = Math.floor(p.x);
  if (ix < 0 || ix >= currentGrid[0].length) return null;
  const r1 = Math.min(currentGrid.length, Math.floor(p.y) + 6);
  for (let r = Math.max(0, Math.ceil(p.y - 0.05)); r < r1; r++) {
    const code = currentGrid[r][ix];
    if (code !== '.' && code !== '^' && code !== 'n' && code !== 'm') return Math.max(0, r - p.y);
  }
  return null;
}
// Units of the character drawing per tile of the board (CHAR_SCALE from characters.js).
// A death spins the characters out over half a second; at the level reset they pop back up.
let deathAt = 0, respawnAt = 0, wasDeadDraw = false;
function drawPlayer(kind, p, o, now, offX, dying = 0, rise = 1) {
  const a = anim.char[kind];
  const { x: ox, y: oy, t } = o;
  const k = t / CHAR_SCALE;
  const x = ox + (p.x + offX) * t, y = oy + p.y * t;
  // Ground shadow: a stamped ellipse on the floor below, fading as the gap grows.
  const gap = groundGap(p);
  if (gap !== null) {
    const shade = Math.max(0, 1 - gap / 1.6);
    if (shade > 0.02) {
      ctx.save();
      ctx.translate(x, oy + (p.y + gap) * t + t * 0.02);
      ctx.scale(1, 0.22);
      const sr = t * 0.5 * (0.6 + 0.4 * shade) * (1 - a.squash * 0.15);
      ctx.fillStyle = `rgba(29,22,25,${(0.3 * shade).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(0, 0, sr, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  const pop = Math.max(0.0001, easeOutBack(a.pop) * easeOutBack(rise) * (1 - dying));
  const bob = a.hop * t * 0.1 + a.cheer * t * 0.18;
  ctx.save();
  ctx.translate(x, y - bob);
  // Fail: fold flat like a card and drop out of view. Respawn unfolds from the start position.
  ctx.scale(a.face * k * pop * (1 - a.squash * 0.12), k * pop * (1 + a.squash * 0.16));
  drawCharacter(ctx, kind, SKIN[kind], { ...a, fold: dying, opacity: 1 - dying * 0.85 }, {
    // Keep material and face details on the live cast, even when a wide level makes each sprite small.
    detail: t < 32 ? 2 : 3,
    time: now / 1000, reduceMotion,
    // §5 trail: it streams behind a walking character; the free dust puff only shows in motion.
    trail: true, quiet: !(a && a.walk > 0.3),
  });
  ctx.restore();
}

// §5: the death ghost, in the same world transform the character used, so it rises out of the body.
function drawDeathGhost(kind, p, o, now, offX = 0) {
  const { x: ox, y: oy, t } = o;
  const k = t / CHAR_SCALE;
  ctx.save();
  ctx.translate(ox + (p.x + offX) * t, oy + p.y * t);
  ctx.scale(k, k);
  drawGhostSprite(ctx, kind, SKIN[kind], (now - deathAt) / 1000, { time: now / 1000, reduceMotion });
  ctx.restore();
}

/* Graphite grains and paper fibres drifting over the board — materials, not sparkles. */
const MOTES = [];
for (let i = 0; i < 34; i++) MOTES.push({ x: (i * 0.7547) % 1, y: (i * 0.5698) % 1, r: 0.018 + (i % 4) * 0.008, v: 0.008 + (i % 5) * 0.004, ph: i * 1.7, kind: i % 3 });
function drawMotes(now, ox, oy, t, W, H) {
  ctx.save();
  ctx.beginPath(); ctx.rect(ox, oy, W * t, H * t); ctx.clip();
  ctx.lineCap = 'round';
  for (const m of MOTES) {
    const sec = now / 1000;
    const px = ((m.x + Math.sin(sec * 0.35 + m.ph) * 0.02) % 1 + 1) % 1;
    const py = ((m.y - sec * m.v) % 1 + 1) % 1;
    const a = 0.18 + 0.14 * Math.sin(sec * 1.6 + m.ph);
    ctx.globalAlpha = Math.max(0.04, a);
    const x = ox + px * W * t, y = oy + py * H * t;
    if (m.kind === 0) {
      ctx.strokeStyle = '#3A3540';
      ctx.lineWidth = Math.max(0.8, t * 0.012);
      ctx.beginPath(); ctx.moveTo(x - m.r * t * 1.4, y); ctx.quadraticCurveTo(x, y - m.r * t, x + m.r * t * 1.4, y + m.r * t * 0.3); ctx.stroke();
    } else if (m.kind === 1) {
      ctx.fillStyle = '#E9B9C7';
      ctx.beginPath(); ctx.ellipse(x, y, m.r * t * 0.7, m.r * t * 0.45, 0.4, 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = '#4A4450';
      ctx.beginPath(); ctx.ellipse(x, y, m.r * t * 0.55, m.r * t * 0.4, 0.3, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}
// The page reveal: when a level opens, a sheet of paper slides off the board from left to right.
function drawIntroWipe(now, ox, oy, t, W, H) {
  if (!introAt) return;
  const p = (now - introAt) / 900;
  if (p >= 1) return;
  const e = 1 - Math.pow(1 - Math.max(0, p), 3);
  const x = ox + e * W * t;
  ctx.save();
  ctx.fillStyle = '#FBF3DE';
  ctx.fillRect(x, oy, ox + W * t - x + 2, H * t);
  ctx.strokeStyle = 'rgba(58,42,63,.35)'; ctx.lineWidth = Math.max(1.5, t * 0.04);
  ctx.beginPath(); ctx.moveTo(x, oy); ctx.lineTo(x, oy + H * t); ctx.stroke();
  ctx.restore();
}

/* Sketchbook parallax: faint doodles drift across the paper behind the tiles. */
const DOODLES = [];
for (let i = 0; i < 12; i++) DOODLES.push({ x: (i * 0.618) % 1, y: 0.08 + ((i * 0.377) % 0.84), s: 0.42 + ((i * 0.37) % 0.5), k: i % 4, v: 0.006 + (i % 4) * 0.003, a: 0.07 + (i % 3) * 0.03 });
// Faint motifs drifting across the sheet. Stationery only: a folded sheet, a strip of tape,
// a pencil-shavings curl and a ruler. No stars, hearts or anything that is not on a desk.
function doodlePath(c, k) {
  c.beginPath();
  if (k === 0) {
    c.moveTo(-0.6, -0.7); c.lineTo(0.25, -0.7); c.lineTo(0.6, -0.35); c.lineTo(0.6, 0.7);
    c.lineTo(-0.6, 0.7); c.closePath();
    c.moveTo(0.25, -0.7); c.lineTo(0.25, -0.35); c.lineTo(0.6, -0.35);
  } else if (k === 1) {
    c.roundRect(-0.75, -0.28, 1.5, 0.56, 0.12);
    c.moveTo(-0.52, -0.28); c.lineTo(-0.42, 0.28);
    c.moveTo(0.52, -0.28); c.lineTo(0.42, 0.28);
  } else if (k === 2) {
    for (let j = 0; j <= 36; j++) { const an = j * 0.3, r = 0.05 + j * 0.02; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
  } else {
    c.moveTo(-0.7, 0.5); c.lineTo(-0.7, 0.28); c.lineTo(0.7, 0.28); c.lineTo(0.7, 0.5);
    for (let j = 0; j < 5; j++) { const x = -0.6 + j * 0.3; c.moveTo(x, 0.28); c.lineTo(x, j % 2 ? 0.08 : -0.02); }
  }
}
function drawParallax(now, ox, oy, t, W, H) {
  ctx.save();
  ctx.beginPath(); ctx.rect(ox, oy, W * t, H * t); ctx.clip();
  ctx.strokeStyle = '#3A2A3F'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const d of DOODLES) {
    const px = ((d.x + now / 1000 * d.v) % 1 + 1) % 1;
    const x = ox + px * W * t, y = oy + d.y * H * t;
    const sc = d.s * t * 0.9;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(now / 1800 + d.x * 6) * 0.15); ctx.scale(sc, sc);
    ctx.globalAlpha = d.a; ctx.lineWidth = (t * 0.035) / sc;
    doodlePath(ctx, d.k); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/* ---------- TV frame ---------- */
/* ---------- animated level elements (§32–43) ---------- */

// Hazards are moving corrections, never static spikes (§43). A red pen keeps striking the same place.
function drawSpikesAnimated(c, px, py, t, now, key, levelId) {
  // Safety scissors, blades snapping open and shut on the reel's beat (§2.3). Hazards carry the
  // 5-unit ink outline (§2.1), unlike the background art behind them.
  const cx = px + t / 2, base = py + t - t * 0.08;
  const beat = beatAt(levelId || 1, now / 1000);
  const snap = Math.max(0, Math.min(1, beat.pulse));
  const openT = 0.028 + (1 - snap) * 0.075;
  const outline = Math.max(1.5, t * 0.035);
  softShadow(cx, base + t * 0.02, t * 0.36, t * 0.055);
  for (const side of [-1, 1]) {
    c.fillStyle = COLORS.action;
    c.beginPath(); c.ellipse(cx + side * t * 0.18, base - t * 0.1, t * 0.15, t * 0.1, side * 0.35, 0, TAU); c.fill();
    c.lineWidth = outline; c.strokeStyle = INK_TILE;
    c.stroke();
    c.fillStyle = COLORS.paper;
    c.beginPath(); c.ellipse(cx + side * t * 0.18, base - t * 0.1, t * 0.07, t * 0.043, side * 0.35, 0, TAU); c.fill();
  }
  for (const side of [-1, 1]) {
    const tipX = cx + side * t * (0.3 - openT * 0.6);
    const blade = (k) => {
      k.moveTo(cx, base - t * 0.17);
      k.lineTo(tipX, base - t * 0.8);
      k.lineTo(tipX + side * t * 0.05, base - t * 0.66);
      k.lineTo(cx + side * t * 0.06, base - t * 0.14);
      k.closePath();
    };
    c.save();
    c.translate(0, Math.max(2, t * 0.05));
    c.beginPath(); blade(c); c.fillStyle = '#9AA6B8'; c.fill();
    c.restore();
    c.beginPath(); blade(c); c.fillStyle = '#E4EAF3'; c.fill();
    c.lineWidth = outline; c.strokeStyle = INK_TILE; c.stroke();
  }
  c.fillStyle = COLORS.graphite;
  c.beginPath(); c.arc(cx, base - t * 0.18, Math.max(2, t * 0.045), 0, TAU); c.fill();
  c.lineWidth = Math.max(1.2, t * 0.02); c.strokeStyle = INK_TILE; c.stroke();
  c.fillStyle = COLORS.lamp;
  c.beginPath(); c.arc(cx - t * 0.012, base - t * 0.195, Math.max(1, t * 0.014), 0, TAU); c.fill();
}

// A bounce pad compresses, then releases with recoil (§42).
function drawBounceAnimated(c, px, py, t, key) {
  // A rubber band stretched between two pins. It dips when landed on, then throws you up.
  const sq = padSquash.get(key) || 0;
  const dip = clamp(sq, 0, 1) * t * 0.16;
  const y0 = py + t * 0.7;
  softShadow(px + t * 0.5, y0 + t * 0.06, t * 0.4, t * 0.04);
  c.fillStyle = COLORS.graphite;
  for (const x of [0.16, 0.84]) { c.beginPath(); c.arc(px + t * x, y0, Math.max(2, t * 0.05), 0, TAU); c.fill(); }
  const band = (k) => {
    k.moveTo(px + t * 0.16, y0);
    k.quadraticCurveTo(px + t * 0.5, py + t * (0.12 + 0.5 * 0) + dip, px + t * 0.84, y0);
  };
  c.lineCap = 'round';
  c.strokeStyle = COLORS.eraserLo; c.lineWidth = Math.max(3, t * 0.13); c.beginPath(); band(c); c.stroke();
  c.strokeStyle = COLORS.eraser; c.lineWidth = Math.max(2, t * 0.08); c.beginPath(); band(c); c.stroke();
  c.lineCap = 'butt';
}

// Doors are drawn here so they can breathe, react to the player standing in them, and open on a win.
function drawDoors(V, now, ox, oy, t) {
  const L = LEVELS[currentLevel];
  const drawOne = (kind, door) => {
    if (!door) return;
    const react = doorReact[kind] || 0;
    const bounce = react > 0 ? Math.sin(Math.min(1, react) * Math.PI) * t * 0.06 : 0;
    drawDoor(ctx, ox + (door[0] + 0.5) * t, oy + (door[1] - 1) * t - bounce, t, kind);
  };
  drawOne('pencil', L.pencilDoor);
  drawOne('eraser', L.eraserDoor);
  void V; void now;
}

// The idle gag: the Pencil draws a small circle and the Eraser wipes it away (§15).
function drawGag(c, o) {
  const g = anim.world.gag;
  if (!g || g.t <= 0) return;
  const { ox, oy, t } = o;
  const cx = ox + g.x * t, cy = oy + g.y * t;
  c.save();
  c.strokeStyle = 'rgba(42,42,48,.85)';
  c.lineWidth = Math.max(2, t * 0.035);
  c.lineCap = 'round';
  if (g.t < 1.25) {
    // Drawn in one stroke, from the top round.
    const u = clamp(g.t / 1.0, 0, 1);
    c.beginPath();
    c.arc(cx, cy, t * 0.3, -Math.PI / 2, -Math.PI / 2 + TAU * u);
    c.stroke();
  }
  if (g.t > 1.25) {
    // Rubbed away in a swipe, with the dust that leaves.
    const u = clamp((g.t - 1.25) / 0.55, 0, 1);
    c.globalAlpha = 1 - u;
    c.beginPath();
    c.arc(cx, cy, t * 0.3, -Math.PI / 2 + TAU * u, -Math.PI / 2 + TAU * Math.min(1, u + 0.5));
    c.stroke();
  }
  c.restore();
}

// §26: the page turns by hand — a curled sheet sweeping across with graphite on its back.
// Between levels a card sheet folds over the board and unfolds on the next (spec §10.2).
// Everything here is a flat piece of card with a thickness edge: no curl, no black line.
function drawSheetFold(c, w, h, u) {
  if (u <= 0) return;
  const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const covered = u <= 0.5;
  const p = covered ? e : 1 - (u - 0.5) * 2 * e;
  if (p <= 0.001) return;
  const sheetH = h * Math.min(1, p);
  const fromTop = covered;
  c.save();
  // Thickness edge under the moving sheet.
  c.fillStyle = 'rgba(28,36,64,.22)';
  c.fillRect(0, fromTop ? sheetH - 6 : h - sheetH, w, 10);
  // The sheet: region sheet white, with one fold crease as a value step, never a line.
  c.fillStyle = COLORS.paper;
  c.fillRect(0, fromTop ? 0 : h - sheetH, w, sheetH);
  c.fillStyle = 'rgba(28,36,64,.06)';
  c.fillRect(0, fromTop ? Math.max(0, sheetH * 0.5) : h - sheetH + sheetH * 0.5, w, sheetH * 0.5);
  c.restore();
}

// The open pencil case under the lamp (spec §9.10). Flat card, thickness edges, no outlines.
function drawPencilCase(c, w, h, u, t) {
  const k = Math.min(w / 560, h / 300) * (0.96 + 0.04 * clamp(u || 0, 0, 1));
  c.save();
  c.translate(w / 2, h * 0.58);
  c.scale(k, k);
  // Contact shadow on the desk.
  c.fillStyle = 'rgba(10,12,28,.4)';
  c.beginPath(); c.ellipse(0, 92, 250, 26, 0, 0, TAU); c.fill();
  // The case back, its inner lining and the felt slots.
  const back = (p) => p.roundRect(-240, -78, 480, 168, 26);
  c.save(); c.translate(0, 7); c.fillStyle = '#151736'; c.beginPath(); back(c); c.fill(); c.restore();
  c.fillStyle = '#2E3568'; c.beginPath(); back(c); c.fill();
  c.fillStyle = '#3B4380';
  c.beginPath(); c.roundRect(-226, -64, 452, 140, 20); c.fill();
  c.fillStyle = '#23264F';
  c.beginPath(); c.roundRect(-214, -52, 428, 118, 16); c.fill();
  // Two felt slots, and the characters settled into them.
  c.fillStyle = '#4A539A';
  c.beginPath(); c.roundRect(-196, 10, 180, 22, 11); c.fill();
  c.beginPath(); c.roundRect(16, 10, 180, 22, 11); c.fill();
  c.save();
  c.translate(-106, 12); c.scale(0.52, 0.52);
  drawCharacter(c, 'pencil', SKIN.pencil, { expression: 'happy', lean: 0.04 }, { time: (t || 0), reduceMotion });
  c.restore();
  c.save();
  c.translate(106, 12); c.scale(0.44, 0.44);
  drawCharacter(c, 'eraser', SKIN.eraser, { expression: 'happy', lean: -0.04 }, { time: (t || 0) + 0.6, reduceMotion });
  c.restore();
  // The zip: flat teeth, a pull, and the open lid behind.
  c.fillStyle = '#C9D4E2';
  for (let i = 0; i < 22; i++) c.fillRect(-216 + i * 20, -46, 12, 6);
  c.fillStyle = '#FFD978';
  c.beginPath(); c.roundRect(-8, -50, 16, 34, 6); c.fill();
  c.fillStyle = '#B98A3C';
  c.beginPath(); c.roundRect(-5, -20, 10, 18, 4); c.fill();
  // The lid propped open: a lighter card behind the case, catching the lamp.
  c.save(); c.translate(0, -84); c.rotate(-0.05);
  c.fillStyle = '#2A2E5C';
  c.beginPath(); c.roundRect(-236, -66, 472, 84, 22); c.fill();
  c.fillStyle = '#3B4380';
  c.beginPath(); c.roundRect(-224, -56, 448, 66, 18); c.fill();
  c.fillStyle = 'rgba(255,217,120,.22)';
  c.beginPath(); c.roundRect(-224, -56, 448, 30, 18); c.fill();
  c.restore();
  c.restore();
}

// §27–31: one short intro scene per chapter, built from the chapter's own marks.
// The chapter banner unrolls, then rolls away (spec §9.4). White card, navy text, one pin.
function drawChapterBanner(c, w, h, u, chapter, name) {
  if (u <= 0) return;
  const inU = clamp(u / 0.35, 0, 1);
  const outU = clamp((u - 0.72) / 0.28, 0, 1);
  const k = (1 - Math.pow(1 - inU, 3)) * (1 - outU);
  if (k <= 0.001) return;
  const bh = h * 0.2 * k;
  const y = h * 0.42 - bh / 2;
  c.save();
  c.fillStyle = 'rgba(28,36,64,.18)';
  c.fillRect(0, y + bh, w, 8);
  c.fillStyle = COLORS.paper;
  c.fillRect(0, y, w, bh);
  c.globalAlpha = k;
  c.textAlign = 'center';
  c.fillStyle = COLORS.graphite;
  c.font = `800 ${Math.round(h * 0.07)}px ${FONTS.display}`;
  c.fillText(name, w / 2, y + bh * 0.62);
  c.font = `700 ${Math.round(h * 0.028)}px ${FONTS.body}`;
  c.fillStyle = 'rgba(37,48,74,.72)';
  c.fillText(`Chapter ${['', 'I', 'II', 'III', 'IV', 'V', 'VI'][chapter] || 'I'}`, w / 2, y + bh * 0.86);
  // One pin through the banner: a flat disc, as on a real notice.
  c.fillStyle = COLORS.alert;
  c.beginPath(); c.arc(w / 2, y + 10, Math.max(4, h * 0.008), 0, TAU); c.fill();
  c.restore();
}


// §61: a small, explicit audio read-out so a human can see why music might be silent.
function drawAudioDiag(c, w, h) {
  if (!devAudio) return;
  const d = audio.diagnose ? audio.diagnose() : null;
  const lines = d ? (d.lines || [String(d)]) : ['no diagnostics'];
  c.save();
  c.fillStyle = 'rgba(20,18,22,.78)';
  c.fillRect(w - 330, 10, 320, 20 + lines.length * 15);
  c.fillStyle = '#F5E7C9';
  c.font = `11px ${FONTS.body}`;
  c.textAlign = 'left';
  lines.forEach((l, i) => c.fillText(l, w - 320, 32 + i * 15));
  c.restore();
}

// Screen-space finish for the TV: a warm desk lamp from the upper left and soft shaded edges.
// It ties the sheet, the blotter and the HUD into one lit scene without touching the page art.

// Stationery resting on the blotter at the foot of the title page: shavings, crumbs and a paper clip.
// Decoration only, in screen space, kept clear of the room code and the cast.

function drawTv(now) {
  if (boardDirty) rebuildBoard();
  const V = currentView();
  currentGrid = V.grid || null;
  const o = origin();
  const { x: ox, y: oy, t } = o;
  const LV = LEVELS[currentLevel];
  const cam = anim.camera;
  const W = LV.width, H = LV.height;
  // Automatic zoom, one frame step: the level sets the default framing, the pair's position sets
  // the rest, and the zoom always keeps both of them on screen.
  const frameDt = lastDrawAt ? Math.min(0.1, Math.max(0, (now - lastDrawAt) / 1000)) : 0.016;
  lastDrawAt = now;
  stepAutoZoom(autoZoom, LV, V.players, frameDt);
  const totalZoom = cam.zoom * autoZoom.zoom;

  // §47: shake only when something earned it, and never when reduced motion is asked for.
  const shake = reduceMotion ? 0 : FX.shakeNow();
  const sx = (shake > 0.01 ? Math.sin(now * 0.091) * shake * t * 0.2 : 0) + cam.x * t + (anim.world.shakeX || 0) * t;
  const sy = (shake > 0.01 ? Math.cos(now * 0.073) * shake * t * 0.14 : 0) + cam.y * t + (anim.world.shakeY || 0) * t;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // The picture stays still: the gate weave is off, so the board never swims under the players.
  ctx.save();
  // The whole scene zooms about the pair (automatic zoom), so the board and the cast stay locked.
  if (Math.abs(totalZoom - 1) > 0.0001) {
    const focusPx = ox + autoZoom.focusX * t;
    const focusPy = oy + (H * t) / 2;
    ctx.translate(focusPx, focusPy);
    ctx.scale(totalZoom, totalZoom);
    ctx.translate(-focusPx, -focusPy);
  }

  // The reel behind play: sky/wall, far silhouettes, and the living mid props (§2.3).
  backdrop.drawBack({
    ctx, ox, oy, t, W, H, camera: cam, levelId: LV.id, reduceMotion,
  });
  // §8.2: stage 12's clock comes off the dashboard, bounces twice, and swells into the stage's own
  // background. It is drawn behind the board, so the pair cross in front of it all stage long.
  if (LV.showpiece === 'clock' && gameState) {
    const jammed = !!(gameState.dir && gameState.dir.actors.some((a) => a.frozen > 0));
    drawClockShowpiece(ctx, { ox, oy, t }, gameState.time, { stageWidth: LV.width, jammed });
  }
  // The board layer itself: blocks, taped paper and fixed ink, transparent everywhere else.
  ctx.drawImage(bgCanvas, 0, 0);

  ctx.save();
  // §46: the camera follows, looks ahead, pushes in for the tool and the victory, and never tilts far.
  ctx.translate(sx, sy);
  const cxp = ox + (W * t) / 2, cyp = oy + (H * t) / 2;
  if (cam.zoom !== 1 || cam.tilt) {
    ctx.translate(cxp, cyp);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.rotate(cam.tilt || 0);
    ctx.translate(-cxp, -cyp);
  }
  // §23: the sheet flexes under a landing. It is paper, so the whole page answers.
  const flex = anim.world.shake || 0;
  if (Math.abs(flex) > 0.001) {
    ctx.translate(cxp, cyp);
    ctx.scale(1 + flex * 0.004, 1 - flex * 0.003);
    ctx.translate(-cxp, -cyp);
  }
  drawDynamicTiles(V, now, ox, oy, t);
  drawDoors(V, now, ox, oy, t);
  drawInk(V, ox, oy, t);
  // §7: the stage's actors sit on the board between the ink and the cast, so a staple reads as
  // passing in front of the wall it cannot enter.
  drawInkwells(ctx, V, ox, oy, t);
  drawActors(ctx, V, ox, oy, t, { now, reduceMotion });
  drawWetStroke(ox, oy, t);
  drawLostFrame(ctx, V, ox, oy, t, now);
  drawMotes(now, ox, oy, t, W, H);
  const pp = V.players.pencil, ep = V.players.eraser;
  const overlap = Math.abs(pp.x - ep.x) < 0.75 && Math.abs(pp.y - ep.y) < 0.9;
  const pOff = overlap ? -0.28 : 0, eOff = overlap ? 0.28 : 0;
  if (V.dead && !wasDeadDraw) deathAt = now;
  if (!V.dead && wasDeadDraw) respawnAt = now;
  wasDeadDraw = !!V.dead;
  const dying = V.dead ? Math.min(1, Math.max(0, (now - deathAt) / 500)) : 0;
  const rise = Math.min(1, Math.max(0, (now - respawnAt) / 420));
  // The title screen has its own cast: the preview pair stays off the stage behind it.
  const screenNow = document.body.dataset.screen || 'play';
  const showSceneCast = showcase || ['play', 'pause', 'clear', 'countdown'].includes(screenNow);
  if (showSceneCast && (!V.dead || dying < 1)) {
    drawPlayer('eraser', ep, o, now, eOff, dying, rise);
    drawPlayer('pencil', pp, o, now, pOff, dying, rise);
  }
  // §5 ghost: once the body is gone, the little see-through version floats up, wearing whatever the
  // player chose — a halo, a paper boat, a balloon or a pocket Blot.
  if (showSceneCast && V.dead && now - deathAt < 900) {
    drawDeathGhost('eraser', ep, o, now, eOff);
    drawDeathGhost('pencil', pp, o, now, pOff);
  }
  drawGag(ctx, o);
  backdrop.drawRipples({ ctx, ox, oy, t, ripples: anim.world.ripples });
  // A dark stage lights only the characters and the ink (§7).
  drawActorDarkness(ctx, V, ox, oy, t, W, H);
  FX.drawWorld(ctx, ox, oy, t);
  ctx.restore();
  // The near silhouettes in the two bottom corners, moving faster than the board (§2.3).
  backdrop.drawFront({ ctx, ox, oy, t, W, H, camera: cam });
  ctx.restore();

  // The print itself: dust, grain, flicker and the cached vignette (§2.2).
  drawFilm(ctx, { w: canvas.width, h: canvas.height, time: now / 1000, reduceMotion });

  // §6.1: the stage start — the title card, then the iris opening on the hero prop while the camera
  // pulls back. A press skips it, and the simulation is held until it is done.
  const startT = (now - stageStartAt) / 1000;
  if (!showcase && !stageStartSkipped && startT < STAGE_START.total) {
    const sp = startPhase(startT);
    if (sp.phase === 'title') {
      const reel = reelIdOf(LV.id);
      const scene = LEVELS.filter((l) => reelIdOf(l.id) === reel).findIndex((l) => l.id === LV.id);
      drawTitleCard(ctx, sceneTitle(LV, scene < 0 ? 0 : scene), sp.p, canvas.width, canvas.height, {
        titleFont: FONTS.display || 'Chango, serif',
      });
    } else {
      drawIris(ctx, sp.p, canvas.width, canvas.height);
    }
  }
  // §6.2: the stage's own exit. Stars are stamped on the live stage first, then the transition runs.
  if (clearScreen && LV.finale) {
    const ew = canvas.width / dpr, eh = canvas.height / dpr;
    drawEnding(ctx, (now - clearAt) / 1000, ew, eh, {});
  } else if (clearScreen) {
    const code = exitCodeOf(LV);
    const cs = clearStep((now - clearAt) / 1000, transitionFor(code).seconds);
    if (cs.phase === 'exit') {
      drawTransition(ctx, code, cs.exitP, canvas.width, canvas.height, { prop: heroPropFor(LV) });
    }
  }

  // Cinematic passes, in screen space so they frame the board rather than move with it.
  // Between levels a sheet folds over the board; the chapter banner unrolls once per chapter.
  if (!reduceMotion) drawSheetFold(ctx, canvas.width / dpr, canvas.height / dpr, anim.world.pageTurn);
  if (anim.world.chapterIntro > 0) {
    const wd = worldOfLevel(LV.id, WORLDS);
    drawChapterBanner(ctx, canvas.width / dpr, canvas.height / dpr, anim.world.chapterIntro, chapterOf(LV.id), wd ? wd.name : LV.name);
  }
  if (showcase) {
    const beat = SHOWCASE_REEL[showcaseI];
    const w = canvas.width / dpr, h = canvas.height / dpr;
    ctx.save();
    ctx.fillStyle = 'rgba(29,22,25,.72)';
    ctx.fillRect(16, h - 52, 280, 36);
    ctx.fillStyle = '#F5E7C9';
    ctx.font = `16px ${FONTS.body}`;
    ctx.textAlign = 'left';
    ctx.fillText('ANIM  ' + (beat ? beat.name : '').toUpperCase(), 28, h - 28);
    ctx.restore();
  }
  drawAudioDiag(ctx, canvas.width / dpr, canvas.height / dpr);

  // Screen-space paper scraps.
  confCtx.setTransform(1, 0, 0, 1, 0, 0);
  confCtx.clearRect(0, 0, confCanvas.width, confCanvas.height);
  confCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!reduceMotion) FX.drawScreen(confCtx, window.innerWidth, window.innerHeight);
}

/* ---------- TV HUD (DOM) ---------- */
function renderTvHud() {
  const L = LEVELS[currentLevel];
  const V = currentView();
  const elapsed = gameState ? gameState.time : 0;
  const st = gameState ? starsFor(L, elapsed) : 0;
  setText($('hudLevelCircle'), String(currentLevel + 1));
  { const badge = $('hudLevelCircle'), w = 'hw' + Math.floor(currentLevel / 5); if (!badge.classList.contains(w)) { badge.classList.remove('hw0', 'hw1', 'hw2'); badge.classList.add(w); } }
  {
    const wd = worldOfLevel(L.id, WORLDS);
    setText($('hudLevelName'), (wd ? wd.chapter + ' · ' : '') + L.name);
  }
  setText($('hudTime'), elapsed.toFixed(1) + 's');
  setStarHtml($('hudStars'), st);
  // Budgets are per level: a 48-wide stage carries far more ink than a 16-wide one.
  const inkMax = (V.meters && V.meters.pencilMax) || inkBudget(L) || 1;
  const dustMax = dustBudget(L) || 1;
  const pP = clamp01(V.meters.pencil / inkMax), pE = clamp01(V.meters.eraser / dustMax);
  $('meterPFill').style.width = (pP * 100).toFixed(1) + '%';
  $('meterEFill').style.width = (pE * 100).toFixed(1) + '%';
  setText($('hudPctP'), Math.round(pP * 100) + '%');
  setText($('hudPctE'), Math.round(pE * 100) + '%');
  $('hudPlayerP').classList.toggle('low', pP < 0.2);
  $('hudPlayerE').classList.toggle('low', pE < 0.2);
}
// Full-body preview for the phone's customize page and the TV's room screen.
function drawCharacterPreview(cv, kind, look) {
  if (!cv) return;
  const c = cv.getContext('2d');
  const w = cv.width, h = cv.height;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  drawPortrait(c, kind, cleanLook(kind, look), w, h, { expression: 'idle' }, { time: performance.now() / 1000 });
}
function drawAllAvatars() {
  for (const [id, kind] of [['hudAvatarP', 'pencil'], ['hudAvatarE', 'eraser']]) {
    const cv = $(id);
    if (cv) drawAvatar(cv.getContext('2d'), kind, cv.width / 2, cv.height / 2, cv.width / 2 - 2, SKIN[kind]);
  }
}
/* Round head-and-shoulders portrait used by the TV HUD, the phone role icon and the pad.
   The circle is a printed button; the character's head fills it, cropped at the shoulders. */
// A small standing portrait for the HUD, the phone role icon and the pad. The character is never
// cropped: it stands on its card, as it does everywhere else (spec §3.3 finding 5).
function drawAvatar(c, kind, cx, cy, r, look) {
  const clean = cleanLook(kind, look);
  const s = (r * 1.7) / CHAR_HEIGHT[kind];
  c.save();
  c.translate(cx, cy + r * 0.82);
  c.scale(s, s);
  drawCharacter(c, kind, clean, { expression: 'idle' }, { time: 1.1, reduceMotion });
  c.restore();
}
const startEdge = new PressEdge();
// The simulation advances in fixed 1/60 s steps (sim-clock.js), so a slow TV frame rate does not slow the game.
const simClock = createSimClock();
function runSimulation(now, frameSeconds) {
  // Expire stale phone input after 500 ms without a frame; otherwise re-apply the latest.
  for (const s of [0, 1]) {
    if (Date.now() - (lastPhoneInputTime[s] || 0) > 500) {
      phoneInputs[s] = blankInput(); lastPhoneInput[s] = null;
    } else if (lastPhoneInput[s]) applyPhoneInput(phoneInputs, s, lastPhoneInput[s]);
  }
  // Gamepads on the TV: pad 0 drives the Pencil, pad 1 the Eraser; Start toggles pause (on press only).
  const pads = (typeof navigator !== 'undefined' && navigator.getGamepads) ? readGamepads(navigator.getGamepads()) : [];
  const gi = [padGate.filter(gamepadIntent(pads[0]), 0), padGate.filter(gamepadIntent(pads[1]), 1)];
  if (startEdge.update((gi[0] && gi[0].start) || (gi[1] && gi[1].start))) userPause = !userPause;
  // A tip card holds the level so it can be read; any press from either player closes it at once.
  const anyPress = [0, 1].some((s) => { const i = phoneInputs[s]; return i && (i.left || i.right || i.draw || i.rub); })
    || pads.some((p) => p && p.buttons && p.buttons.some((b) => b && b.pressed));
  if (tipHoldsLevel() && anyPress) showNextTip();
  // The level-start cinematic and the chapter scene are skippable: the first press ends them (§24, §26).
  if (anyPress) {
    if (anim.world.introT < 1 && now - levelStart > 320) anim.world.introT = 1;
    if (anim.world.chapterIntro > 0) anim.world.chapterIntro = 0;
  }
  // §6.1: the stage start is 2.5 s — title card, iris, pull back — and any press skips it.
  const stageStartT = (now - stageStartAt) / 1000;
  const inStageStart = !showcase && stageStartT < STAGE_START.total && !stageStartSkipped;
  if (inStageStart && anyPress) stageStartSkipped = true;
  const inCinematic = (inStageStart && !stageStartSkipped) || anim.world.introT < 0.9 || anim.world.chapterIntro > 0;
  if (!gameState || pausedByUser || pausedByDrop || tipHoldsLevel() || clearScreen || levelSelect || inCinematic) { simClock.reset(); return; }
  const mp = mergeIntent(phoneInputs[0], gi[0]), me = mergeIntent(phoneInputs[1], gi[1]);
  const inputs = {
    pencil: { left: mp.left, right: mp.right, draw: phoneInputs[0].draw, rub: false, pause: false, drawStroke: phoneInputs[0].drawStroke || [] },
    eraser: { left: me.left, right: me.right, draw: false, rub: phoneInputs[1].rub, pause: false, rubStroke: phoneInputs[1].rubStroke || [] },
    pause: false,
  };
  // Whole fixed steps for the real time this frame took; step() ignores input once the level is won or dead.
  const n = simClock.advance(frameSeconds);
  for (let i = 0; i < n; i++) { step(gameState, inputs, SIM_STEP); handleSimEvents(now); }
  // §5: the lost frame is kept the moment it is touched, not when the stage is cleared — a pair that
  // dies on the way back keeps it. It says so once, quietly, and the clear screen counts it.
  if (gameState.frame && gameState.frame.found && !frameSaved) {
    frameSaved = true;
    const rec = progress.recordFrame(LV.id);
    if (rec.found) { audio.sfx('collect'); announce(EV.COLLECT, { kind: 'frame', x: gameState.frame.x, y: gameState.frame.y }); }
    broadcastLooks();
  }
  if (gameState.won && !clearScreen) {
    clearScreen = true; clearPending = true; clearAt = now;
    if (!cine.winAt) cine.winAt = now;
    audio.sfx('applause');
  }
  if (now - lastHudAt > 100) { lastHudAt = now; broadcastHud(); }
  const moving = gameState.players.pencil.vx !== 0 || gameState.players.eraser.vx !== 0;
  if (moving && now - lastStepAt > 260) { lastStepAt = now; audio.sfx('step'); }
}
/* ---------- semantic events (§71–72) ----------
   One fact is announced once, and everything else subscribes: animation, particles, camera, audio and
   the page itself. Nothing reads the simulation behind another system's back. */
const evRate = new Map();
function rateOk(key, ms) {
  const now = performance.now();
  const last = evRate.get(key) || 0;
  if (now - last < ms) return false;
  evRate.set(key, now);
  return true;
}
// Which material the pencil is actually made of right now (§51, §68).
function pencilMaterial() {
  const m = SKIN.pencil.model;
  if (m === 'charcoal') return 'charcoal';
  if (m === 'redEditor') return 'red';
  if (m === 'colour') return 'ink';
  if (m === 'carpenter') return 'shaving';
  return 'graphite';
}
function eraserMaterial() {
  const m = SKIN.eraser.model;
  if (m === 'chalk') return 'chalk';
  if (m === 'kneaded') return 'eraserDust';
  if (m === 'charcoal') return 'charcoal';
  if (m === 'ink') return 'ink';
  return 'eraserDust';
}
function announce(type, payload) { bus.emit(type, payload, performance.now()); }

// §94: every state change that could inherit a held button goes through this. It drops the phones'
// latched directions and tool buttons, and the pads' currently-down channels.
function clearInputs(why) {
  phoneInputs = { 0: blankInput(), 1: blankInput() };
  lastPhoneInput = { 0: null, 1: null };
  lastPhoneInputTime = { 0: 0, 1: 0 };
  toolPrev.pencil = false; toolPrev.eraser = false;
  startEdge.update(false);
  for (const kind of ['pencil', 'eraser']) {
    const m = motionPrev[kind];
    m.moving = false; m.running = false;
  }
  const pads = (typeof navigator !== 'undefined' && navigator.getGamepads) ? readGamepads(navigator.getGamepads()) : [];
  padGate.reset(pads);
  if (devAudio) bus.emit('INPUT_CLEARED', { kind: why || 'state' }, performance.now());
}

function setupEventBus() {
  // The director hears every fact, whichever subsystem announced it.
  bus.on('*', (ev) => anim.event(ev));

  bus.on(EV.PENCIL_DRAW, (ev) => {
    if (rateOk('drawSfx', 65)) audio.sfx('draw');
    if (Math.random() < 0.75) FX.worldBurst(ev.x, ev.y, { material: pencilMaterial(), count: 1, speed: 1.1, life: 0.5 });
  });
  bus.on(EV.ERASER_ERASE, (ev) => {
    if (rateOk('rubSfx', 110)) audio.sfx('rub');
    if (Math.random() < 0.6) FX.worldBurst(ev.x, ev.y, { material: eraserMaterial(), count: 1, speed: 1.2, life: 0.55 });
  });
  bus.on(EV.PENCIL_DRAW_START, () => { audio.sfx('drawStart'); });
  bus.on(EV.ERASER_START, () => { audio.sfx('rubStart'); });
  bus.on(EV.PENCIL_DRAW_FAIL, () => { if (rateOk('emptySfx', 600)) { audio.sfx('empty'); vibrate(120); } });
  bus.on(EV.ERASER_LOW_DUST, () => { if (rateOk('emptySfx', 600)) { audio.sfx('empty'); vibrate(120); } });
  bus.on(EV.PLAYER_JUMP, (ev) => {
    audio.sfx(ev.kind === 'pencil' ? 'pencilJump' : 'eraserJump');
    FX.worldBurst(ev.x, ev.y, { material: ev.kind === 'pencil' ? 'graphite' : 'eraserDust', count: 5, speed: 1.8, life: 0.5 });
  });
  bus.on(EV.PLAYER_LAND, (ev) => {
    audio.sfx(ev.kind === 'pencil' ? 'pencilLand' : 'eraserLand');
    FX.worldBurst(ev.x, ev.y, { material: 'paper', count: 5, speed: 1.6, lift: 0.4 });
  });
  bus.on(EV.PLAYER_HARD_LAND, (ev) => {
    audio.sfx('hardLand');
    anim.impact(0.5 + (ev.power || 0) * 0.2);
    FX.setShake(0.18 + (ev.power || 0) * 0.12);
    FX.worldBurst(ev.x, ev.y, { material: 'paper', count: 12, speed: 2.8 });
    FX.worldBurst(ev.x, ev.y, { material: ev.kind === 'pencil' ? 'graphite' : 'eraserDust', count: 7, speed: 2.2 });
  });
  bus.on(EV.PLAYER_DEATH, (ev) => {
    audio.sfx('death');
    FX.setShake(0.7);
    anim.impact(0.9);
    FX.worldBurst(ev.x, ev.y, { material: ev.kind === 'pencil' ? 'graphite' : 'eraserDust', count: 26, speed: 4.6, lift: 2.6 });
    FX.worldBurst(ev.x, ev.y, { material: 'paper', count: 14, speed: 3.6 });
  });
  bus.on(EV.PLAYER_RESPAWN, (ev) => {
    FX.worldBurst(ev.x, ev.y, { material: ev.kind === 'pencil' ? 'graphite' : 'eraserDust', count: 16, speed: 2.4, lift: 0.8 });
  });
  bus.on(EV.PAPER_TEAR, (ev) => {
    audio.sfx('tear');
    FX.worldBurst(ev.x, ev.y, { material: 'scrap', count: 16, speed: 3.2 });
  });
  bus.on(EV.GATE_OPEN, (ev) => { audio.sfx('gate'); boardDirty = true; FX.worldBurst(ev.x, ev.y, { material: 'red', count: 5, speed: 2.2 }); });
  bus.on(EV.SWITCH_PRESS, (ev) => { audio.sfx('plate'); FX.worldBurst(ev.x, ev.y, { material: 'ink', count: 8, speed: 2.2 }); });
  bus.on(EV.PORTAL_ENTER, (ev) => { audio.sfx('chime'); FX.worldBurst(ev.x, ev.y, { material: 'ink', count: 12, speed: 2.4, lift: 0.4 }); });
  bus.on(EV.PORTAL_EXIT, (ev) => FX.worldBurst(ev.x, ev.y, { material: 'ink', count: 8, speed: 1.8, lift: 0.6 }));
  bus.on(EV.BOUNCE, (ev) => {
    const key = Math.round(ev.x - 0.5) + ',' + Math.round(ev.y);
    padSquash.set(key, 1);
    audio.sfx('bounce'); FX.worldBurst(ev.x, ev.y, { material: 'red', count: 7, speed: 2.4, lift: 0.8 }); });
  bus.on(EV.LEVEL_COMPLETE, (ev) => {
    audio.sfx('clear');
    FX.confettiBurst(120);
    if (ev && ev.x != null) {
      FX.worldBurst(ev.x, ev.y, { material: 'red', count: 16, speed: 3.4, lift: 1.4 });
      FX.worldBurst(ev.x, ev.y, { material: 'graphite', count: 12, speed: 2.6, lift: 1.1 });
      FX.worldBurst(ev.x, ev.y, { material: 'paper', count: 10, speed: 2.2, lift: 1.8 });
    }
  });
  bus.on(EV.LEVEL_START, () => { cine = { win: 0, winAt: 0, stamped: false }; });
}

// Motion facts the simulation does not emit: jumps, landings, runs, turns (§71).
const motionPrev = { pencil: { onGround: true, vx: 0, vy: 0, face: 1, moving: false, running: false }, eraser: { onGround: true, vx: 0, vy: 0, face: 1, moving: false, running: false } };
function detectMotionEvents(V, dt) {
  if (!V || !V.players) return;
  for (const kind of ['pencil', 'eraser']) {
    const p = V.players[kind];
    const m = motionPrev[kind];
    if (!p) continue;
    const vx = p.vx || 0, vy = p.vy || 0;
    const face = vx > 0.2 ? 1 : vx < -0.2 ? -1 : m.face;
    if (m.onGround && !p.onGround && vy < 0) announce(EV.PLAYER_JUMP, { kind, x: p.x, y: p.y });
    if (!m.onGround && p.onGround) {
      const power = Math.min(2, Math.abs(m.vy) / 7);
      if (power > 0.55) announce(EV.PLAYER_HARD_LAND, { kind, x: p.x, y: p.y, power });
      else announce(EV.PLAYER_LAND, { kind, x: p.x, y: p.y, power });
    }
    const moving = Math.abs(vx) > 0.25 && p.onGround;
    const running = Math.abs(vx) > 4.2 && p.onGround;
    if (moving && !m.moving) announce(EV.PLAYER_WALK, { kind, x: p.x, y: p.y, dir: face });
    if (running && !m.running) announce(EV.PLAYER_RUN, { kind, x: p.x, y: p.y, dir: face });
    if (face !== m.face && moving) { announce(EV.PLAYER_TURN, { kind, x: p.x, y: p.y, dir: face }); }
    m.onGround = !!p.onGround; m.vx = vx; m.vy = vy; m.face = face; m.moving = moving; m.running = running;
  }
}

// Tools: start / loop / end of drawing and erasing, announced by the input state (§71).
const toolPrev = { pencil: false, eraser: false };
function detectToolEvents(V) {
  if (!V || !V.players) return;
  for (const kind of ['pencil', 'eraser']) {
    const held = kind === 'pencil' ? !!(phoneInputs[0] && phoneInputs[0].draw) : !!(phoneInputs[1] && phoneInputs[1].rub);
    const was = toolPrev[kind];
    const p = V.players[kind];
    if (held && !was) announce(kind === 'pencil' ? EV.PENCIL_DRAW_START : EV.ERASER_START, { kind, x: p.x, y: p.y });
    if (!held && was) announce(kind === 'pencil' ? EV.PENCIL_DRAW_END : EV.ERASER_END, { kind, x: p.x, y: p.y });
    if (held) {
      announce(kind === 'pencil' ? EV.PENCIL_DRAW : EV.ERASER_ERASE, { kind, x: p.x, y: p.y });
    }
    toolPrev[kind] = held;
  }
}

function handleSimEvents(now) {
  const s = gameState;
  if (!s) return;
  const P = s.players.pencil, E = s.players.eraser;
  for (const ev of s.events) {
    if (BUZZ_FOR_EVENT[ev]) buzzPhones(BUZZ_FOR_EVENT[ev]);
    switch (ev) {
      case 'rub': announce(EV.ERASER_ERASE, { kind: 'eraser', x: E.x, y: E.y }); break;
      case 'draw': announce(EV.PENCIL_DRAW, { kind: 'pencil', x: P.x, y: P.y }); break;
      case 'pop': announce(EV.PAPER_TEAR, { kind: 'paper', x: P.x, y: P.y }); boardDirty = true; break;
      case 'portal': announce(EV.PORTAL_ENTER, { kind: 'pencil', x: P.x, y: P.y }); break;
      case 'bounce': announce(EV.BOUNCE, { kind: 'pencil', x: P.x, y: P.y + 0.2 }); break;
      case 'hop': announce(EV.PLAYER_JUMP, { kind: 'pencil', x: P.x, y: P.y }); break;
      case 'plate': announce(EV.SWITCH_PRESS, { kind: 'pencil', x: P.x, y: P.y }); break;
      case 'gate': announce(EV.GATE_OPEN, { kind: 'eraser', x: E.x, y: E.y }); boardDirty = true; break;
      case 'death': announce(EV.PLAYER_DEATH, { kind: 'pencil', x: P.x, y: P.y }); audio.sfx('gasp'); break;
      case 'stomp':
        // §8 reel V: every giant button that lands jumps the whole drawer.
        FX.setShake(0.55);
        audio.sfx('button');
        break;
      case 'jam':
        audio.sfx('pop');
        break;
      case 'thud':
        // §8.2: each bounce shakes the screen and a broken spring goes off inside the clock.
        FX.setShake(0.9);
        audio.sfx('boing');
        break;
      case 'clear': announce(EV.LEVEL_COMPLETE, { kind: 'both', x: P.x, y: P.y }); break;
      case 'empty_ink': announce(EV.PENCIL_DRAW_FAIL, { kind: 'pencil', x: P.x, y: P.y }); break;
      case 'empty_dust': announce(EV.ERASER_LOW_DUST, { kind: 'eraser', x: E.x, y: E.y }); break;
      case 'fall': announce(EV.PAPER_TEAR, { kind: 'paper', x: P.x, y: P.y }); break;
      default: break;
    }
  }
  // Falling paper that disappeared this frame: announce the tear once, wherever it happened.
  const cur = new Set();
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (s.grid[y][x] === 'f') cur.add(x + ',' + y);
  for (const k of prevFallKeys) {
    if (!cur.has(k)) {
      const [x, y] = k.split(',').map(Number);
      announce(EV.PAPER_TEAR, { kind: 'paper', x: x + 0.5, y: y + 0.5 });
    }
  }
  prevFallKeys = cur;
}

function runShowcase(dt) {
  showcaseT += dt;
  if (showcaseT > 1.8) { showcaseT = 0; showcaseI = (showcaseI + 1) % SHOWCASE_REEL.length; }
  const beat = SHOWCASE_REEL[showcaseI];
  const L = LEVELS[currentLevel] || LEVELS[0];
  const py = (L.pencilStart && L.pencilStart[1]) || 8;
  const ey = (L.eraserStart && L.eraserStart[1]) || 8;
  const players = {
    pencil: { x: 6.4, y: py, vx: beat.vx, vy: beat.vy || 0, onGround: beat.ground, dead: false },
    eraser: { x: 9.6, y: ey, vx: beat.vx, vy: beat.vy || 0, onGround: beat.ground, dead: false },
  };
  previewCache = {
    level: currentLevel,
    grid: L.tiles.map((r) => r.split('')),
    players,
    inkStrokes: [], fallTimers: {}, switches: (L.switches || []).map((s) => ({ ...s, open: false })),
    openGates: new Set(),
    meters: { pencil: inkBudget(L), pencilMax: inkBudget(L), eraser: dustBudget(L) }, dead: false,
  };
  const tools = { pencil: beat.tool === 'pencil', eraser: beat.tool === 'eraser' };
  if (beat.hurt) { anim.char.pencil.hurtT = 0.4; anim.char.eraser.hurtT = 0.4; }
  anim.update(dt, players, tools, { won: !!beat.won, dead: false });
  backdrop.update(dt, { level: currentLevel, levelId: L.id, chapter: chapterOf(L.id), players, camera: anim.camera, reduceMotion });
}

function tvLoop(now) {
  requestAnimationFrame(tvLoop);
  const realDt = (now - lastTime) / 1000;
  const dt = Math.min(0.05, realDt);
  lastTime = now;
  frameDt = dt || 1 / 60;
  if (canvas.width < 4) return;
  if (showcase) {
    runShowcase(dt);
    FX.update(dt);
    drawTv(now);
    syncHooks();
    return;
  }

  // Pause: latched by the phone Pause buttons; also held while a phone is missing.
  const wantUserPause = userPause;
  if (wantUserPause !== pausedByUser) {
    pausedByUser = wantUserPause;
    clearInputs(pausedByUser ? 'pause' : 'resume');
    broadcast({ type: 'paused', paused: pausedByUser || pausedByDrop, user: pausedByUser });
  }

  hazardT += dt;
  runSimulation(now, realDt);

  // §94: death, respawn and the win are state changes too — nothing held survives them.
  {
    const deadNow = !!(gameState && gameState.dead);
    if (deadNow !== deadPrev) { clearInputs(deadNow ? 'death' : 'respawn'); deadPrev = deadNow; }
  }
  // Character and world animation: one director drives every moving part of the scene.
  {
    const V = currentView();
    const live = !!gameState && !pausedByUser && !pausedByDrop;
    const tools = {
      pencil: live && phoneInputs[0].draw,
      eraser: live && phoneInputs[1].rub,
    };
    detectMotionEvents(V, dt);
    detectToolEvents(V);
    // The page knows where the players are: doors pull focus when both are at their exits (§46).
    const L = LEVELS[currentLevel];
    const nearDoor = V.players && L.pencilDoor && L.eraserDoor
      && Math.abs(V.players.pencil.x - (L.pencilDoor[0] + 0.5)) < 1.6
      && Math.abs(V.players.eraser.x - (L.eraserDoor[0] + 0.5)) < 1.6;
    anim.update(dt, V.players, tools, {
      won: !!(gameState && gameState.won),
      dead: !!(gameState && gameState.dead),
      transition: clearScreen,
      doorHug: nearDoor,
      hazardNear: false,
    });
    backdrop.update(dt, {
      level: currentLevel, levelId: L.id, chapter: chapterOf(L.id),
      players: V.players, camera: anim.camera, reduceMotion,
    });
    for (const [k, v] of padSquash) { const nv = v * Math.exp(-dt * 6); if (nv < 0.01) padSquash.delete(k); else padSquash.set(k, nv); }
    if (clearPending && cine.win >= 0.82) {
      // §8: the last stage plays its ending first — blank frame, drawn door, the last drop, the iris,
      // THE END and then "Beginning" — and only then does the results card arrive.
      const isFinale = !!(LEVELS[currentLevel] && LEVELS[currentLevel].finale);
      if (isFinale && !endingDone) {
        if ((performance.now() - clearAt) / 1000 >= ENDING_TOTAL) { endingDone = true; clearPending = false; showClear(); }
      } else { clearPending = false; showClear(); }
    }
    // §62/§66: the score thickens with the action and thins out on a quiet page.
    {
      const busy = 0.28 + (anim.world.attention || 0) * 0.45
        + (tools.pencil ? 0.12 : 0) + (tools.eraser ? 0.12 : 0)
        + (gameState && gameState.won ? 0.15 : 0);
      audio.setIntensity(busy);
    }
    // The level-end cinematic (§25) runs on its own clock before the results card appears.
    if (gameState && gameState.won) {
      if (!cine.winAt) cine.winAt = now;
      cine.win = Math.min(1, (now - cine.winAt) / 1500);
    }
  }
  FX.update(dt);
  renderTvHud();
  drawTv(now);

  // Overlay state machine.
  const paused = pausedByUser || pausedByDrop;
  if (!started && peerCount < 2 && !levelSelect) { if (overlayKind !== 'room' && overlayKind !== 'sound') showRoomCode(); }
  else if (paused && !clearScreen && !levelSelect) { if (overlayKind !== 'pause' && overlayKind !== 'sound') showPaused(); }
  else if (overlayKind === 'pause') hideOverlay();
  syncHooks();
}

/* ================= phone ================= */
const phoneInputState = { left: false, right: false, draw: false, rub: false, pause: false, drawStroke: [], rubStroke: [] };
let phoneSlot = null, phoneChar = '';
let phoneLevel = 1, phoneLevelName = '', phoneLevelIndex = 0;
let phoneMeterP = 5, phoneMeterE = 4;
let phonePencilPos = { x: 0, y: 0 }, phoneEraserPos = { x: 0, y: 0 };
let phoneInkStrokes = [];
let phoneGrid = null;

let phoneReady = false;
function onPhoneWelcome(msg, code) {
  phoneSlot = msg.slot;
  phoneChar = msg.character;
  $('phone').dataset.role = phoneChar;
  phoneLook = loadLook(phoneChar);
  const readyKey = 'pe_ready_' + code + '_' + playerId;
  let wasReady = phoneReady;
  try { wasReady = wasReady || localStorage.getItem(readyKey) === '1'; } catch (e) { /* storage off */ }
  phoneReady = !!msg.resumed && wasReady;
  sendLook();
  $('joinPanel').hidden = true;
  refreshPhoneTexts();
  showLookPage(!phoneReady);
  if (phoneReady) sendReady();
  showPhoneMsg('');
}
// The customize page is the main menu of the phone: the look is picked here, before the level, and Ready starts the wait.
function showLookPage(on) {
  $('lookPage').hidden = !on;
  const phoneMain = document.querySelector('.phoneMain');
  if (phoneMain) phoneMain.classList.toggle('look-mode', !!on);
  $('padCard').hidden = on;
  $('controller').hidden = on;
  const top = $('phoneTop');
  if (top) top.hidden = !phoneChar;
  // No pause, menu or retry while choosing a look (spec §9.12).
  const pause = $('btnPause'); if (pause) pause.hidden = on;
  const more = $('btnMore'); if (more) more.hidden = on;
  if (on) { renderLookPanel(); return; }
  $('phoneHud').hidden = true;
  $('phoneBottom').hidden = false;
  $('controller').hidden = false;
  const ic = $('roleIconCanvas');
  if (ic) drawAvatar(ic.getContext('2d'), phoneChar, ic.width / 2, ic.height / 2, ic.width * 0.46, phoneLook);
  applyPhoneHud({});
  drawPadPreview(performance.now());
}function pressReady() {
  phoneReady = true;
  try { localStorage.setItem('pe_ready_' + (localStorage.getItem('pe_last_code') || '') + '_' + playerId, '1'); } catch (e) { /* storage off */ }
  buzz('ready');
  sendLook(); // the final look goes first, so the TV has it even if quick taps were rate-limited
  sendReady();
  setText($('lookDone'), T('changeLook'));
  const partner = teamReady[1 - (phoneSlot || 0)];
  setText($('lookHint'), partner ? T('partnerReady') : T('lookHintWait'));
  renderLookPanel();
}function sendReady() {
  if (ws && ws.readyState === 1 && phoneChar) ws.send(JSON.stringify({ type: 'ready' }));
}
/* Look: a Splatoon-style picker. Each character has layers (pencil: finish, lead, cap, wrap; eraser: sleeve,
   shape, collar, stamp). The phone shows one layer at a time with the character above. The choice is kept per
   role on this device and sent to the TV when the phone joins or reconnects. */
/* ---------- looks: five tabs, authored anchors and star gates (spec §7.5) ---------- */
// §5's eleven tabs, in the order the parts are layered: body first, then the things that change the
// silhouette, then the three that only show in motion.
const SLOT_TABS = {
  pencil: [
    { key: 'model', label: { en: 'Body', fr: 'Corps' } },
    { key: 'finish', label: { en: 'Colour', fr: 'Couleur' } },
    { key: 'face', label: { en: 'Face', fr: 'Visage' } },
    { key: 'eyes', label: { en: 'Eyes', fr: 'Yeux' } },
    { key: 'gloves', label: { en: 'Gloves', fr: 'Gants' } },
    { key: 'shoes', label: { en: 'Shoes', fr: 'Chaussures' } },
    { key: 'topper', label: { en: 'Hat', fr: 'Chapeau' } },
    { key: 'sticker', label: { en: 'Sticker', fr: 'Autocollant' } },
    { key: 'trail', label: { en: 'Trail', fr: 'Traînée' } },
    { key: 'ghost', label: { en: 'Ghost', fr: 'Fantôme' } },
    { key: 'dance', label: { en: 'Dance', fr: 'Danse' } },
  ],
  eraser: [
    { key: 'model', label: { en: 'Body', fr: 'Corps' } },
    { key: 'sleeve', label: { en: 'Colour', fr: 'Couleur' } },
    { key: 'face', label: { en: 'Face', fr: 'Visage' } },
    { key: 'eyes', label: { en: 'Eyes', fr: 'Yeux' } },
    { key: 'gloves', label: { en: 'Gloves', fr: 'Gants' } },
    { key: 'shoes', label: { en: 'Shoes', fr: 'Chaussures' } },
    { key: 'topper', label: { en: 'Hat', fr: 'Chapeau' } },
    { key: 'sticker', label: { en: 'Sticker', fr: 'Autocollant' } },
    { key: 'trail', label: { en: 'Trail', fr: 'Traînée' } },
    { key: 'ghost', label: { en: 'Ghost', fr: 'Fantôme' } },
    { key: 'dance', label: { en: 'Dance', fr: 'Danse' } },
  ],
};
const PART_LABELS = {
  model: { en: 'Body', fr: 'Corps' }, finish: { en: 'Colour', fr: 'Couleur' },
  sleeve: { en: 'Colour', fr: 'Couleur' }, face: { en: 'Face', fr: 'Visage' },
  topper: { en: 'Hat', fr: 'Chapeau' }, sticker: { en: 'Sticker', fr: 'Autocollant' },
  ink: { en: 'Ink', fr: 'Encre' },
  eyes: { en: 'Eyes', fr: 'Yeux' }, gloves: { en: 'Gloves', fr: 'Gants' },
  shoes: { en: 'Shoes', fr: 'Chaussures' }, trail: { en: 'Trail', fr: 'Traînée' },
  ghost: { en: 'Ghost', fr: 'Fantôme' }, dance: { en: 'Dance', fr: 'Danse' },
};
const OPT_LABELS = {
  hb: { en: 'Classic', fr: 'Classique' }, mech: { en: 'Clicker', fr: 'Clic' },
  carpenter: { en: 'Builder', fr: 'Charpentier' }, colour: { en: 'Crayon', fr: 'Pastel' },
  charcoal: { en: 'Smudge', fr: 'Fusain' }, redEditor: { en: 'Two-Tone', fr: 'Bicolore' },
  artist: { en: 'Brush', fr: 'Pinceau' }, gold: { en: 'Golden', fr: 'Doré' },
  school: { en: 'Block', fr: 'Bloc' }, vinyl: { en: 'Snowslab', fr: 'Blanc' },
  kneaded: { en: 'Dough', fr: 'Pâte' }, chalk: { en: 'Board', fr: 'Tableau' },
  ink: { en: 'Duo', fr: 'Duo' },
  honey: { en: 'Honey', fr: 'Miel' }, vermilion: { en: 'Tomato', fr: 'Tomate' },
  pine: { en: 'Leaf', fr: 'Feuille' }, midnight: { en: 'Midnight', fr: 'Minuit' },
  ebony: { en: 'Slate', fr: 'Ardoise' }, cedar: { en: 'Cedar', fr: 'Cèdre' },
  cobalt: { en: 'Cobalt', fr: 'Cobalt' }, burgundy: { en: 'Burgundy', fr: 'Bordeaux' },
  pearl: { en: 'Pearl', fr: 'Perle' }, monolith: { en: 'Monolith', fr: 'Monolithe' },
  sage: { en: 'Sage', fr: 'Sauge' }, cream: { en: 'Cream', fr: 'Crème' }, kraft: { en: 'Kraft', fr: 'Kraft' },
  none: { en: 'None', fr: 'Aucun' }, dot: { en: 'Dot', fr: 'Point' },
  freckles: { en: 'Freckles', fr: 'Taches' }, glasses: { en: 'Glasses', fr: 'Lunettes' },
  sleepy: { en: 'Sleepy', fr: 'Somnolent' }, gap: { en: 'Gap tooth', fr: 'Dent du vide' },
  boat: { en: 'Boat hat', fr: 'Bateau' }, tipcap: { en: 'Tip cap', fr: 'Capuchon' },
  bow: { en: 'Washi bow', fr: 'Nœud' }, crest: { en: 'Clip crest', fr: 'Pince' },
  thimble: { en: 'Thimble', fr: 'Dé à coudre' }, button: { en: 'Button pin', fr: 'Badge' },
  tab: { en: 'Page tab', fr: 'Onglet' },
  star: { en: 'Star', fr: 'Étoile' }, leaf: { en: 'Leaf', fr: 'Feuille' },
  comet: { en: 'Comet', fr: 'Comète' }, cloud: { en: 'Cloud', fr: 'Nuage' }, fish: { en: 'Fish', fr: 'Poisson' },
  graphite: { en: 'Graphite', fr: 'Graphite' }, blue: { en: 'Blue', fr: 'Bleu' }, red: { en: 'Red', fr: 'Rouge' },
  green: { en: 'Green', fr: 'Vert' }, violet: { en: 'Violet', fr: 'Violet' }, sepia: { en: 'Sepia', fr: 'Sépia' },
  // §5
  pie: { en: 'Pie', fr: 'Ronds' }, starstruck: { en: 'Star-struck', fr: 'Étoiles' },
  monocle: { en: 'Monocle', fr: 'Monocle' }, shades: { en: 'Shades', fr: 'Lunettes noires' },
  white: { en: 'White', fr: 'Blancs' }, mitten: { en: 'Mitten', fr: 'Moufles' },
  boxing: { en: 'Boxing', fr: 'Boxe' }, magician: { en: 'Magician', fr: 'Magicien' },
  classic: { en: 'Classic', fr: 'Classiques' }, sneakers: { en: 'Sneakers', fr: 'Baskets' },
  galoshes: { en: 'Galoshes', fr: 'Bottes' }, skates: { en: 'Skates', fr: 'Patins' },
  clown: { en: 'Clown', fr: 'Clown' },
  bowler: { en: 'Bowler', fr: 'Melon' }, aviator: { en: 'Aviator', fr: 'Aviateur' },
  chef: { en: 'Chef', fr: 'Cuisinier' }, pirate: { en: 'Pirate', fr: 'Pirate' },
  crown: { en: 'Crown', fr: 'Couronne' },
  dust: { en: 'Dust', fr: 'Poussière' }, notes: { en: 'Music notes', fr: 'Notes' },
  stars: { en: 'Stars', fr: 'Étoiles' }, planes: { en: 'Paper planes', fr: 'Avions' },
  filmstrip: { en: 'Film strip', fr: 'Pellicule' },
  angel: { en: 'Angel', fr: 'Ange' }, balloon: { en: 'Balloon', fr: 'Ballon' },
  blot: { en: 'Tiny Blot', fr: 'Petite Tache' },
  highfive: { en: 'High five', fr: 'Tape-m’en cinq' }, tap: { en: 'Tap dance', fr: 'Claquettes' },
  conga: { en: 'Conga shuffle', fr: 'Conga' }, hattoss: { en: 'Hat toss', fr: 'Lancer de chapeau' },
}
function labelOf(map, key) { const m = map[key]; return m ? (m[lang] || m.en) : key; }
function tabLabel(role, key) {
  const tabs = SLOT_TABS[role] || [];
  const t = tabs.find((x) => x.key === key);
  return t ? (t.label[lang] || t.label.en) : key;
}
let phoneLook = null;
let phoneLayer = 'model';   // the slot tab that is open
let teamLooks = null;       // { pencil, eraser } as the TV shows them; used to draw the partner
let teamStars = 0;          // stars the TV reports; every card is gated on this
let teamFrames = 0;         // §5: lost frames the TV reports, for the accessory slots
let teamReady = [false, false];
let lookTest = null;        // { pose, at }: the walk / tool / cheer test buttons
function loadLook(role) {
  try { return cleanLook(role, JSON.parse(localStorage.getItem('pe_look_' + role) || 'null')); } catch (e) { return cleanLook(role, null); }
}
function saveLook() {
  try { localStorage.setItem('pe_look_' + phoneChar, JSON.stringify(phoneLook)); } catch (e) { /* storage full or off */ }
}
function sendLook() {
  clearTimeout(lookSendTimer); lookSendTimer = 0;
  if (ws && ws.readyState === 1 && phoneChar && phoneLook) {
    ws.send(JSON.stringify({ type: 'skin', role: phoneChar, look: phoneLook }));
  }
}
// Quick taps across layers send one message once they settle, inside the skin rate limit.
let lookSendTimer = 0;
function scheduleLookSend() { clearTimeout(lookSendTimer); lookSendTimer = setTimeout(sendLook, 250); }
let lookSwap = null;

// The pose a test button holds for a moment (spec §7.5).
function testPose() {
  if (!lookTest) return null;
  const age = (performance.now() - lookTest.at) / 1000;
  if (age > 1.4) { lookTest = null; return null; }
  if (lookTest.pose === 'walk') return { walk: 6 + age * 8, expression: 'happy' };
  if (lookTest.pose === 'tool') return { tool: 1, lean: 0.12, expression: 'focus' };
  return { cheer: 1, armLift: 0.9, expression: 'cheer' };
}

function candidateLook(role, layer, value) {
  // Selecting a body applies its default colour and keeps face, topper and sticker (spec §7.5).
  if (layer === 'model') return { ...phoneLook, ...modelPreset(role, value), model: value };
  return { ...phoneLook, [layer]: value };
}

function drawLookCard(cv, role, layer, value, silhouette = false) {
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  if (layer === 'ink') {
    // An ink card shows the drawn line itself, in that colour.
    c.fillStyle = '#FFFFFF';
    c.fillRect(0, 0, cv.width, cv.height);
    c.strokeStyle = INK_COLOUR[value] || COLORS.graphite;
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(16, 66);
    c.bezierCurveTo(38, 24, 60, 88, 80, 38);
    c.stroke();
    return;
  }
  drawPortrait(c, role, candidateLook(role, layer, value), cv.width, cv.height,
    { expression: 'idle' }, { time: 0.8, detail: 3, reduceMotion, trail: layer === 'trail' });
  if (silhouette) {
    // §5: a locked card shows the shape, not the colours — one flat fill through the drawing.
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#3B3543';
    c.fillRect(0, 0, cv.width, cv.height);
    c.restore();
  }
}

function renderLookPanel() {
  const role = phoneChar || 'pencil';
  if (!phoneLook) phoneLook = loadLook(role);
  const tabs = SLOT_TABS[role] || SLOT_TABS.pencil;
  if (!tabs.some((t) => t.key === phoneLayer)) phoneLayer = 'model';
  setText($('lookTitle'), T('lookPageTitle'));
  setText($('lookHint'), `${teamFrames} ⬛ · ${teamStars} ★`);
  setText($('lookDone'), phoneReady ? T('changeLook') : T('readyBtn'));
  const tabEl = $('lookTabs');
  if (tabEl) {
    tabEl.innerHTML = '';
    for (const t of tabs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lookTab' + (t.key === phoneLayer ? ' on' : '');
      b.dataset.layer = t.key;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(t.key === phoneLayer));
      b.textContent = tabLabel(role, t.key);
      b.onclick = () => { phoneLayer = t.key; audio.sfx('tap'); renderLookPanel(); };
      tabEl.appendChild(b);
    }
  }
  const cat = $('lookCategory');
  if (cat) {
    const info = phoneLayer === 'model'
      ? { icon: '◈', key: 'model', en: 'Body: pick the shape', fr: 'Corps : choisis la forme' }
      : (phoneLayer === 'finish' || phoneLayer === 'sleeve')
        ? { icon: '●', key: 'colour', en: 'Colour: pick the paint', fr: 'Couleur : choisis la teinte' }
        : null;
    cat.hidden = !info;
    $('lookPage').dataset.group = info ? info.key : 'other';
    if (info) {
      setText($('lookCategoryIcon'), info.icon);
      setText($('lookCategoryText'), lang === 'fr' ? info.fr : info.en);
    }
  }
  const opts = $('lookOpts');
  if (opts) {
    opts.innerHTML = '';
    const addCards = (layer) => {
      for (const value of LOOK_PARTS[role][layer]) opts.appendChild(makeLookCard(role, layer, value));
    };
    addCards(phoneLayer);
    if (phoneLayer === 'finish' && role === 'pencil') {
      const head = document.createElement('div');
      head.className = 'lookSubHead';
      head.textContent = labelOf(PART_LABELS, 'ink');
      opts.appendChild(head);
      addCards('ink');
    }
  }
  drawLookPreviewFrame(performance.now());
}

// A card's price comes from the part's own purse: bodies and colours want stars, §5's accessories
// want lost frames. `priceText` is the one place that turns a price into what the phone says.
function priceText(price) {
  return price.currency === 'frames' ? `${T('needsFrames')} ${price.amount} ⬛` : `${T('needsStars')} ${price.amount} ★`;
}
// §5: a random look built only from unlocked parts. It keeps the body it lands on, because a body
// choice is the one thing the player has already paid the most for.
function surpriseLook(role) {
  const pick = (layer) => {
    const options = LOOK_PARTS[role][layer].filter((v) => isUnlocked(role, layer, v, teamStars, teamFrames));
    return options.length ? options[Math.floor(Math.random() * options.length)] : DEFAULT_LOOK[role][layer];
  };
  // Rebuild every slot from earned parts. This also replaces previously saved locked items,
  // instead of accidentally carrying them into a "Surprise me" result.
  const next = { ...DEFAULT_LOOK[role] };
  next.model = pick('model');
  Object.assign(next, modelPreset(role, next.model) || {});
  for (const layer of Object.keys(LOOK_PARTS[role])) {
    if (layer === 'model') continue;
    next[layer] = pick(layer);
  }
  return cleanLook(role, next);
}

function makeLookCard(role, layer, value) {
  const price = priceOf(role, layer, value);
  const unlocked = (price.currency === 'frames' ? teamFrames : teamStars) >= price.amount;
  const selected = phoneLook[layer] === value;
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'lookCard lookCard-' + layer + (selected ? ' on' : '') + (unlocked ? '' : ' locked');
  card.setAttribute('aria-pressed', String(selected));
  card.setAttribute('aria-label', `${labelOf(OPT_LABELS, value)}${unlocked ? '' : ', ' + priceText(price)}`);
  const cv = document.createElement('canvas');
  cv.width = 96; cv.height = 96;
  card.appendChild(cv);
  const nm = document.createElement('span');
  nm.textContent = layer === 'model' ? (MODEL_LABELS[role][value] || value) : labelOf(OPT_LABELS, value);
  card.appendChild(nm);
  if (!unlocked) {
    // A locked card is a silhouette and its price: you can see the shape of what you are missing.
    const lock = document.createElement('span');
    lock.className = 'lockText';
    lock.textContent = priceText(price);
    card.appendChild(lock);
  }
  drawLookCard(cv, role, layer, value, !unlocked);
  card.addEventListener('click', () => {
    if (!unlocked) {
      // Locked: the card wiggles, the preview does not change (spec §7.5).
      card.classList.remove('wiggle');
      void card.offsetWidth;
      card.classList.add('wiggle');
      buzz('error');
      setText($('lookHint'), priceText(price));
      return;
    }
    if (phoneLook[layer] === value) return;
    const from = phoneLook;
    phoneLook = candidateLook(role, layer, value);
    saveLook();
    scheduleLookSend();
    startLookSwap(role, from, phoneLook);
    hopPreview(value);           // §5: put it on, and the character hops
    audio.sfx('tap');
    renderLookPanel();
  });
  return card;
}

// §5: tapping a part makes the character hop, try it on and pose. The hop is a short, private
// animation clock; the swap already slides the old part off, and this adds the body language.
let lookHop = null;
function hopPreview(part) {
  lookHop = { at: performance.now(), part: String(part) };
}
function hopPose(now) {
  if (!lookHop) return null;
  const age = (now - lookHop.at) / 1000;
  if (age > 0.55) { lookHop = null; return null; }
  const up = Math.sin(Math.min(1, age / 0.55) * Math.PI);
  // Dance steps and trails get their own little audition: a dance pose, or a puff of the new trail.
  const dance = ['highfive', 'tap', 'conga', 'hattoss', 'bow'].includes(lookHop.part);
  return {
    bodyY: -up * 10, squash: up * 0.1, expression: 'cheer',
    armLift: up * 0.5, handL: 'splay', handR: 'splay',
    ...(dance ? { stepPhase: age * 12, walk: 0.2 } : {}),
  };
}

// The old part slides off in 120 ms; the new part drops onto its anchor in 180 ms with one squash.
function startLookSwap(role, from, to) {
  lookSwap = { role, from, to, start: performance.now(), out: 120, inn: 180 };
}
// §5: the customiser's stage. A paper disc with a turning film-strip ring, drawn under the character
// so the phone can show it spinning without a single CSS animation.
function drawLookStage(c, w, h, time) {
  const cx = w / 2, cy = h * 0.86, rx = w * 0.44, ry = h * 0.09;
  c.save();
  c.globalAlpha = 0.5;
  c.fillStyle = '#F6EBD2';
  c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#3B3543';
  c.lineWidth = Math.max(2, h * 0.006);
  c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); c.stroke();
  // Twelve fixed sprocket marks keep the stage grounded; only the character idles and reacts.
  // The old continuously rotating ring read as a loading glitch on small phone screens.
  c.globalAlpha = 0.35;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const x = cx + Math.cos(a) * rx * 0.82;
    const y = cy + Math.sin(a) * ry * 0.82;
    c.fillStyle = Math.sin(a) > 0 ? '#8B97A8' : '#C9D4E2';
    c.fillRect(x - 3, y - 2, 6, 4);
  }
  c.restore();
}

function drawLookPreviewFrame(now) {
  const cv = $('lookPreview');
  if (!cv) return;
  const c = cv.getContext('2d');
  const w = cv.width, h = cv.height;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  const role = phoneChar || 'pencil';
  const t = now / 1000;
  drawLookStage(c, w, h, t);
  const pose = { ...(testPose() || {}), ...(hopPose(now) || {}) };
  if (!lookSwap) {
    // §5: the three motion slots audition on the stage — the ghost floats, the dance loops, the
    // trail streams behind a short walk.
    if (phoneLayer === 'ghost') {
      c.save();
      c.translate(w / 2, h * 0.9);
      drawGhostSprite(c, role, phoneLook, 0.35, { time: t, detail: 3, reduceMotion });
      c.restore();
      return;
    }
    const shown = phoneLayer === 'dance' ? { ...dancePose(phoneLook.dance, t), ...pose } : { expression: 'idle', ...pose };
    drawPortrait(c, role, phoneLook, w, h, shown, { time: t, detail: 3, reduceMotion, trail: true });
    return;
  }
  const age = now - lookSwap.start;
  const outU = clamp(age / lookSwap.out, 0, 1);
  const inU = clamp((age - lookSwap.out) / lookSwap.inn, 0, 1);
  if (outU < 1) {
    c.save();
    c.globalAlpha = 1 - outU;
    drawPortrait(c, lookSwap.role, lookSwap.from, w, h, { expression: 'idle' }, { time: now / 1000, reduceMotion });
    c.restore();
  }
  if (age >= lookSwap.out) {
    // A calm cross-fade: the new look settles in place with a small, even grow. No slide, no squash.
    const e = 1 - Math.pow(1 - inU, 2);
    c.save();
    c.globalAlpha = Math.min(1, inU * 2.2);
    const sc = 0.94 + 0.06 * e;
    c.translate(w / 2, h * 0.9);
    c.scale(sc, sc);
    c.translate(-w / 2, -h * 0.9);
    drawPortrait(c, lookSwap.role, lookSwap.to, w, h, { expression: 'happy' }, { time: now / 1000, reduceMotion });
    c.restore();
  }
  if (age > lookSwap.out + lookSwap.inn) {
    lookSwap = null;
    drawLookPreviewFrame(now);
  }
}

function refreshPhoneTexts() {
  const isP = phoneChar === 'pencil';
  setText($('phoneRoleName'), isP ? T('charPencil') : T('charEraser'));
  setText($('roleLabel'), isP ? T('draw') : T('erase'));
  setText($('roleHoldLeft'), isP ? T('ink') : T('dust'));
  setText($('roleHoldRight'), T('padHint'));
  setText($('joinTitle'), T('roomCode'));
  setText($('joinBtn'), T('join'));
  setText($('nextBtn'), T('next'));
  const pause = $('btnPause'); if (pause) pause.innerHTML = phoneInputState.pause ? ICON.play : ICON.pause;
  const more = $('btnMore'); if (more) more.innerHTML = ICON.more || ICON.menu;
  const retry = $('btnRetryPhone'); if (retry) retry.innerHTML = ICON.retry;
  const menu = $('btnMenuPhone'); if (menu) menu.innerHTML = ICON.menu;
  const left = $('btnLeft'); if (left && !left.innerHTML) left.innerHTML = ICON.left;
  const right = $('btnRight'); if (right && !right.innerHTML) right.innerHTML = ICON.right;
  if (!ws && !phoneChar) showPhoneMsg(T('enterCode'));
  updatePadLabels();
}function updatePadLabels() {
  const isP = phoneChar === 'pencil';
  setText($('padActionLabel'), isP ? T('draw') : T('erase'));
  setText($('padLevelName'), `${T('level')} ${phoneLevel}${phoneLevelName ? ' · ' + phoneLevelName : ''}`);
}
// Phone strings are fixed in English; language is selected on the TV only.
function applyLangPhone() { refreshPhoneTexts(); }
function syncPauseButton() { $('btnPause').innerHTML = phoneInputState.pause ? ICON.play : ICON.pause; }
function applyPhoneHud(m) {
  if (typeof m.stars === 'number') teamStars = m.stars;
  if (Array.isArray(m.readySlots)) teamReady = [m.readySlots.includes(0), m.readySlots.includes(1)];
  if (typeof m.level === 'number') { phoneLevel = m.level; phoneLevelIndex = m.level - 1; }
  if (m.name) phoneLevelName = m.name;
  if (typeof m.meterP === 'number') phoneMeterP = m.meterP;
  if (typeof m.meterE === 'number') phoneMeterE = m.meterE;
  if (m.pencilPos) phonePencilPos = m.pencilPos;
  if (m.eraserPos) phoneEraserPos = m.eraserPos;
  if (m.inkStrokes) phoneInkStrokes = m.inkStrokes;
  if (m.grid) phoneGrid = m.grid;
  const isP = phoneChar === 'pencil';
  const HUD = LEVELS[phoneLevelIndex] || LEVELS[0];
  const inkMax = inkBudget(HUD) || 1;
  const dustMax = dustBudget(HUD) || 1;
  const pct = clamp01(isP ? phoneMeterP / inkMax : phoneMeterE / dustMax);
  setText($('rolePct'), Math.round(pct * 100) + '%');
  setText($('phoneRolePct'), Math.round(pct * 100) + '%');
  setText($('phoneRoleSub'), `${isP ? T('ink') : T('dust')} ${Math.round(pct * 100)}%`);
  $('roleBarFill').style.width = (pct * 100).toFixed(1) + '%';
  updatePadLabels();
  $('nextWrap').hidden = !m.won;
  if (m.paused) showPhoneMsg(T('paused'));
  else if (m.won) showPhoneMsg(T('clear'));
  else showPhoneMsg('');
  drawPadPreview(performance.now());
}
function showPhoneMsg(text) {
  const el = $('phoneStatus');
  if (!el) return;
  el.textContent = text || '';
  el.classList.toggle('show', !!text);
}
function sendHeartbeat() {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'ping' }));
}
function sendPhoneInput() {
  if (mode !== 'phone' || !ws || ws.readyState !== 1) return;
  ws.send(JSON.stringify({ type: 'input', slot: phoneSlot, seq: ++phoneSeq, ...phoneInputState }));
}
const holdReleasers = new Set();
function releaseAllHolds() { for (const r of [...holdReleasers]) r(); }
window.addEventListener('blur', releaseAllHolds);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAllHolds(); });
function bindHold(btnId, onDown, onUp) {
  const b = $(btnId);
  if (!b) return;
  let downAt = 0, releaseTimer = null, active = false;
  // Release is idempotent: any cancel path (lift, cancel, lost capture, blur) calls it.
  const release = () => {
    if (!active) return;
    active = false;
    b.classList.remove('pressed');
    const held = Date.now() - downAt;
    const finish = () => { releaseTimer = null; onUp(); sendPhoneInput(); };
    if (releaseTimer) clearTimeout(releaseTimer);
    // Keep a minimum visible hold so very short taps still register.
    if (held < 350) releaseTimer = setTimeout(finish, 350 - held); else finish();
  };
  holdReleasers.add(release);
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.pointerId !== undefined) { try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
    if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = null; }
    if (active) return;
    active = true; b.classList.add('pressed'); downAt = Date.now();
    audio.sfx('tap');
    onDown(); sendPhoneInput();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, release);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
function bindTap(btnId, cb) {
  const b = $(btnId);
  if (!b) return;
  let last = 0;
  const h = (e) => { e.preventDefault(); const now = Date.now(); if (now - last < 400) return; last = now; audio.sfx('tap'); cb(); };
  b.addEventListener('touchstart', h, { passive: false });
  b.addEventListener('click', h);
}

/* ---------- pad: drawing input (pencil) and rubbing input (eraser) ---------- */
let pad = null, padCtx = null;
let livePadStroke = [];
let padAnchor = null; // the character's place when the stroke began: the pad stays still under the finger
function myPos() {
  const p = phoneChar === 'pencil' ? phonePencilPos : phoneEraserPos;
  if (p && (p.x !== 0 || p.y !== 0)) return p;
  const L = LEVELS[phoneLevelIndex] || LEVELS[0];
  const s = phoneChar === 'pencil' ? L.pencilStart : L.eraserStart;
  return s ? { x: s[0] + 0.5, y: s[1] } : { x: 0, y: 0 };
}
function setupPad() {
  pad = $('drawPad');
  padCtx = pad.getContext('2d');
  let stroke = [], padOrigin = null, active = false, strokeId = Date.now();
  const pointOf = (e) => {
    const rect = pad.getBoundingClientRect();
    const cl = e.touches ? e.touches[0] : e;
    return padPointToWorld(cl.clientX, cl.clientY, rect, padOrigin || myPos());
  };
  const start = (e) => {
    if (active) return;
    active = true;
    if (phoneChar === 'pencil') phoneInputState.draw = true; else phoneInputState.rub = true;
    if (e.cancelable) e.preventDefault();
    try { if (e.pointerId !== undefined) pad.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    padOrigin = myPos();
    padAnchor = padOrigin;
    stroke = [pointOf(e)];
    livePadStroke = stroke;
    phoneInputState.drawStroke = phoneChar === 'pencil' ? (stroke.length > 360 ? stroke.slice(-360) : stroke) : [];
    phoneInputState.rubStroke = phoneChar === 'eraser' ? (stroke.length > 360 ? stroke.slice(-360) : stroke) : [];
    window.__padStroke = stroke;
    drawPadPreview(performance.now());
  };
  const move = (e) => {
    if (!active) return;
    if (e.cancelable) e.preventDefault();
    const p = pointOf(e);
    const last = stroke[stroke.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) < 0.05) return;
    stroke.push(p);
    livePadStroke = stroke;
    if (phoneChar === 'pencil') phoneInputState.drawStroke = stroke.length > 360 ? stroke.slice(-360) : stroke;
    else phoneInputState.rubStroke = stroke.length > 360 ? stroke.slice(-360) : stroke;
    window.__padStroke = stroke;
    drawPadPreview(performance.now());
  };
  const end = (e) => {
    if (!active) return;
    active = false;
    phoneInputState.draw = false; phoneInputState.rub = false;
    if (e && e.cancelable) e.preventDefault();
    padOrigin = null;
    let s = stroke.slice();
    if (s.length >= 2 && ws && ws.readyState === 1) {
      // A long scribble is thinned before sending so the room never rejects the whole stroke.
      if (s.length > 380) {
        const step = Math.ceil(s.length / 380), thin = [];
        for (let i = 0; i < s.length; i += step) thin.push(s[i]);
        if (thin[thin.length - 1] !== s[s.length - 1]) thin.push(s[s.length - 1]);
        s = thin;
      }
      const type = phoneChar === 'pencil' ? 'draw' : 'rub';
      ws.send(JSON.stringify({ type, slot: phoneSlot, id: ++strokeId, stroke: s }));
      buzz('stroke');
    }
    stroke = [];
    livePadStroke = stroke;
    padAnchor = null;
    phoneInputState.drawStroke = [];
    phoneInputState.rubStroke = [];
    window.__padStroke = stroke;
    drawPadPreview(performance.now());
  };
  if (window.PointerEvent) {
    pad.addEventListener('pointerdown', start);
    pad.addEventListener('pointermove', move);
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
  } else {
    pad.addEventListener('touchstart', start, { passive: false });
    pad.addEventListener('touchmove', move, { passive: false });
    pad.addEventListener('touchend', end, { passive: false });
    pad.addEventListener('touchcancel', end, { passive: false });
    pad.addEventListener('mousedown', start);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
  }
  window.drawPadPreview = () => drawPadPreview(performance.now());
}

/* Pad preview: the player's surroundings (6 tiles across), ink, the other player and the live stroke. */
/* Pad preview: the region's own surface and play sheet, the level from the shared board renderer
   (spec §9.13), the ink, and both characters as themselves. Nothing covers the pad. */
function drawPadPreview(now) {
  if (!pad || !padCtx) return;
  const c = padCtx;
  const w = pad.width, h = pad.height;
  const L = LEVELS[phoneLevelIndex] || LEVELS[0];
  const region = chapterLook(chapterOf(L.id));
  const scale = w / PAD_SPAN;
  const me = (padAnchor && (phoneInputState.draw || phoneInputState.rub)) ? padAnchor : myPos();
  const other = phoneChar === 'pencil' ? phoneEraserPos : phonePencilPos;
  const cx = me.x, cy = me.y;
  const toPx = (gx, gy) => ({ x: w / 2 + (gx - cx) * scale, y: h / 2 + (gy - cy) * scale });
  const fake = { left: 0, top: 0, width: w, height: h };

  c.setTransform(1, 0, 0, 1, 0, 0);
  // Layer 0: the region surface. Layer 2: the pale play sheet, a tint of the same region.
  c.fillStyle = region.surface || COLORS.mat;
  c.fillRect(0, 0, w, h);
  c.fillStyle = region.sheet || COLORS.paper;
  c.beginPath();
  c.roundRect(7, 7, w - 14, h - 14, 18);
  c.fill();
  if (region.grid || region.material === 'mat') {
    // A printed grid is one of the three allowed lines; it stays under 20% opacity.
    c.save();
    c.beginPath();
    c.roundRect(7, 7, w - 14, h - 14, 18);
    c.clip();
    c.strokeStyle = 'rgba(44,122,107,.12)';
    c.lineWidth = 1;
    const step = scale / 2;
    const x0 = ((w / 2 - cx * scale) % step + step) % step;
    const y0 = ((h / 2 - cy * scale) % step + step) % step;
    for (let x = x0; x < w; x += step) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = y0; y < h; y += step) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.restore();
  }

  // Tiles and doors, from the same renderer the TV and the thumbnails use.
  drawBoard(c, L, { grid: phoneGrid || L.tiles }, region, 'pad', { scale, w, h, toPx });

  // Ink, as graphite with grain, then the wet live stroke under the finger.
  c.save();
  c.beginPath(); c.roundRect(7, 7, w - 14, h - 14, 18); c.clip();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const inkColour = INK_COLOUR[(phoneLook && phoneLook.ink) || 'graphite'] || COLORS.graphite;
  const inkW = Math.max(3, scale * 0.18);
  for (const stroke of phoneInkStrokes || []) {
    if (!stroke || stroke.length < 2) continue;
    c.strokeStyle = inkColour;
    c.lineWidth = inkW;
    c.beginPath();
    stroke.forEach((pt, i) => { const q = worldToPadPixel(pt.x, pt.y, fake, me); if (i === 0) c.moveTo(q.px, q.py); else c.lineTo(q.px, q.py); });
    c.stroke();
  }

  // Both characters, drawn as themselves: the partner in the look the TV shows.
  const charAt = (kind, p, look) => {
    if (!p) return;
    if (Math.abs(p.x - cx) > 5.4 || Math.abs(p.y - cy) > 4.6) return;
    const q = toPx(p.x, p.y);
    c.fillStyle = kind === 'pencil' ? COLORS.pencil : COLORS.eraser;
    c.beginPath();
    c.ellipse(q.x, q.y + 1, scale * 0.34, scale * 0.08, 0, 0, TAU);
    c.fill();
    const s2 = scale / CHAR_SCALE;
    c.save();
    c.translate(q.x, q.y);
    c.scale(s2, s2);
    drawCharacter(c, kind, cleanLook(kind, look), { expression: 'idle' }, { time: now / 1000, reduceMotion });
    c.restore();
  };
  const partner = phoneChar === 'pencil' ? 'eraser' : 'pencil';
  charAt(partner, other, teamLooks ? teamLooks[partner] : null);
  charAt(phoneChar === 'eraser' ? 'eraser' : 'pencil', me, phoneLook);

  const stroke = livePadStroke;
  if (stroke && stroke.length > 1) {
    c.strokeStyle = phoneChar === 'pencil' ? inkColour : COLORS.eraser;
    c.lineWidth = Math.max(3, scale * 0.14);
    c.globalAlpha = 0.85;
    c.beginPath();
    stroke.forEach((pt, i) => { const q = worldToPadPixel(pt.x, pt.y, fake, me); if (i === 0) c.moveTo(q.px, q.py); else c.lineTo(q.px, q.py); });
    c.stroke();
    c.globalAlpha = 1;
  }
  c.restore();
}
function initPhone() {
  $('phone').hidden = false;
  $('tv').hidden = true;
  const phLoad = $('tvLoad');
  if (phLoad) { phLoad.classList.add('gone'); phLoad.hidden = true; }
  // Before a role is assigned there is no header at all (spec §9.11, finding 4).
  const top = $('phoneTop');
  if (top) top.hidden = true;
  // The join screen shows both characters standing, not cropped inside circles (finding 5).
  document.querySelectorAll('.phoneCv').forEach((cv) => {
    const c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    drawPortrait(c, cv.dataset.kind, SKIN[cv.dataset.kind], cv.width, cv.height, { expression: 'curious' }, { time: 0.9, reduceMotion });
  });
  setupPad();
  // A phone that dropped remembers its room, so it can rejoin with the same code and keep its character.
  try { const last = localStorage.getItem('pe_last_code'); if (last && /^[A-Z0-9]{4}$/.test(last)) $('codeInput').value = last; } catch (e) { /* storage off */ }
  const joinError = $('joinError');
  const setJoinError = (text) => { if (joinError) joinError.textContent = text || ''; };
  const jb = $('joinBtn');
  if (jb) jb.addEventListener('click', () => {
    audio.sfx('tap');
    const code = $('codeInput').value.trim().toUpperCase();
    if (code.length !== 4) { buzz('error'); setJoinError(T('invalidCode')); return; }
    setJoinError('');
    if (ws) { ws.onclose = null; ws.close(); }
    connect(code);
    showPhoneMsg(T('waitingTv'));
  });
  const codeInput = $('codeInput');
  if (codeInput) {
    codeInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('joinBtn').click(); });
    codeInput.addEventListener('input', () => { codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); setJoinError(''); });
  }
  bindHold('btnLeft', () => { phoneInputState.left = true; }, () => { phoneInputState.left = false; });
  bindHold('btnRight', () => { phoneInputState.right = true; }, () => { phoneInputState.right = false; });
  const sound = $('btnSound');
  if (sound) sound.addEventListener('click', () => { setSound(!soundOn); audio.sfx('tap'); });
  bindTap('btnPause', () => {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'pauseToggle' }));
  });
  // Menu, retry and sound live behind the ⋯ button (spec §9.13); retry needs a second tap.
  const sheet = $('moreSheet');
  const showMore = (on) => { if (sheet) sheet.hidden = !on; };
  bindTap('btnMore', () => { buzz('menu'); showMore(sheet && sheet.hidden); });
  bindTap('moreClose', () => showMore(false));
  bindTap('moreResume', () => {
    showMore(false);
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'pauseToggle' }));
  });
  bindTap('moreMenu', () => { showMore(false); buzz('menu'); if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'menu' })); showPhoneMsg(T('menuHint')); });
  bindTap('moreSound', () => { setSound(!soundOn); audio.sfx('tap'); });
  let retryArmed = 0;
  bindTap('moreRetry', () => {
    const b = $('moreRetry');
    if (Date.now() - retryArmed > 2500) {
      retryArmed = Date.now();
      if (b) b.textContent = T('retry') + '?';
      return;
    }
    retryArmed = 0;
    showMore(false);
    buzz('menu');
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'retry' }));
  });
  bindTap('lookDone', () => pressReady());
  // §5: Surprise me picks among the parts this pair has actually earned, for every slot at once.
  bindTap('lookSurprise', () => {
    if (!phoneChar) return;
    const role = phoneChar;
    const from = phoneLook;
    const next = surpriseLook(role);
    if (JSON.stringify(next) === JSON.stringify(from)) { hopPreview('surprise'); return; }
    phoneLook = next;
    saveLook();
    scheduleLookSend();
    startLookSwap(role, from, next);
    hopPreview('surprise');
    buzz('tap');
    audio.sfx('tap');
    renderLookPanel();
  });
  bindTap('nextBtn', () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'next' })); $('nextWrap').hidden = true; });
  document.querySelectorAll('.testBtn').forEach((b) => {
    bindTap(b.id, () => {});
    b.addEventListener('click', () => {
      lookTest = { pose: b.dataset.test, at: performance.now() };
      document.querySelectorAll('.testBtn').forEach((o) => o.classList.toggle('on', o === b));
      setTimeout(() => b.classList.remove('on'), 1400);
    });
  });
  setInterval(sendPhoneInput, 80);
  setInterval(sendHeartbeat, 10000);
  let lastPad = 0, lastLook = 0;
  const padLoop = (now) => {
    requestAnimationFrame(padLoop);
    const lookOpen = !$('lookPage').hidden;
    if (lookOpen && now - lastLook > 33) { lastLook = now; drawLookPreviewFrame(now); }
    if (now - lastPad > 33 && phoneChar) { lastPad = now; drawPadPreview(now); }
  };
  requestAnimationFrame(padLoop);
  refreshPhoneTexts();
  drawPadPreview(performance.now());
  if (soloPreview) {
    // Art review on one screen: a role is assigned locally and the customiser opens.
    phoneChar = params.get('role') === 'eraser' ? 'eraser' : 'pencil';
    phoneSlot = 0;
    const jp = $('joinPanel');
    if (jp) jp.hidden = true;
    showLookPage(true);
    refreshPhoneTexts();
    if ($('lookPage')) $('lookPage').hidden = false;
  }
}
function startLoadingPage() {
  const lp = $('tvLoad');
  if (!lp) return;
  const cv = $('loadPencil');
  if (cv) {
    const c = cv.getContext('2d');
    drawPortrait(c, 'pencil', SKIN.pencil, cv.width, cv.height, { expression: 'curious' }, { time: 0.4 });
  }
  const fill = $('loadFill');
  const step = (pct) => { if (fill) fill.style.width = pct + '%'; };
  step(24);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => step(72)).catch(() => step(72));
  } else step(72);
  const leave = () => {
    step(100);
    setTimeout(() => {
      lp.classList.add('gone');
      setTimeout(() => { lp.hidden = true; }, 480);
    }, 240);
  };
  setTimeout(leave, 700);
  setTimeout(() => {
    const rb = $('loadReload');
    if (rb && !lp.hidden) { rb.hidden = false; rb.onclick = () => location.reload(); }
  }, 10000);
}

/* ================= boot ================= */
function initTv() {
  $('tv').hidden = false;
  if (showcase) {
    started = true;
    currentLevel = 0;
    anim.startLevel({ chapter: 1 });
    hideOverlay();
  }
  if (soloPreview && !showcase) {
    // No room code, no phones: the level runs on its own so the art can be reviewed in place.
    started = true;
    const want = Math.max(1, Math.min(LEVELS.length, Number(params.get('level')) || 1));
    hideOverlay();
    startLevel(want - 1);
  }
  // The loading page: the Pencil draws a line that tracks real loading (spec §9.1).
  startLoadingPage();
  $('phone').hidden = true;
  $('tvSoundBtn').addEventListener('click', () => setSound(!soundOn));
  // A dev can watch the music chain at any time; nothing is hidden behind a console.
  window.addEventListener('keydown', (e) => {
    if (e.key === 'a' || e.key === 'A') devAudio = !devAudio;
  });
  $('tvRetryBtn').addEventListener('click', () => retryLevel());
  $('tvMenuBtn').innerHTML = ICON.menu;
  $('tvMenuBtn').addEventListener('click', () => { buzzPhones('menu'); showLevelSelect(); });
  $('tvRetryBtn').innerHTML = ICON.retry;
  roomCode = sessionStorage.getItem('pe_room') || genCode();
  sessionStorage.setItem('pe_room', roomCode);
  window.roomCode = roomCode;
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  drawAllAvatars();
  if (!soloPreview) connect(roomCode);
  setInterval(sendHeartbeat, 10000);
  syncHooks();
  requestAnimationFrame(tvLoop);
}

setupEventBus();
audio.init(soundOn, loadVolumes());
armAudio();
// §58: the interface speaks in stationery, not beeps: a paper tick on hover, a switch press on click.
{
  const uiPress = (e) => {
    const el = e.target && e.target.closest && e.target.closest('button, .modelCard');
    if (!el || el.disabled) return;
    audio.sfx('ui_select');
    el.classList.remove('uiPress');
    void el.offsetWidth;
    el.classList.add('uiPress');
  };
  document.addEventListener('pointerdown', uiPress, true);
}
refreshSoundButtons();
if (mode === 'tv') initTv(); else initPhone();
