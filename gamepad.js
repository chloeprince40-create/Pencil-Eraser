// gamepad.js — reads standard-layout gamepads on the TV through the Gamepad API.
// A gamepad acts as a controller for one player: gamepad 0 drives the Pencil (slot 0) and gamepad 1
// drives the Eraser (slot 1), merged with the phones' input. Gamepads can move the characters and
// pause the game. Drawing and rubbing need a pointer path, so they stay on the phones.
// The functions here are pure, so they can be tested without a browser.

export const GAMEPAD = {
  deadzone: 0.35,
  startButton: 9,        // Start / Menu: toggles pause
  dpadLeft: 14,
  dpadRight: 15,
};

// Intent from one gamepad snapshot ({ axes, buttons, mapping, connected }). Returns null when absent.
export function gamepadIntent(pad, opts = {}) {
  if (!pad || pad.connected === false || !Array.isArray(pad.buttons)) return null;
  const dz = opts.deadzone ?? GAMEPAD.deadzone;
  const pressed = (i) => !!(pad.buttons[i] && pad.buttons[i].pressed);
  const x = Array.isArray(pad.axes) && Number.isFinite(pad.axes[0]) ? pad.axes[0] : 0;
  return {
    left: pressed(GAMEPAD.dpadLeft) || x < -dz,
    right: pressed(GAMEPAD.dpadRight) || x > dz,
    start: pressed(GAMEPAD.startButton),
  };
}

// Only standard-layout pads are used, so button and axis numbers mean the same thing on every device.
export function readGamepads(list) {
  const out = [];
  if (!list || typeof list.length !== 'number') return out;
  for (let i = 0; i < list.length && out.length < 2; i++) {
    const p = list[i];
    if (p && p.connected !== false && (p.mapping === 'standard' || p.mapping === undefined)) out.push(p);
  }
  return out;
}

// The phone drives the character; the pad only fills in while the phone is neutral.
//
// The old rule OR-ed the two, which let a drifting stick (or a soft D-pad press) report `left` while
// the phone reported `right`. The simulation turns that into want = right - left = 0, so the player
// stood still with a finger firmly on the phone - it looked like the controls had died. A source that
// claims both directions at once is treated as no input, for the same reason.
export function mergeIntent(phone, pad) {
  const phoneLeft = !!(phone && phone.left), phoneRight = !!(phone && phone.right);
  if (phoneLeft !== phoneRight) return { left: phoneLeft, right: phoneRight };
  if (phoneLeft && phoneRight) return { left: false, right: false };
  const padLeft = !!(pad && pad.left), padRight = !!(pad && pad.right);
  if (padLeft === padRight) return { left: false, right: false };
  return { left: padLeft, right: padRight };
}

// Reports a press only on the frame the button goes down, so a held Start toggles pause once.
export class PressEdge {
  constructor() { this.down = false; }
  update(pressed) {
    const rising = !!pressed && !this.down;
    this.down = !!pressed;
    return rising;
  }
}

// §94 — stale input. A pad that is held while the game changes state (level start, death, respawn,
// pause, transition, disconnect) must not fire into the new state. The gate latches whatever is
// already down and keeps that channel off until the pad releases it once.
export function createPadGate() {
  const latch = [null, null];
  function reset(pads = []) {
    for (let i = 0; i < 2; i++) {
      const pad = pads[i];
      latch[i] = pad ? gamepadIntent(pad) : null;
    }
  }
  function filter(intent, index) {
    const l = latch[index];
    if (!l || !intent) return intent;
    const out = { ...intent };
    for (const key of ['left', 'right', 'start']) {
      if (!l[key]) continue;
      if (out[key]) out[key] = false;
      else l[key] = false;
    }
    return out;
  }
  function clear() { latch[0] = null; latch[1] = null; }
  return { reset, filter, clear };
}
