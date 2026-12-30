// app.js — Pencil & Eraser client.
// TV: draws the shared simulation (game.js) as a cosy paper-and-desk world with
// animated characters, particles, screen shake, confetti and procedural music.
// Phone: a draw pad (pencil) or rub pad (eraser) plus hold-to-move controls.
// Networking, message formats, rules and level data are unchanged.
import { initState, step, starsFor, applyStrokeToState as applyStrokeToSim } from './game.js';
import { LEVELS } from './levels.js';
import { validateLevel } from './level-validator.js';
import { extractPhoneMessage, applyPhoneInput, padPointToWorld, worldToPadPixel, PAD_SPAN, reconnectDelayMs, LOOK_PARTS, cleanLook } from './protocol.js';
import { audio } from './audio-manager.js';
import { WORLDS, worldOfLevel } from './worlds.js';
import { createSaveManager } from './save-manager.js';
import { FX } from './fx.js';
import { deskProps, levelTipKeys, boardFit } from './decor.js';
import { readGamepads, gamepadIntent, mergeIntent, PressEdge } from './gamepad.js';
import { createSimClock, SIM_STEP } from './sim-clock.js';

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
    draw: 'Draw', erase: 'Erase', pause: 'Pause', resume: 'Resume',
    briefTag: "Level",
    brief1: "The eraser rubs two paper walls; the pencil waits behind the first.", brief2: "Two spike pits: draw a bridge over each, 6 ink in total.",
    brief3: "The eraser holds the plate to keep the gate open for the pencil.", brief4: "Ink a bridge over the spikes; the spikes are close together.",
    brief5: "Draw a ramp up to the ledge, then rub the wall.", brief6: "Bounce up off the pad, then rub the wall.",
    brief7: "Drop the note onto the pencil side, then rub the wall.", brief8: "Bounce, then rub the wall.",
    brief9: "Cross the crumbling floor quickly and rub the wall.", brief10: "Cross the crumbling floor and rub the wall.",
    brief11: "Wait for the timed gate to open, then rub the wall.", brief12: "Two timed gates: wait at each one, then rub the wall.",
    brief13: "Step into the portal and come out the other side.", brief14: "Hold the plate to keep the gate open for the eraser.",
    brief15: "Hold the plate and send the eraser through the portal, then rub the wall.", brief16: "Draw a bridge over the spikes, then rub the wall.",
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
    paused: 'Paused', pauseHint: 'Press Pause on a controller to resume.', musicHint: 'Click the TV once to turn on the music.', dropTitle: 'A player dropped out', dropBody: 'The game is paused. On the missing phone, open Pencil & Eraser, type this code and tap Join. The character returns to its own place.', dropWaiting: 'Waiting for', dropBack: 'Back in the game:',
    soundTitle: 'Sound', soundMusic: 'Music', soundSfx: 'Effects', soundUi: 'Interface', back: 'Back',
    tipScissors: 'Scissors: touch them and the level starts again.', tipBand: 'Rubber band: stand on it to spring up.',
    tipRuler: 'Ruler: a one-way ledge. Stand on it, or jump up through it from below.', tipClipGate: 'Paper clip: a gate that lifts when its button is pressed.',
    tipBinderClip: 'Binder clip: it opens and shuts on a timer.', tipNote: 'Sticky note: it drops a moment after you stand on it.',
    tipTape: 'Masking tape: a ledge you can stand on.', tipHole: 'Envelope: step into one to come out of its twin.',
    tipButton: 'Ink pad: stand on it to open the gate it is linked to.', tipPaper: 'Paper card: the Eraser can rub it away.', tipGot: 'New',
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
    draw: 'Dessiner', erase: 'Gommer', pause: 'Pause', resume: 'Reprendre',
    clear: 'Niveau terminé !', next: 'Niveau suivant', select: 'Choisir un niveau', close: 'Fermer', retry: 'Rejouer',
    paused: 'Pause', pauseHint: 'Appuie sur Pause sur une manette pour reprendre.', musicHint: 'Clique une fois sur la TV pour activer la musique.', dropTitle: 'Un joueur s’est déconnecté', dropBody: 'Le jeu est en pause. Sur le téléphone manquant, ouvre Pencil & Eraser, entre ce code et touche Rejoindre. Le personnage revient à sa place.', dropWaiting: 'En attente de', dropBack: 'De retour :',
    soundTitle: 'Son', soundMusic: 'Musique', soundSfx: 'Effets', soundUi: 'Interface', back: 'Retour',
    tipScissors: 'Ciseaux : si vous les touchez, le niveau recommence.', tipBand: 'Élastique : posez-vous dessus pour rebondir.',
    tipRuler: 'Règle : une marche à sens unique. Posez-vous dessus, ou sautez à travers par en dessous.', tipClipGate: 'Trombone : une porte qui se lève quand son bouton est pressé.',
    tipBinderClip: 'Pince à dossier : elle s\'ouvre et se ferme à intervalles.', tipNote: 'Post-it : il tombe peu après que vous vous êtes posé dessus.',
    tipTape: 'Scotch de masquage : une marche sur laquelle vous pouvez vous tenir.', tipHole: 'Enveloppe : entrez dans l\'une pour sortir de sa jumelle.',
    tipButton: 'Tampon encreur : posez-vous dessus pour ouvrir la porte qui lui est liée.', tipPaper: 'Carte de papier : la Gomme peut l\'effacer.', tipGot: 'Nouveau',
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
    brief13: "Entrez dans l'enveloppe et ressortez de l'autre côté.", brief14: "Tenez le tampon pour garder la porte ouverte à la Gomme.",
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
function setText(el, v) { if (el && el.textContent !== v) el.textContent = v; }
function setStarHtml(el, n) { if (!el || el.dataset.key === String(n)) return; el.dataset.key = String(n); el.innerHTML = starsHtml(n); }
function starsHtml(n, total = 3) { let s = ''; for (let i = 0; i < total; i++) s += `<span class="star ${i < n ? 'on' : ''}">★</span>`; return s; }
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
setInterval(refreshMusicHint, 1000);
function armAudio() {
  const unlock = () => { audio.unlock(); ensureMusic(); };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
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
let deathAt = 0, respawnAt = 0; // when the level last died, and when the characters came back up
let previewCache = null;
const gateVis = new Map();   // "x,y" -> eased open amount 0..1
const plateVis = new Map();  // "x,y" -> eased press amount 0..1
let prevFallKeys = new Set();
const charAnim = { pencil: newAnim('pencil'), eraser: newAnim('eraser') };
let lastTime = performance.now();
let frameDt = 1 / 60;

function newAnim(kind) {
  return { kind, ground: true, squash: 0, face: 1, walk: 0, tilt: 0, blink: 0, blinkAt: 0, blinkEnd: 0, moving: false };
}
function syncHooks() {
  window.__pe = { mode, peerCount, started, overlayKind, level: currentLevel, levelStarted: !!gameState, music: audio.playing, musicTrack: audio.track, musicRunning: audio.running, skin: { pencil: { ...SKIN.pencil }, eraser: { ...SKIN.eraser } } };
  window.gameState = gameState;
}

/* ================= overlays ================= */
const overlay = $('tvOverlay');
function setOverlay(html, kind = '') { overlay.innerHTML = html; overlayKind = kind; }
function hideOverlay() { setOverlay('', ''); }

function broadcast(payload) { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'broadcast', payload })); } catch (e) { /* ignore */ } }
function broadcastLang() { broadcast({ type: 'lang', lang }); }

function bindLangButtons() {
  const enb = $('langEnBtn'), frb = $('langFrBtn');
  if (enb) enb.onclick = () => { lang = 'en'; saveLang(); broadcastLang(); showRoomCode(); };
  if (frb) frb.onclick = () => { lang = 'fr'; saveLang(); broadcastLang(); showRoomCode(); };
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
  // Home: top to bottom. Title and language, then the room code, then the two characters, then one row of shortcuts.
  const tiles = roomCode.split('').map((ch, i) => `<span class="codeTile" style="--i:${i}">${ch}</span>`).join('');
  setOverlay(`
    <div class="panel homePanel">
      <div class="homeTop">
        <div class="logo">Pencil <span class="amp">&amp;</span> Eraser</div>
        <div class="langRow">
          <button class="chip ${lang === 'en' ? 'on' : ''}" id="langEnBtn" type="button">EN</button>
          <button class="chip ${lang === 'fr' ? 'on' : ''}" id="langFrBtn" type="button">FR</button>
        </div>
      </div>
      <section class="homeCode">
        <div class="kicker">${T('roomCode')}</div>
        <div class="codeTiles">${tiles}</div>
        <p class="sub">${T('joinHint')}</p>
      </section>
      <section class="homeCast"><div class="castRow">${castCard('pencil', 0)}${castCard('eraser', 1)}</div></section>
      <p class="small">${T('readyHint')}</p>
      <div class="homeBar"><button class="btn ghost" id="roomSelectBtn" type="button">${T('select')}</button><button class="btn ghost" id="roomSoundBtn" type="button">${T('soundTitle')}</button></div>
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
      <div id="countdownNum">${n}</div>
    </div>`, 'countdown');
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
      <div class="starsBig stars anim">${[0, 1, 2].map((i) => `<span class="star ${i < st ? 'on' : ''}" style="animation-delay:${0.15 + i * 0.18}s">★</span>`).join('')}</div>
      <div class="resultRow">
        <div class="resultBox"><span>${T('time')}</span><b>${t.toFixed(1)}s</b></div>
        <div class="resultBox"><span>${T('best')}</span><b>${rec.after.bestTime.toFixed(1)}s</b></div>
      </div>
      <div class="pillRow">
        ${hasNext ? `<button class="btn mint" id="tvNextBtn" type="button">${T('next')} ${ICON.play}</button>` : ''}
        <button class="btn yellow" id="tvRetryBtn2" type="button">${ICON.retry} ${T('retry')}</button>
        <button class="btn ghost" id="tvSelectBtn" type="button">${T('select')}</button>
      </div>
    </div>`, 'clear');
  const nb = $('tvNextBtn'); if (nb) nb.onclick = () => nextLevel();
  const rb2 = $('tvRetryBtn2'); if (rb2) rb2.onclick = () => retryLevel();
  const sb = $('tvSelectBtn'); if (sb) sb.onclick = () => showLevelSelect();
  clearScreen = true;
  FX.confettiBurst(170);
  audio.sfx('clear');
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
      <h2>${T('select')}</h2>
      <div id="levelGrid"></div>
      <div class="pillRow"><button class="btn ghost" id="closeSelect" type="button">${T('close')}</button></div>
    </div>`, 'select');
  const grid = $('levelGrid');
  LEVELS.forEach((L, i) => {
    const rec = progress.get(L.id);
    const cleared = rec.cleared;
    const open = progress.isUnlocked(L.id);
    const st = rec.stars;
    const bt = rec.bestTime;
    const card = document.createElement('button');
    card.type = 'button';
    card.disabled = !open;
    card.className = 'lvlCard w' + Math.floor(i / 5) + (i === currentLevel ? ' current' : '') + (cleared ? ' cleared' : '') + (open ? '' : ' locked');
    card.style.setProperty('--i', i);
    card.innerHTML = `<canvas width="240" height="140"></canvas>
      <div class="lvlNum">${T('level')} ${i + 1}</div>
      <div class="lvlName">${open ? L.name : T('locked')}</div>
      <div class="lvlStars">${'★'.repeat(st)}<span style="color:#D9C7A4">${'★'.repeat(3 - st)}</span></div>
      <div class="lvlTime">${bt ? T('best') + ' ' + bt.toFixed(1) + 's' : ''}</div>`;
    drawThumb(card.querySelector('canvas'), L);
    card.onclick = () => { if (!open) return; levelSelect = false; audio.sfx('tap'); startLevel(i); };
    grid.appendChild(card);
  });
  const cb = $('closeSelect'); if (cb) cb.onclick = () => { levelSelect = false; hideOverlay(); };
}
// Volume panel (TV). Changes apply live and are saved per device. `back` is 'room' or 'pause'.
function showSound(back) {
  const v = audio.getVolumes();
  const row = (id, label, val) => `<label class="volRow"><span>${T(label)}</span><input id="${id}" type="range" min="0" max="100" step="5" value="${Math.round(val * 100)}"></label>`;
  setOverlay(`
    <div class="panel">
      <h2>${T('soundTitle')}</h2>
      ${row('volMusic', 'soundMusic', v.music)}
      ${row('volSfx', 'soundSfx', v.sfx)}
      ${row('volUi', 'soundUi', v.ui)}
      <div class="pillRow"><button class="btn mint" id="soundBackBtn" type="button">${T('back')}</button></div>
    </div>`, 'sound');
  const bind = (id, bus) => { const el = $(id); if (el) el.oninput = () => { audio.setVolume(bus, Number(el.value) / 100); saveVolumes(); }; };
  bind('volMusic', 'music'); bind('volSfx', 'sfx'); bind('volUi', 'ui');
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
  broadcastLang();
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
function setLangFromNet(l) { if (l) { lang = l; saveLang(); applyLangPhone(); } }
function applyLevelInfo(m) {
  phoneLevel = m.level || phoneLevel;
  if (m.name) phoneLevelName = m.name;
  if (m.lang) setLangFromNet(m.lang);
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
    case 'hud': applyPhoneHud(msg); if (msg.lang) setLangFromNet(msg.lang); break;
    case 'lang': setLangFromNet(msg.lang); break;
    // The server passes the TV's broadcast payload straight through, so `looks` arrives unwrapped.
    case 'looks': teamLooks = { pencil: msg.pencil, eraser: msg.eraser }; drawPadPreview(performance.now()); break;
    case 'vibrate': vibrate(220); break;
    case 'broadcast': {
      const p = msg.payload || {};
      if (p.type === 'vibrate') vibrate(220);
      else if (p.type === 'hud') { applyPhoneHud(p); if (p.lang) setLangFromNet(p.lang); }
      else if (p.type === 'lang') setLangFromNet(p.lang);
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
  if (msg.type === 'pauseToggle') { userPause = !userPause; }
  if (msg.type === 'next') { if (clearScreen) nextLevel(); }
  if (msg.type === 'retry') { if (!clearScreen && !levelSelect && started) startLevel(currentLevel); }
  if (msg.type === 'menu') { if (!levelSelect) showLevelSelect(); }
  // `select` carries a 1-based level ID, the same numbering as the level messages; startLevel checks the range and the lock.
  if (msg.type === 'select' && Number.isInteger(msg.level)) startLevel(msg.level - 1);
}
function retryLevel() { if (started && gameState) startLevel(currentLevel); }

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
  phoneInputs = { 0: blankInput(), 1: blankInput() };
  lastPhoneInput = { 0: null, 1: null };
  lastPhoneInputTime = { 0: 0, 1: 0 };
  gateVis.clear(); plateVis.clear(); prevFallKeys = new Set();
  charAnim.pencil = newAnim('pencil'); charAnim.eraser = newAnim('eraser');
  FX.reset();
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
  else showLevelSelect();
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
  c.shadowColor = 'rgba(40,19,5,.35)'; c.shadowBlur = s * 0.12; c.shadowOffsetY = s * 0.06;
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (p.kind === 'clip') {
    c.strokeStyle = '#9AA4AE'; c.lineWidth = s * 0.08;
    c.beginPath(); c.roundRect(-0.3 * s, -0.42 * s, 0.6 * s, 0.84 * s, 0.3 * s); c.stroke();
    c.beginPath(); c.roundRect(-0.17 * s, -0.27 * s, 0.34 * s, 0.54 * s, 0.17 * s); c.stroke();
  } else if (p.kind === 'stub') {
    c.fillStyle = '#F2C14E'; c.fillRect(-0.42 * s, -0.1 * s, 0.62 * s, 0.2 * s);
    c.fillStyle = '#F4A7C0'; c.fillRect(-0.5 * s, -0.1 * s, 0.1 * s, 0.2 * s);
    c.fillStyle = '#E8C9A0'; c.beginPath(); c.moveTo(0.2 * s, -0.1 * s); c.lineTo(0.46 * s, 0); c.lineTo(0.2 * s, 0.1 * s); c.fill();
    c.fillStyle = '#3A2A3F'; c.beginPath(); c.arc(0.44 * s, 0, 0.035 * s, 0, TAU); c.fill();
  } else if (p.kind === 'note') {
    c.fillStyle = '#FFF0A0'; c.fillRect(-0.4 * s, -0.4 * s, 0.8 * s, 0.8 * s);
    c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(58,42,63,.35)'; c.lineWidth = s * 0.04;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-0.26 * s, (-0.16 + i * 0.16) * s); c.lineTo((0.22 - i * 0.08) * s, (-0.16 + i * 0.16) * s); c.stroke(); }
  } else if (p.kind === 'ring') {
    c.strokeStyle = 'rgba(110,60,25,.38)'; c.lineWidth = s * 0.08;
    c.beginPath(); c.arc(0, 0, 0.36 * s, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(110,60,25,.07)'; c.beginPath(); c.arc(0, 0, 0.36 * s, 0, TAU); c.fill();
  } else if (p.kind === 'band') {
    c.strokeStyle = '#F08CA8'; c.lineWidth = s * 0.12;
    c.beginPath(); c.ellipse(0, 0, 0.4 * s, 0.2 * s, 0.3, 0, TAU); c.stroke();
  } else { // tape
    c.fillStyle = 'rgba(255,255,255,.62)'; c.fillRect(-0.46 * s, -0.13 * s, 0.92 * s, 0.26 * s);
    c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(160,140,110,.3)'; c.lineWidth = s * 0.03;
    c.strokeRect(-0.46 * s, -0.13 * s, 0.92 * s, 0.26 * s);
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

  // Warm wooden desk with planks and a little grain.
  let g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#E9B47E'); g.addColorStop(0.5, '#CF8D56'); g.addColorStop(1, '#A66839');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const plank = Math.max(60, H / 4);
  for (let i = 0; i * plank < H; i++) {
    const y = i * plank;
    c.fillStyle = i % 2 ? 'rgba(255,224,176,.07)' : 'rgba(60,28,8,.07)';
    c.fillRect(0, y, W, plank);
    c.fillStyle = 'rgba(70,34,12,.35)'; c.fillRect(0, y, W, Math.max(2, H / 360));
  }
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.lineWidth = Math.max(1, H / 500);
  for (let i = 0; i < 90; i++) {
    const y = rnd() * H, x0 = rnd() * W, len = (120 + rnd() * 380) * (W / 1280);
    c.strokeStyle = rnd() < 0.5 ? 'rgba(90,40,12,.10)' : 'rgba(255,230,190,.08)';
    c.beginPath(); c.moveTo(x0, y);
    c.bezierCurveTo(x0 + len * 0.3, y + rnd() * 6 - 3, x0 + len * 0.6, y + rnd() * 6 - 3, x0 + len, y + rnd() * 4 - 2);
    c.stroke();
  }

  // Paper sheet with a soft drop shadow.
  const sx = ox - t * 0.16, sy = oy - t * 0.16, sw = L.width * t + t * 0.32, sh = L.height * t + t * 0.32, R = t * 0.24;
  c.save();
  c.shadowColor = 'rgba(40,19,5,.5)'; c.shadowBlur = t * 0.34; c.shadowOffsetX = t * 0.08; c.shadowOffsetY = t * 0.18;
  c.fillStyle = '#FFF8E8'; c.beginPath(); c.roundRect(sx, sy, sw, sh, R); c.fill();
  c.restore();
  g = c.createLinearGradient(sx, sy, sx + sw, sy + sh);
  g.addColorStop(0, '#FFFCF2'); g.addColorStop(0.5, '#FFF6E3'); g.addColorStop(1, '#F6E6C4');
  c.fillStyle = g; c.beginPath(); c.roundRect(sx, sy, sw, sh, R); c.fill();
  // Dot-grid paper.
  c.fillStyle = 'rgba(122,103,131,.22)';
  for (let x = ox + t / 2; x < ox + L.width * t; x += t / 2) for (let y = oy + t / 2; y < oy + L.height * t; y += t / 2) {
    c.beginPath(); c.arc(x, y, Math.max(1, t * 0.016), 0, TAU); c.fill();
  }

  // Desk props around the sheet: decoration only, kept outside the grid (decor.js).
  for (const p of deskProps(L.id, L, t, ox, oy)) paintDeskProp(c, p);

  // Static blocks, paper cards, spikes.
  for (let y = 0; y < L.height; y++) {
    for (let x = 0; x < L.width; x++) {
      const code = G[y][x];
      const px = ox + x * t, py = oy + y * t;
      if (code === '#' || code === 'p') paintWall(c, G, x, y, px, py, t);
      else if (code === 'i') paintInkTile(c, px, py, t);
      else if (code === '^') paintSpikes(c, px, py, t);
      else if (code === 'b') paintBounce(c, px, py, t);
      else if (code === 'u') paintLedge1(c, px, py, t);
    }
  }
  // Doors stand in their cells.
  if (L.pencilDoor && G[L.pencilDoor[1] - 1][L.pencilDoor[0]] !== 'p') drawDoor(c, ox + (L.pencilDoor[0] + 0.5) * t, oy + (L.pencilDoor[1] - 1) * t, t, DOOR.pencil);
  if (L.eraserDoor) drawDoor(c, ox + (L.eraserDoor[0] + 0.5) * t, oy + (L.eraserDoor[1] - 1) * t, t, DOOR.eraser);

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
const DOOR = {
  pencil: { frame: '#FFE3A3', frameDark: '#D9913A', light: '#FFD77A', main: '#FFC24B', dark: '#E8921F', flag: '#FF9E3D', flagLight: '#FFD08A' },
  eraser: { frame: '#FFD0E0', frameDark: '#E0588A', light: '#FFC4DA', main: '#FF8FB1', dark: '#E0588A', flag: '#FF6F9C', flagLight: '#FFB0CB' },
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
  c.fillStyle = '#6B7280';
  for (const x of [0.12, 0.88]) { c.beginPath(); c.arc(px + t * x, y0, t * 0.06, 0, TAU); c.fill(); }
  c.lineCap = 'round';
  c.strokeStyle = '#D9644C'; c.lineWidth = Math.max(3, t * 0.12);
  c.beginPath(); c.moveTo(px + t * 0.12, y0); c.quadraticCurveTo(px + t * 0.5, py + t * 0.25, px + t * 0.88, y0); c.stroke();
  c.strokeStyle = '#FF9B82'; c.lineWidth = Math.max(1.5, t * 0.035);
  c.beginPath(); c.moveTo(px + t * 0.2, y0 - t * 0.02); c.quadraticCurveTo(px + t * 0.5, py + t * 0.3, px + t * 0.8, y0 - t * 0.02); c.stroke();
  c.restore();
}
// One-way ledge: a thin wooden plank that you can stand on or rise through.
// One-way ledge: a wooden ruler laid flat. You can stand on it or rise through it from below.
function paintLedge1(c, px, py, t) {
  const r = Math.max(2, t * 0.05);
  c.fillStyle = '#E9CD9C'; c.beginPath(); c.roundRect(px + t * 0.02, py + t * 0.04, t * 0.96, t * 0.2, r); c.fill();
  c.strokeStyle = 'rgba(122,88,44,.6)'; c.lineWidth = Math.max(1, t * 0.012);
  for (let k = 1; k < 10; k++) {
    const x = px + t * (0.02 + k * 0.096);
    c.beginPath(); c.moveTo(x, py + t * 0.04); c.lineTo(x, py + t * (k % 5 ? 0.11 : 0.15)); c.stroke();
  }
}
// Portal: an envelope that sends you to its twin. 'n' is violet, 'm' is mint. A dashed ring turns around it.
function drawPortal(c, px, py, t, code, now) {
  const cx = px + t * 0.5, cy = py + t * 0.5, w = t * 0.76, h = t * 0.56;
  const x0 = cx - w / 2, y0 = cy - h / 2;
  const col = code === 'n' ? '#9B7BFF' : '#5EE2D0';
  const paper = code === 'n' ? '#EEE8FF' : '#E6FBF7';
  const spin = (now || 0) * (code === 'n' ? 2.4 : -2.4);
  const glow = c.createRadialGradient(cx, cy, t * 0.2, cx, cy, t * 0.7);
  glow.addColorStop(0, col + 'AA'); glow.addColorStop(1, col + '00');
  c.fillStyle = glow; c.beginPath(); c.arc(cx, cy, t * 0.7, 0, TAU); c.fill();
  c.save();
  c.translate(cx, cy); c.rotate(spin);
  c.strokeStyle = col; c.lineWidth = Math.max(2, t * 0.05); c.setLineDash([t * 0.1, t * 0.08]);
  c.beginPath(); c.arc(0, 0, t * 0.47, 0, TAU); c.stroke();
  c.restore();
  c.save();
  c.shadowColor = 'rgba(46,22,8,.3)'; c.shadowBlur = t * 0.08; c.shadowOffsetY = t * 0.04;
  c.fillStyle = paper; c.beginPath(); c.roundRect(x0, y0, w, h, t * 0.05); c.fill();
  c.restore();
  c.strokeStyle = '#3A2A3F'; c.lineWidth = Math.max(1.2, t * 0.02);
  c.beginPath(); c.roundRect(x0, y0, w, h, t * 0.05); c.stroke();
  // Flap.
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(cx, cy + h * 0.1); c.lineTo(x0 + w, y0); c.closePath();
  c.fillStyle = col; c.fill(); c.stroke();
  // Stamp in the corner.
  c.fillStyle = '#FFF7E3'; c.fillRect(x0 + w * 0.72, y0 + h * 0.6, w * 0.18, h * 0.26);
  c.strokeRect(x0 + w * 0.72, y0 + h * 0.6, w * 0.18, h * 0.26);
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
// Wall: a kraft cardboard box with a strip of tape across it. A walkable top shows the box's lid edge.
function paintWall(c, G, x, y, px, py, t) {
  const H = G.length, W = G[0].length;
  const leftAir = x > 0 && !isSolid(G[y][x - 1]);
  const rightAir = x < W - 1 && !isSolid(G[y][x + 1]);
  const topAir = y > 0 && !isSolid(G[y - 1][x]);
  const botAir = y < H - 1 && !isSolid(G[y + 1][x]);
  const r = Math.max(4, t * 0.12);
  const tl = leftAir && topAir ? r : 0, tr = rightAir && topAir ? r : 0;
  const br = rightAir && botAir ? r : 0, bl = leftAir && botAir ? r : 0;
  const shape = () => { c.beginPath(); c.roundRect(px, py, t, t, [tl, tr, br, bl]); };
  c.save();
  c.shadowColor = 'rgba(46,23,9,.3)'; c.shadowBlur = t * 0.1; c.shadowOffsetX = t * 0.04; c.shadowOffsetY = t * 0.06;
  c.fillStyle = '#B07A42'; shape(); c.fill();
  c.restore();
  const g = c.createLinearGradient(0, py, 0, py + t);
  g.addColorStop(0, '#E4BA7C'); g.addColorStop(1, '#B98347');
  c.fillStyle = g; shape(); c.fill();
  c.save(); shape(); c.clip();
  if (topAir) {
    c.fillStyle = '#F3DBA9'; c.fillRect(px, py, t, t * 0.16);
    c.fillStyle = 'rgba(122,80,36,.4)'; c.fillRect(px, py + t * 0.16, t, Math.max(1, t * 0.02));
  }
  // Tape across the middle of each box.
  c.fillStyle = 'rgba(255,247,222,.85)'; c.fillRect(px, py + t * 0.42, t, t * 0.16);
  c.fillStyle = 'rgba(122,80,36,.28)';
  c.fillRect(px, py + t * 0.42, t, Math.max(1, t * 0.02)); c.fillRect(px, py + t * 0.56, t, Math.max(1, t * 0.02));
  c.fillStyle = 'rgba(70,40,12,.2)'; c.fillRect(px, py + t * 0.9, t, t * 0.1);
  c.restore();
  c.strokeStyle = 'rgba(92,54,20,.5)'; c.lineWidth = Math.max(1, t * 0.02);
  c.beginPath(); c.roundRect(px + 0.5, py + 0.5, t - 1, t - 1, [tl, tr, br, bl]); c.stroke();
}
function paintInkTile(c, px, py, t) {
  // A blank sketched square: cream card with a dashed pencil outline.
  c.save();
  c.fillStyle = '#FFF7E3';
  c.beginPath(); c.roundRect(px + 2, py + 2, t - 4, t - 4, t * 0.14); c.fill();
  c.setLineDash([t * 0.08, t * 0.07]);
  c.strokeStyle = '#D2BE97'; c.lineWidth = Math.max(1.5, t * 0.02);
  c.stroke();
  c.restore();
}
// Scissors standing open: three pairs of blades, points up, a pivot screw in the middle and finger loops at the base.
function paintSpikes(c, px, py, t) {
  c.save();
  c.lineJoin = 'round';
  const ink = '#3A2A3F', lw = Math.max(1.2, t * 0.02);
  for (let k = 0; k < 3; k++) {
    const cx = px + (k + 0.5) * t / 3, pivot = py + t * 0.6;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(cx + side * t * 0.03, pivot + t * 0.04);
      c.lineTo(cx + side * t * 0.1, py + t * 0.06);
      c.lineTo(cx - side * t * 0.01, pivot - t * 0.04);
      c.closePath();
      c.fillStyle = side < 0 ? '#E6EDF5' : '#B9C7D6';
      c.fill(); c.strokeStyle = ink; c.lineWidth = lw; c.stroke();
    }
    // Finger loops: a shaft from the pivot to each orange ring.
    for (const side of [-1, 1]) {
      c.beginPath(); c.moveTo(cx, pivot); c.lineTo(cx + side * t * 0.07, py + t * 0.8);
      c.strokeStyle = ink; c.lineWidth = lw; c.stroke();
      c.beginPath(); c.ellipse(cx + side * t * 0.07, py + t * 0.86, t * 0.06, t * 0.08, side * 0.35, 0, TAU);
      c.strokeStyle = ink; c.lineWidth = Math.max(2, t * 0.05); c.stroke();
      c.strokeStyle = '#FF9E3D'; c.lineWidth = Math.max(1.2, t * 0.025); c.stroke();
    }
    c.beginPath(); c.arc(cx, pivot, t * 0.035, 0, TAU);
    c.fillStyle = '#7D8794'; c.fill(); c.strokeStyle = ink; c.lineWidth = lw; c.stroke();
  }
  c.restore();
}
// Exit: a manila folder standing up, with a tab, a label and a pennant on a pole.
function drawDoor(c, cx, top, t, cs) {
  const base = top + t, ow = t * 0.8, ot = top - t * 0.1;
  const x0 = cx - ow / 2, bodyTop = ot + t * 0.14;
  c.save();
  c.fillStyle = 'rgba(58,42,63,.22)';
  c.beginPath(); c.ellipse(cx + t * 0.06, base + t * 0.02, ow * 0.6, t * 0.06, 0, 0, TAU); c.fill();
  c.restore();
  c.save();
  c.shadowColor = 'rgba(46,22,8,.35)'; c.shadowBlur = t * 0.1; c.shadowOffsetY = t * 0.06;
  c.fillStyle = cs.main; c.beginPath(); c.roundRect(x0, ot, ow * 0.42, t * 0.2, [t * 0.06, t * 0.06, 0, 0]); c.fill();
  c.beginPath(); c.roundRect(x0, bodyTop, ow, base - bodyTop, [0, t * 0.05, t * 0.05, t * 0.05]);
  const g = c.createLinearGradient(x0, bodyTop, x0 + ow, base);
  g.addColorStop(0, cs.frame); g.addColorStop(1, cs.frameDark);
  c.fillStyle = g; c.fill();
  c.restore();
  c.strokeStyle = 'rgba(58,42,63,.35)'; c.lineWidth = Math.max(1.2, t * 0.016);
  c.beginPath(); c.roundRect(x0, bodyTop, ow, base - bodyTop, [0, t * 0.05, t * 0.05, t * 0.05]); c.stroke();
  // Paper label with two lines.
  c.fillStyle = '#FFFDF5';
  c.beginPath(); c.roundRect(x0 + ow * 0.14, bodyTop + t * 0.14, ow * 0.72, t * 0.26, t * 0.03); c.fill();
  c.strokeStyle = 'rgba(58,42,63,.3)'; c.lineWidth = Math.max(1, t * 0.012);
  for (let k = 0; k < 2; k++) {
    const ly = bodyTop + t * (0.22 + k * 0.09);
    c.beginPath(); c.moveTo(x0 + ow * 0.22, ly); c.lineTo(x0 + ow * 0.78, ly); c.stroke();
  }
  // Pennant on a pole, rising from the tab.
  const pxp = x0 + ow * 0.2, pyTop = ot - t * 0.46;
  c.beginPath(); c.moveTo(pxp, ot + t * 0.02); c.lineTo(pxp, pyTop);
  c.lineWidth = Math.max(2, t * 0.035); c.strokeStyle = '#3A2A3F'; c.lineCap = 'round'; c.stroke();
  c.beginPath(); c.moveTo(pxp, pyTop); c.quadraticCurveTo(pxp + t * 0.22, pyTop - t * 0.06, pxp + t * 0.32, pyTop + t * 0.06);
  c.quadraticCurveTo(pxp + t * 0.18, pyTop + t * 0.12, pxp, pyTop + t * 0.2); c.closePath();
  c.fillStyle = cs.flag; c.fill(); c.strokeStyle = 'rgba(58,42,63,.5)'; c.lineWidth = 1.5; c.stroke();
}

/* ---------- dynamic tiles: plates, gates, falling paper, shadows ---------- */
// Ledge: a strip of masking tape with torn ends. You can stand on it.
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
  const cx = px + t / 2;
  const ry = t * 0.12 * (1 - v * 0.45);
  const cy = py + t * 0.1 + v * t * 0.05;
  const main = owner === 'pencil' ? '#FFD86B' : '#A8DDFF';
  const dark = owner === 'pencil' ? '#D9781D' : '#3C92D9';
  c.save();
  c.fillStyle = '#7D8794'; c.beginPath(); c.ellipse(cx, cy + ry * 0.55, t * 0.36, ry, 0, 0, TAU); c.fill();
  c.fillStyle = '#C9D0D8'; c.beginPath(); c.ellipse(cx, cy, t * 0.36, ry * 1.12, 0, 0, TAU); c.fill();
  c.strokeStyle = '#3A2A3F'; c.lineWidth = Math.max(1.5, t * 0.02); c.stroke();
  c.fillStyle = main; c.beginPath(); c.ellipse(cx, cy, t * 0.3, ry * 0.8, 0, 0, TAU); c.fill();
  c.fillStyle = dark; c.beginPath(); c.arc(cx - t * 0.1, cy + ry * 0.1, t * 0.02, 0, TAU); c.arc(cx + t * 0.06, cy - ry * 0.1, t * 0.02, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(cx - t * 0.12, cy - ry * 0.3, t * 0.08, ry * 0.25, 0, 0, TAU); c.fill();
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
    pass(pts, t * 0.36, 'rgba(40,30,50,.2)', 0, t * 0.07);
    pass(pts, t * 0.29, main, 0, 0);
    pass(pts, t * 0.08, 'rgba(255,255,255,.3)', -t * 0.035, -t * 0.05);
  }
  c.lineCap = 'butt'; c.lineJoin = 'miter';
}

/* ---------- characters ---------- */
function eye(c, ox, oy, rx, ry, look, blink) {
  // Friendly, Splatoon-style eyes: tall soft ovals in warm plum (never pure black), a big glint and a small one.
  // A blink is a small happy arc.
  const x = ox + look * 0.4;
  if (blink > 0.5) {
    c.beginPath(); c.moveTo(x - rx * 0.7, oy + 1); c.quadraticCurveTo(x, oy - ry * 0.45, x + rx * 0.7, oy + 1);
    c.lineWidth = Math.max(1.6, rx * 0.34); c.lineCap = 'round'; c.strokeStyle = '#3A2A3F'; c.stroke();
    return;
  }
  const r = Math.max(rx, ry) * 0.92;
  const ew = r * 0.78, eh = r * 1.12;
  const g = c.createLinearGradient(0, oy - eh, 0, oy + eh);
  g.addColorStop(0, '#5B3F66'); g.addColorStop(0.55, '#3A2A4A'); g.addColorStop(1, '#2A1E36');
  c.beginPath(); c.ellipse(x, oy, ew, eh, 0, 0, TAU); c.fillStyle = g; c.fill();
  c.beginPath(); c.arc(x - ew * 0.34, oy - eh * 0.36, r * 0.42, 0, TAU); c.fillStyle = '#FFFFFF'; c.fill();
  c.beginPath(); c.arc(x + ew * 0.38, oy + eh * 0.34, r * 0.18, 0, TAU); c.fillStyle = 'rgba(255,255,255,.92)'; c.fill();
}
// A closed, gentle smile: one curve, no open mouth.
function smile(c, mx, my, w, d) {
  c.beginPath(); c.moveTo(mx - w, my); c.quadraticCurveTo(mx, my + d * 1.1, mx + w, my);
  c.lineWidth = 2.4; c.lineCap = 'round'; c.strokeStyle = '#5A2A2E'; c.stroke();
}
function blush(c, x, y, r) {
  c.beginPath(); c.ellipse(x, y, r * 1.35, r * 0.78, 0, 0, TAU);
  c.fillStyle = 'rgba(255,120,150,.42)'; c.fill();
}
// Colour palettes. Keys match the options in LOOK_PARTS (protocol.js): pencils by finish, erasers by sleeve.
const PALETTE = {
  pencil: {
    yellow: { body: ['#FFE08A', '#FFC24B', '#F5A23A', '#E08520'] },
    cherry: { body: ['#FFB4A8', '#F25A4C', '#D63A30', '#A52A24'] },
    forest: { body: ['#BDEFC9', '#4FBF73', '#2E9455', '#1D6B3C'] },
    navy: { body: ['#B9D2F7', '#5F8FE0', '#3566B8', '#22447E'] },
    lacquer: { body: ['#8C8796', '#4A4555', '#2B2735', '#17141E'] },
    cedar: { body: ['#FBEBCB', '#EBC48A', '#CFA062', '#A7773F'] },
  },
  eraser: {
    pearl: { body: ['#FBE6EE', '#F3B2C6', '#E58AA8', '#D06A8E'], band: ['#BDEBFF', '#8ED2FF', '#3C92D9'], cap: ['#F2BCCD', '#E58AA8', '#C9557E'] },
    vinyl: { body: ['#FFFFFF', '#F6F6FA', '#E2E4EE', '#C7CAD9'], band: ['#FFD0E0', '#FF9CC0', '#E8609A'], cap: ['#FFFFFF', '#EDEFF6', '#C7CAD9'] },
    monolith: { body: ['#E4F5FF', '#A9DCFF', '#5AAEF0', '#3576C8'], band: ['#FFD9E8', '#FFA7C9', '#EE6F9E'], cap: ['#E4F5FF', '#A9DCFF', '#3576C8'] },
    sage: { body: ['#F4FBEF', '#D2EBC4', '#A6D394', '#7FB46F'], band: ['#FFF4D6', '#FFE08A', '#F2B94A'], cap: ['#E3F4D8', '#A6D394', '#7FB46F'] },
    cream: { body: ['#FFFDF6', '#F7EBD0', '#E6CE9C', '#C8A767'], band: ['#D8F0FF', '#8ED2FF', '#3C92D9'], cap: ['#FFF7E3', '#E6CE9C', '#C8A767'] },
  },
};
// The look each character wears on the TV: one option per layer (see cleanLook in protocol.js).
const SKIN = { pencil: cleanLook('pencil', null), eraser: cleanLook('eraser', null) };
function paletteKey(kind, look) { return kind === 'pencil' ? look.finish : look.sleeve; }
// Pencil end caps (the eraser end at the bottom of the barrel): colours of the cap wedge.
const CAP_COLOURS = {
  none: ['#FFF0C8', '#FFD27A', '#E8A24A'], brass: ['#FFF0C8', '#FFD27A', '#E8A24A'],
  pinkCap: ['#FFF4F8', '#F3B2C6', '#E58AA8'], whiteCap: ['#FFFFFF', '#EDEFF6', '#C7CAD9'],
};
// Lead darkness and the grade printed on the barrel.
const LEAD = { HB: ['#5C5566', '#241F2A'], '2B': ['#4A4455', '#15121C'], '4H': ['#A29DB0', '#6B6578'], '6B': ['#2E2A36', '#070609'] };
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

// Patterns printed on a barrel or sleeve. `x, y, w, h` is the rectangle; the caller clips to the outline.
function starPath(c, x, y, r, ri) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const rr = i % 2 ? ri : r, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath();
}
function drawPattern(c, name, x, y, w, h) {
  if (!name || name === 'none') return;
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = 'rgba(255,255,255,.6)'; c.strokeStyle = 'rgba(255,255,255,.6)';
  if (name === 'stripes') {
    c.lineWidth = 3;
    for (let i = -h; i < w + h; i += 9) { c.beginPath(); c.moveTo(x + i, y + h); c.lineTo(x + i + h, y); c.stroke(); }
  } else if (name === 'dots') {
    for (let r = 0, yy = y + 5; yy < y + h + 4; yy += 9, r++) {
      for (let xx = x + (r % 2 ? 5 : 1); xx < x + w + 4; xx += 9) { c.beginPath(); c.arc(xx, yy, 1.9, 0, TAU); c.fill(); }
    }
  } else if (name === 'stars') {
    for (let r = 0, yy = y + 7; yy < y + h + 6; yy += 13, r++) {
      for (let xx = x + (r % 2 ? 6 : 12); xx < x + w + 6; xx += 12) { starPath(c, xx, yy, 3.4, 1.4); c.fill(); }
    }
  } else if (name === 'checks') {
    c.fillStyle = 'rgba(58,42,63,.12)';
    for (let r = 0, yy = y; yy < y + h; yy += 8, r++) for (let k = 0, xx = x; xx < x + w; xx += 8, k++) if ((r + k) % 2) c.fillRect(xx, yy, 8, 8);
  } else if (name === 'zigzag') {
    c.lineWidth = 2.2; c.beginPath();
    for (let k = 0, xx = x; xx <= x + w + 6; xx += 6, k++) { const yy = y + (k % 2 ? h * 0.25 : h * 0.75); if (k === 0) c.moveTo(xx, yy); else c.lineTo(xx, yy); }
    c.stroke();
  }
  c.restore();
}
function pencilBody(c, blink, look, skin) {
  const top = -188;
  let g = c.createLinearGradient(0, top, 0, top + 17); const lead = LEAD[skin.grade] || LEAD.HB;
  g.addColorStop(0, lead[0]); g.addColorStop(1, lead[1]);
  c.beginPath(); c.moveTo(0, top - 1); c.lineTo(8.5, top + 16); c.lineTo(-8.5, top + 16); c.closePath(); c.fillStyle = g; c.fill();
  g = c.createLinearGradient(-24, top + 14, 24, top + 50); g.addColorStop(0, '#FFF0C8'); g.addColorStop(0.5, '#FFE08A'); g.addColorStop(1, '#F2B050');
  c.beginPath(); c.moveTo(-7.5, top + 13); c.bezierCurveTo(-13, top + 26, -20, top + 37, -25, top + 49); c.lineTo(25, top + 49);
  c.bezierCurveTo(20, top + 37, 13, top + 26, 7.5, top + 13); c.closePath(); c.fillStyle = g; c.fill();
  // Eraser end: a metal ferrule (brass or steel), then the cap wedge in the chosen colour.
  g = c.createLinearGradient(0, top + 176, 0, top + 190);
  if (skin.cap === 'brass') { g.addColorStop(0, '#FFE49A'); g.addColorStop(1, '#B98A2E'); } else { g.addColorStop(0, '#6B6478'); g.addColorStop(1, '#2A2533'); }
  c.beginPath(); c.moveTo(-10.5, top + 174); c.lineTo(10.5, top + 174); c.lineTo(0, top + 190); c.closePath(); c.fillStyle = g; c.fill();
  const cap = CAP_COLOURS[skin.cap] || CAP_COLOURS.none;
  g = c.createLinearGradient(-25, 0, 25, 0); g.addColorStop(0, cap[0]); g.addColorStop(0.42, cap[1]); g.addColorStop(1, cap[2]);
  c.beginPath(); c.moveTo(-25, top + 150); c.lineTo(25, top + 150); c.lineTo(10.5, top + 176); c.quadraticCurveTo(0, top + 180, -10.5, top + 176); c.closePath(); c.fillStyle = g; c.fill();
  // Barrel: the finish colour with the usual gloss.
  const by = top + 46, bh = 113;
  const PB = (PALETTE.pencil[skin.finish] || PALETTE.pencil.yellow).body;
  const faceted = skin.barrel === 'hex' || skin.barrel === 'tri';
  const br = faceted ? 3 : 10; // a faceted barrel has crisper corners than a round one
  g = c.createLinearGradient(-25, 0, 25, 0);
  g.addColorStop(0, PB[0]); g.addColorStop(0.2, PB[1]); g.addColorStop(0.6, PB[2]); g.addColorStop(1, PB[3]);
  c.beginPath(); c.roundRect(-25, by, 50, bh, br); c.fillStyle = g; c.fill();
  c.save(); c.beginPath(); c.roundRect(-25, by, 50, bh, br); c.clip();
  if (skin.barrel === 'hex') barrelFacets(c, by, bh, [-25, -17, -8, 8, 17, 25]);
  if (skin.barrel === 'tri') barrelFacets(c, by, bh, [-25, -8, 8, 25]);
  c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(-20, by + 6, 6, bh - 14);
  c.fillStyle = 'rgba(120,50,10,.18)'; c.fillRect(14, by, 11, bh);
  c.fillStyle = '#F0F0F0'; c.fillRect(-25, by, 50, 6);
  c.fillStyle = 'rgba(120,50,10,.25)'; c.fillRect(-25, by + bh - 14, 50, 14);
  drawPattern(c, skin.pattern, -25, by, 50, bh);
  // Wrap: none keeps the plain stripe; the other wraps sit above the face or below it.
  if (skin.wrap === 'none') { c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.roundRect(-14, by + 58, 28, 3, 1.5); c.fill(); }
  if (skin.wrap === 'band') { c.fillStyle = 'rgba(58,42,63,.55)'; c.fillRect(-25, by + 26, 50, 2.4); c.fillRect(-25, by + 31, 50, 2.4); }
  if (skin.wrap === 'tape') {
    c.fillStyle = 'rgba(255,156,192,.9)'; c.fillRect(-25, by + 13, 50, 11);
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.2;
    for (let x = -30; x < 30; x += 8) { c.beginPath(); c.moveTo(x, by + 24); c.lineTo(x + 8, by + 13); c.stroke(); }
  }
  if (skin.wrap === 'label') { c.fillStyle = '#FFFBF0'; c.fillRect(-13, by + 80, 26, 17); c.fillStyle = 'rgba(58,42,63,.35)'; c.fillRect(-9, by + 85, 18, 1.4); c.fillRect(-9, by + 89, 14, 1.4); }
  c.restore();
  eye(c, -10.5, top + 93, 5.8, 7.4, look, blink);
  eye(c, 10.5, top + 93, 5.8, 7.4, look, blink);
  smile(c, 0, top + 104.5, 6.4, 10);
  blush(c, -16.5, top + 103, 3.6); blush(c, 16.5, top + 103, 3.6);
}
// Eraser outline by shape: block (rounded square), round (pill), wedge (narrow top, wide foot).
// Faces of a hexagonal or triangular barrel: light on the left, a darker side, and a thin ridge at each edge.
function barrelFacets(c, by, bh, edges) {
  for (let i = 0; i < edges.length - 1; i++) {
    const shade = i % 2 === 0 ? 'rgba(255,255,255,.24)' : 'rgba(120,50,10,.24)';
    c.fillStyle = shade; c.fillRect(edges[i], by, edges[i + 1] - edges[i], bh);
  }
  c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.2;
  for (const x of edges.slice(1, -1)) { c.beginPath(); c.moveTo(x, by); c.lineTo(x, by + bh); c.stroke(); }
}
function eraserPath(c, shape, top, bh) {
  c.beginPath();
  if (shape === 'round') { c.roundRect(-28, top, 56, bh, 28); return; }
  if (shape === 'heart') {
    // A soft heart that fills the eraser box: two round lobes meeting in a point.
    c.moveTo(0, top + bh * 0.3);
    c.bezierCurveTo(-6, top - 2, -30, top + bh * 0.02, -28, top + bh * 0.4);
    c.bezierCurveTo(-26, top + bh * 0.66, -10, top + bh * 0.8, 0, top + bh);
    c.bezierCurveTo(10, top + bh * 0.8, 26, top + bh * 0.66, 28, top + bh * 0.4);
    c.bezierCurveTo(30, top + bh * 0.02, 6, top - 2, 0, top + bh * 0.3);
    c.closePath(); return;
  }
  if (shape === 'wedge') {
    c.moveTo(-19, top); c.lineTo(19, top); c.quadraticCurveTo(22, top, 24, top + 8); c.lineTo(31, top + bh - 12);
    c.quadraticCurveTo(31, top + bh, 22, top + bh); c.lineTo(-22, top + bh); c.quadraticCurveTo(-31, top + bh, -31, top + bh - 12);
    c.lineTo(-24, top + 8); c.quadraticCurveTo(-22, top, -19, top); c.closePath(); return;
  }
  c.roundRect(-28, top, 56, bh, 19);
}
function eraserBody(c, blink, look, skin) {
  const PE = PALETTE.eraser[skin.sleeve] || PALETTE.eraser.pearl;
  const top = -94, bh = 82;
  for (const s of [-1, 1]) {
    const lx = s < 0 ? -18 : 8;
    const g = c.createLinearGradient(lx, 0, lx + 10, 0); g.addColorStop(0, PE.cap[0]); g.addColorStop(0.55, PE.cap[1]); g.addColorStop(1, PE.cap[2]);
    c.beginPath(); c.roundRect(lx, -17, 10, 19, 4.5); c.fillStyle = g; c.fill();
  }
  let g = c.createLinearGradient(-28, top - 2, 28, top + bh); g.addColorStop(0, PE.body[0]); g.addColorStop(0.3, PE.body[1]); g.addColorStop(0.68, PE.body[2]); g.addColorStop(1, PE.body[3]);
  eraserPath(c, skin.shape, top, bh); c.fillStyle = g; c.fill();
  c.save(); eraserPath(c, skin.shape, top, bh); c.clip();
  const hg = c.createRadialGradient(-12, top + 11, 1, -12, top + 11, 26); hg.addColorStop(0, 'rgba(255,255,255,.55)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = hg; c.fillRect(-30, top, 40, 38);
  drawPattern(c, skin.pattern, -30, top, 60, 57);
  // Collar: the sleeve band (default), a paper sleeve, or a metal ferrule.
  if (skin.collar === 'paper') {
    c.fillStyle = '#FFF7E3'; c.fillRect(-30, top + 57, 60, 16);
    c.strokeStyle = 'rgba(120,90,50,.35)'; c.lineWidth = 0.8;
    for (let y = top + 60; y < top + 73; y += 3) { c.beginPath(); c.moveTo(-30, y); c.lineTo(30, y); c.stroke(); }
  } else if (skin.collar === 'silver' || skin.collar === 'copper') {
    g = c.createLinearGradient(-28, 0, 28, 0);
    if (skin.collar === 'silver') { g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.45, '#C9D0DA'); g.addColorStop(1, '#8C97A8'); }
    else { g.addColorStop(0, '#FFD2B0'); g.addColorStop(0.45, '#D98A55'); g.addColorStop(1, '#9A5224'); }
    c.fillStyle = g; c.fillRect(-30, top + 57, 60, 16);
  } else {
    g = c.createLinearGradient(-28, 0, 28, 0); g.addColorStop(0, PE.band[0]); g.addColorStop(0.45, PE.band[1]); g.addColorStop(1, PE.band[2]);
    c.fillStyle = g; c.fillRect(-30, top + 57, 60, 16);
  }
  c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-30, top + 59.3, 60, 2.2);
  // Stamp on the upper sleeve.
  if (skin.stamp === 'ring') { c.beginPath(); c.arc(15, top + 14, 5, 0, TAU); c.lineWidth = 1.6; c.strokeStyle = 'rgba(196,74,58,.8)'; c.stroke(); }
  if (skin.stamp === 'tag') {
    c.beginPath(); c.roundRect(10, top + 20, 11, 7, 1.5); c.fillStyle = '#FFE97A'; c.fill(); c.lineWidth = 1; c.strokeStyle = '#3A2A3F'; c.stroke();
    c.beginPath(); c.arc(11.8, top + 23.5, 0.9, 0, TAU); c.fillStyle = '#3A2A3F'; c.fill();
  }
  c.restore();
  eye(c, -10.5, top + 31, 5.9, 7.3, look, blink);
  eye(c, 10.5, top + 31, 5.9, 7.3, look, blink);
  smile(c, 0, top + 41.5, 4.9, 8.5);
  blush(c, -18, top + 40, 3.4); blush(c, 18, top + 40, 3.4);
  c.beginPath(); c.moveTo(-23, top + 25); c.quadraticCurveTo(-25.5, top + 38, -22.5, top + 51); c.lineWidth = 2.6; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.45)'; c.stroke();
}

/* Animation state per character: landing squash, walking, blinking, tilt. */
function updateCharAnim(kind, p, a, dt, now, activeTool) {
  const landed = p.onGround && !a.ground;
  a.ground = !!p.onGround;
  if (landed) {
    a.squash = 1;
    if (kind === 'pencil') buzzPhones('land');
    FX.worldBurst(p.x, p.y, { count: 6, speed: 2.2, life: 0.4, colors: ['#F1E2C2', '#FFF6E2', '#E9D2A6'], size: 2.2, grav: 12, lift: 0.4 });
  }
  a.squash *= Math.exp(-dt * 11);
  const spd = Math.abs(p.vx || 0);
  a.moving = spd > 0.2 && !!p.onGround;
  if (spd > 0.2) a.face = p.vx > 0 ? 1 : -1;
  if (a.moving) a.walk += dt * spd * 4;
  if (now > a.blinkAt) { a.blinkEnd = now + 130; a.blinkAt = now + 2200 + Math.random() * 2400; }
  a.blink = now < a.blinkEnd ? 1 : 0;
  let target = 0;
  if (activeTool) target = kind === 'pencil' ? -0.12 + Math.sin(now * 0.03) * 0.05 : Math.sin(now * 0.02) * 0.12;
  else if (a.moving) target = Math.sin(a.walk) * 0.06;
  a.tilt += (target - a.tilt) * Math.min(1, dt * 12);
}
// Bold cartoon outline: each character is drawn into a small offscreen sprite,
// a plum silhouette copy is stamped around it, then the colored sprite goes on top.
const SPR_W = 80, SPR_H = 200, SPR_S = 2, OUT_W = 1.8;
const OUT_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.71, 0.71], [-0.71, 0.71], [0.71, -0.71], [-0.71, -0.71]];
const SPR = {};
function sprite(kind) {
  if (!SPR[kind]) {
    const c = document.createElement('canvas'); c.width = SPR_W * SPR_S; c.height = SPR_H * SPR_S;
    const t = document.createElement('canvas'); t.width = c.width; t.height = c.height;
    SPR[kind] = { c, cx: c.getContext('2d'), t, tx: t.getContext('2d') };
  }
  return SPR[kind];
}
function renderSprite(kind, blink, look) {
  const s = sprite(kind), c = s.cx;
  const skin = SKIN[kind];
  const key = blink + ',' + look + ',' + JSON.stringify(skin);
  if (s.key === key) return; // only re-render when the blink or facing state changes
  s.key = key;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, s.c.width, s.c.height);
  // Local units: x from -40..40, y from -197..3 (feet at y=3).
  c.setTransform(SPR_S, 0, 0, SPR_S, 40 * SPR_S, 197 * SPR_S);
  if (kind === 'pencil') pencilBody(c, blink, look, skin); else eraserBody(c, blink, look, skin);
  const tx = s.tx;
  tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'source-over';
  tx.clearRect(0, 0, s.t.width, s.t.height); tx.drawImage(s.c, 0, 0);
  tx.globalCompositeOperation = 'source-in'; tx.fillStyle = '#3A2A3F'; tx.fillRect(0, 0, s.t.width, s.t.height);
  tx.globalCompositeOperation = 'source-over';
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
// Scale for a character's entrance at the start of a level: a small overshoot, then it settles.
function entrancePop(now, kind, dying = 0) {
  const u = (now - Math.max(introAt, respawnAt) - (kind === 'pencil' ? 0 : 120)) / 480;
  if (dying > 0) return Math.max(0.0001, 1 - dying);
  if (!introAt || u >= 1) return 1;
  if (u <= 0) return 0.0001;
  const c1 = 1.70158, c3 = c1 + 1;
  return Math.max(0.0001, 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2));
}
function drawPlayer(kind, p, a, o, now, offX, active, dying = 0) {
  const { x: ox, y: oy, t } = o;
  const k = t / 126;
  const x = ox + (p.x + offX) * t, y = oy + p.y * t;
  // Ground shadow: drawn on the floor below, strongest when standing and fading as the gap grows.
  const gap = groundGap(p);
  if (gap !== null) {
    const shade = Math.max(0, 1 - gap / 1.6);
    if (shade > 0.02) {
      ctx.save();
      ctx.translate(x, oy + (p.y + gap) * t + t * 0.02); ctx.scale(1, 0.2);
      const sr = t * 0.55 * (0.55 + 0.45 * shade) * (1 - a.squash * 0.15);
      const sg = ctx.createRadialGradient(0, 0, sr * 0.1, 0, 0, sr);
      sg.addColorStop(0, `rgba(58,42,63,${(0.42 * shade).toFixed(3)})`); sg.addColorStop(1, 'rgba(58,42,63,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, sr, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  // Body with breathing, squash and tilt.
  const breathe = Math.sin(now * 0.0032 + (kind === 'pencil' ? 0 : 2)) * 0.012;
  // A win is a little bounce; at the start of a level each character pops in with a small overshoot.
  const cheer = gameState && gameState.won ? Math.abs(Math.sin(now * 0.009 + (kind === 'pencil' ? 0 : 1.2))) * t * 0.3 : 0;
  const pop = entrancePop(now, kind, dying);
  const hop = (a.moving ? Math.abs(Math.sin(a.walk)) * t * 0.05 : 0) + cheer;
  // While drawing or rubbing: the Pencil bobs as it writes, the Eraser scrubs side to side.
  const work = active ? Math.abs(Math.sin(now * (kind === 'pencil' ? 0.03 : 0.02))) * t * 0.035 : 0;
  const scrub = active && kind === 'eraser' ? Math.sin(now * 0.02) * t * 0.07 : 0;
  ctx.save();
  ctx.translate(x + scrub, y - hop - work);
  ctx.rotate(a.tilt + dying * TAU * 1.25); // a dying character spins out
  ctx.scale(a.face * k * pop * (1 - a.squash * 0.12 + breathe), k * pop * (1 + a.squash * 0.16 - breathe));
  // Eyes follow the way the character is going, and wander a little when it stands still.
  // Quarter steps keep the sprite cache hitting, so the idle wander does not re-draw the character every frame.
  const look = a.moving ? a.face * 1.0 : Math.round(Math.sin(now * 0.0011 + (kind === 'pencil' ? 0 : 2.1)) * 0.7 * 4) / 4;
  renderSprite(kind, a.blink, look);
  const sp = sprite(kind);
  for (const [dx, dy] of OUT_DIRS) ctx.drawImage(sp.t, -40 + dx * OUT_W, -197 + dy * OUT_W, SPR_W, SPR_H);
  ctx.drawImage(sp.c, -40, -197, SPR_W, SPR_H);
  ctx.restore();
}

/* Dust motes: warm specks that drift and shimmer over the board, so the page never sits still. */
const MOTES = [];
for (let i = 0; i < 34; i++) MOTES.push({ x: (i * 0.7547) % 1, y: (i * 0.5698) % 1, r: 0.03 + (i % 4) * 0.012, v: 0.012 + (i % 5) * 0.006, ph: i * 1.7 });
function drawMotes(now, ox, oy, t, W, H) {
  ctx.save();
  ctx.beginPath(); ctx.rect(ox, oy, W * t, H * t); ctx.clip();
  for (const m of MOTES) {
    const sec = now / 1000;
    const px = ((m.x + Math.sin(sec * 0.4 + m.ph) * 0.02) % 1 + 1) % 1;
    const py = ((m.y - sec * m.v) % 1 + 1) % 1;
    const a = 0.28 + 0.22 * Math.sin(sec * 2.1 + m.ph);
    ctx.globalAlpha = Math.max(0.05, a);
    ctx.fillStyle = '#FFF6D8';
    ctx.beginPath(); ctx.arc(ox + px * W * t, oy + py * H * t, m.r * t, 0, TAU); ctx.fill();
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
for (let i = 0; i < 12; i++) DOODLES.push({ x: (i * 0.618) % 1, y: 0.08 + ((i * 0.377) % 0.84), s: 0.42 + ((i * 0.37) % 0.5), k: i % 3, v: 0.006 + (i % 4) * 0.003, a: 0.07 + (i % 3) * 0.03 });
function doodlePath(c, k) {
  c.beginPath();
  if (k === 0) { for (let j = 0; j < 10; j++) { const r = j % 2 ? 0.45 : 1; const an = -Math.PI / 2 + j * Math.PI / 5; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); } c.closePath(); }
  else if (k === 1) { c.moveTo(0, 0.35); c.bezierCurveTo(-1.1, -0.2, -0.4, -1.0, 0, -0.45); c.bezierCurveTo(0.4, -1.0, 1.1, -0.2, 0, 0.35); }
  else { for (let j = 0; j <= 36; j++) { const an = j * 0.3, r = 0.05 + j * 0.02; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); } }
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
function drawTv(now) {
  if (boardDirty) rebuildBoard();
  const V = currentView();
  currentGrid = V.grid || null;
  const o = origin();
  const { x: ox, y: oy, t } = o;
  const shake = FX.shakeNow();
  const sx = shake > 0.01 ? (Math.random() * 2 - 1) * shake * t * 0.2 : 0;
  const sy = shake > 0.01 ? (Math.random() * 2 - 1) * shake * t * 0.2 : 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bgCanvas, 0, 0);
  drawParallax(now, ox, oy, t, LEVELS[currentLevel].width, LEVELS[currentLevel].height);
  ctx.save();
  ctx.translate(sx, sy);
  drawDynamicTiles(V, now, ox, oy, t);
  drawInk(V, ox, oy, t);
  const LV = LEVELS[currentLevel];
  drawMotes(now, ox, oy, t, LV.width, LV.height);
  const pp = V.players.pencil, ep = V.players.eraser;
  const overlap = Math.abs(pp.x - ep.x) < 0.75 && Math.abs(pp.y - ep.y) < 0.9;
  const pOff = overlap ? -0.28 : 0, eOff = overlap ? 0.28 : 0;
  // A death spins both characters out over half a second; they pop back up at the start when the level resets.
  const dying = V.dead ? Math.min(1, Math.max(0, (now - deathAt) / 500)) : 0;
  drawPlayer('eraser', ep, charAnim.eraser, o, now, eOff, phoneInputs[1].rub && !!gameState, dying);
  drawPlayer('pencil', pp, charAnim.pencil, o, now, pOff, phoneInputs[0].draw && !!gameState, dying);
  drawIntroWipe(now, ox, oy, t, LV.width, LV.height);
  FX.drawWorld(ctx, ox, oy, t);
  ctx.restore();
  // Screen-space confetti.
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
  setText($('hudLevelName'), L.name.toUpperCase());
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
// Full-body preview for the phone's customize page and the TV's room screen: the sprite drawn in play, with its outline.
const PREVIEWS = new Map();
function characterSprite(kind, look) {
  const key = kind + '|' + JSON.stringify(look);
  if (PREVIEWS.has(key)) return PREVIEWS.get(key);
  const c = document.createElement('canvas'); c.width = SPR_W * SPR_S; c.height = SPR_H * SPR_S;
  const cx = c.getContext('2d');
  cx.setTransform(SPR_S, 0, 0, SPR_S, 40 * SPR_S, 197 * SPR_S);
  if (kind === 'pencil') pencilBody(cx, 0, 0, look); else eraserBody(cx, 0, 0, look);
  const t = document.createElement('canvas'); t.width = c.width; t.height = c.height;
  const tx = t.getContext('2d'); tx.drawImage(c, 0, 0);
  tx.globalCompositeOperation = 'source-in'; tx.fillStyle = '#3A2A3F'; tx.fillRect(0, 0, t.width, t.height);
  const sp = { c, t }; PREVIEWS.set(key, sp); return sp;
}
function drawCharacterPreview(cv, kind, look) {
  if (!cv) return;
  const sp = characterSprite(kind, cleanLook(kind, look));
  const c = cv.getContext('2d');
  c.clearRect(0, 0, cv.width, cv.height);
  const k = (cv.height - 16) / SPR_H;
  const w = SPR_W * k, h = SPR_H * k, x = (cv.width - w) / 2, y = cv.height - 8 - h;
  for (const [dx, dy] of OUT_DIRS) c.drawImage(sp.t, x + dx * OUT_W * k, y + dy * OUT_W * k, w, h);
  c.drawImage(sp.c, x, y, w, h);
}
function drawAllAvatars() {
  for (const [id, kind] of [['hudAvatarP', 'pencil'], ['hudAvatarE', 'eraser']]) {
    const cv = $(id);
    if (cv) { const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); drawAvatar(c, kind, cv.width / 2, cv.height / 2, cv.width / 2 - 3, SKIN[kind]); }
  }
}

/* Round character portrait used by the TV HUD, the phone role icon and the pad. */
function drawAvatar(c, kind, cx, cy, r, look) {
  // The look picks the colours from PALETTE; an unknown look falls back to the default.
  const pal = PALETTE[kind][paletteKey(kind, cleanLook(kind, look))];
  c.save();
  c.beginPath(); c.arc(cx, cy, r, 0, TAU);
  const g = c.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.05, cx, cy, r);
  g.addColorStop(0, pal.body[0]); g.addColorStop(0.5, pal.body[1]); g.addColorStop(1, pal.body[3]);
  c.fillStyle = g; c.fill();
  c.lineWidth = Math.max(2.2, r * 0.13); c.strokeStyle = '#3A2A3F'; c.stroke();
  c.beginPath(); c.arc(cx, cy, r - r * 0.07, 0, TAU);
  c.lineWidth = Math.max(1, r * 0.04); c.strokeStyle = 'rgba(255,251,240,.9)'; c.stroke();
  c.beginPath(); c.arc(cx, cy, r - c.lineWidth, 0, TAU); c.clip();
  c.translate(cx, cy);
  const s = r / 23; c.scale(s, s);
  if (kind === 'pencil') {
    c.translate(0, 1);
    c.beginPath(); c.moveTo(-2.7, 19); c.lineTo(2.7, 19); c.lineTo(0, 25); c.closePath(); c.fillStyle = '#3A2A3F'; c.fill();
    c.beginPath(); c.moveTo(-5.2, 9); c.lineTo(5.2, 9); c.lineTo(2.8, 17); c.lineTo(-2.8, 17); c.closePath(); c.fillStyle = '#FFE7B5'; c.fill();
    const b = c.createLinearGradient(-6, 0, 6, 0); b.addColorStop(0, pal.body[0]); b.addColorStop(0.55, pal.body[1]); b.addColorStop(1, pal.body[2]);
    c.fillStyle = b; c.beginPath(); c.roundRect(-5.4, -15, 10.8, 25, 2.5); c.fill();
    c.fillStyle = 'rgba(110,55,15,.2)'; c.fillRect(1.9, -14, 1.4, 23);
    c.fillStyle = pal.body[2]; c.fillRect(-5.2, -15, 10.4, 4);
  } else {
    c.translate(0, 1.5);
    c.fillStyle = '#FFF4F8';
    c.beginPath(); c.roundRect(-5, 9, 4.6, 8, 2); c.fill(); c.beginPath(); c.roundRect(1, 9, 4.6, 8, 2); c.fill();
    const b = c.createLinearGradient(-9, -11, 9, 11); b.addColorStop(0, pal.body[0]); b.addColorStop(0.55, pal.body[1]); b.addColorStop(1, pal.body[2]);
    c.fillStyle = b; c.beginPath(); c.roundRect(-10, -11, 20, 22, 6); c.fill();
    c.save(); c.beginPath(); c.roundRect(-10, -11, 20, 22, 6); c.clip();
    const band = c.createLinearGradient(-10, 0, 10, 0); band.addColorStop(0, pal.band[0]); band.addColorStop(1, pal.band[2]);
    c.fillStyle = band; c.fillRect(-11, 3, 22, 6.5);
    c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-11, 4.2, 22, 1.4);
    c.restore();
  }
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
  const gi = [gamepadIntent(pads[0]), gamepadIntent(pads[1])];
  if (startEdge.update((gi[0] && gi[0].start) || (gi[1] && gi[1].start))) userPause = !userPause;
  // A tip card holds the level so it can be read; any press from either player closes it at once.
  if (tipHoldsLevel() && [0, 1].some((s) => { const i = phoneInputs[s]; return i && (i.left || i.right || i.draw || i.rub); })) showNextTip();
  if (!gameState || pausedByUser || pausedByDrop || tipHoldsLevel() || clearScreen || levelSelect) { simClock.reset(); return; }
  const mp = mergeIntent(phoneInputs[0], gi[0]), me = mergeIntent(phoneInputs[1], gi[1]);
  const inputs = {
    pencil: { left: mp.left, right: mp.right, draw: phoneInputs[0].draw, rub: false, pause: false, drawStroke: phoneInputs[0].drawStroke || [] },
    eraser: { left: me.left, right: me.right, draw: false, rub: phoneInputs[1].rub, pause: false, rubStroke: phoneInputs[1].rubStroke || [] },
    pause: false,
  };
  // Whole fixed steps for the real time this frame took; step() ignores input once the level is won or dead.
  const n = simClock.advance(frameSeconds);
  const wasDead = gameState.dead;
  for (let i = 0; i < n; i++) { step(gameState, inputs, SIM_STEP); handleSimEvents(now); }
  if (!wasDead && gameState.dead) deathAt = now;
  if (wasDead && !gameState.dead) respawnAt = now;
  if (gameState.won && !clearScreen) { clearScreen = true; showClear(); }
  if (now - lastHudAt > 100) { lastHudAt = now; broadcastHud(); }
  const moving = gameState.players.pencil.vx !== 0 || gameState.players.eraser.vx !== 0;
  if (moving && now - lastStepAt > 260) { lastStepAt = now; audio.sfx('step'); }
}
function handleSimEvents(now) {
  const s = gameState;
  const P = s.players.pencil, E = s.players.eraser;
  for (const ev of s.events) {
    if (BUZZ_FOR_EVENT[ev]) buzzPhones(BUZZ_FOR_EVENT[ev]);
    if (ev === 'draw') { /* sparkles come from the stroke itself */ }
    else if (ev === 'rub') {
      if (now - lastRubSfx > 110) { lastRubSfx = now; audio.sfx('rub'); }
    }
    else if (ev === 'pop') { audio.sfx('pop'); FX.setShake(0.12); boardDirty = true; }
    else if (ev === 'portal') { audio.sfx('chime'); for (const pl of [P, E]) FX.worldBurst(pl.x, pl.y - 0.5, { count: 10, speed: 2.2, colors: ['#9B7BFF', '#5EE2D0', '#FFFFFF'], life: 0.5, shape: 'star', size: 2.2, grav: 0, lift: 0.4 }); }
    else if (ev === 'bounce') { audio.sfx('plate'); FX.worldBurst(P.x, P.y + 0.1, { count: 9, speed: 2.6, colors: ['#FF9B82', '#FFFFFF'], life: 0.45, shape: 'circle', size: 2.2, grav: 4, lift: 0.6 }); }
    else if (ev === 'hop') { audio.sfx('plate'); FX.worldBurst(P.x, P.y + 0.1, { count: 6, speed: 1.6, colors: ['#FFFFFF', '#E9DDF5'], life: 0.35, shape: 'circle', size: 2, grav: 6 }); }
    else if (ev === 'plate') { audio.sfx('plate'); FX.worldBurst(P.x, P.y, { count: 8, speed: 2, colors: ['#FFE08A', '#FFFFFF'], life: 0.5, shape: 'star', size: 2.4, grav: 5 }); }
    else if (ev === 'gate') { audio.sfx('gate'); boardDirty = true; FX.worldBurst(E.x, E.y, { count: 10, speed: 2.4, colors: ['#8ED2FF', '#FFFFFF'], life: 0.6, shape: 'star', size: 2.4, grav: 4 }); }
    else if (ev === 'death') {
      audio.sfx('death'); FX.setShake(0.7);
      for (const pl of [P, E]) FX.worldBurst(pl.x, pl.y, { count: 22, speed: 5, colors: ['#FF8FB1', '#FFC24B', '#FFFFFF', '#8ED2FF'], life: 0.9, shape: 'star', size: 3, grav: 14, lift: 3 });
    }
    else if (ev === 'clear') {
      for (const pl of [P, E]) FX.worldBurst(pl.x, pl.y, { count: 26, speed: 4.5, colors: ['#FFC24B', '#FF8FB1', '#8ED2FF', '#FFFFFF'], life: 1.1, shape: 'heart', size: 3.2, grav: 4, lift: 3 });
    }
    else if (ev === 'empty_ink' || ev === 'empty_dust') {
      if (now - lastEmptySfx > 600) { lastEmptySfx = now; audio.sfx('empty'); vibrate(120); }
    }
    else if (ev === 'fall') {
      for (const pl of [P, E]) FX.worldBurst(pl.x, pl.y, { count: 8, speed: 2, colors: ['#F1E2C2', '#E9D2A6'], life: 0.5, size: 2.4, grav: 14, lift: 0.5 });
      FX.setShake(0.25);
    }
  }
  // Falling paper that disappeared this frame: burst where it was.
  const cur = new Set();
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (s.grid[y][x] === 'f') cur.add(x + ',' + y);
  for (const k of prevFallKeys) {
    if (!cur.has(k)) {
      const [x, y] = k.split(',').map(Number);
      FX.worldBurst(x + 0.5, y + 0.5, { count: 16, speed: 3.4, colors: ['#F7E2B4', '#D9B06E', '#FFFFFF'], life: 0.7, size: 3, grav: 16, lift: 1 });
    }
  }
  prevFallKeys = cur;
  // Drawing and rubbing sparkle at the active tip.
  if (phoneInputs[0].draw && s.inkStrokes.length) {
    const last = s.inkStrokes[s.inkStrokes.length - 1];
    if (last && last.length && Math.random() < 0.6) {
      const tip = last[last.length - 1];
      FX.worldBurst(tip.x, tip.y, { count: 1, speed: 1.1, life: 0.35, colors: ['#FFE08A', '#FFFFFF'], size: 1.8, grav: -1, lift: 0.6 });
    }
  }
  if (phoneInputs[1].rub && Math.random() < 0.5) {
    FX.worldBurst(E.x, E.y - 0.1, { count: 1, speed: 1.2, life: 0.45, colors: ['#FFFFFF', '#FFD9E6', '#CFE9FF'], size: 2, grav: 4, lift: 0.5 });
  }
}

function tvLoop(now) {
  requestAnimationFrame(tvLoop);
  const realDt = (now - lastTime) / 1000;
  const dt = Math.min(0.05, realDt);
  lastTime = now;
  frameDt = dt || 1 / 60;
  if (canvas.width < 4) return;

  // Pause: latched by the phone Pause buttons; also held while a phone is missing.
  const wantUserPause = userPause;
  if (wantUserPause !== pausedByUser) {
    pausedByUser = wantUserPause;
    broadcast({ type: 'paused', paused: pausedByUser || pausedByDrop, user: pausedByUser });
  }

  runSimulation(now, realDt);

  // Character and world animation.
  if (!gameState || (!pausedByUser && !pausedByDrop)) {
    const V = currentView();
    updateCharAnim('pencil', V.players.pencil, charAnim.pencil, dt, now, phoneInputs[0].draw && !!gameState);
    updateCharAnim('eraser', V.players.eraser, charAnim.eraser, dt, now, phoneInputs[1].rub && !!gameState);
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
function renderLookPanel() {
  const role = phoneChar;
  const layers = Object.keys(LOOK_PARTS[role]);
  if (!phoneLayer || !layers.includes(phoneLayer)) phoneLayer = layers[0];
  const swatchLayer = role === 'pencil' ? 'finish' : 'sleeve';
  setText($('lookTitle'), T('lookPageTitle'));
  setText($('lookDone'), T('readyBtn'));
  drawCharacterPreview($('lookPreview'), role, phoneLook);
  const tabs = $('lookTabs'), opts = $('lookOpts');
  tabs.innerHTML = ''; opts.innerHTML = '';
  for (const layer of layers) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lookChip';
    b.textContent = labelOf(PART_LABELS, layer);
    b.setAttribute('aria-pressed', String(layer === phoneLayer));
    b.addEventListener('click', () => { phoneLayer = layer; renderLookPanel(); });
    tabs.appendChild(b);
  }
  // Finishes, sleeves and ink colours are shown as colour swatches; the other layers as text chips.
  const swatchy = phoneLayer === swatchLayer || phoneLayer === 'ink';
  opts.className = swatchy ? 'swatches' : 'chips';
  for (const part of LOOK_PARTS[role][phoneLayer]) {
    const b = document.createElement('button');
    const label = labelOf(OPT_LABELS, part);
    b.type = 'button'; b.setAttribute('aria-label', label);
    b.setAttribute('aria-pressed', String(phoneLook[phoneLayer] === part));
    if (phoneLayer === 'ink') {
      b.className = 'swatch';
      b.style.background = INK_COLOURS[part];
    } else if (phoneLayer === swatchLayer) {
      b.className = 'swatch';
      const stops = PALETTE[role][part].body;
      b.style.background = `linear-gradient(160deg, ${stops[0]}, ${stops[2]})`;
    } else {
      b.className = 'lookChip'; b.textContent = label;
    }
    b.addEventListener('click', () => { phoneLook = { ...phoneLook, [phoneLayer]: part }; saveLook(); scheduleLookSend(); renderLookPanel(); });
    opts.appendChild(b);
  }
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
  document.querySelectorAll('.langChip').forEach((b) => b.classList.toggle('on', b.dataset.lang === lang));
  if (!ws && !phoneChar) showPhoneMsg(T('enterCode'));
  updatePadLabels();
}
function updatePadLabels() {
  const isP = phoneChar === 'pencil';
  setText($('padActionLabel'), isP ? T('draw') : T('erase'));
  setText($('padLevelName'), `${T('level')} ${phoneLevel}${phoneLevelName ? ' · ' + phoneLevelName : ''}`);
}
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
    stroke = [pointOf(e)];
    livePadStroke = stroke;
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
    window.__padStroke = stroke;
    drawPadPreview(performance.now());
  };
  const end = (e) => {
    if (!active) return;
    active = false;
    phoneInputState.draw = false; phoneInputState.rub = false;
    if (e && e.cancelable) e.preventDefault();
    padOrigin = null;
    const s = stroke.slice();
    if (s.length >= 2 && ws && ws.readyState === 1) {
      const type = phoneChar === 'pencil' ? 'draw' : 'rub';
      ws.send(JSON.stringify({ type, slot: phoneSlot, id: ++strokeId, stroke: s }));
      buzz('stroke');
    }
    stroke = [];
    livePadStroke = stroke;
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
  const me = myPos();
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
  document.querySelectorAll('.langChip').forEach((b) => b.addEventListener('click', () => { lang = b.dataset.lang; saveLang(); applyLangPhone(); }));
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
    if (now - lastPad > 33 && phoneChar) { lastPad = now; drawPadPreview(now); }
  };
  requestAnimationFrame(padLoop);
  refreshPhoneTexts();
  drawPadPreview(performance.now());
}

/* ================= boot ================= */
function initTv() {
  $('tv').hidden = false;
  $('phone').hidden = true;
  $('tvSoundBtn').addEventListener('click', () => setSound(!soundOn));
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

audio.init(soundOn, loadVolumes());
armAudio();
refreshSoundButtons();
if (mode === 'tv') initTv(); else initPhone();
