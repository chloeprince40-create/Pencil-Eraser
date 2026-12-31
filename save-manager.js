// Persistent progression for Pencil & Eraser, keyed by level ID.
//
// Save format v2 lives under SAVE_KEY as JSON:
//   { version: 2, levels: { "<levelId>": { cleared: bool, stars: 0..3, bestTime: seconds|null, frame: bool } } }
//
// `frame` (§5) is the stage's lost film cell: true once a player has walked over it. It is additive,
// so a v2 save written before frames existed loads as "no frames found" and never fails to load.
//
// v1 kept three separate keys (pe_stars, pe_best, pe_cleared) with stars and times keyed by array
// position, and an unused pe_unlocked. Migration maps each array position to the ID of the level at
// that position, using the level table passed in. v1 keys are left in place, so an older build of
// the game still finds its data. Corrupt data is treated as empty and never overwrites a valid save
// until the next write.

export const SAVE_KEY = 'pe_save_v2';
export const SAVE_VERSION = 2;
const V1 = { stars: 'pe_stars', best: 'pe_best', cleared: 'pe_cleared' };

function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

function cleanEntry(e) {
  const stars = Number.isInteger(e && e.stars) ? Math.max(0, Math.min(3, e.stars)) : 0;
  const bestTime = e && typeof e.bestTime === 'number' && Number.isFinite(e.bestTime) && e.bestTime >= 0 ? e.bestTime : null;
  return { cleared: !!(e && e.cleared), stars, bestTime, frame: !!(e && e.frame) };
}

// Reads a v1 save from storage. Returns { levels } keyed by level ID, using `levels` (the level table)
// to turn array positions into IDs. Unparseable fields are ignored.
export function migrateV1(storage, levels) {
  const parse = (k) => { try { const s = storage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } };
  const stars = parse(V1.stars), best = parse(V1.best), cleared = parse(V1.cleared);
  const out = {};
  const idAt = (pos) => (levels[pos] ? levels[pos].id : null);
  if (isObj(stars)) for (const [pos, n] of Object.entries(stars)) {
    const id = idAt(Number(pos)); if (id != null) out[id] = { ...cleanEntry(out[id]), stars: n };
  }
  if (isObj(best)) for (const [pos, t] of Object.entries(best)) {
    const id = idAt(Number(pos)); if (id != null) out[id] = { ...cleanEntry(out[id]), bestTime: t };
  }
  if (Array.isArray(cleared)) for (const id of cleared) {
    if (Number.isInteger(id)) out[id] = { ...cleanEntry(out[id]), cleared: true };
  }
  for (const id of Object.keys(out)) out[id] = cleanEntry(out[id]);
  return out;
}

export function createSaveManager(storage, levels) {
  const validIds = new Set(levels.map((L) => L.id));
  let data = { version: SAVE_VERSION, levels: {} };

  function load() {
    let raw = null;
    try { raw = storage.getItem(SAVE_KEY); } catch (e) { raw = null; }
    if (raw) {
      try {
        const obj = JSON.parse(raw);
        if (isObj(obj) && obj.version === SAVE_VERSION && isObj(obj.levels)) {
          const levelsOut = {};
          for (const [id, e] of Object.entries(obj.levels)) if (validIds.has(Number(id))) levelsOut[id] = cleanEntry(e);
          data = { version: SAVE_VERSION, levels: levelsOut };
          return data;
        }
      } catch (e) { /* fall through to migration check */ }
    }
    // No valid v2 save: migrate v1 if present, otherwise start empty.
    const migrated = migrateV1(storage, levels);
    data = { version: SAVE_VERSION, levels: migrated };
    if (Object.keys(migrated).length) save();
    return data;
  }

  function save() {
    try { storage.setItem(SAVE_KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
  }

  function entry(id) { return data.levels[id] ? { ...data.levels[id] } : cleanEntry(null); }

  // Records a win. Stars and best time only ever improve. Returns what changed.
  function recordClear(id, { time, stars }) {
    if (!validIds.has(id)) throw new Error(`unknown level id ${id}`);
    const prev = entry(id);
    const t = Number.isFinite(time) && time >= 0 ? time : null;
    const next = {
      cleared: true,
      stars: Math.max(prev.stars, cleanEntry({ stars }).stars),
      bestTime: prev.bestTime == null ? t : t == null ? prev.bestTime : Math.min(prev.bestTime, t),
      frame: prev.frame,     // a clear never costs the stage's lost frame
    };
    data.levels[id] = next;
    save();
    return { before: prev, after: next, newBest: t != null && (prev.bestTime == null || t < prev.bestTime) };
  }

  // §5: the lost frame for a stage. Collecting is idempotent — walking over the same cell twice
  // keeps one frame — and a frame survives a clear, a retry and a reload.
  function recordFrame(id) {
    if (!validIds.has(id)) throw new Error(`unknown level id ${id}`);
    const prev = entry(id);
    if (prev.frame) return { found: false, before: prev, after: prev };
    const next = { ...prev, frame: true };
    data.levels[id] = next;
    save();
    return { found: true, before: prev, after: next };
  }
  function hasFrame(id) { return entry(id).frame; }
  function framesFound() { return Object.values(data.levels).filter((e) => e.frame).length; }

  // Unlock rule: the first level in the table is always open. Any other level opens when the level
  // before it is cleared. A level that is already cleared stays open, so no one loses a level they
  // beat under the old all-open rule.
  const orderIndex = new Map(levels.map((L, i) => [L.id, i]));
  function isUnlocked(id) {
    const i = orderIndex.get(id);
    if (i === undefined) return false;
    if (i === 0) return true;
    if (entry(id).cleared) return true;
    return entry(levels[i - 1].id).cleared;
  }
  function unlockedIds() { return levels.filter((L) => isUnlocked(L.id)).map((L) => L.id); }

  function get(id) { return entry(id); }
  function isCleared(id) { return entry(id).cleared; }
  function clearedCount() { return Object.values(data.levels).filter((e) => e.cleared).length; }
  function snapshot() { return JSON.parse(JSON.stringify(data)); }

  return {
    load, save, get, recordClear, isCleared, isUnlocked, unlockedIds, clearedCount, snapshot,
    recordFrame, hasFrame, framesFound,
  };
}
