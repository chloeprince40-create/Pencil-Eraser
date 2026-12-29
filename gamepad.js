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

// OR the phone's directions with the gamepad's directions.
export function mergeIntent(phone, pad) {
  return {
    left: !!(phone && phone.left) || !!(pad && pad.left),
    right: !!(phone && phone.right) || !!(pad && pad.right),
  };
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
