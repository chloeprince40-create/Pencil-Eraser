// tests/audit.test.mjs — the static half of the quality bar, enforced by the suite (§99).
import test from "node:test";
import assert from "node:assert/strict";
import { runAudit } from "../scripts/audit-animation.mjs";

test("every static animation check passes", () => {
  const checks = runAudit();
  const failed = checks.filter((c) => !c.ok);
  assert.equal(failed.length, 0, failed.map((c) => `${c.name}: ${c.detail}`).join("\n"));
  assert.ok(checks.length >= 25, `the audit covers the brief, got ${checks.length} checks`);
});
