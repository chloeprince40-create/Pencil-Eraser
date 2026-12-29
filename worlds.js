// The six worlds of the game. A world is a contiguous range of level IDs. Worlds marked
// 'planned' have no levels yet; their level IDs are reserved so save data keeps its meaning
// when the levels are added. All six worlds have levels now.

export const WORLDS = [
  { id: 1, name: 'Notebook Kingdom', first: 1, last: 5, status: 'available', boss: null },
  { id: 2, name: 'Graphite Mountains', first: 6, last: 10, status: 'available', boss: null },
  { id: 3, name: 'Eraser Factory', first: 11, last: 15, status: 'available', boss: null },
  { id: 4, name: 'Coloring Studio', first: 16, last: 20, status: 'available', boss: null },
  { id: 5, name: 'Magical Desk', first: 21, last: 25, status: 'available', boss: null },
  { id: 6, name: 'Master Sketchbook', first: 26, last: 30, status: 'available', boss: 30 },
];

export function worldOfLevel(levelId, worlds = WORLDS) {
  return worlds.find((w) => levelId >= w.first && levelId <= w.last) || null;
}

export function levelIdsIn(world) {
  const ids = [];
  for (let id = world.first; id <= world.last; id++) ids.push(id);
  return ids;
}

// Returns { ok, errors }. Checks that worlds cover IDs 1..N without gaps or overlaps, that each
// available world's levels exist, and that a boss, if any, is the last level of its world.
export function validateWorlds(worlds, levels) {
  const errors = [];
  const byId = new Map(levels.map((L) => [L.id, L]));
  const seen = new Map();
  for (const w of worlds) {
    if (!(w.first <= w.last)) errors.push(`world ${w.id} has first > last`);
    for (let id = w.first; id <= w.last; id++) {
      if (seen.has(id)) errors.push(`level ${id} is in worlds ${seen.get(id)} and ${w.id}`);
      seen.set(id, w.id);
      if (w.status === 'available' && !byId.has(id)) errors.push(`available world ${w.id} lists missing level ${id}`);
    }
    if (w.boss != null && w.boss !== w.last) errors.push(`world ${w.id} boss must be its last level`);
  }
  const maxId = Math.max(0, ...levels.map((L) => L.id));
  for (let id = 1; id <= maxId; id++) {
    if (!seen.has(id)) errors.push(`level ${id} belongs to no world`);
  }
  const ordered = [...worlds].sort((a, b) => a.first - b.first);
  for (let i = 1; i < ordered.length; i++) {
    if (ordered[i].first !== ordered[i - 1].last + 1) errors.push(`gap or overlap before world ${ordered[i].id}`);
  }
  return { ok: errors.length === 0, errors };
}
