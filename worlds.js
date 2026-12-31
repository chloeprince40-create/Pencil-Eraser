// The six drafts of the manuscript the game takes place in (see docs/THEME.md). A chapter is a state
// of the page, not a place: the further in, the more of it has been struck out.
export const WORLDS = [
  { id: 1, name: 'The First Pass', chapter: 'I', first: 1, last: 5, status: 'available', boss: null },
  { id: 2, name: 'Marginalia', chapter: 'II', first: 6, last: 10, status: 'available', boss: null },
  // Levels 11, 12 and 13 are built; the rest of the Struck Page is still being written.
  { id: 3, name: 'The Struck Page', chapter: 'III', first: 11, last: 15, status: 'available', boss: null },
  { id: 4, name: 'The Red Pen', chapter: 'IV', first: 16, last: 20, status: 'planned', boss: null },
  { id: 5, name: 'Rewrite', chapter: 'V', first: 21, last: 25, status: 'planned', boss: null },
  { id: 6, name: 'Final Proof', chapter: 'VI', first: 26, last: 30, status: 'planned', boss: 30 },
];

// Visual identity of each chapter: palette, mark density, motion. Gameplay is unchanged; this is
// what the page *looks like* while you play it. Backdrop, board and FX all read from here.
export const CHAPTER_LOOK = Object.freeze({
  1: { feeling: 'discovery', accent: '#5A5A66', paper: '#FFFCF2', shade: '#F2E2C4', density: 0.28, motion: 0.45, marks: 'graphite' },
  2: { feeling: 'curiosity', accent: '#3A4A62', paper: '#FFF8EC', shade: '#E9D6B4', density: 0.55, motion: 0.7, marks: 'notes' },
  3: { feeling: 'mystery', accent: '#8E1F1B', paper: '#F7EBD6', shade: '#D9C49A', density: 0.62, motion: 0.85, marks: 'ghost' },
  4: { feeling: 'pressure', accent: '#C4362F', paper: '#F6E4D0', shade: '#DCC09A', density: 0.78, motion: 1.05, marks: 'red' },
  5: { feeling: 'chaos', accent: '#6A4526', paper: '#F3E2C4', shade: '#CDB48A', density: 0.9, motion: 1.2, marks: 'rewrite' },
  6: { feeling: 'finale', accent: '#2A2A30', paper: '#FFFDF6', shade: '#E7D7B6', density: 0.4, motion: 0.95, marks: 'proof' },
});

export function chapterLook(chapter) {
  return CHAPTER_LOOK[chapter] || CHAPTER_LOOK[1];
}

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
