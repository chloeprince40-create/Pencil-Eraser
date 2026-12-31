import { test } from "node:test";
import assert from "node:assert/strict";
import { createSaveManager, SAVE_KEY, migrateV1 } from "../save-manager.js";
import { LEVELS } from "../levels.js";

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m };
}

test("a fresh device starts with no progress", () => {
  const s = createSaveManager(memStorage(), LEVELS);
  s.load();
  assert.equal(s.clearedCount(), 0);
  assert.deepEqual(s.get(1), { cleared: false, stars: 0, bestTime: null, frame: false });
});

test("v1 data migrates to level IDs using the level table, not array guesses", () => {
  // v1 keyed stars and times by array position. Position 0 is level 1, position 4 is level 5.
  const st = memStorage({
    pe_stars: JSON.stringify({ 0: 3, 4: 1 }),
    pe_best: JSON.stringify({ 0: 42.5, 4: 80 }),
    pe_cleared: JSON.stringify([1, 5]),
    pe_unlocked: "5",
  });
  const s = createSaveManager(st, LEVELS);
  s.load();
  assert.deepEqual(s.get(1), { cleared: true, stars: 3, bestTime: 42.5, frame: false });
  assert.deepEqual(s.get(5), { cleared: true, stars: 1, bestTime: 80, frame: false });
  assert.equal(s.get(2).cleared, false);
  const saved = JSON.parse(st._m.get(SAVE_KEY));
  assert.equal(saved.version, 2);
  // v1 keys are left in place for older builds.
  assert.ok(st._m.has("pe_stars"));
});

test("migration follows the table when the IDs are not the positions", () => {
  const table = [{ id: 10 }, { id: 20 }, { id: 30 }];
  const out = migrateV1(memStorage({ pe_stars: JSON.stringify({ 1: 2 }) }), table);
  assert.deepEqual(out, { 20: { cleared: false, stars: 2, bestTime: null, frame: false } });
});

test("corrupt v1 fields are ignored, not thrown", () => {
  const st = memStorage({ pe_stars: "{nope", pe_best: JSON.stringify([1, 2]), pe_cleared: JSON.stringify("x") });
  const s = createSaveManager(st, LEVELS);
  assert.doesNotThrow(() => s.load());
  assert.equal(s.clearedCount(), 0);
});

test("corrupt v2 data is treated as empty and does not crash", () => {
  const st = memStorage({ [SAVE_KEY]: "{\"version\":2,\"levels\":" });
  const s = createSaveManager(st, LEVELS);
  s.load();
  assert.equal(s.clearedCount(), 0);
});

test("stars only go up and best time only goes down", () => {
  const s = createSaveManager(memStorage(), LEVELS);
  s.load();
  s.recordClear(3, { time: 50, stars: 2 });
  const r = s.recordClear(3, { time: 60, stars: 3 });
  assert.equal(r.after.stars, 3);
  assert.equal(r.after.bestTime, 50);
  assert.equal(r.newBest, false);
  const r2 = s.recordClear(3, { time: 40, stars: 1 });
  assert.equal(r2.after.stars, 3);
  assert.equal(r2.after.bestTime, 40);
  assert.equal(r2.newBest, true);
});

test("a clear survives a reload", () => {
  const st = memStorage();
  const a = createSaveManager(st, LEVELS);
  a.load();
  a.recordClear(7, { time: 33.3, stars: 2 });
  const b = createSaveManager(st, LEVELS);
  b.load();
  assert.deepEqual(b.get(7), { cleared: true, stars: 2, bestTime: 33.3, frame: false });
});

test("unknown level IDs are ignored on load and refused on record", () => {
  const st = memStorage({ [SAVE_KEY]: JSON.stringify({ version: 2, levels: { 1: { cleared: true, stars: 1 }, 999: { cleared: true, stars: 3 } } }) });
  const s = createSaveManager(st, LEVELS);
  s.load();
  assert.equal(s.isCleared(1), true);
  assert.equal(s.snapshot().levels[999], undefined);
  assert.throws(() => s.recordClear(999, { time: 1, stars: 1 }));
});

test("bad values are clamped: stars 0..3, negative or non-finite times dropped", () => {
  const st = memStorage({ [SAVE_KEY]: JSON.stringify({ version: 2, levels: { 2: { cleared: true, stars: 9, bestTime: -4 } } }) });
  const s = createSaveManager(st, LEVELS);
  s.load();
  assert.deepEqual(s.get(2), { cleared: true, stars: 3, bestTime: null, frame: false });
});

test("a failing storage does not throw", () => {
  const broken = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("full"); } };
  const s = createSaveManager(broken, LEVELS);
  assert.doesNotThrow(() => s.load());
  assert.doesNotThrow(() => s.recordClear(1, { time: 5, stars: 1 }));
  assert.equal(s.isCleared(1), true);
});

test("only level 1 is open on a fresh device", () => {
  const s = createSaveManager(memStorage(), LEVELS);
  s.load();
  assert.deepEqual(s.unlockedIds(), [1]);
  assert.equal(s.isUnlocked(2), false);
});

test("clearing a level opens the next one, one step at a time", () => {
  const s = createSaveManager(memStorage(), LEVELS);
  s.load();
  s.recordClear(1, { time: 30, stars: 2 });
  assert.equal(s.isUnlocked(2), true);
  assert.equal(s.isUnlocked(3), false);
  s.recordClear(2, { time: 30, stars: 2 });
  assert.equal(s.isUnlocked(3), true);
  assert.equal(s.isUnlocked(4), false);
});

test("a cleared level stays open even if the level before it is not cleared", () => {
  const s = createSaveManager(memStorage({ [SAVE_KEY]: JSON.stringify({ version: 2, levels: { 5: { cleared: true, stars: 1 } } }) }), LEVELS);
  s.load();
  assert.equal(s.isUnlocked(5), true);
  assert.equal(s.isUnlocked(6), true);   // level 5 is cleared, so 6 is open
  assert.equal(s.isUnlocked(4), false);  // 4 is not cleared and 3 is not cleared
  assert.equal(s.isUnlocked(7), false);
});

test("migrated v1 progress opens the right levels", () => {
  const st = memStorage({ pe_cleared: JSON.stringify([1, 5]) });
  const s = createSaveManager(st, LEVELS);
  s.load();
  assert.deepEqual(s.unlockedIds(), [1, 2, 5, 6]);
});

test("unknown level ids are never unlocked", () => {
  const s = createSaveManager(memStorage(), LEVELS);
  s.load();
  assert.equal(s.isUnlocked(0), false);
  assert.equal(s.isUnlocked(999), false);
});
