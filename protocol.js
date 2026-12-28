// Shared message routing between the room relay and the TV page.

// Return { slot, msg } when a TV message carries a phone command, else null.
export function extractPhoneMessage(msg) {
  if (!msg || typeof msg !== "object") return null;
  if (msg.type === "phone") {
    const inner = msg.msg || msg.payload || msg;
    return { slot: msg.slot, msg: inner };
  }
  if (msg.type === "input" || msg.type === "next" || msg.type === "select" || msg.type === "pause" || msg.type === "draw" || msg.type === "rub" || msg.type === "retry") {
    return { slot: msg.slot, msg };
  }
  return null;
}

// Copy a phone input message into the TV's per-slot input table.
export function padPointToWorld(clientX, clientY, rect, myPos) {
  const scale = rect.width / 6;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  return {
    x: myPos.x + (clientX - cx) / scale,
    y: myPos.y + (clientY - cy) / scale,
  };
}
export function worldToPadPixel(wx, wy, rect, myPos) {
  const scale = rect.width / 6;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  return {
    px: cx + (wx - myPos.x) * scale,
    py: cy + (wy - myPos.y) * scale,
  };
}
export function applyPhoneInput(phoneInputs, slot, msg) {
  if (slot !== 0 && slot !== 1) return false;
  if (!msg || msg.type !== "input") return false;
  phoneInputs[slot] = {
    left: !!msg.left,
    right: !!msg.right,
    draw: !!msg.draw,
    rub: !!msg.rub,
    pause: !!msg.pause,
    drawStroke: Array.isArray(msg.drawStroke) ? msg.drawStroke : [],
    rubStroke: Array.isArray(msg.rubStroke) ? msg.rubStroke : [],
  };
  return true;
}
