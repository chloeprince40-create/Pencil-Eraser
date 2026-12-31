// scripts/check-hud.mjs — headless probe for milestone 0 of the Midnight Reel spec (§10).
//
//   node scripts/check-hud.mjs [levelId]
//
// 1. The TV opens in review mode (?solo=1), so Tilly and Mo are on stage with no phones attached
//    (without it the screen is `room` and the cast is hidden).
// 2. The ink and dust meters are shares of the level's own budgets, not of the constants 5 and 4.
//
// Prints one line per check and exits non-zero on failure. Importing app.js leaves intervals
// running, so the probe exits explicitly once the checks are done.
import { installDom, pumpFrames } from './dom-shim.mjs';
import { LEVELS } from '../levels.js';
import { dustBudget, inkBudget } from '../game.js';

const levelArg = Math.max(1, Math.min(LEVELS.length, Number(process.argv[2]) || 1));
const level = LEVELS[levelArg - 1];
const failures = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '   ' + detail : ''}`);
  if (!ok) failures.push(name);
};

const { win, document } = installDom({ mode: 'tv', width: 1280, height: 720, query: `solo=1&level=${levelArg}` });
const save = { version: 2, levels: {} };
for (let id = 1; id <= 30; id++) save.levels[id] = { cleared: true, stars: 3, bestTime: 10 };
win.localStorage.setItem('pe_save_v2', JSON.stringify(save));
const errors = [];
await import('../app.js');
pumpFrames(win, 12, (e) => errors.push(e));

const screen = document.body.dataset.screen;
check('review mode starts the level, not the room screen', screen === 'play', `screen=${screen}`);
check('the TV ran without throwing', errors.length === 0, errors.slice(0, 1).map((e) => e.message).join(''));

const ink = inkBudget(level);
const dust = dustBudget(level);
const width = (id) => document.getElementById(id).style.width;
const text = (id) => document.getElementById(id).textContent;

check(`level ${level.id} budgets are the level's own`, ink === level.ink && dust === level.dust, `ink ${ink}, dust ${dust}`);
check('a full budget reads 100%', width('meterPFill') === '100.0%' && width('meterEFill') === '100.0%',
  `${width('meterPFill')} / ${width('meterEFill')}`);

if (!win.gameState) {
  check('the level state exists for the meter probe', false);
} else {
  win.gameState.meters.pencil = ink / 2;
  win.gameState.meters.eraser = dust / 4;
  pumpFrames(win, 2);
  check('half the ink reads 50% (not 5-based 60%)', width('meterPFill') === '50.0%', width('meterPFill'));
  check('a quarter of the dust reads 25% (not 4-based 31%)', width('meterEFill') === '25.0%', width('meterEFill'));
  check('the percentage labels agree', text('hudPctP') === '50%' && text('hudPctE') === '25%',
    `${text('hudPctP')} / ${text('hudPctE')}`);
}

// The phone HUD uses the same rule, so both screens agree about the same budget.
{
  const { win: pwin } = installDom({ mode: 'phone', width: 390, height: 844, query: 'solo=1&role=pencil' });
  const phoneErrors = [];
  pumpFrames(pwin, 8, (e) => phoneErrors.push(e));
  check('the phone client still boots in review mode', phoneErrors.length === 0,
    phoneErrors.slice(0, 1).map((e) => e.message).join(''));
}

process.exit(failures.length ? 1 : 0);
