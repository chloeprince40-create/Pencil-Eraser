// Milestone 0 of the Midnight Reel spec (§10): the two "fix first" items, checked headlessly.
//
// The probe boots the real client in a DOM shim and exits on its own, because importing app.js
// leaves its intervals running; spawning it is the same pattern as tests/audit.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const probe = fileURLToPath(new URL("../scripts/check-hud.mjs", import.meta.url));

function run(level) {
  const res = spawnSync(process.execPath, [probe, String(level)], { encoding: "utf8", timeout: 60000 });
  return { code: res.status, out: `${res.stdout || ""}${res.stderr || ""}` };
}

test("the HUD and the review mode pass the milestone 0 probe", () => {
  const { code, out } = run(1);
  assert.equal(code, 0, out);
  assert.match(out, /review mode starts the level, not the room screen\s+screen=play/);
  assert.match(out, /half the ink reads 50%/);
  assert.match(out, /a quarter of the dust reads 25%/);
  assert.doesNotMatch(out, /FAIL/);
});

test("every level's budgets are its own, not the 5 and 4 defaults", () => {
  // A 48-wide stage in the reel carries more than a 16-wide one, so the probe is run on a second
  // level too; both must read full at full and half at half.
  const { code, out } = run(5);
  assert.equal(code, 0, out);
  assert.match(out, /a full budget reads 100%/);
  assert.match(out, /level 5 budgets are the level's own/);
});
