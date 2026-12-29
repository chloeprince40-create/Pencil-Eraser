// Test helper: applies a phone stroke with the same rules as the TV (game.js applyStrokeToState).
import { applyStrokeToState } from '../game.js';
export function applyStroke(state, slot, stroke) {
  return applyStrokeToState(state, slot, stroke);
}
