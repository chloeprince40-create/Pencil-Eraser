// events.js — the one place the game says what happened (§71–72 of the animation brief).
//
// Agents used to react to the same action independently: the TV played a sound in one branch, threw
// particles in another, and the character animator guessed from velocity. That is why they drifted
// out of sync. Now every action is announced once, with a semantic name, and the animation, the
// particles, the camera, the audio and the environment all subscribe to it.
//
// The bus is deliberately synchronous and dependency-free: it runs in the browser, on the TV loop,
// and in Node under `node --test`. Listeners are called in subscription order; a listener that
// throws can never stop the others.

export const EV = Object.freeze({
  PLAYER_WALK: 'PLAYER_WALK',
  PLAYER_RUN: 'PLAYER_RUN',
  PLAYER_TURN: 'PLAYER_TURN',
  PLAYER_JUMP: 'PLAYER_JUMP',
  PLAYER_LAND: 'PLAYER_LAND',
  PLAYER_HARD_LAND: 'PLAYER_HARD_LAND',
  PLAYER_DEATH: 'PLAYER_DEATH',
  PLAYER_RESPAWN: 'PLAYER_RESPAWN',
  PENCIL_DRAW_START: 'PENCIL_DRAW_START',
  PENCIL_DRAW: 'PENCIL_DRAW',
  PENCIL_DRAW_END: 'PENCIL_DRAW_END',
  PENCIL_DRAW_FAIL: 'PENCIL_DRAW_FAIL',
  ERASER_START: 'ERASER_START',
  ERASER_ERASE: 'ERASER_ERASE',
  ERASER_END: 'ERASER_END',
  ERASER_LOW_DUST: 'ERASER_LOW_DUST',
  PAPER_TEAR: 'PAPER_TEAR',
  GATE_OPEN: 'GATE_OPEN',
  GATE_CLOSE: 'GATE_CLOSE',
  SWITCH_PRESS: 'SWITCH_PRESS',
  PORTAL_ENTER: 'PORTAL_ENTER',
  PORTAL_EXIT: 'PORTAL_EXIT',
  DOOR_OPEN: 'DOOR_OPEN',
  BOUNCE: 'BOUNCE',
  LEVEL_START: 'LEVEL_START',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  CHAPTER_START: 'CHAPTER_START',
  CHAPTER_COMPLETE: 'CHAPTER_COMPLETE',
  PARTNER_LOOK: 'PARTNER_LOOK',
  COLLECT: 'COLLECT',          // §5: a lost frame was picked up
  IDLE_GAG: 'IDLE_GAG',
});

export const ALL_EVENTS = Object.freeze(Object.values(EV));

// The vocabulary of the event record. Keeping it small is the point: an event is a fact, not a
// script. Anything a listener needs beyond this is read from the live game state.
const FIELDS = ['kind', 'x', 'y', 'dir', 'power', 'slot'];

export function createBus() {
  const subs = new Map();     // event name -> [fn]
  const all = [];             // listeners for '*'
  const log = [];             // recent events, for the audit overlay and for tests
  const LOG_MAX = 120;
  let seq = 0;

  function normalize(type, payload) {
    const ev = { type, seq: ++seq, at: 0 };
    if (payload && typeof payload === 'object') {
      for (const f of FIELDS) if (payload[f] !== undefined) ev[f] = payload[f];
    }
    return ev;
  }

  function on(type, fn) {
    if (typeof fn !== 'function') return () => {};
    if (type === '*') { all.push(fn); return () => { const i = all.indexOf(fn); if (i >= 0) all.splice(i, 1); }; }
    if (!subs.has(type)) subs.set(type, []);
    const list = subs.get(type);
    list.push(fn);
    return () => { const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); };
  }

  function emit(type, payload, now) {
    const ev = normalize(type, payload);
    ev.at = typeof now === 'number' ? now : Date.now();
    log.push(ev);
    if (log.length > LOG_MAX) log.splice(0, log.length - LOG_MAX);
    const list = subs.get(type);
    if (list) for (const fn of list.slice()) { try { fn(ev); } catch (e) { /* a listener must never break the frame */ } }
    for (const fn of all.slice()) { try { fn(ev); } catch (e) { /* same */ } }
    return ev;
  }

  // Emit a batch (the simulation hands a list of its own events each frame).
  function emitAll(events, now) {
    if (!events || !events.length) return [];
    return events.map((e) => (typeof e === 'string' ? emit(e, null, now) : emit(e.type, e, now)));
  }

  function recent(n = 12) { return log.slice(-n); }
  function count(type) { return log.reduce((k, e) => k + (e.type === type ? 1 : 0), 0); }
  function clear() { log.length = 0; }

  return { on, emit, emitAll, recent, count, clear, get seq() { return seq; }, get size() { return log.length; } };
}

// One bus for the game. Modules import it rather than threading a parameter through every call,
// and tests can make their own with createBus().
export const bus = createBus();
