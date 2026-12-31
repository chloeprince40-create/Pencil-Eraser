// app.js — Ink & Rubber (Pencil & Eraser) client.
// TV: draws the shared simulation (game.js) as a hand-inked vintage stationery studio with
// animated characters, paper foley, particles, camera motion and a procedural Switch-style score.
// Phone: a draw pad (pencil) or rub pad (eraser) plus hold-to-move controls and a stationery
// customisation catalogue. The phone UI always stays in English; language is a TV setting only.
import { initState, step, starsFor, applyStrokeToState as applyStrokeToSim } from './game.js';
import { LEVELS } from './levels.js';
import { validateLevel } from './level-validator.js';
import { extractPhoneMessage, applyPhoneInput, padPointToWorld, worldToPadPixel, PAD_SPAN, reconnectDelayMs, LOOK_PARTS, cleanLook, modelPreset, MODELS, MODEL_LABELS, USER_LAYERS } from './protocol.js';
import { audio } from './audio-manager.js';
import { WORLDS, worldOfLevel, chapterLook } from './worlds.js';
import { bus, EV } from './events.js';
import { createBackdrop } from './backdrop.js';
import { createSaveManager } from './save-manager.js';
import { FX } from './fx.js';
import { deskProps, levelTipKeys, boardFit } from './decor.js';
import { readGamepads, gamepadIntent, mergeIntent, PressEdge, createPadGate } from './gamepad.js';
import { createSimClock, SIM_STEP } from './sim-clock.js';
import { createAnimator, easeOutBack } from './animation-manager.js';
import { drawCharacter, drawPortrait, PENCIL_FINISH, ERASER_SLEEVE } from './characters.js';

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
    level: 'Level', time: 'Time', best: 'Best', stars: 'Ink marks',
    draw: 'Draw', erase: 'Erase', pause: 'Pause', resume: 'Resume',
    briefTag: "Level",
    brief1: "The eraser rubs two paper walls; the pencil waits behind the first.", brief2: "Two spike pits: draw a bridge over each, 6 ink in total.",
    brief3: "The eraser holds the plate to keep the gate open for the pencil.", brief4: "Ink a bridge over the spikes; the spikes are close together.",
    brief5: "Draw a ramp up to the ledge, then rub the wall.", brief6: "Bounce up off the pad, then rub the wall.",
    brief7: "Drop the note onto the pencil side, then rub the wall.", brief8: "Bounce, then rub the wall.",
    brief9: "Cross the crumbling floor quickly and rub the wall.", brief10: "Cross the crumbling floor and rub the wall.",
    brief11: "Wait for the timed gate to open, then rub the wall.", brief12: "Two timed gates: wait at each one, then rub the wall.",
    brief13: "Clock face: rub the paper hand, bridge the pit, prop the gate.", brief14: "Fold: rub the paper hand, bridge the pit, then use the portal.",
    brief15: "Cuckoo: rub the hand, bridge the pit, then cross the timed clip.", brief16: "Draw a bridge over the spikes, then rub the wall.",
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
    level: 'Niveau', time: 'Temps', best: 'Meilleur', stars: 'Tampons d’encre',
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
};

/* ================= small helpers ================= */
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
function setText(el, v) { if (el && el.textContent !== v) el.textContent = v; }
function setStarHtml(el, n) { if (!el || el.dataset.key === String(n)) return; el.dataset.key = String(n); el.innerHTML = starsHtml(n); }
// Ink-stamp marks instead of stars: three round blot marks that fill as the level is cleared faster.
function starsHtml(n, total = 3) { let s = ''; for (let i = 0; i < total; i++) s += `<span class="mark ${i < n ? 'on' : ''}"></span>`; return s; }
function genCode() { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let r = ''; for (let i = 0; i < 4; i++) r += c[Math.floor(Math.random() * c.length)]; return r; }
function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not supported */ } }
// Phone vibration: one short pattern per kind of event (ms on, off, on, ...). Phones buzz; the TV cannot.
const BUZZ = {
  tap: 8, stroke: 12, ready: [18, 50, 18], join: [14, 40, 14], error: [60, 50, 60], menu: 15, pause: 20,
  land: 7, hop: [10, 30, 16], bounce: [30, 25, 30], plate: 14, gate: [20, 40, 20], portal: [12, 30, 12, 30, 12],
  pop: 18, empty: [40, 80, 40], death: [150, 80, 150], fall: [120, 60, 120], clear: [30, 50, 30, 50, 90, 60, 150],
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
  if (mode === 'tv' && soundOn) audio.startMusic(currentTrack());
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
  if (mode === 'tv' && soundOn && audio.running && !audio.playing) audio.startMusic(currentTrack());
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
let pausedByUser = false, pausedByDrop = false, userPause = false;
let overlayKind = '';
let lastHudAt = 0, lastStepAt = 0, lastRubSfx = 0, lastEmptySfx = 0;
let gameState = null;
let currentLevel = 0, levelStart = 0, clearScreen = false, levelSelect = false;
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
  setOverlay(`
    <div class="homeStage">
      <div class="homeCast homeCastP">
        <div class="castCard"><canvas class="castCv" data-kind="pencil" width="220" height="270"></canvas><div class="castName">${T('charPencil')}</div><span class="pill ${readySlots.has(0) ? 'ok' : 'wait'}">${peerSlots.has(0) ? (readySlots.has(0) ? T('readyTag') + ' ✓' : T('choosing')) : T('waitingPlayer')}</span></div>
      </div>
      <div class="homeCenter">
        <div class="homeKicker">A LIVING MANUSCRIPT</div>
        <div class="logo homeLogo">Ink <span class="amp">&amp;</span> Rubber</div>
        <div class="homeTagline">Two phones. One page. Neither of you gets out alone.</div>
        <section class="homeCode">
          <div class="codeLabel"><span class="kicker">${T('roomCode')}</span><span class="homeProgress">${done}/${LEVELS.length} PAGES</span></div>
          <div class="codeTiles">${tiles}</div>
          <p class="sub">${T('joinHint')}</p>
        </section>
        <div class="homeBar">
          <button class="btn yellow" id="roomSelectBtn" type="button">${T('select')}</button>
          <button class="btn ghost" id="roomSoundBtn" type="button">${T('soundTitle')}</button>
          <button class="chip langChip ${lang === 'en' ? 'on' : ''}" id="langEnBtn" type="button">EN</button>
          <button class="chip langChip ${lang === 'fr' ? 'on' : ''}" id="langFrBtn" type="button">FR</button>
        </div>
      </div>
      <div class="homeCast homeCastE">
        <div class="castCard"><canvas class="castCv" data-kind="eraser" width="220" height="270"></canvas><div class="castName">${T('charEraser')}</div><span class="pill ${readySlots.has(1) ? 'ok' : 'wait'}">${peerSlots.has(1) ? (readySlots.has(1) ? T('readyTag') + ' ✓' : T('choosing')) : T('waitingPlayer')}</span></div>
      </div>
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
  setOverlay(`
    <div class="panel countPanel">
      <div class="kicker">${T('level')} ${currentLevel + 1}</div>
      <h2>${LEVELS[currentLevel].name}</h2>
      <p class="lvlSub">${LEVELS[currentLevel].tag || ''}</p>
      <div id="countdownNum">${n}</div>
    </div>`, 'countdown');
}

// §86: the last level is not a boss. The manuscript has nothing left to hold it together, so the page
// tears into strips and the writing falls off it.
function drawPageCollapse(c, o, u) {
  if (u <= 0) return;
  const { ox, oy, t, W, H } = o;
  const strips = 9;
  c.save();
  c.beginPath(); c.rect(ox, oy, W * t, H * t); c.clip();
  for (let i = 0; i < strips; i++) {
    const d = clamp((u - i * 0.055) / 0.8, 0, 1);
    if (d <= 0) continue;
    const x = ox + (i * W * t) / strips;
    const w = (W * t) / strips;
    const fall = d * d * H * t * 0.9;
    const tilt = Math.sin(i * 2.1) * 0.18 * d;
    c.save();
    c.translate(x + w / 2, oy + H * t * 0.5 + fall);
    c.rotate(tilt);
    c.globalAlpha = 1 - d * 0.85;
    c.fillStyle = '#FBF3DF';
    c.fillRect(-w / 2, -(H * t) / 2, w - 1.5, H * t);
    // The writing on the strip falls with it, so it never looks like a blank card.
    c.strokeStyle = 'rgba(42,42,48,.35)';
    c.lineWidth = 1.2;
    for (let r = 0; r < 6; r++) {
      const y = -(H * t) / 2 + (H * t) * (0.14 + r * 0.13);
      c.beginPath(); c.moveTo(-w * 0.36, y); c.lineTo(w * 0.36, y + 2); c.stroke();
    }
    // A torn edge: two fibres per side.
    c.strokeStyle = 'rgba(200,154,107,.8)';
    c.beginPath();
    c.moveTo(-w / 2, -(H * t) / 2); c.lineTo(-w / 2 + 3, -(H * t) / 2 + 8);
    c.moveTo(w / 2 - 2, -(H * t) / 2); c.lineTo(w / 2 - 5, -(H * t) / 2 + 6);
    c.stroke();
    c.restore();
  }
  // The board underneath is the desk, once the page has gone.
  c.globalAlpha = clamp(u * 1.4, 0, 0.85);
  c.fillStyle = '#3B2A20';
  c.fillRect(ox, oy, W * t, H * t);
  c.restore();
}

// §88: the closing cover. The last page is turned and the manuscript is shut: a cover that reads
// PENCIL & ERASER, with the two of them standing on it.
function showCover() {
  levelSelect = false;
  clearScreen = true;
  currentLevel = LEVELS.length - 1;
  audio.setTrack('menu');
  ensureMusic();
  audio.sfx('victory');
  setOverlay(`
    <div class="panel coverPanel">
      <div class="coverFold"></div>
      <div class="coverInner">
        <div class="coverKicker">A LIVING MANUSCRIPT</div>
        <h1 class="coverTitle">PENCIL <span class="amp">&amp;</span> ERASER</h1>
        <div class="coverRule"></div>
        <p class="coverSub">Every page corrected. Every mark accounted for.</p>
        <div class="coverCast">
          <canvas class="castCv" data-kind="pencil" width="150" height="200"></canvas>
          <canvas class="castCv" data-kind="eraser" width="150" height="200"></canvas>
        </div>
        <div class="pillRow">
          <button class="btn mint" id="coverAgainBtn" type="button">${T('again') || 'Play again'} ${ICON.play}</button>
          <button class="btn ghost" id="coverSelectBtn" type="button">${T('select')}</button>
        </div>
      </div>
    </div>`, 'cover');
  document.querySelectorAll('.coverPanel .castCv').forEach((cv) => drawCharacterPreview(cv, cv.dataset.kind, SKIN[cv.dataset.kind]));
  const ab = $('coverAgainBtn'); if (ab) ab.onclick = () => startLevel(0);
  const sb = $('coverSelectBtn'); if (sb) sb.onclick = () => showLevelSelect();
  broadcast({ type: 'vibrate' });
}

function showClear() {
  hideTips();
  const L = LEVELS[currentLevel];
  const t = gameState.time;
  const st = starsFor(L, t);
  const rec = progress.recordClear(L.id, { time: t, stars: st });
  const hasNext = currentLevel < LEVELS.length - 1;
  setOverlay(`
    <div class="panel clearPanel">
      <div class="kicker">${T('stars')}</div>
      <h1>${T('clear')}</h1>
      <p class="lvlSub">${L.name}</p>
      <div class="starsBig stars anim">${[0, 1, 2].map((i) => `<span class="mark ${i < st ? 'on' : ''}" style="animation-delay:${0.15 + i * 0.18}s"></span>`).join('')}</div>
      <div class="resultRow">
        <div class="resultBox"><span>${T('time')}</span><b>${t.toFixed(1)}s</b></div>
        <div class="resultBox"><span>${T('best')}</span><b>${rec.after.bestTime.toFixed(1)}s</b></div>
      </div>
      <div class="pillRow">
        ${hasNext ? `<button class="btn mint" id="tvNextBtn" type="button">${T('next')} ${ICON.play}</button>`
          : `<button class="btn mint" id="tvNextBtn" type="button">${T('theEnd') || 'Close the book'} ${ICON.play}</button>`}
        <button class="btn yellow" id="tvRetryBtn2" type="button">${ICON.retry} ${T('retry')}</button>
        <button class="btn ghost" id="tvSelectBtn" type="button">${T('select')}</button>
      </div>
    </div>`, 'clear');
  const nb = $('tvNextBtn'); if (nb) nb.onclick = () => nextLevel();
  const rb2 = $('tvRetryBtn2'); if (rb2) rb2.onclick = () => retryLevel();
  const sb = $('tvSelectBtn'); if (sb) sb.onclick = () => showLevelSelect();
  clearScreen = true;
  broadcast({ type: 'vibrate' });
  broadcast({ type: 'hud', won: true, level: currentLevel + 1, name: L.name, meterP: gameState.meters.pencil, meterE: gameState.meters.eraser, paused: false, lang });
}

/* Miniature picture of a level for the level-select cards. */
function drawThumb(cv, L) {
  const c = cv.getContext('2d');
  const W = cv.width, H = cv.height, tw = W / L.width, th = H / L.height;
  c.fillStyle = '#FFFBF0'; c.fillRect(0, 0, W, H);
  for (let y = 0; y < L.height; y++) {
    for (let x = 0; x < L.width; x++) {
      const code = L.tiles[y][x], px = x * tw, py = y * th;
      if (code === '#' || code === 'p') { c.fillStyle = '#3A9196'; c.fillRect(px + 0.5, py + 0.5, tw - 1, th - 1); }
      else if (code === '=' || code === 'o') { c.fillStyle = '#FFC24B'; c.fillRect(px + 0.5, py + th * 0.55, tw - 1, th * 0.45); }
      else if (code === 'g') { c.fillStyle = '#B9A58A'; c.fillRect(px + tw * 0.3, py + 0.5, tw * 0.4, th - 1); }
      else if (code === 'f') { c.fillStyle = '#E9C98F'; c.fillRect(px + 0.5, py + 0.5, tw - 1, th - 1); }
      else if (code === '^') { c.fillStyle = '#FF8F7A'; c.beginPath(); c.moveTo(px + tw * 0.15, py + th); c.lineTo(px + tw * 0.5, py + th * 0.35); c.lineTo(px + tw * 0.85, py + th); c.fill(); }
      else if (code === 'i') { c.fillStyle = '#F3E6C6'; c.fillRect(px + 0.5, py + 0.5, tw - 1, th - 1); }
      else if (code === 'b') { c.fillStyle = '#D9644C'; c.fillRect(px + 0.5, py + th * 0.5, tw - 1, th * 0.5); }
      else if (code === 'u') { c.fillStyle = '#C9A36B'; c.fillRect(px + 0.5, py + th * 0.05, tw - 1, th * 0.2); }
      else if (code === 'n' || code === 'm') { c.fillStyle = code === 'n' ? '#9B7BFF' : '#5EE2D0'; c.beginPath(); c.ellipse(px + tw * 0.5, py + th * 0.5, tw * 0.3, th * 0.35, 0, 0, TAU); c.fill(); }
      else if (code === 't') { c.fillStyle = '#5C4B7A'; c.fillRect(px + tw * 0.3, py + th * 0.12, tw * 0.4, th * 0.76); }
    }
  }
  const dot = (x, y, col) => { c.fillStyle = col; c.beginPath(); c.arc((x + 0.5) * tw, (y + 0.5) * th, Math.min(tw, th) * 0.3, 0, TAU); c.fill(); };
  dot(L.pencilDoor[0], L.pencilDoor[1] - 1, '#E8921F');
  dot(L.eraserDoor[0], L.eraserDoor[1] - 1, '#E0588A');
  dot(L.pencilStart[0], L.pencilStart[1], '#FFE7A8');
  dot(L.eraserStart[0], L.eraserStart[1], '#FFD9E6');
}

function showLevelSelect() {
  hideTips();
  audio.setTrack('menu');
  ensureMusic();
  levelSelect = true;
  clearScreen = false;
  setOverlay(`
    <div class="panel selectPanel">
      <div class="langRow">
        <button class="chip ${lang === 'en' ? 'on' : ''}" id="langEnBtn" type="button">EN</button>
        <button class="chip ${lang === 'fr' ? 'on' : ''}" id="langFrBtn" type="button">FR</button>
      </div>
      <h2>${T('select')}</h2>
      <div id="levelGrid"></div>
      <div class="pillRow"><button class="btn ghost" id="closeSelect" type="button">${T('close')}</button></div>
    </div>`, 'select');
  const grid = $('levelGrid');
  // The select is grouped by draft, not by number: each chapter is a state of the page, so the
  // heading is the chapter's number and name (docs/THEME.md §7).
  LEVELS.forEach((L, i) => {
    const w = worldOfLevel(L.id, WORLDS);
    const key = w ? w.id : 0;
    let group = grid.querySelector(`[data-world="${key}"]`);
    if (!group) {
      group = document.createElement('section');
      group.className = 'chapterGroup';
      group.dataset.world = String(key);
      group.innerHTML = `<h3 class="chapterHead"><span class="chapterNum">${w ? w.chapter : '—'}</span><span class="chapterName">${w ? w.name.toUpperCase() : ''}</span></h3><div class="chapterGrid"></div>`;
      grid.appendChild(group);
    }
    const rec = progress.get(L.id);
    const cleared = rec.cleared;
    const open = progress.isUnlocked(L.id);
    const st = rec.stars;
    const bt = rec.bestTime;
    const card = document.createElement('button');
    card.type = 'button';
    card.disabled = !open;
    card.className = 'lvlCard' + (i === currentLevel ? ' current' : '') + (cleared ? ' cleared' : '') + (open ? '' : ' locked');
    card.style.setProperty('--i', i);
    const lockBadge = open ? '' : `<span class="lockBadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg></span>`;
    card.innerHTML = `<canvas width="240" height="140"></canvas>${lockBadge}
      <div class="lvlNum">${T('level')} ${i + 1}</div>
      <div class="lvlName">${open ? L.name : T('locked')}</div>
      <div class="lvlTag">${open && L.tag ? L.tag : ''}</div>
      <div class="lvlStars">${[0, 1, 2].map((i) => `<span class="mark ${i < st ? 'on' : ''}"></span>`).join('')}</div>
      <div class="lvlTime">${bt ? T('best') + ' ' + bt.toFixed(1) + 's' : ''}</div>`;
    drawThumb(card.querySelector('canvas'), L);
    card.onclick = () => { if (!open) return; levelSelect = false; audio.sfx('tap'); startLevel(i); };
    group.querySelector('.chapterGrid').appendChild(card);
  });
  const cb = $('closeSelect'); if (cb) cb.onclick = () => { levelSelect = false; hideOverlay(); };
  bindLangButtons();
}
// Volume panel (TV). Changes apply live and are saved per device. `back` is 'room' or 'pause'.
function showSound(back) {
  const v = audio.getVolumes();
  // Every bus gets its own level, a live percentage and a test phrase: if the music is silent while
  // the effects are not, this panel says in one press whether the music chain or the score is at fault.
  const row = (id, label, val) => `
    <div class="volRow">
      <span>${T(label)}</span>
      <input id="${id}" type="range" min="0" max="100" step="5" value="${Math.round(val * 100)}">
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
      <p class="hint">${T('soundTestHint')}</p>
      <p class="hint">${T('sfxHint')}</p>
      <div class="pillRow sfxRow">${['draw', 'rub', 'paper', 'tear', 'plate', 'gate', 'sharpen', 'clear']
        .map((n) => `<button class="btn ghost sfxTest" data-sfx="${n}" type="button">${T('sfx_' + n)}</button>`).join('')}</div>
      <div class="pillRow"><button class="btn mint" id="soundBackBtn" type="button">${T('back')}</button></div>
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
  // Each effect can be auditioned on its own, so "I do not like the sounds" can be answered with
  // "here is the one you do not like" instead of turning the bus down.
  document.querySelectorAll('.sfxTest').forEach((b) => {
    b.onclick = () => { audio.unlock(); audio.sfx(b.dataset.sfx); };
  });
  const bb = $('soundBackBtn');
  if (bb) bb.onclick = () => { if (back === 'pause') showPaused(); else showRoomCode(); };
}
function showPaused() {
  // A dropped phone pauses the level and offers a way back: the room code, and which character is missing.
  const missing = [0, 1].filter((sl) => !peerSlots.has(sl)).map((sl) => T(sl === 0 ? 'charPencil' : 'charEraser'));
  const drop = pausedByDrop && missing.length ? `
      <div class="dropBox">
        <div class="kicker">${T('dropTitle')}</div>
        <p class="sub">${T('dropBody')}</p>
        <div class="codeTiles">${roomCode.split('').map((ch, i) => `<span class="codeTile" style="--i:${i}">${ch}</span>`).join('')}</div>
        <p class="sub">${T('dropWaiting')} ${missing.join(' & ')}</p>
      </div>` : '';
  setOverlay(`
    <div class="panel">
      <div class="langRow">
        <button class="chip ${lang === 'en' ? 'on' : ''}" id="langEnBtn" type="button">EN</button>
        <button class="chip ${lang === 'fr' ? 'on' : ''}" id="langFrBtn" type="button">FR</button>
      </div>
      <h2>${T('paused')}</h2>
      <p class="sub">${T('pauseHint')}</p>${drop}
      <div class="pillRow">
        <button class="btn mint" id="retryPausedBtn" type="button">${ICON.retry} ${T('retry')}</button>
        <button class="btn ghost" id="selectPausedBtn" type="button">${T('select')}</button>
        <button class="btn ghost" id="soundPausedBtn" type="button">${T('soundTitle')}</button>
      </div>
    </div>`, 'pause');
  const rb = $('retryPausedBtn'); if (rb) rb.onclick = () => retryLevel();
  const sbp = $('selectPausedBtn'); if (sbp) sbp.onclick = () => showLevelSelect();
  const spb = $('soundPausedBtn'); if (spb) spb.onclick = () => showSound('pause');
  bindLangButtons();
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
      onPhoneWelcome(msg);
    }
    return;
  }
  if (mode === 'phone') { onPhoneSideMessage(msg, code); return; }
  // ----- TV side -----
  if (msg.type === 'peer_join') { peerSlots.add(msg.slot); peerCount = peerSlots.size; onPeerJoin(); }
  if (msg.type === 'peer_drop') {
    peerSlots.delete(msg.slot); readySlots.delete(msg.slot); peerCount = peerSlots.size;
    if (gameState && !clearScreen && !levelSelect) {
      pausedByDrop = true;
      if (overlayKind !== 'clear' && overlayKind !== 'select' && overlayKind !== 'sound') showPaused();
    } else if (overlayKind === 'room') showRoomCode();
  }
  const pm = extractPhoneMessage(msg);
  if (pm) handlePhoneMsg(pm.msg, pm.slot);
  syncHooks();
}
function onPeerJoin() {
  if (peerCount >= 2) { pausedByDrop = false; if (overlayKind === 'pause' && !pausedByUser) hideOverlay(); }
  else if (pausedByDrop && overlayKind === 'pause') showPaused();
  if (!started) showRoomCode();
  broadcastLooks();
  maybeStartGame();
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
  drawPadPreview(performance.now());
}
function onPhoneSideMessage(msg, code) {
  switch (msg.type) {
    case 'hud': applyPhoneHud(msg); break;
        // The server passes the TV's broadcast payload straight through, so `looks` arrives unwrapped.
    case 'looks': teamLooks = { pencil: msg.pencil, eraser: msg.eraser }; drawPadPreview(performance.now()); break;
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
  if (msg.type === 'ready') { readySlots.add(s); if (!started) showRoomCode(); maybeStartGame(); return; }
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
  clearScreen = false;
  levelSelect = false;
  pausedByUser = false;
  pausedByDrop = false;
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
      won: gameState.won, paused, lang,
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

function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const r = canvas.getBoundingClientRect();
  canvas.width = Math.max(2, Math.floor(r.width * dpr));
  canvas.height = Math.max(2, Math.floor(r.height * dpr));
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
      openGates: new Set(), meters: { pencil: 5, eraser: 4 }, dead: false,
    };
  }
  return previewCache;
}

const SOLID = new Set(['#', 'p', 'f', 'i', 'o', '=', 'g']);
const isSolid = (ch) => SOLID.has(ch);

/* ---------- desk props: stationery around the sheet (decoration only) ---------- */
function paintDeskProp(c, p) {
  const s = p.side;
  c.save();
  c.translate(p.x, p.y); c.rotate(p.rot);
  c.shadowColor = 'rgba(30,22,18,.28)'; c.shadowBlur = s * 0.1; c.shadowOffsetY = s * 0.05;
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (p.kind === 'caret') {
    c.strokeStyle = '#C4362F'; c.lineWidth = s * 0.08;
    c.beginPath(); c.moveTo(-0.28 * s, 0.12 * s); c.lineTo(0, -0.32 * s); c.lineTo(0.28 * s, 0.12 * s); c.stroke();
  } else if (p.kind === 'stet') {
    c.strokeStyle = '#2A2A30'; c.lineWidth = s * 0.055;
    c.beginPath(); c.moveTo(-0.32 * s, 0.08 * s); c.quadraticCurveTo(0, -0.22 * s, 0.32 * s, 0.08 * s); c.stroke();
    c.beginPath(); c.moveTo(-0.18 * s, 0.2 * s); c.lineTo(-0.08 * s, -0.02 * s);
    c.moveTo(0.04 * s, 0.2 * s); c.lineTo(0.14 * s, -0.02 * s); c.stroke();
  } else if (p.kind === 'folio') {
    c.fillStyle = '#F6E6C4'; c.beginPath(); c.roundRect(-0.36 * s, -0.42 * s, 0.72 * s, 0.84 * s, 0.04 * s); c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(42,42,48,.4)'; c.lineWidth = s * 0.035; c.stroke();
    c.strokeStyle = 'rgba(42,42,48,.28)'; c.lineWidth = s * 0.03;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-0.22 * s, (-0.22 + i * 0.14) * s); c.lineTo((0.2 - i * 0.04) * s, (-0.22 + i * 0.14) * s); c.stroke(); }
  } else if (p.kind === 'seal') {
    c.fillStyle = 'rgba(196,54,47,.82)';
    c.beginPath(); c.arc(0, 0, 0.28 * s, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(42,42,48,.45)'; c.lineWidth = s * 0.04; c.stroke();
    c.strokeStyle = '#FFF8E6'; c.lineWidth = s * 0.035;
    c.beginPath(); c.arc(0, 0, 0.16 * s, 0, TAU); c.stroke();
  } else if (p.kind === 'fold') {
    c.fillStyle = '#E9D2A6';
    c.beginPath(); c.moveTo(-0.3 * s, -0.28 * s); c.lineTo(0.34 * s, -0.1 * s); c.lineTo(0.18 * s, 0.32 * s); c.lineTo(-0.34 * s, 0.16 * s); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(42,42,48,.35)'; c.lineWidth = s * 0.04; c.stroke();
    c.beginPath(); c.moveTo(-0.3 * s, -0.28 * s); c.lineTo(0.06 * s, 0.04 * s); c.stroke();
  } else { // query — a proofreader's question mark in the margin
    c.strokeStyle = '#C4362F'; c.lineWidth = s * 0.07;
    c.beginPath(); c.arc(0, -0.12 * s, 0.16 * s, 0.9, TAU - 0.4); c.stroke();
    c.beginPath(); c.moveTo(0.14 * s, 0.02 * s); c.lineTo(0, 0.16 * s); c.stroke();
    c.fillStyle = '#C4362F'; c.beginPath(); c.arc(0, 0.28 * s, 0.04 * s, 0, TAU); c.fill();
  }
  c.restore();
}

/* ---------- cached board: desk, paper sheet, blocks, doors, spikes ---------- */
function rebuildBoard() {
  const L = LEVELS[currentLevel];
  const V = currentView();
  const G = V.grid;
  const W = bgCanvas.width, H = bgCanvas.height, c = bgCtx;
  const { x: ox, y: oy, t } = origin();
  c.clearRect(0, 0, W, H);

  // Blotter, not a varnished table: muted so the page stays the brightest thing on screen.
  const look = chapterLook(chapterOf(L.id));
  let g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#4A3C34'); g.addColorStop(0.5, '#3E322C'); g.addColorStop(1, '#322822');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.lineWidth = Math.max(1, H / 520);
  for (let i = 0; i < 70; i++) {
    const y = rnd() * H, x0 = rnd() * W, len = (80 + rnd() * 260) * (W / 1280);
    c.strokeStyle = rnd() < 0.5 ? 'rgba(20,14,10,.18)' : 'rgba(90,70,50,.08)';
    c.beginPath(); c.moveTo(x0, y);
    c.bezierCurveTo(x0 + len * 0.3, y + rnd() * 5 - 2.5, x0 + len * 0.6, y + rnd() * 5 - 2.5, x0 + len, y + rnd() * 3 - 1.5);
    c.stroke();
  }
  // A darker leather pad under the sheet, so the page reads as the focal plane.
  {
    const padX = ox - t * 0.55, padY = oy - t * 0.4, padW = L.width * t + t * 1.1, padH = L.height * t + t * 0.9;
    c.fillStyle = 'rgba(24,18,16,.45)';
    c.beginPath(); c.roundRect(padX, padY, padW, padH, t * 0.18); c.fill();
  }

  // Paper sheet with a soft drop shadow.
  const sx = ox - t * 0.16, sy = oy - t * 0.16, sw = L.width * t + t * 0.32, sh = L.height * t + t * 0.32, R = t * 0.24;
  c.save();
  c.shadowColor = 'rgba(40,19,5,.5)'; c.shadowBlur = t * 0.34; c.shadowOffsetX = t * 0.08; c.shadowOffsetY = t * 0.18;
  c.fillStyle = '#FFF8E8'; c.beginPath(); c.roundRect(sx, sy, sw, sh, R); c.fill();
  c.restore();
  g = c.createLinearGradient(sx, sy, sx + sw, sy + sh);
  g.addColorStop(0, look.paper); g.addColorStop(0.55, '#FFF6E3'); g.addColorStop(1, look.shade);
  c.fillStyle = g; c.beginPath(); c.roundRect(sx, sy, sw, sh, R); c.fill();
  // Ruled manuscript paper: faint writing rules, a red margin, and a folded corner. The page is the
  // world (docs/THEME.md), so it carries the same marks the level is about.
  c.save();
  c.beginPath(); c.roundRect(sx, sy, sw, sh, R); c.clip();
  c.strokeStyle = 'rgba(90,120,160,.20)';
  c.lineWidth = Math.max(1, t * 0.012);
  for (let y = oy + t * 0.9; y < oy + L.height * t; y += t * 0.5) {
    c.beginPath(); c.moveTo(ox, y); c.lineTo(ox + L.width * t, y); c.stroke();
  }
  c.strokeStyle = 'rgba(196,54,47,.30)';
  c.lineWidth = Math.max(1.5, t * 0.02);
  c.beginPath(); c.moveTo(ox + t * 0.42, oy); c.lineTo(ox + t * 0.42, oy + L.height * t); c.stroke();
  // The state of the draft. Chapter I is a clean pass; by VI almost everything is struck out.
  paintPageState(c, ox, oy, L, t, chapterOf(L.id));
  c.restore();
  // Folded corner: a page that has been handled.
  {
    const fx = ox + L.width * t, fy = oy, fr = t * 0.34;
    c.save();
    c.fillStyle = 'rgba(217,196,154,.85)';
    c.beginPath(); c.moveTo(fx - fr, fy); c.lineTo(fx, fy + fr); c.lineTo(fx, fy); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,252,242,.9)';
    c.beginPath(); c.moveTo(fx - fr, fy); c.lineTo(fx, fy + fr); c.lineTo(fx - fr * 0.15, fy + fr * 0.15); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(42,42,48,.28)'; c.lineWidth = Math.max(1, t * 0.012);
    c.beginPath(); c.moveTo(fx - fr, fy); c.lineTo(fx, fy + fr); c.stroke();
    c.restore();
  }

  // Desk props around the sheet: decoration only, kept outside the grid (decor.js).
  for (const p of deskProps(L.id, L, t, ox, oy, W, H)) paintDeskProp(c, p);

  // Static blocks, paper cards, spikes.
  for (let y = 0; y < L.height; y++) {
    for (let x = 0; x < L.width; x++) {
      const code = G[y][x];
      const px = ox + x * t, py = oy + y * t;
      if (code === '#' || code === 'p') paintWall(c, G, x, y, px, py, t);
      else if (code === 'i') paintInkTile(c, G, x, y, px, py, t);
      else if (code === 'u') paintLedge1(c, px, py, t);
      // Hazards, pads and doors are drawn every frame instead: they breathe, react and settle.
    }
  }

  // Gentle vignette over everything.
  const vig = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(40,18,6,0)'); vig.addColorStop(1, 'rgba(40,18,6,.35)');
  c.fillStyle = vig; c.fillRect(0, 0, W, H);
  // Warm lamp light from the top-left.
  const lamp = c.createRadialGradient(W * 0.1, H * 0.02, t * 0.5, W * 0.1, H * 0.02, W * 0.7);
  lamp.addColorStop(0, 'rgba(255,240,200,.35)'); lamp.addColorStop(1, 'rgba(255,220,160,0)');
  c.fillStyle = lamp; c.fillRect(0, 0, W, H);
  boardDirty = false;
}
// The four materials of the manuscript (docs/THEME.md). Every symbol below draws from this palette,
// so nothing on the page can drift into toy colours.
const MAT = {
  paper: '#FFFCF2', paperShade: '#F2E2C4', paperDeep: '#D9C49A',
  ink: '#2A2A30', inkSoft: '#5A5A66', inkPale: '#9A9AA6',
  red: '#C4362F', redDeep: '#8E1F1B', redPale: 'rgba(196,54,47,.35)',
  dust: '#F3D3DC', dustDeep: '#E9B9C7',
  steel: '#8D97A3',
};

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
// One-way ledge: a thin wooden plank that you can stand on or rise through.
// One-way ledge: a wooden ruler laid flat. You can stand on it or rise through it from below.
function paintLedge1(c, px, py, t) {
  // A fold in the page: lit on the near side, shadowed under the crease. You can stand on it or rise
  // through it from below, which is what a fold in paper actually does.
  const r = Math.max(2, t * 0.04);
  c.save();
  c.fillStyle = MAT.paper;
  c.beginPath(); c.roundRect(px + t * 0.02, py + t * 0.02, t * 0.96, t * 0.2, r); c.fill();
  c.fillStyle = 'rgba(217,196,154,.55)';
  c.beginPath(); c.roundRect(px + t * 0.02, py + t * 0.16, t * 0.96, t * 0.07, [0, 0, r, r]); c.fill();
  c.strokeStyle = 'rgba(42,42,48,.4)'; c.lineWidth = Math.max(1, t * 0.012);
  c.beginPath(); c.moveTo(px + t * 0.04, py + t * 0.2); c.lineTo(px + t * 0.96, py + t * 0.2); c.stroke();
  c.restore();
}

// Portal: a manuscript cross-reference. A fold in the page, a red editorial arrow, the twin's number.
// Not a glowing circle. 'n' and 'm' are a pair of marks that send you to each other.
function drawPortal(c, px, py, t, code, now) {
  const cx = px + t * 0.5, cy = py + t * 0.5;
  const spin = (now || 0) * 0.0012 * (code === 'n' ? 1 : -1);
  const breath = 1 + Math.sin((now || 0) * 0.0024 + (code === 'n' ? 0 : 1.4)) * 0.04;
  c.save();
  c.translate(cx, cy);
  c.scale(breath, breath);
  // Paper fold: a crease that opens slightly.
  c.fillStyle = 'rgba(217,196,154,.55)';
  c.beginPath();
  c.moveTo(-t * 0.38, -t * 0.08);
  c.quadraticCurveTo(0, -t * 0.42, t * 0.38, -t * 0.08);
  c.quadraticCurveTo(t * 0.1, t * 0.36, -t * 0.38, -t * 0.08);
  c.fill();
  c.strokeStyle = 'rgba(42,42,48,.55)';
  c.lineWidth = Math.max(1.4, t * 0.028);
  c.beginPath();
  c.moveTo(-t * 0.36, 0);
  c.quadraticCurveTo(0, -t * 0.34, t * 0.36, 0);
  c.stroke();
  // Ink spiral gathering at the fold.
  c.strokeStyle = 'rgba(42,42,48,.7)';
  c.lineWidth = Math.max(1.2, t * 0.022);
  c.beginPath();
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    const a = spin + u * 4.2;
    const r = t * 0.06 + u * t * 0.22;
    const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.72;
    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.stroke();
  // Red editorial arrow pointing into the fold.
  c.strokeStyle = '#C4362F';
  c.lineWidth = Math.max(2, t * 0.04);
  c.beginPath();
  c.moveTo(-t * 0.28, t * 0.28);
  c.quadraticCurveTo(-t * 0.05, t * 0.18, t * 0.02, t * 0.04);
  c.moveTo(-t * 0.02, t * 0.12); c.lineTo(t * 0.02, t * 0.04); c.lineTo(t * 0.1, t * 0.12);
  c.stroke();
  // Twin number, handwritten.
  c.fillStyle = 'rgba(42,42,48,.7)';
  c.font = `${Math.round(t * 0.22)}px "Courier Prime", monospace`;
  c.textAlign = 'center';
  c.fillText(code === 'n' ? '↔1' : '↔2', 0, t * 0.42);
  c.restore();
}
// Timed gate: barred while shut, a faint dashed frame while open.
// Timed gate: a binder clip while shut (its wire handles hold the sheet), a dashed frame while open.
function drawTimedGate(c, px, py, t, shut) {
  if (shut) {
    c.save();
    c.fillStyle = '#3A3F4B'; c.beginPath(); c.roundRect(px + t * 0.12, py + t * 0.3, t * 0.76, t * 0.6, t * 0.1); c.fill();
    c.strokeStyle = '#A9B2BD'; c.lineWidth = Math.max(2, t * 0.05); c.lineCap = 'round';
    c.beginPath(); c.moveTo(px + t * 0.28, py + t * 0.32); c.lineTo(px + t * 0.28, py + t * 0.08); c.lineTo(px + t * 0.72, py + t * 0.08); c.lineTo(px + t * 0.72, py + t * 0.32); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(px + t * 0.2, py + t * 0.4, t * 0.6, t * 0.07);
    c.restore();
  } else {
    c.setLineDash([t * 0.1, t * 0.08]); c.strokeStyle = 'rgba(92,75,122,.7)'; c.lineWidth = 2;
    c.strokeRect(px + t * 0.1, py + t * 0.14, t * 0.8, t * 0.72); c.setLineDash([]);
  }
}
// The page's dark masses are ink: a hand-filled block with a rough double outline. Paper ('p') is the
// opposite material - an ivory card with a torn edge and a red delete tick - which is why only the
// Eraser can take it away. See docs/THEME.md for the material rules.
// Which draft a level belongs to (I…VI). The page keeps the state of the chapter it is in.
const CHAPTERS = ['I', 'II', 'III', 'IV', 'V', 'VI'];
function chapterOf(levelId) {
  const w = worldOfLevel(levelId, WORLDS);
  const i = w ? CHAPTERS.indexOf(w.chapter) : 0;
  return i < 0 ? 1 : i + 1;
}

// Marks left on the sheet before the level starts: margin notes, struck passages, pasted slips, and
// finally a page that is nearly blank. Deterministic per level, so a board always looks the same.
function paintPageState(c, ox, oy, L, t, ch) {
  let seed = ((L.id * 48271) % 2147483647) || 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pw = L.width * t, ph = L.height * t;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';

  if (ch === 1) {
    // First pass: light graphite construction marks, unfinished diagrams, almost no red.
    c.strokeStyle = 'rgba(42,42,48,.16)';
    c.lineWidth = Math.max(1, t * 0.014);
    for (let i = 0; i < 4; i++) {
      const nx = ox + t * (0.6 + rnd() * (L.width - 2));
      const ny = oy + t * (0.7 + rnd() * (L.height - 1.6));
      const w2 = t * (0.7 + rnd() * 1.1);
      c.beginPath();
      for (let j = 0; j <= 8; j++) {
        const u = j / 8;
        c.lineTo(nx + w2 * u, ny + Math.sin(u * 7 + i) * t * 0.03);
      }
      c.stroke();
    }
    c.setLineDash([t * 0.06, t * 0.08]);
    c.strokeRect(ox + t * (L.width - 2.4), oy + t * 0.5, t * 1.6, t * 1.1);
    c.setLineDash([]);
  }

  if (ch === 2) {
    // Marginalia: the editor's notes crowding the gutter, and numbers referring to insertions.
    c.strokeStyle = 'rgba(42,42,48,.38)';
    c.lineWidth = Math.max(1.2, t * 0.016);
    const notes = 7;
    for (let i = 0; i < notes; i++) {
      const nx = ox + t * (0.52 + rnd() * 0.22);
      const ny = oy + ph * (0.1 + 0.78 * ((i + 0.5) / notes)) + (rnd() - 0.5) * t * 0.25;
      const w2 = t * (0.55 + rnd() * 0.7);
      for (let k = 0; k < 3; k++) {
        const ly = ny + k * t * 0.12;
        c.beginPath();
        for (let j = 0; j <= 7; j++) {
          const u = j / 7;
          c.lineTo(nx + w2 * u, ly + Math.sin(u * 9 + k * 2.1 + i) * t * 0.022);
        }
        c.stroke();
      }
    }
    // Numbered insertions out in the right margin, each with a small arrow back into the text.
    c.fillStyle = 'rgba(42,42,48,.4)';
    c.font = `${Math.round(t * 0.22)}px "Courier Prime", monospace`;
    c.textAlign = 'center';
    c.strokeStyle = 'rgba(42,42,48,.34)';
    c.lineWidth = Math.max(1, t * 0.013);
    for (let i = 0; i < 3; i++) {
      const nx = ox + pw - t * (1.05 + rnd() * 0.25);
      const ny = oy + ph * (0.16 + 0.62 * (i / 3)) + rnd() * t * 0.3;
      c.fillText(String(1 + Math.floor(rnd() * 12)), nx, ny);
      c.beginPath();
      c.moveTo(nx - t * 0.1, ny - t * 0.06);
      c.quadraticCurveTo(nx - t * 0.3, ny - t * 0.12, nx - t * 0.5, ny - t * 0.24);
      c.stroke();
    }
  }

  if (ch >= 3) {
    // Struck passages: long correction-red slashes over whole lines of the page.
    const lines = ch >= 6 ? 14 : ch >= 5 ? 9 : ch >= 4 ? 6 : 4;
    for (let i = 0; i < lines; i++) {
      const ly = oy + t * (0.55 + rnd() * (L.height - 1.1));
      const x1 = ox + t * (0.15 + rnd() * 0.5), x2 = Math.min(ox + pw - t * 0.1, x1 + t * (1.2 + rnd() * 3.4));
      c.strokeStyle = `rgba(196,54,47,${(0.18 + rnd() * 0.28).toFixed(3)})`;
      c.lineWidth = Math.max(1.4, t * (0.02 + rnd() * 0.02));
      c.beginPath();
      c.moveTo(x1, ly);
      c.quadraticCurveTo((x1 + x2) / 2, ly + t * 0.03, x2, ly + t * 0.005);
      c.stroke();
    }
  }

  if (ch >= 4) {
    // The editor's hand: a ring around a phrase, a stet mark in the margin.
    for (let i = 0; i < 3; i++) {
      const cx = ox + t * (0.8 + rnd() * (L.width - 2));
      const cy = oy + t * (0.9 + rnd() * (L.height - 2));
      c.strokeStyle = 'rgba(142,31,27,.3)';
      c.lineWidth = Math.max(1.4, t * 0.022);
      c.beginPath(); c.ellipse(cx, cy, t * (0.35 + rnd() * 0.5), t * (0.16 + rnd() * 0.16), rnd() * 0.4 - 0.2, 0, TAU); c.stroke();
    }
  }

  if (ch >= 5) {
    // Rewrite: slips pasted over the old text, seams and torn lower edges showing.
    for (let i = 0; i < (ch >= 6 ? 2 : 3); i++) {
      const sx2 = ox + t * (0.3 + rnd() * (L.width - 3));
      const sy2 = oy + t * (0.8 + rnd() * (L.height - 2.6));
      const sw = t * (0.9 + rnd() * 1.3), sh = t * (0.7 + rnd() * 0.9);
      c.save();
      c.translate(sx2, sy2);
      c.rotate((rnd() - 0.5) * 0.06);
      c.shadowColor = 'rgba(58,42,63,.22)'; c.shadowBlur = t * 0.1; c.shadowOffsetY = t * 0.06;
      c.fillStyle = 'rgba(255,248,230,.92)';
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(sw, 0);
      c.lineTo(sw, sh * 0.82);
      for (let k = 0; k <= 6; k++) c.lineTo(sw - (sw / 6) * k, sh * (k % 2 ? 0.82 : 1));
      c.lineTo(0, sh);
      c.closePath(); c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = 'rgba(42,42,48,.18)'; c.lineWidth = Math.max(1, t * 0.012); c.stroke();
      c.restore();
    }
  }

  if (ch >= 6) {
    // Final proof: the page is going blank.
    c.fillStyle = 'rgba(255,252,242,.5)';
    c.fillRect(ox, oy, pw, ph);
  }
  c.restore();
}
function paintWall(c, G, x, y, px, py, t) {
  const H = G.length, W = G[0].length;
  const leftAir = x > 0 && !isSolid(G[y][x - 1]);
  const rightAir = x < W - 1 && !isSolid(G[y][x + 1]);
  const topAir = y > 0 && !isSolid(G[y - 1][x]);
  const botAir = y < H - 1 && !isSolid(G[y + 1][x]);
  const r = Math.max(4, t * 0.1);
  const tl = leftAir && topAir ? r : 0, tr = rightAir && topAir ? r : 0;
  const br = rightAir && botAir ? r : 0, bl = leftAir && botAir ? r : 0;
  const shape = () => { c.beginPath(); c.roundRect(px, py, t, t, [tl, tr, br, bl]); };
  const isPaper = G[y][x] === 'p';

  c.save();
  c.shadowColor = isPaper ? 'rgba(58,42,63,.24)' : 'rgba(20,20,26,.26)';
  c.shadowBlur = t * 0.08; c.shadowOffsetX = t * 0.02; c.shadowOffsetY = t * 0.04;
  c.fillStyle = isPaper ? '#F3E3C2' : '#1F1F26';
  shape(); c.fill();
  c.restore();

  const g = c.createLinearGradient(0, isPaper ? py : py - y * t, 0, isPaper ? py + t : py - y * t + H * t);
  if (isPaper) {
    g.addColorStop(0, '#FFFDF4'); g.addColorStop(1, '#F2E2C4');
  } else {
    g.addColorStop(0, '#3A3A45'); g.addColorStop(0.5, '#2A2A33'); g.addColorStop(1, '#1D1D24');
  }
  c.fillStyle = g; shape(); c.fill();

  c.save(); shape(); c.clip();
  if (isPaper) {
    // Ruled lines and a torn edge, so the card looks like it was removed from a notebook.
    c.strokeStyle = 'rgba(90,120,160,.22)'; c.lineWidth = Math.max(1, t * 0.014);
    for (let k = 1; k <= 2; k++) {
      const ly = py + t * (0.22 + k * 0.26);
      c.beginPath(); c.moveTo(px + t * 0.1, ly); c.lineTo(px + t * 0.9, ly); c.stroke();
    }
    if (rightAir || leftAir) {
      const ex = rightAir ? px + t : px;
      const dir = rightAir ? -1 : 1;
      c.fillStyle = 'rgba(217,196,154,.85)';
      c.beginPath();
      c.moveTo(ex, py);
      for (let k = 0; k <= 6; k++) c.lineTo(ex + dir * t * (0.03 + (k % 2) * 0.11), py + t * (k / 6));
      c.lineTo(ex, py + t); c.closePath(); c.fill();
    }
    // The red delete tick: this card is marked to come off the page.
    c.strokeStyle = 'rgba(196,54,47,.75)'; c.lineWidth = Math.max(1.5, t * 0.03); c.lineCap = 'round';
    c.beginPath(); c.moveTo(px + t * 0.68, py + t * 0.1); c.lineTo(px + t * 0.86, py + t * 0.3); c.stroke();
  } else {
    // Ink never fills evenly: a lighter wash near the top and a few darker pools.
    if (topAir) {
      // The top of a blot catches the light as paper fibre, not as a gloss.
      c.fillStyle = 'rgba(150,150,168,.10)'; c.fillRect(px, py, t, t * 0.12);
    }
    let seed = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 6; k++) {
      c.fillStyle = rnd() > 0.4 ? 'rgba(8,8,12,.20)' : 'rgba(140,140,158,.05)';
      const sx2 = px + rnd() * t, sy2 = py + rnd() * t, rr = t * (0.02 + rnd() * 0.05);
      c.beginPath(); c.ellipse(sx2, sy2, rr, rr * 0.6, rnd() * 3, 0, TAU); c.fill();
    }
  }
  c.restore();

  // Outline only where the mass meets air: a wall is one drawn shape, never a grid of tiles. The
  // line wobbles by a pixel or two and is drawn twice, a hair out of register, like a nib pass.
  if (!isPaper) {
    const sd = ((x * 733 + y * 97) % 12) * 0.5;
    if (topAir) inkEdge(c, px - 1, py, px + t + 1, py, t, sd, false);
    if (botAir) inkEdge(c, px - 1, py + t, px + t + 1, py + t, t, sd + 1, false);
    if (leftAir) inkEdge(c, px, py - 1, px, py + t + 1, t, sd + 2, false);
    if (rightAir) inkEdge(c, px + t, py - 1, px + t, py + t + 1, t, sd + 3, false);
  } else {
    c.strokeStyle = 'rgba(42,42,48,.45)'; c.lineWidth = Math.max(1, t * 0.016);
    c.beginPath(); c.roundRect(px + 0.5, py + 0.5, t - 1, t - 1, [tl, tr, br, bl]); c.stroke();
  }
}

function drawDoor(c, cx, top, t, cs) {
  const base = top + t;
  const ow = t * 0.84;
  const x0 = cx - ow / 2;
  const y0 = base - t * 0.96;
  const wob = t * 0.012;
  c.save();

  // The page dips under the mark, so the door always reads as something printed on the sheet.
  c.fillStyle = cs.shadow;
  c.beginPath(); c.ellipse(cx, base + t * 0.02, ow * 0.52, t * 0.05, 0, 0, TAU); c.fill();

  if (cs.kind === 'insert') {
    // A doorway drawn in graphite, twice, a hair out of register: the hand that drew it was quick.
    c.fillStyle = 'rgba(255,252,242,.94)';
    c.beginPath(); c.roundRect(x0, y0, ow, base - y0 - t * 0.02, [t * 0.05, t * 0.05, 0, 0]); c.fill();
    for (const [dx, dy, alpha, w] of [[0, 0, 0.9, 0.036], [wob * 1.4, -wob, 0.35, 0.018]]) {
      c.strokeStyle = `rgba(42,42,48,${alpha})`;
      c.lineWidth = t * w;
      c.beginPath();
      c.moveTo(x0 + dx, base - t * 0.02 + dy);
      c.lineTo(x0 + dx, y0 + t * 0.1 + dy);
      c.quadraticCurveTo(cx + dx, y0 - t * 0.06 + dy, x0 + ow + dx, y0 + t * 0.1 + dy);
      c.lineTo(x0 + ow + dx, base - t * 0.02 + dy);
      c.stroke();
    }
    // Insertion caret above the lintel, the mark that means "put something here".
    c.strokeStyle = cs.mark;
    c.lineWidth = t * 0.05; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(cx - t * 0.15, y0 - t * 0.12);
    c.lineTo(cx, y0 - t * 0.28);
    c.lineTo(cx + t * 0.15, y0 - t * 0.12);
    c.stroke();
    // A hand-drawn arrow inside, pointing in.
    c.strokeStyle = 'rgba(42,42,48,.65)';
    c.lineWidth = t * 0.03;
    c.beginPath();
    c.moveTo(cx, y0 + t * 0.3);
    c.lineTo(cx, base - t * 0.22);
    c.moveTo(cx - t * 0.08, base - t * 0.34);
    c.lineTo(cx, base - t * 0.2);
    c.lineTo(cx + t * 0.08, base - t * 0.34);
    c.stroke();
  } else {
    // A hole rubbed through the page: torn fibres around the edge, dust falling from it.
    // Rubbed paper first: a pale bloom where the eraser lifted the surface.
    const bloom = c.createRadialGradient(cx, y0 + t * 0.5, t * 0.1, cx, y0 + t * 0.5, ow * 0.95);
    bloom.addColorStop(0, 'rgba(252,246,228,.95)');
    bloom.addColorStop(0.7, 'rgba(243,211,220,.55)');
    bloom.addColorStop(1, 'rgba(243,211,220,0)');
    c.fillStyle = bloom;
    c.beginPath(); c.ellipse(cx, y0 + t * 0.5, ow * 0.72, (base - y0) * 0.62, 0, 0, TAU); c.fill();
    const g = c.createRadialGradient(cx, y0 + t * 0.5, t * 0.05, cx, y0 + t * 0.5, ow * 0.66);
    g.addColorStop(0, 'rgba(24,20,26,.96)');
    g.addColorStop(0.6, 'rgba(40,34,42,.9)');
    g.addColorStop(0.9, 'rgba(70,60,68,.55)');
    g.addColorStop(1, 'rgba(70,60,68,0)');
    c.fillStyle = g;
    c.beginPath();
    const pts = 14;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * TAU;
      const r = 0.58 + 0.09 * Math.sin(a * 3 + 1.2) + 0.05 * Math.cos(a * 5);
      const px = cx + Math.cos(a) * ow * r * 0.62;
      const py = y0 + t * 0.5 + Math.sin(a) * (base - y0) * r * 0.5;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath(); c.fill();
    // Red deletion stroke across the top, the mark that means "remove".
    c.strokeStyle = cs.mark;
    c.lineWidth = t * 0.05; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0 - t * 0.04, y0 - t * 0.1); c.lineTo(x0 + ow + t * 0.04, y0 - t * 0.14); c.stroke();
    // Eraser crumbs at the foot of the hole.
    c.fillStyle = 'rgba(243,211,220,.85)';
    for (let i = 0; i < 5; i++) {
      const px = cx + (i - 2) * ow * 0.19, py = base - t * 0.06 - (i % 2) * t * 0.05;
      c.beginPath(); c.ellipse(px, py, t * 0.05, t * 0.03, 0.4, 0, TAU); c.fill();
    }
  }
  c.restore();
}

// Where ink or graphite meets air, the mark has to end in a wet edge, not a cut. One helper for
// both tile types: a wobbly line, a soaked halo, and a drip or two where the ink ran.
function inkEdge(c, x1, y1, x2, y2, t, seed, wet) {
  const wob = t * 0.019;
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(96,96,108,.16)';
  c.lineWidth = Math.max(1.6, t * (wet ? 0.055 : 0.04));
  const path = (off) => {
    c.beginPath();
    for (let k = 0; k <= 6; k++) {
      const u = k / 6;
      const px2 = x1 + (x2 - x1) * u, py2 = y1 + (y2 - y1) * u;
      // Two waves that do not line up: a nib wandering, not a decorative scallop.
      const n = (Math.sin(u * 8.3 + seed) * 0.62 + Math.sin(u * 15.7 + seed * 1.7) * 0.38) * wob + off;
      if (y1 === y2) { if (k === 0) c.moveTo(px2, py2 + n); else c.lineTo(px2, py2 + n); }
      else { if (k === 0) c.moveTo(px2 + n, py2); else c.lineTo(px2 + n, py2); }
    }
  };
  path(0); c.stroke();
  c.strokeStyle = wet ? 'rgba(16,16,22,.92)' : 'rgba(20,20,26,.72)';
  c.lineWidth = Math.max(1.2, t * (wet ? 0.026 : 0.02));
  path(0); c.stroke();
  c.restore();
}

// A dried blot of ink, seen from above. Walls of one mass must read as one mass: no per-tile
// outline, no per-tile gradient restart — only the edges that touch air are drawn.
function paintInkTile(c, G, x, y, px, py, t) {
  const mass = (xx, yy) => {
    const row = G[yy];
    if (!row) return false;
    const v = row[xx];
    return v === '#' || v === 'i';
  };
  const airL = !mass(x - 1, y), airR = !mass(x + 1, y);
  const airT = !mass(x, y - 1), airB = !mass(x, y + 1);
  const oy = py - y * t, bh = G.length * t;
  c.save();
  if (airL || airR || airT || airB) {
    c.shadowColor = 'rgba(18,18,26,.26)';
    c.shadowBlur = t * 0.08; c.shadowOffsetX = t * 0.02; c.shadowOffsetY = t * 0.04;
  }
  const g = c.createLinearGradient(0, oy, 0, oy + bh);
  g.addColorStop(0, '#33333D');
  g.addColorStop(0.45, '#282830');
  g.addColorStop(1, '#1C1C23');
  c.fillStyle = g;
  c.fillRect(px - 0.6, py - 0.6, t + 1.2, t + 1.2);
  c.restore();

  // Grain: ink dries unevenly, so the fill carries fine speckle rather than a glossy highlight.
  let seed = (((x * 2654435761) ^ (y * 40503)) >>> 0) % 2147483647;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.save();
  c.beginPath(); c.rect(px, py, t, t); c.clip();
  for (let k = 0; k < 9; k++) {
    c.fillStyle = rnd() > 0.45 ? 'rgba(10,10,14,.22)' : 'rgba(140,140,158,.06)';
    const sx2 = px + rnd() * t, sy2 = py + rnd() * t, rr = t * (0.015 + rnd() * 0.05);
    c.beginPath(); c.ellipse(sx2, sy2, rr, rr * 0.7, rnd() * 3, 0, TAU); c.fill();
  }
  c.restore();

  const wet = y > G.length * 0.4;
  const sd = rnd() * 3;
  if (airT) inkEdge(c, px - 1, py, px + t + 1, py, t, sd, wet);
  if (airB) inkEdge(c, px - 1, py + t, px + t + 1, py + t, t, sd + 1, wet);
  if (airL) inkEdge(c, px, py - 1, px, py + t + 1, t, sd + 2, wet);
  if (airR) inkEdge(c, px + t, py - 1, px + t, py + t + 1, t, sd + 3, wet);

  // Drips: where the blot ran down the page, two half-lobes hang off the lower edge.
  if (airB) {
    for (let k = 0; k < 2; k++) {
      const dx = px + t * (0.28 + 0.42 * rnd());
      const rr = t * (0.035 + rnd() * 0.03);
      c.beginPath();
      c.ellipse(dx, py + t, rr, rr * 1.5, 0, 0, Math.PI);
      c.fillStyle = 'rgba(30,30,38,.92)';
      c.fill();
    }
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

function drawLedge(c, px, py, t) {
  c.save();
  c.fillStyle = 'rgba(242,228,190,.94)';
  c.beginPath(); c.moveTo(px, py + t * 0.1); c.lineTo(px + t, py + t * 0.06); c.lineTo(px + t - 1, py + t * 0.34); c.lineTo(px + 1, py + t * 0.38); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(122,88,44,.35)'; c.lineWidth = 1; c.stroke();
  c.restore();
}
// Pressure plate: an ink stamp pad in a metal tin. Standing on it squashes the pad.
// Gold ink for the Pencil's plates, blue ink for the Eraser's.
function drawPlate(c, px, py, t, owner, v) {
  // An ink stamp the proof is initialled with. Held down, it sinks into the page and the ink square
  // prints darker; the owner's initial sits in the pad.
  const cx = px + t / 2;
  const sink = v * t * 0.06;
  const w = t * 0.7, h = t * 0.22;
  const x0 = cx - w / 2, y0 = py + t * 0.5 + sink;
  c.save();
  // Wooden handle.
  c.fillStyle = 'rgba(217,196,154,.95)';
  c.beginPath(); c.roundRect(cx - w * 0.22, y0 - t * 0.2 + sink * 0.4, w * 0.44, t * 0.16, t * 0.04); c.fill();
  c.strokeStyle = 'rgba(42,42,48,.55)'; c.lineWidth = Math.max(1, t * 0.014); c.stroke();
  // Pad.
  c.fillStyle = MAT.inkSoft;
  c.beginPath(); c.roundRect(x0, y0, w, h, t * 0.03); c.fill();
  c.fillStyle = v > 0.5 ? MAT.redDeep : MAT.red;
  c.beginPath(); c.roundRect(x0 + t * 0.05, y0 + t * 0.03, w - t * 0.1, h - t * 0.06, t * 0.02); c.fill();
  // Initial.
  c.fillStyle = v > 0.5 ? MAT.paper : 'rgba(255,252,242,.85)';
  c.font = `700 ${Math.round(t * 0.14)}px ui-monospace, monospace`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(owner === 'pencil' ? 'P' : 'E', cx, y0 + h * 0.52);
  c.restore();
}
// Gate: a paper clip standing up. It lifts out of the way when its plate is pressed.
function drawGate(c, px, py, t, v) {
  const cx = px + t / 2, w = t * 0.3;
  const top = py + t * 0.06 - v * t * 0.9, base = py + t - v * t * 0.9;
  c.save();
  c.globalAlpha = 1 - v * 0.7;
  c.shadowColor = 'rgba(46,22,8,.3)'; c.shadowBlur = t * 0.08; c.shadowOffsetY = t * 0.04;
  c.fillStyle = 'rgba(154,163,174,.35)'; c.beginPath(); c.roundRect(cx - w, top, 2 * w, base - top, w); c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = '#8D97A3'; c.lineWidth = Math.max(2, t * 0.07); c.lineCap = 'round';
  c.beginPath(); c.roundRect(cx - w, top, 2 * w, base - top, w); c.stroke();
  c.beginPath(); c.roundRect(cx - w + t * 0.14, top + t * 0.14, 2 * w - t * 0.28, base - top - t * 0.14, w * 0.6); c.stroke();
  c.restore();
}
// Falling tile: a sticky note with a curled corner. It shakes just before it drops.
function drawFallTile(c, px, py, t, amp, now) {
  const sh = amp > 0 ? Math.sin(now * 0.09) * amp * t * 0.05 : 0;
  c.save();
  c.translate(sh, 0);
  c.fillStyle = '#FFE97A'; c.shadowColor = 'rgba(46,22,8,.25)'; c.shadowBlur = t * 0.06; c.shadowOffsetY = t * 0.03;
  c.beginPath(); c.moveTo(px + 2, py + 2); c.lineTo(px + t - 2, py + 2); c.lineTo(px + t - 2, py + t * 0.78); c.lineTo(px + t * 0.78, py + t - 2); c.lineTo(px + 2, py + t - 2); c.closePath(); c.fill();
  c.shadowColor = 'transparent';
  c.fillStyle = '#F2D24F'; c.beginPath(); c.moveTo(px + t - 2, py + t * 0.78); c.lineTo(px + t * 0.78, py + t - 2); c.lineTo(px + t * 0.78, py + t * 0.78); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(58,42,63,.3)'; c.lineWidth = Math.max(1, t * 0.02);
  for (let k = 1; k <= 3; k++) { c.beginPath(); c.moveTo(px + t * 0.16, py + t * (0.26 + k * 0.16)); c.lineTo(px + t * 0.84, py + t * (0.26 + k * 0.16)); c.stroke(); }
  if (amp > 0.35) {
    c.strokeStyle = '#7A5A30'; c.lineWidth = Math.max(1.5, t * 0.022);
    c.beginPath(); c.moveTo(px + t * 0.25, py + t * 0.2); c.lineTo(px + t * 0.45, py + t * 0.5); c.lineTo(px + t * 0.35, py + t * 0.8); c.stroke();
  }
  c.restore();
}
function drawShadowBand(c, px, py, t) {
  const sh = c.createLinearGradient(px, py, px, py + t * 0.22);
  sh.addColorStop(0, 'rgba(40,20,6,0.22)'); sh.addColorStop(1, 'rgba(40,20,6,0)');
  c.fillStyle = sh; c.fillRect(px, py, t, t * 0.22);
}

// A set-piece is a drawing that lives on the page behind the tiles: level 13 is a clock face that
// has fallen onto the paper, with its own slow hands. Decoration only; the tiles still decide play.
function drawSetpiece(now, ox, oy, t, W, H) {
  const L = LEVELS[currentLevel];
  if (!L || !L.setpiece) return;
  const c = ctx;
  if (L.setpiece === 'fold') {
    // A letter folded down the middle: two soft paper flaps and a crease that catches the light.
    const creaseX = ox + W * t * 0.5;
    c.save();
    c.globalAlpha = 0.12;
    c.fillStyle = '#C9A36B';
    c.beginPath();
    c.moveTo(ox, oy); c.lineTo(creaseX, oy); c.lineTo(creaseX + W * t * 0.06, oy + H * t); c.lineTo(ox, oy + H * t); c.closePath(); c.fill();
    c.globalAlpha = 0.1;
    c.fillStyle = '#FFF8E6';
    c.beginPath();
    c.moveTo(creaseX, oy); c.lineTo(ox + W * t, oy); c.lineTo(ox + W * t, oy + H * t); c.lineTo(creaseX + W * t * 0.06, oy + H * t); c.closePath(); c.fill();
    c.globalAlpha = 0.45;
    c.strokeStyle = '#8A6A3C'; c.lineWidth = Math.max(1.5, t * 0.02);
    c.beginPath(); c.moveTo(creaseX, oy + t * 0.3); c.lineTo(creaseX + W * t * 0.06, oy + H * t - t * 0.3); c.stroke();
    c.globalAlpha = 0.2; c.lineWidth = Math.max(1, t * 0.008);
    for (let k = 1; k < 5; k++) {
      const y = oy + H * t * (k / 5);
      c.beginPath(); c.moveTo(creaseX - W * t * 0.08, y); c.lineTo(creaseX + W * t * 0.02, y + t * 0.12); c.stroke();
    }
    c.restore();
    return;
  }
  if (L.setpiece === 'cuckoo') {
    // A cuckoo clock on the page: a little chalet, a round dial, a bird on its perch and a
    // pendulum that keeps time with the level's timed clip.
    const cx = ox + W * t * 0.5, cy = oy + H * t * 0.36;
    const s = Math.min(W, H) * t * 0.09;
    c.save();
    c.globalAlpha = 0.18;
    c.fillStyle = '#8A6A3C';
    c.beginPath();
    c.moveTo(cx - s * 2.4, cy); c.lineTo(cx, cy - s * 2.7); c.lineTo(cx + s * 2.4, cy); c.closePath(); c.fill();
    c.fillRect(cx - s * 1.8, cy, s * 3.6, s * 2.5);
    c.globalAlpha = 0.42;
    c.strokeStyle = '#5B4430'; c.lineWidth = Math.max(1.5, s * 0.08);
    c.beginPath(); c.arc(cx, cy + s * 0.4, s * 0.9, 0, TAU); c.stroke();
    c.beginPath(); c.moveTo(cx, cy + s * 2.5); c.lineTo(cx + Math.sin(now / 900) * s * 0.1, cy + s * 4.3); c.stroke();
    c.beginPath(); c.arc(cx + Math.sin(now / 900) * s * 0.1, cy + s * 4.5, s * 0.3, 0, TAU); c.stroke();
    // The bird pops out on the half hour.
    const pop = clamp((Math.sin(now / 2400) - 0.4) * 3, 0, 1);
    c.globalAlpha = 0.3 + pop * 0.2;
    c.fillStyle = '#C4362F';
    c.beginPath(); c.ellipse(cx + s * 1.9 + pop * s * 1.1, cy - s * 0.3, s * 0.55, s * 0.36, -0.2, 0, TAU); c.fill();
    c.fillStyle = '#E3A83B'; c.beginPath(); c.moveTo(cx + s * 2.4 + pop * s * 1.1, cy - s * 0.3); c.lineTo(cx + s * 2.9 + pop * s * 1.1, cy - s * 0.42); c.lineTo(cx + s * 2.4 + pop * s * 1.1, cy - s * 0.16); c.closePath(); c.fill();
    c.globalAlpha = 0.25;
    c.fillStyle = '#FFF8E6';
    c.fillRect(cx - s * 0.55, cy + s * 0.9, s * 1.1, s * 0.55);
    c.restore();
    return;
  }
  if (L.setpiece !== 'clock') return;
  const cx = ox + W * t * 0.5, cy = oy + H * t * 0.48;
  const R = Math.min(W, H) * t * 0.38;
  c.save();
  c.lineCap = 'round';
  // The dial is a ghost of a clock: printed in sepia, not a second layer of wall.
  c.globalAlpha = 0.2;
  c.fillStyle = '#D9C49A';
  c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
  c.globalAlpha = 0.5;
  c.strokeStyle = '#6A555A'; c.lineWidth = Math.max(2, R * 0.012);
  c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.stroke();
  c.globalAlpha = 0.3; c.lineWidth = Math.max(1, R * 0.006);
  c.beginPath(); c.arc(cx, cy, R * 0.93, 0, TAU); c.stroke();
  // Hours: twelve heavy ticks, with the quarters a little longer.
  c.globalAlpha = 0.45;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU - Math.PI / 2;
    const long = i % 3 === 0;
    const r0 = R * (long ? 0.8 : 0.86), r1 = R * 0.93;
    c.lineWidth = Math.max(1.5, R * (long ? 0.017 : 0.009));
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    c.stroke();
  }
  // Roman numerals, set in the paper's own face.
  c.globalAlpha = 0.34;
  c.fillStyle = '#3C2E32';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  c.font = `${Math.round(R * 0.12)}px "Courier Prime", monospace`;
  numerals.forEach((n, i) => {
    const a = (i / 12) * TAU - Math.PI / 2;
    c.fillText(n, cx + Math.cos(a) * R * 0.68, cy + Math.sin(a) * R * 0.68);
  });
  // Hands: one slow, one brisk, both with a soft shadow like marks on the page.
  const sec = now / 1000;
  const hands = [
    { a: sec * 0.05 - Math.PI / 2, len: R * 0.45, w: R * 0.035, col: 'rgba(29,22,25,.55)' },
    { a: sec * 0.35 - Math.PI / 2, len: R * 0.66, w: R * 0.022, col: 'rgba(196,54,47,.6)' },
  ];
  for (const h of hands) {
    c.globalAlpha = 0.8;
    c.strokeStyle = h.col; c.lineWidth = h.w;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(h.a) * h.len, cy + Math.sin(h.a) * h.len); c.stroke();
  }
  c.globalAlpha = 0.7;
  c.fillStyle = '#C4362F';
  c.beginPath(); c.arc(cx, cy, R * 0.04, 0, TAU); c.fill();
  c.restore();
}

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
        // Hazards are moving red corrections (§43), never static spikes.
        drawSpikesAnimated(ctx, px, py, t, now, (x * 7 + y * 13) % 5);
      } else if (code === 'b') {
        // A bounce pad compresses and releases (§42).
        drawBounceAnimated(ctx, px, py, t, key);
      } else if (code === '=' || code === 'o') {
        drawLedge(ctx, px, py, t);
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
      // Ink that is part of the page (level tiles): a wet pool sitting in the blot, with no white
      // sheen — sheen is for ink the pencil has just laid down.
      pass(pts, t * 0.5, 'rgba(14,14,20,.45)', 0, t * 0.05);
      pass(pts, t * 0.4, 'rgba(26,26,34,.9)', 0, 0);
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
function applySkin(slot, msg) {
  const kind = slot === 0 ? 'pencil' : slot === 1 ? 'eraser' : null;
  if (!kind || !msg || msg.role !== kind) return;
  const look = cleanLook(kind, msg.look);
  if (!look || JSON.stringify(look) === JSON.stringify(SKIN[kind])) return;
  SKIN[kind] = look;
  drawAllAvatars(); // the HUD portraits show the new look
  if (overlayKind === 'room') drawRoomCast();
  broadcastLooks();
}
// Both looks go to every phone, so each phone can draw its partner in the look the TV shows.
function broadcastLooks() { broadcast({ type: 'looks', pencil: { ...SKIN.pencil }, eraser: { ...SKIN.eraser } }); }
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
// Units of the character drawing per tile of the board. The pencil stands about 1.5 tiles tall.
const CHAR_SCALE = 140;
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
  ctx.rotate(dying * TAU * 1.25); // a dying character spins out
  ctx.scale(a.face * k * pop * (1 - a.squash * 0.12), k * pop * (1 + a.squash * 0.16));
  drawCharacter(ctx, kind, SKIN[kind], a, { time: now / 1000 });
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
function drawSpikesAnimated(c, px, py, t, now, key) {
  const ph = (hazardT * 1.0 + (key * 0.37 % 1) * 2.6) % 2.6;
  const live = ph < 1.5;                    // strike → hold → pull back
  const strike = live ? Math.min(1, ph / 0.18) : Math.max(0, 1 - (ph - 1.5) / 0.4);
  const hand = Math.min(1, ph / 0.5);       // the pen travels across and back
  c.save();
  // The instruction line it is correcting: a faint graphite underline, slightly bent.
  c.strokeStyle = 'rgba(42,42,48,.4)'; c.lineWidth = Math.max(1, t * 0.02);
  c.beginPath();
  c.moveTo(px + t * 0.08, py + t * 0.94);
  c.quadraticCurveTo(px + t * 0.5, py + t * 0.9 + Math.sin(now * 0.002 + key) * t * 0.02, px + t * 0.92, py + t * 0.94);
  c.stroke();
  c.strokeStyle = '#C4362F'; c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const bx = px + t * (0.22 + i * 0.24);
    const h = t * 0.5 * (0.6 + 0.4 * Math.sin(hand * Math.PI));
    const lean = t * 0.1 * Math.sin(now * 0.003 + i + key);
    c.globalAlpha = 0.55 + 0.45 * strike;
    c.lineWidth = Math.max(2, t * 0.07 * strike + t * 0.02);
    c.beginPath();
    c.moveTo(bx - t * 0.12, py + t * 0.92);
    c.quadraticCurveTo(bx + lean * 0.4, py + t * 0.92 - h * 0.6, bx + lean, py + t * 0.92 - h);
    c.stroke();
  }
  // The nib that is doing the striking, visible only while it presses.
  if (live) {
    const nx = px + t * (0.15 + 0.7 * hand);
    c.globalAlpha = 0.5;
    c.fillStyle = '#8E1F1B';
    c.beginPath(); c.ellipse(nx, py + t * 0.14, t * 0.05, t * 0.09, -0.4, 0, TAU); c.fill();
  }
  c.restore();
}

// A bounce pad compresses, then releases with recoil (§42).
function drawBounceAnimated(c, px, py, t, key) {
  const sq = padSquash.get(key) || 0;
  const y0 = py + t * 0.72;
  c.save();
  c.translate(px + t * 0.5, y0);
  c.scale(1 + sq * 0.22, 1 - sq * 0.45);
  c.translate(-(px + t * 0.5), -y0);
  c.fillStyle = MAT.inkSoft;
  for (const x of [0.12, 0.88]) { c.beginPath(); c.arc(px + t * x, y0, t * 0.06, 0, TAU); c.fill(); }
  c.lineCap = 'round';
  // The band bows more the harder it is pressed.
  c.strokeStyle = MAT.red; c.lineWidth = Math.max(3, t * 0.12);
  c.beginPath();
  c.moveTo(px + t * 0.12, y0);
  c.quadraticCurveTo(px + t * 0.5, py + t * (0.25 + sq * 0.35), px + t * 0.88, y0);
  c.stroke();
  c.strokeStyle = MAT.dust; c.lineWidth = Math.max(1.5, t * 0.035);
  c.beginPath();
  c.moveTo(px + t * 0.2, y0 - t * 0.02);
  c.quadraticCurveTo(px + t * 0.5, py + t * (0.3 + sq * 0.3), px + t * 0.8, y0 - t * 0.02);
  c.stroke();
  c.restore();
}

// Doors are drawn here so they can breathe, react to the player standing in them, and open on a win.
function drawDoors(V, now, ox, oy, t) {
  if (!gameState) return;
  const L = LEVELS[currentLevel];
  const won = !!(gameState && gameState.won);
  const open = won ? clamp((now - (cine.winAt || now)) / 900, 0, 1) : 0;
  const pair = [[L.pencilDoor, DOOR.pencil, 'pencil'], [L.eraserDoor, DOOR.eraser, 'eraser']];
  for (const [cell, style, kind] of pair) {
    if (!cell) continue;
    const G = gameState.grid;
    if (G[cell[1] - 1][cell[0]] === 'p') continue;
    const cx = ox + (cell[0] + 0.5) * t;
    const top = oy + (cell[1] - 1) * t;
    const p = V.players && V.players[kind];
    const near = p ? clamp(1 - Math.abs(p.x - (cell[0] + 0.5)) / 2.2, 0, 1) : 0;
    doorReact[kind] += (near - doorReact[kind]) * 0.08;
    const breath = 1 + Math.sin(now * 0.0016 + (kind === 'pencil' ? 0 : 1.7)) * 0.012 + doorReact[kind] * 0.02;
    const lift = open * t * 0.9;
    ctx.save();
    ctx.translate(cx, top + t);
    ctx.scale(breath, breath * (1 - open * 0.35));
    ctx.translate(-cx, -(top + t));
    drawDoor(ctx, cx, top - lift, t, style);
    ctx.restore();
    if (open > 0) {
      // The page opens behind the door: warm paper light, and the door's own mark lifting off.
      ctx.save();
      ctx.globalAlpha = open * 0.55;
      const g = ctx.createLinearGradient(cx, top - lift, cx, top + t - lift);
      g.addColorStop(0, 'rgba(255,246,220,0)');
      g.addColorStop(1, 'rgba(255,246,220,.9)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - t * 0.36, top - lift + t * 0.1, t * 0.72, t * 0.82);
      ctx.restore();
    }
  }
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
function drawPageTurn(c, w, h, u) {
  if (u <= 0) return;
  const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const edge = w * (1 - e);
  c.save();
  const g = c.createLinearGradient(edge, 0, Math.max(0, edge + w * 0.35), 0);
  g.addColorStop(0, 'rgba(30,26,24,.35)');
  g.addColorStop(1, 'rgba(30,26,24,0)');
  c.fillStyle = g;
  c.fillRect(Math.max(0, edge), 0, w * 0.35, h);
  // The sheet itself: a curved right edge with a darker back.
  c.fillStyle = '#FBF3DF';
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(edge, 0);
  c.quadraticCurveTo(edge - w * 0.12, h * 0.5, edge, h);
  c.lineTo(0, h);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(42,42,48,.28)';
  c.lineWidth = Math.max(1, w * 0.0016);
  c.beginPath();
  c.moveTo(edge, 0);
  c.quadraticCurveTo(edge - w * 0.12, h * 0.5, edge, h);
  c.stroke();
  // Faint ruled lines on the back of the sheet, so it reads as paper, not a panel.
  c.strokeStyle = 'rgba(42,42,48,.10)';
  for (let i = 1; i < 8; i++) {
    const y = (h * i) / 8;
    c.beginPath(); c.moveTo(w * 0.06, y); c.lineTo(edge - w * 0.02, y + w * 0.004); c.stroke();
  }
  c.restore();
}

// §27–31: one short intro scene per chapter, built from the chapter's own marks.
function drawChapterIntro(c, w, h, u, chapter, name) {
  if (u <= 0) return;
  const fade = u < 0.18 ? u / 0.18 : u > 0.82 ? (1 - u) / 0.18 : 1;
  c.save();
  c.globalAlpha = clamp(fade, 0, 1);
  c.fillStyle = 'rgba(246,231,201,.92)';
  c.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2;
  const numerals = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
  c.textAlign = 'center';
  c.fillStyle = '#2A2A30';
  c.font = `${Math.round(h * 0.11)}px "Courier Prime", monospace`;
  c.fillText(numerals[chapter] || 'I', cx, cy - h * 0.02);
  c.font = `${Math.round(h * 0.032)}px "Courier Prime", monospace`;
  c.fillText(name.toUpperCase(), cx, cy + h * 0.07);
  // Each chapter shows its own marks writing themselves on (§27–31).
  const p = clamp((u - 0.15) / 0.6, 0, 1);
  c.lineWidth = Math.max(1.5, h * 0.0035);
  if (chapter === 1) {
    // A first pencil pass: a line drawn left to right.
    c.strokeStyle = 'rgba(42,42,48,.75)';
    c.beginPath(); c.moveTo(cx - w * 0.18, cy + h * 0.16); c.lineTo(cx - w * 0.18 + w * 0.36 * p, cy + h * 0.16); c.stroke();
  } else if (chapter === 2) {
    // Marginalia: three notes crowding in from the edges.
    c.strokeStyle = 'rgba(42,42,48,.6)';
    for (let i = 0; i < 3; i++) {
      const x = cx + w * (0.12 + i * 0.06) * (i % 2 ? -1 : 1);
      const y = cy + h * (0.1 + i * 0.03);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * 0.08 * p, y); c.stroke();
    }
  } else if (chapter === 3) {
    // A struck page: two red slashes over the numeral.
    c.strokeStyle = '#C4362F';
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      c.moveTo(cx - w * 0.1 * p, cy - h * 0.08 + i * h * 0.06);
      c.lineTo(cx + w * 0.1 * p, cy - h * 0.02 + i * h * 0.06);
      c.stroke();
    }
  } else if (chapter === 4) {
    // The red pen arrives: a single confident underline that overshoots.
    c.strokeStyle = '#C4362F';
    c.lineWidth = Math.max(2, h * 0.006);
    c.beginPath();
    c.moveTo(cx - w * 0.2, cy + h * 0.2);
    c.quadraticCurveTo(cx, cy + h * 0.235, cx - w * 0.2 + w * 0.44 * p, cy + h * 0.19);
    c.stroke();
  } else if (chapter === 5) {
    // Rewrite: the numeral is crossed out and the page is pasted over.
    c.fillStyle = 'rgba(255,248,230,.95)';
    c.strokeStyle = 'rgba(42,42,48,.5)';
    const sw = w * 0.16 * p, sh = h * 0.1 * p;
    c.fillRect(cx - sw / 2, cy - sh / 2, sw, sh);
    c.strokeRect(cx - sw / 2, cy - sh / 2, sw, sh);
  } else {
    c.strokeStyle = 'rgba(196,54,47,.8)';
    c.lineWidth = Math.max(2, h * 0.007);
    c.beginPath(); c.arc(cx, cy - h * 0.01, h * 0.07, 0, TAU * p); c.stroke();
  }
  c.restore();
}

// §25: APPROVED lands on the page with the weight of a rubber stamp.
function drawWinStamp(c, w, h, u, t) {
  if (u <= 0) return;
  const e = u < 0.35 ? (u / 0.35) * 1.14 : 1.14 - 0.14 * Math.min(1, (u - 0.35) / 0.25);
  c.save();
  c.globalAlpha = clamp(u * 2.4, 0, 0.92);
  c.translate(w * 0.5, h * 0.42);
  c.rotate(-0.13 + (1 - Math.min(1, u / 0.3)) * 0.22);
  c.scale(e, e);
  const bw = w * 0.3, bh = h * 0.1;
  c.strokeStyle = '#B0302A'; c.lineWidth = Math.max(3, h * 0.007);
  c.strokeRect(-bw / 2, -bh / 2, bw, bh);
  c.strokeRect(-bw / 2 + 6, -bh / 2 + 6, bw - 12, bh - 12);
  c.fillStyle = '#B0302A';
  c.textAlign = 'center';
  c.font = `bold ${Math.round(bh * 0.42)}px "Courier Prime", monospace`;
  c.fillText('APPROVED', 0, bh * 0.14);
  // Ink spatter from the pressure of the stamp.
  c.globalAlpha *= 0.5;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.4;
    const r = bw * (0.52 + (i % 3) * 0.06);
    c.beginPath();
    c.arc(Math.cos(a) * r, Math.sin(a) * bh * 0.9, Math.max(1, h * (0.002 + (i % 4) * 0.0008)), 0, TAU);
    c.fill();
  }
  c.restore();
}

// §24: the page is laid down and drawn in before play starts.
function drawIntroSequence(c, o, u) {
  if (u >= 1) return;
  const { ox, oy, t, W, H } = o;
  const e = 1 - Math.pow(1 - u, 2.2);
  const L = LEVELS[currentLevel];
  c.save();
  // The border is ruled first, then the sheet is already there.
  c.strokeStyle = 'rgba(42,42,48,.55)';
  c.lineWidth = Math.max(1.4, t * 0.022);
  c.setLineDash([t * 0.58, t * 0.34]);
  c.lineDashOffset = -(1 - e) * t * 40;
  c.strokeRect(ox + t * 0.06, oy + t * 0.06, W * t - t * 0.12, H * t - t * 0.12);
  c.setLineDash([]);
  // Red margin rule down the left, drawn top to bottom.
  c.strokeStyle = 'rgba(196,54,47,.5)';
  c.lineWidth = Math.max(1.2, t * 0.02);
  c.beginPath();
  c.moveTo(ox + t * 0.42, oy + t * 0.2);
  c.lineTo(ox + t * 0.42, oy + t * 0.2 + (H * t - t * 0.4) * e);
  c.stroke();
  // Handwritten title appears as a stroke, then settles.
  if (L && u > 0.18 && u < 0.92) {
    const fade = u < 0.38 ? (u - 0.18) / 0.2 : u > 0.72 ? (0.92 - u) / 0.2 : 1;
    c.globalAlpha = Math.max(0, fade) * 0.85;
    c.fillStyle = '#2A2A30';
    c.textAlign = 'center';
    c.font = `${Math.round(t * 0.28)}px "Courier Prime", monospace`;
    const title = (L.name || '').toUpperCase();
    const shown = title.slice(0, Math.max(1, Math.floor(title.length * clamp((u - 0.18) / 0.35, 0, 1))));
    c.fillText(shown, ox + W * t * 0.5, oy + t * 0.55);
    if (L.tag) {
      c.globalAlpha = Math.max(0, fade) * 0.62;
      c.font = `${Math.round(t * 0.12)}px "Courier Prime", monospace`;
      c.fillText(L.tag, ox + W * t * 0.5, oy + t * 0.74);
    }
    c.globalAlpha = 1;
  }
  // A soft vignette while the page settles.
  const g = c.createRadialGradient(ox + W * t / 2, oy + H * t / 2, Math.min(W, H) * t * 0.2, ox + W * t / 2, oy + H * t / 2, Math.max(W, H) * t * 0.75);
  g.addColorStop(0, 'rgba(30,26,24,0)');
  g.addColorStop(1, `rgba(30,26,24,${0.16 * (1 - e)})`);
  c.fillStyle = g;
  c.fillRect(ox, oy, W * t, H * t);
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
  c.font = '11px "Courier Prime", monospace';
  c.textAlign = 'left';
  lines.forEach((l, i) => c.fillText(l, w - 320, 32 + i * 15));
  c.restore();
}

// Screen-space finish for the TV: a warm desk lamp from the upper left and soft shaded edges.
// It ties the sheet, the blotter and the HUD into one lit scene without touching the page art.
function drawScreenGrade(c, w, h) {
  c.save();
  let g = c.createRadialGradient(w * 0.26, h * 0.08, 0, w * 0.26, h * 0.08, w * 0.8);
  g.addColorStop(0, 'rgba(255,224,160,.12)');
  g.addColorStop(0.45, 'rgba(255,224,160,.03)');
  g.addColorStop(1, 'rgba(20,12,8,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  g = c.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.36, w / 2, h * 0.52, Math.max(w, h) * 0.72);
  g.addColorStop(0, 'rgba(18,12,9,0)');
  g.addColorStop(0.65, 'rgba(18,12,9,.08)');
  g.addColorStop(1, 'rgba(18,12,9,.34)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.restore();
}

// Stationery resting on the blotter at the foot of the title page: shavings, crumbs and a paper clip.
// Decoration only, in screen space, kept clear of the room code and the cast.
function drawRoomDoodles(c, w, h) {
  const u = Math.min(w / 1600, h / 900);
  if (u <= 0) return;
  c.save();
  c.translate(w / 2, h);
  c.lineCap = 'round'; c.lineJoin = 'round';

  const shaving = (x, y, s, rot, tone) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    c.shadowColor = 'rgba(24,16,10,.28)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    c.strokeStyle = 'rgba(112,74,38,.55)'; c.lineWidth = 15;
    c.beginPath(); c.moveTo(-26, 4); c.bezierCurveTo(-18, -19, -3, -15, 4, -4); c.bezierCurveTo(10, 6, 21, 4, 25, -9); c.stroke();
    c.shadowColor = 'transparent';
    c.strokeStyle = tone; c.lineWidth = 11;
    c.beginPath(); c.moveTo(-26, 4); c.bezierCurveTo(-18, -19, -3, -15, 4, -4); c.bezierCurveTo(10, 6, 21, 4, 25, -9); c.stroke();
    c.strokeStyle = 'rgba(255,248,226,.75)'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(-24, 1); c.bezierCurveTo(-17, -15, -5, -12, 1, -3); c.bezierCurveTo(9, 8, 20, 4, 22, -7); c.stroke();
    c.strokeStyle = 'rgba(243,186,196,.85)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-19, 9); c.bezierCurveTo(-10, 1, 1, 4, 8, 11); c.stroke();
    c.restore();
  };
  shaving(-565 * u, -88 * u, u, -0.22, '#EACB8E');
  shaving(-505 * u, -66 * u, 0.78 * u, 0.5, '#F1D6A1');

  for (const [x, y, rx, ry, rot] of [[-410, -54, 7, 4, 0.3], [-358, -66, 5, 3.4, -0.5], [-300, -52, 6, 3.6, 0.8], [-610, -40, 4.5, 3, 0.1], [-268, -70, 3.4, 2.4, -0.2]]) {
    c.save(); c.translate(x * u, y * u); c.rotate(rot);
    c.fillStyle = 'rgba(60,38,30,.22)'; c.beginPath(); c.ellipse(1.8 * u, 2 * u, rx * u, ry * u, 0, 0, TAU); c.fill();
    c.fillStyle = '#F0B8C4'; c.beginPath(); c.ellipse(0, 0, rx * u, ry * u, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,245,240,.65)'; c.beginPath(); c.ellipse(-rx * 0.2 * u, -ry * 0.25 * u, rx * 0.42 * u, ry * 0.34 * u, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(112,68,76,.45)'; c.lineWidth = 1.2 * u; c.beginPath(); c.ellipse(0, 0, rx * u, ry * u, 0, 0, TAU); c.stroke();
    c.restore();
  }

  c.save(); c.translate(470 * u, -74 * u); c.rotate(0.32); c.scale(u, u);
  const wire = (lw, col, dx, dy) => {
    c.save(); c.translate(dx, dy);
    c.shadowColor = 'rgba(24,16,10,.28)'; c.shadowBlur = 7; c.shadowOffsetY = 4;
    c.strokeStyle = col; c.lineWidth = lw;
    c.beginPath(); c.moveTo(-13, 22); c.lineTo(-13, -17); c.quadraticCurveTo(-13, -27, -3, -27); c.quadraticCurveTo(7, -27, 7, -17); c.lineTo(7, 27); c.quadraticCurveTo(7, 37, 17, 37); c.quadraticCurveTo(27, 37, 27, 27); c.lineTo(27, -8); c.stroke();
    c.restore();
  };
  wire(9, 'rgba(64,68,72,.7)', 0, 0);
  wire(5, '#B9C1C4', 0, 0);
  wire(2, 'rgba(255,255,250,.8)', -1.2, -1.2);
  c.restore();

  c.fillStyle = 'rgba(42,42,48,.18)';
  for (let i = 0; i < 16; i++) {
    const x = (300 + (i * 173) % 310) * u, y = (-44 - (i * 37) % 34) * u;
    c.beginPath(); c.arc(x, y, (1 + (i % 3) * 0.5) * u, 0, TAU); c.fill();
  }
  c.restore();
}

function drawTv(now) {
  if (boardDirty) rebuildBoard();
  const V = currentView();
  currentGrid = V.grid || null;
  const o = origin();
  const { x: ox, y: oy, t } = o;
  const LV = LEVELS[currentLevel];
  const cam = anim.camera;
  const W = LV.width, H = LV.height;

  // §47: shake only when something earned it — a hard landing, a page tear, a gate, a chapter change.
  const shake = FX.shakeNow();
  const sx = (shake > 0.01 ? Math.sin(now * 0.091) * shake * t * 0.2 : 0) + cam.x * t + (anim.world.shakeX || 0) * t;
  const sy = (shake > 0.01 ? Math.cos(now * 0.073) * shake * t * 0.14 : 0) + cam.y * t + (anim.world.shakeY || 0) * t;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bgCanvas, 0, 0);

  // The manuscript itself: far text, marginalia, the chapter's own marks (§21–23, §83).
  backdrop.drawBack({
    ctx, ox, oy, t, W, H, camera: cam,
    attention: anim.world.attention, players: V.players,
    ripples: anim.world.ripples,
  });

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
  drawSetpiece(now, ox, oy, t, W, H);
  drawDynamicTiles(V, now, ox, oy, t);
  drawDoors(V, now, ox, oy, t);
  drawInk(V, ox, oy, t);
  drawWetStroke(ox, oy, t);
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
  drawGag(ctx, o);
  backdrop.drawRipples({ ctx, ox, oy, t, ripples: anim.world.ripples });
  FX.drawWorld(ctx, ox, oy, t);
  // Loose paper crosses in front of play, but never hides it (§45).
  backdrop.drawFront({ ctx, ox, oy, t, W, H, camera: cam });
  ctx.restore();

  drawScreenGrade(ctx, canvas.width, canvas.height);
  if ((document.body.dataset.screen || 'play') === 'room') drawRoomDoodles(ctx, canvas.width, canvas.height);

  // Cinematic passes, in screen space so they frame the page rather than move with it.
  drawPageTurn(ctx, canvas.width / dpr, canvas.height / dpr, anim.world.pageTurn);
  const at = anim.world.introT;
  if (at < 1) drawIntroSequence(ctx, { ox, oy, t, W, H }, at);
  if (anim.world.chapterIntro > 0) {
    const wd = worldOfLevel(LV.id, WORLDS);
    drawChapterIntro(ctx, canvas.width / dpr, canvas.height / dpr, anim.world.chapterIntro, chapterOf(LV.id), wd ? wd.name : LV.name);
  }
  if (cine.win > 0 && currentLevel === LEVELS.length - 1) {
    // §86/§87: no monster, no boss bar — the manuscript simply gives way, and the stamp lands on it.
    drawPageCollapse(ctx, { ox, oy, t, W, H }, clamp((cine.win - 0.25) / 0.75, 0, 1));
  }
  if (cine.win > 0) drawWinStamp(ctx, canvas.width / dpr, canvas.height / dpr, cine.win, t);
  if (showcase) {
    const beat = SHOWCASE_REEL[showcaseI];
    const w = canvas.width / dpr, h = canvas.height / dpr;
    ctx.save();
    ctx.fillStyle = 'rgba(29,22,25,.72)';
    ctx.fillRect(16, h - 52, 280, 36);
    ctx.fillStyle = '#F5E7C9';
    ctx.font = '16px "Courier Prime", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ANIM  ' + (beat ? beat.name : '').toUpperCase(), 28, h - 28);
    ctx.restore();
  }
  drawAudioDiag(ctx, canvas.width / dpr, canvas.height / dpr);

  // Screen-space paper scraps.
  confCtx.setTransform(1, 0, 0, 1, 0, 0);
  confCtx.clearRect(0, 0, confCanvas.width, confCanvas.height);
  confCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  FX.drawScreen(confCtx, window.innerWidth, window.innerHeight);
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
    setText($('hudLevelName'), ((wd ? wd.chapter + ' · ' : '') + L.name).toUpperCase());
  }
  setText($('hudTime'), elapsed.toFixed(1) + 's');
  setStarHtml($('hudStars'), st);
  const pP = clamp01(V.meters.pencil / 5), pE = clamp01(V.meters.eraser / 4);
  $('meterPFill').style.width = (pP * 100).toFixed(1) + '%';
  $('meterEFill').style.width = (pE * 100).toFixed(1) + '%';
  setText($('hudPctP'), Math.round(pP * 100) + '%');
  setText($('hudPctE'), Math.round(pE * 100) + '%');
  $('hudPlayerP').classList.toggle('low', pP > 0 && pP < 0.2);
  $('hudPlayerE').classList.toggle('low', pE > 0 && pE < 0.2);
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
function drawAvatar(c, kind, cx, cy, r, look) {
  const clean = cleanLook(kind, look);
  c.save();
  c.beginPath();
  c.arc(cx, cy, r, 0, TAU);
  c.fillStyle = kind === 'pencil' ? '#FBE6B4' : '#F7C9D1';
  c.fill();
  c.lineWidth = Math.max(2, r * 0.12);
  c.strokeStyle = '#1D1619';
  c.stroke();
  c.save();
  c.beginPath();
  c.arc(cx, cy, r - c.lineWidth * 0.5, 0, TAU);
  c.clip();
  const s = (r * 1.85) / (kind === 'pencil' ? 214 : 152);
  const headY = kind === 'pencil' ? -170 : -108;
  c.translate(cx, cy - headY * s);
  c.scale(s, s);
  drawCharacter(c, kind, clean, { expression: 'idle', look: 0 }, { time: 1.1 });
  c.restore();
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
  const inCinematic = anim.world.introT < 0.9 || anim.world.chapterIntro > 0;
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
  if (gameState.won && !clearScreen) { clearScreen = true; clearPending = true; if (!cine.winAt) cine.winAt = now; }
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
      case 'death': announce(EV.PLAYER_DEATH, { kind: 'pencil', x: P.x, y: P.y }); break;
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
    openGates: new Set(), meters: { pencil: 5, eraser: 4 }, dead: false,
  };
  const tools = { pencil: beat.tool === 'pencil', eraser: beat.tool === 'eraser' };
  if (beat.hurt) { anim.char.pencil.hurtT = 0.4; anim.char.eraser.hurtT = 0.4; }
  anim.update(dt, players, tools, { won: !!beat.won, dead: false });
  backdrop.update(dt, { level: currentLevel, chapter: chapterOf(L.id), players, camera: anim.camera });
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
      level: currentLevel, chapter: chapterOf(L.id),
      players: V.players, camera: anim.camera,
    });
    for (const [k, v] of padSquash) { const nv = v * Math.exp(-dt * 6); if (nv < 0.01) padSquash.delete(k); else padSquash.set(k, nv); }
    if (clearPending && cine.win >= 0.82) { clearPending = false; showClear(); }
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
function onPhoneWelcome(msg) {
  phoneSlot = msg.slot;
  phoneChar = msg.character;
  $('phone').dataset.role = phoneChar;
  phoneLook = loadLook(phoneChar);
  phoneReady = false;
  sendLook();
  $('joinPanel').hidden = true;
  refreshPhoneTexts();
  showLookPage(true);
  showPhoneMsg('');
}
// The customize page is the main menu of the phone: the look is picked here, before the level, and Ready starts the wait.
function showLookPage(on) {
  $('lookPage').hidden = !on;
  $('padCard').hidden = on;
  $('phoneHud').hidden = on;
  $('controller').hidden = on;
  $('phoneBottom').hidden = on;
  if (on) { renderLookPanel(); return; }
  const ic = $('roleIconCanvas').getContext('2d');
  ic.clearRect(0, 0, 112, 112);
  drawAvatar(ic, phoneChar, 56, 56, 52, phoneLook);
  applyPhoneHud({});
  drawPadPreview(performance.now());
}
function pressReady() {
  phoneReady = true;
  buzz('ready');
  sendLook(); // the final look goes first, so the TV has it even if quick taps were rate-limited
  sendReady();
  showLookPage(false);
  showPhoneMsg(T('lookHintWait'));
}
function sendReady() {
  if (ws && ws.readyState === 1 && phoneChar) ws.send(JSON.stringify({ type: 'ready' }));
}
/* Look: a Splatoon-style picker. Each character has layers (pencil: finish, lead, cap, wrap; eraser: sleeve,
   shape, collar, stamp). The phone shows one layer at a time with the character above. The choice is kept per
   role on this device and sent to the TV when the phone joins or reconnects. */
const PART_LABELS = {
  finish: { en: 'Finish', fr: 'Finition' }, pattern: { en: 'Pattern', fr: 'Motif' }, grade: { en: 'Lead', fr: 'Mine' }, cap: { en: 'Cap', fr: 'Embout' }, wrap: { en: 'Wrap', fr: 'Bande' },
  barrel: { en: 'Barrel', fr: 'Corps' }, ink: { en: 'Ink', fr: 'Encre' },
  sleeve: { en: 'Sleeve', fr: 'Gaine' }, shape: { en: 'Shape', fr: 'Forme' }, collar: { en: 'Collar', fr: 'Virole' }, stamp: { en: 'Stamp', fr: 'Tampon' },
};
const OPT_LABELS = {
  yellow: { en: 'Yellow', fr: 'Jaune' }, cherry: { en: 'Cherry', fr: 'Cerise' }, forest: { en: 'Forest', fr: 'Forêt' },
  navy: { en: 'Navy', fr: 'Marine' }, lacquer: { en: 'Black lacquer', fr: 'Laque noire' }, cedar: { en: 'Unpainted cedar', fr: 'Cèdre brut' },
  HB: { en: 'HB', fr: 'HB' }, '2B': { en: '2B', fr: '2B' }, '4H': { en: '4H', fr: '4H' }, '6B': { en: '6B', fr: '6B' },
  none: { en: 'None', fr: 'Aucun' }, brass: { en: 'Brass ferrule', fr: 'Virole laiton' }, pinkCap: { en: 'Pink cap', fr: 'Embout rose' },
  whiteCap: { en: 'White cap', fr: 'Embout blanc' }, band: { en: 'Rubber band', fr: 'Élastique' }, tape: { en: 'Washi tape', fr: 'Scotch décor' },
  label: { en: 'Name label', fr: 'Étiquette' },
  pearl: { en: 'Pink pearl', fr: 'Rose perle' }, vinyl: { en: 'Vinyl white', fr: 'Blanc vinyle' }, monolith: { en: 'Monolith blue', fr: 'Bleu monolith' },
  sage: { en: 'Sage', fr: 'Sauge' }, cream: { en: 'Cream', fr: 'Crème' },
  block: { en: 'Block', fr: 'Bloc' }, wedge: { en: 'Wedge', fr: 'Biseau' }, round: { en: 'Round', fr: 'Rond' },
  paper: { en: 'Paper sleeve', fr: 'Manchon papier' }, silver: { en: 'Steel ferrule', fr: 'Virole acier' }, copper: { en: 'Copper ferrule', fr: 'Virole cuivre' },
  ring: { en: 'Ring stamp', fr: 'Tampon rond' }, tag: { en: 'Price tag', fr: 'Étiquette prix' },
  stripes: { en: 'Stripes', fr: 'Rayures' }, dots: { en: 'Polka dots', fr: 'Pois' }, stars: { en: 'Stars', fr: 'Étoiles' },
  checks: { en: 'Checks', fr: 'Carreaux' }, zigzag: { en: 'Zigzag', fr: 'Zigzag' },
  hex: { en: 'Hexagon', fr: 'Hexagone' }, tri: { en: 'Triangle', fr: 'Triangle' },
  graphite: { en: 'Graphite', fr: 'Graphite' }, blue: { en: 'Blue', fr: 'Bleu' }, red: { en: 'Red', fr: 'Rouge' },
  green: { en: 'Green', fr: 'Vert' }, violet: { en: 'Violet', fr: 'Violet' }, heart: { en: 'Heart', fr: 'Cœur' },
};
function labelOf(map, key) { const m = map[key]; return m ? (m[lang] || m.en) : key; }
let phoneLook = null;
let phoneLayer = null; // the layer tab that is open
let teamLooks = null; // { pencil, eraser } as the TV shows them; used to draw the partner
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
// Quick taps across layers send one message after the taps settle, so the server's skin rate limit is not hit.
let lookSendTimer = 0;
function scheduleLookSend() { clearTimeout(lookSendTimer); lookSendTimer = setTimeout(sendLook, 250); }
// §16–§19: the player chooses a model, not parts. Each card is a living miniature of that model.
let lookSwap = null;
function renderLookPanel() {
  const role = phoneChar;
  const layers = USER_LAYERS[role] || Object.keys(LOOK_PARTS[role]);
  if (!phoneLayer || !layers.includes(phoneLayer)) phoneLayer = layers[0];
  setText($('lookTitle'), T('lookPageTitle'));
  setText($('lookDone'), T('readyBtn'));
  drawCharacterPreview($('lookPreview'), role, phoneLook);
  const tabs = $('lookTabs'), opts = $('lookOpts');
  tabs.innerHTML = ''; opts.innerHTML = '';
  // One layer per role: the model. The tabs stay so the surface reads the same, but there is nothing
  // else to pick — the character is a design, not a sticker sheet.
  for (const layer of layers) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lookChip';
    b.textContent = labelOf(PART_LABELS, layer);
    b.setAttribute('aria-pressed', 'true');
    b.disabled = true;
    tabs.appendChild(b);
  }
  opts.className = 'modelGrid';
  const list = (MODELS[role] && MODELS[role].model) || LOOK_PARTS[role].model;
  for (const part of list) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'modelCard' + (phoneLook.model === part ? ' on' : '');
    card.setAttribute('aria-label', MODEL_LABELS[role][part] || part);
    card.setAttribute('aria-pressed', String(phoneLook.model === part));
    const cv = document.createElement('canvas');
    cv.width = 84; cv.height = 104;
    card.appendChild(cv);
    const nm = document.createElement('span');
    nm.textContent = MODEL_LABELS[role][part] || part;
    card.appendChild(nm);
    // Draw the card in that model's own preset, in its own idle pose, so the grid is a cast line-up.
    try {
      const preset = { ...phoneLook, ...modelPreset(role, part), model: part };
      drawCharacterPreview(cv, role, preset);
    } catch (e) { /* a card that cannot draw is still selectable */ }
    card.addEventListener('click', () => {
      const from = phoneLook;
      const preset = modelPreset(role, part);
      phoneLook = { ...phoneLook, ...preset, model: part };
      saveLook(); scheduleLookSend();
      if (from.model !== part) startLookSwap(role, from, phoneLook);
      renderLookPanel();
    });
    opts.appendChild(card);
  }
}

// §19: the old model lifts off the page and the new one drops in, with a squash on landing.
function startLookSwap(role, from, to) {
  lookSwap = { role, from, to, start: performance.now(), dur: 420 };
}
function drawLookPreviewFrame(now) {
  const cv = $('lookPreview');
  if (!cv) return;
  if (!lookSwap) { drawCharacterPreview(cv, phoneChar, phoneLook); return; }
  const c = cv.getContext('2d');
  const w = cv.width, h = cv.height;
  const u = clamp((now - lookSwap.start) / lookSwap.dur, 0, 1);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  const out = clamp(u / 0.42, 0, 1);
  const inn = clamp((u - 0.35) / 0.65, 0, 1);
  // The outgoing model: lifts, tips and fades like a slip of paper being taken away.
  if (out < 1) {
    c.save();
    c.globalAlpha = 1 - out;
    c.translate(0, -h * 0.18 * out);
    c.rotate(0.06 * out);
    drawPortrait(c, lookSwap.role, cleanLook(lookSwap.role, lookSwap.from), w, h, { expression: 'surprised' }, { time: now / 1000 });
    c.restore();
  }
  // The incoming model: drops in, squashes, settles.
  if (inn > 0) {
    const e = easeOutBack(inn);
    c.save();
    c.globalAlpha = Math.min(1, inn * 1.6);
    c.translate(0, (1 - e) * -h * 0.22);
    drawPortrait(c, lookSwap.role, cleanLook(lookSwap.role, lookSwap.to), w, h, { expression: 'happy' }, { time: now / 1000 });
    c.restore();
    if (out >= 1 && inn < 1) {
      // Dust from the landing.
      c.save();
      c.globalAlpha = (1 - inn) * 0.5;
      c.fillStyle = '#C9B79A';
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.arc(w * 0.3 + i * w * 0.1, h * 0.86 + Math.sin(i) * 4, 2 + (i % 2), 0, TAU);
        c.fill();
      }
      c.restore();
    }
  }
  if (u >= 1) { lookSwap = null; drawCharacterPreview(cv, phoneChar, phoneLook); }
}
function refreshPhoneTexts() {
  const isP = phoneChar === 'pencil';
  setText($('phoneRoleName'), (isP ? T('charPencil') : T('charEraser')).toUpperCase());
  setText($('phoneRoleSub'), 'PLAYER ' + ((phoneSlot || 0) + 1));
  setText($('roleLabel'), (isP ? T('draw') : T('erase')).toUpperCase());
  setText($('roleHoldLeft'), (isP ? T('ink') : T('dust')));
  setText($('roleHoldRight'), T('padHint'));
  setText($('joinTitle'), T('roomCode'));
  setText($('joinBtn'), T('join'));
  setText($('nextBtn'), T('next'));
  $('btnPause').innerHTML = phoneInputState.pause ? ICON.play : ICON.pause;
  $('btnRetryPhone').innerHTML = ICON.retry;
  $('btnMenuPhone').innerHTML = ICON.menu;
  $('btnLeft').innerHTML = ICON.left;
  $('btnRight').innerHTML = ICON.right;
  if (!ws && !phoneChar) showPhoneMsg(T('enterCode'));
  updatePadLabels();
}
function updatePadLabels() {
  const isP = phoneChar === 'pencil';
  setText($('padActionLabel'), isP ? T('draw') : T('erase'));
  setText($('padLevelName'), `${T('level')} ${phoneLevel}${phoneLevelName ? ' · ' + phoneLevelName : ''}`);
}
// Phone strings are fixed in English; language is selected on the TV only.
function applyLangPhone() { refreshPhoneTexts(); }
function syncPauseButton() { $('btnPause').innerHTML = phoneInputState.pause ? ICON.play : ICON.pause; }
function applyPhoneHud(m) {
  if (typeof m.level === 'number') { phoneLevel = m.level; phoneLevelIndex = m.level - 1; }
  if (m.name) phoneLevelName = m.name;
  if (typeof m.meterP === 'number') phoneMeterP = m.meterP;
  if (typeof m.meterE === 'number') phoneMeterE = m.meterE;
  if (m.pencilPos) phonePencilPos = m.pencilPos;
  if (m.eraserPos) phoneEraserPos = m.eraserPos;
  if (m.inkStrokes) phoneInkStrokes = m.inkStrokes;
  if (m.grid) phoneGrid = m.grid;
  const isP = phoneChar === 'pencil';
  const pct = clamp01(isP ? phoneMeterP / 5 : phoneMeterE / 4);
  setText($('rolePct'), Math.round(pct * 100) + '%');
  setText($('phoneRolePct'), Math.round(pct * 100) + '%');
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
function drawPadPreview(now) {
  if (!pad || !padCtx) return;
  const c = padCtx;
  const w = pad.width, h = pad.height;
  const S = PAD_SPAN, scale = w / S;
  const L = LEVELS[phoneLevelIndex] || LEVELS[0];
  const me = (padAnchor && (phoneInputState.draw || phoneInputState.rub)) ? padAnchor : myPos();
  const other = phoneChar === 'pencil' ? phoneEraserPos : phonePencilPos;
  const cx = me.x, cy = me.y;
  const toPx = (gx, gy) => ({ x: w / 2 + (gx - cx) * scale, y: h / 2 + (gy - cy) * scale });
  const fake = { left: 0, top: 0, width: w, height: h };
  const stroke = livePadStroke;

  // Paper with dot grid that scrolls with the player.
  c.fillStyle = '#FFFBF0'; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(122,103,131,.22)';
  const ox0 = ((w / 2 - cx * scale) % (scale / 2) + scale / 2) % (scale / 2);
  const oy0 = ((h / 2 - cy * scale) % (scale / 2) + scale / 2) % (scale / 2);
  for (let x = ox0; x < w; x += scale / 2) for (let y = oy0; y < h; y += scale / 2) { c.beginPath(); c.arc(x, y, 1.6, 0, TAU); c.fill(); }

  if (L) {
    for (let ty = 0; ty < L.height; ty++) {
      for (let tx = 0; tx < L.width; tx++) {
        const code = ((phoneGrid || L.tiles)[ty] || '')[tx];
        const p0 = toPx(tx, ty);
        if (p0.x < -scale || p0.y < -scale || p0.x > w + scale || p0.y > h + scale) continue;
        const px = p0.x, py = p0.y, r = Math.max(3, scale * 0.14);
        if (code === '#' || code === 'p') {
          c.fillStyle = '#2F7F86';
          c.beginPath(); c.roundRect(px + 1, py + 1, scale - 2, scale - 2, r); c.fill();
          c.fillStyle = 'rgba(142,217,205,.9)'; c.beginPath(); c.roundRect(px + 1, py + 1, scale - 2, scale * 0.2, [r, r, 0, 0]); c.fill();
        } else if (code === '=' || code === 'o') {
          c.fillStyle = '#E8921F'; c.beginPath(); c.roundRect(px + 1, py + 1, scale - 2, scale - 2, r); c.fill();
          c.fillStyle = '#FFC24B'; c.beginPath(); c.roundRect(px + 1, py + 1, scale - 2, scale * 0.8, [r, r, 0, 0]); c.fill();
          c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(px + scale * 0.15, py + scale * 0.1, scale * 0.7, scale * 0.06);
        } else if (code === 'f') {
          c.fillStyle = '#E9CC98'; c.beginPath(); c.roundRect(px + 3, py + 3, scale - 6, scale - 6, r); c.fill();
          c.setLineDash([4, 4]); c.strokeStyle = '#8A6A3C'; c.lineWidth = 1.5; c.strokeRect(px + 6, py + 6, scale - 12, scale - 12); c.setLineDash([]);
        } else if (code === 'g') {
          c.fillStyle = '#D6A55E'; c.beginPath(); c.roundRect(px + scale * 0.3, py + 2, scale * 0.4, scale - 2, scale * 0.2); c.fill();
          c.fillStyle = '#3A2A3F'; c.fillRect(px + scale * 0.36, py + scale * 0.3, scale * 0.28, scale * 0.66);
        } else if (code === 'b') {
          c.fillStyle = '#D9644C'; c.beginPath(); c.roundRect(px + 1, py + scale * 0.5, scale - 2, scale * 0.5 - 1, r); c.fill();
          c.strokeStyle = '#7A2F22'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px + scale * 0.25, py + scale * 0.42); c.lineTo(px + scale * 0.75, py + scale * 0.42); c.stroke();
        } else if (code === 'u') {
          c.fillStyle = '#C9A36B'; c.fillRect(px + 1, py + scale * 0.05, scale - 2, scale * 0.22);
        } else if (code === 'n' || code === 'm') {
          c.fillStyle = code === 'n' ? '#2A2140' : '#16352F'; c.beginPath(); c.ellipse(px + scale * 0.5, py + scale * 0.5, scale * 0.36, scale * 0.44, 0, 0, TAU); c.fill();
          c.strokeStyle = code === 'n' ? '#9B7BFF' : '#5EE2D0'; c.lineWidth = 2; c.beginPath(); c.ellipse(px + scale * 0.5, py + scale * 0.5, scale * 0.22, scale * 0.26, 0, 0, TAU); c.stroke();
        } else if (code === 't') {
          c.fillStyle = '#5C4B7A'; c.beginPath(); c.roundRect(px + scale * 0.1, py + scale * 0.12, scale * 0.8, scale * 0.76, r); c.fill();
        } else if (code === 'i') {
          c.fillStyle = '#FFF7E3'; c.beginPath(); c.roundRect(px + 3, py + 3, scale - 6, scale - 6, r); c.fill();
        } else if (code === '^') {
          c.fillStyle = '#FF8F7A';
          for (let k = 0; k < 3; k++) { const ccx = px + (k + 0.5) * scale / 3; c.beginPath(); c.moveTo(ccx - scale * 0.12, py + scale); c.lineTo(ccx, py + scale * 0.45); c.lineTo(ccx + scale * 0.12, py + scale); c.closePath(); c.fill(); }
        } else if (ty > 0 && isSolid((L.tiles[ty - 1] || '')[tx])) {
          const sh = c.createLinearGradient(px, py, px, py + scale * 0.2);
          sh.addColorStop(0, 'rgba(40,20,6,0.16)'); sh.addColorStop(1, 'rgba(40,20,6,0)');
          c.fillStyle = sh; c.fillRect(px, py, scale, scale * 0.2);
        }
      }
    }
    // Doors.
    for (const [door, col] of [[L.pencilDoor, '#E8921F'], [L.eraserDoor, '#E0588A']]) {
      if (!door) continue;
      const d = toPx(door[0], door[1] - 1);
      c.fillStyle = col; c.beginPath(); c.roundRect(d.x + scale * 0.2, d.y + scale * 0.15, scale * 0.6, scale * 0.85, [scale * 0.3, scale * 0.3, 4, 4]); c.fill();
      c.strokeStyle = '#3A2A3F'; c.lineWidth = 2; c.stroke();
    }
  }

  // Ink lines.
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = '#3A2A3F'; c.lineWidth = Math.max(4, scale * 0.2);
  for (const s of phoneInkStrokes || []) {
    if (!s || s.length < 2) continue;
    c.beginPath();
    s.forEach((pt, i) => { const q = worldToPadPixel(pt.x, pt.y, fake, me); if (i === 0) c.moveTo(q.px, q.py); else c.lineTo(q.px, q.py); });
    c.stroke();
  }
  // Other player, if on screen.
  if (other && Math.abs(other.x - cx) <= 3.2 && Math.abs(other.y - cy) <= 2.8) {
    const q = toPx(other.x, other.y);
    c.fillStyle = 'rgba(58,42,63,.18)'; c.beginPath(); c.ellipse(q.x, q.y + scale * 0.32, scale * 0.3, scale * 0.08, 0, 0, TAU); c.fill();
    const partner = phoneChar === 'pencil' ? 'eraser' : 'pencil';
    drawAvatar(c, partner, q.x, q.y, scale * 0.3, teamLooks ? teamLooks[partner] : null);
  }
  // Live stroke under the finger.
  if (stroke.length > 1) {
    c.strokeStyle = phoneChar === 'pencil' ? '#3A2A3F' : '#3C92D9';
    c.lineWidth = Math.max(3, scale * 0.12);
    c.beginPath();
    stroke.forEach((pt, i) => { const q = worldToPadPixel(pt.x, pt.y, fake, me); if (i === 0) c.moveTo(q.px, q.py); else c.lineTo(q.px, q.py); });
    c.stroke();
  }
  // Paper vignette.
  const fog = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.min(w, h) * 0.7);
  fog.addColorStop(0, 'rgba(234,214,173,0)'); fog.addColorStop(1, 'rgba(203,169,120,0.45)');
  c.fillStyle = fog; c.fillRect(0, 0, w, h);
  // Me, bobbing gently.
  const bob = Math.sin((now || 0) * 0.004) * scale * 0.03;
  c.fillStyle = 'rgba(58,42,63,.2)'; c.beginPath(); c.ellipse(w / 2, h / 2 + scale * 0.36, scale * 0.28, scale * 0.07, 0, 0, TAU); c.fill();
  drawAvatar(c, phoneChar === 'eraser' ? 'eraser' : 'pencil', w / 2, h / 2 + bob, scale * 0.32, phoneLook);
}

function initPhone() {
  $('phone').hidden = false;
  $('tv').hidden = true;
  const phLoad = $('tvLoad');
  if (phLoad) { phLoad.classList.add('gone'); phLoad.hidden = true; }
  document.querySelectorAll('.phoneCv').forEach((cv) => drawAvatar(cv.getContext('2d'), cv.dataset.kind, cv.width / 2, cv.height / 2, cv.width / 2 - 6, SKIN[cv.dataset.kind]));
  setupPad();
  // A phone that dropped remembers its room, so it can rejoin with the same code and keep its character.
  try { const last = localStorage.getItem('pe_last_code'); if (last && /^[A-Z0-9]{4}$/.test(last)) $('codeInput').value = last; } catch (e) { /* storage off */ }
  const jb = $('joinBtn');
  if (jb) jb.addEventListener('click', () => {
    audio.sfx('tap');
    const code = $('codeInput').value.trim().toUpperCase();
    if (code.length !== 4) { buzz('error'); showPhoneMsg(T('invalidCode')); return; }
    if (ws) { ws.onclose = null; ws.close(); }
    connect(code);
    showPhoneMsg(T('waitingTv'));
  });
  $('codeInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('joinBtn').click(); });
  bindHold('btnLeft', () => { phoneInputState.left = true; }, () => { phoneInputState.left = false; });
  bindHold('btnRight', () => { phoneInputState.right = true; }, () => { phoneInputState.right = false; });
  $('btnSound').addEventListener('click', () => { setSound(!soundOn); audio.sfx('tap'); });
  bindTap('btnPause', () => {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'pauseToggle' }));
  });
  bindTap('btnRetryPhone', () => { buzz('menu'); if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'retry' })); });
  bindTap('btnMenuPhone', () => { buzz('menu'); if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'menu' })); showPhoneMsg(T('menuHint')); });
  bindTap('lookDone', () => pressReady());
  bindTap('nextBtn', () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'next' })); $('nextWrap').hidden = true; });
  setInterval(sendPhoneInput, 80);
  setInterval(sendHeartbeat, 10000);
  let lastPad = 0;
  const padLoop = (now) => {
    requestAnimationFrame(padLoop);
    if (lookSwap) drawLookPreviewFrame(now);
    if (now - lastPad > 33 && phoneChar) { lastPad = now; drawPadPreview(now); }
  };
  requestAnimationFrame(padLoop);
  refreshPhoneTexts();
  drawPadPreview(performance.now());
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
  // The loading page is drawn, not spun: it leaves as soon as the first frame exists (§89).
  setTimeout(() => {
    const lp = $('tvLoad');
    if (lp) { lp.classList.add('gone'); setTimeout(() => { lp.hidden = true; }, 500); }
  }, 650);
  $('phone').hidden = true;
  $('tvSoundBtn').addEventListener('click', () => setSound(!soundOn));
  // A dev can watch the music chain at any time; nothing is hidden behind a console.
  window.addEventListener('keydown', (e) => { if (e.key === 'a' || e.key === 'A') devAudio = !devAudio; });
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
  connect(roomCode);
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
