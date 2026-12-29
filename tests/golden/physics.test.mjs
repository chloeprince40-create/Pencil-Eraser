// Physics regression: the digest of seeded random play on every level must match the committed one.
// If this fails after an intended physics change, review the change, then run
//   node tests/golden/write-digest.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runDigests } from "./digest.mjs";

const expected = JSON.parse(readFileSync(new URL("./physics-digest.json", import.meta.url), "utf8"));

test("seeded play on every level matches the committed physics digest", () => {
  const got = runDigests();
  const mismatched = Object.keys(expected).filter((k) => got[k] !== expected[k]);
  assert.deepEqual(mismatched, [], `digest changed for: ${mismatched.join(", ")}`);
  assert.equal(Object.keys(got).length, Object.keys(expected).length);
});
