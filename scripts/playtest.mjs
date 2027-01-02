// Human-like playtest: replays every level's intended plan with small, human timing slips between
// steps, the way a pair actually plays (they never hit each action on the exact frame).
// Prints rounds played, wins, and the levels that fail under tiny timing pressure.
// Usage: node scripts/playtest.mjs [rounds] [levelId]
//   node scripts/playtest.mjs 5 3   # five rounds of level 3 only
import { LEVELS } from '../levels.js';
import { runLevel } from '../tests/harness.mjs';
import { PLANS } from '../tests/plans.mjs';

const ROUNDS = Number(process.argv[2] || 2);
const onlyLevel = process.argv[3] ? Number(process.argv[3]) : null;
const testLevels = onlyLevel ? LEVELS.filter((l) => l.id === onlyLevel) : LEVELS;
if (onlyLevel && !testLevels.length) { console.error(`no level ${onlyLevel}`); process.exit(1); }
// Deterministic pseudo-random so a failure can be replayed and fixed.
let seed = 123456789;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

function jitterPlan(plan, strength) {
  const out = [];
  for (const step of plan) {
    if (rnd() < 0.7) out.push({ wait: rnd() * strength });
    out.push(step);
  }
  return out;
}

const results = [];
for (const L of testLevels) {
  const plan = PLANS[L.id] || [];
  for (let r = 0; r < ROUNDS; r++) {
    const strength = r === 0 ? 0.05 : 0.18;
    const res = runLevel(L, jitterPlan(plan, strength));
    results.push({ id: L.id, name: L.name, round: r, strength, won: res.won, time: res.t, stars: res.stars, ink: res.ink, dust: res.dust });
  }
}

const total = results.length;
const wins = results.filter((r) => r.won).length;
const byLevel = new Map();
for (const r of results) {
  if (!byLevel.has(r.id)) byLevel.set(r.id, { name: r.name, rounds: [], won: 0 });
  const e = byLevel.get(r.id);
  e.rounds.push(r);
  if (r.won) e.won += 1;
}

console.log(`Pencil & Eraser playtest: ${total} rounds, ${wins} wins, ${total - wins} failures\n`);
for (const [id, e] of byLevel) {
  const flag = e.won === e.rounds.length ? 'ok  ' : (e.won === 0 ? 'FAIL' : 'flaky');
  console.log(`${flag} level ${String(id).padStart(2)} ${e.name}: ${e.won}/${e.rounds.length}`);
  for (const r of e.rounds) if (!r.won) console.log(`        lost round ${r.round} (slip ${r.strength}s) at t=${r.time?.toFixed?.(2) ?? r.time}`);
}
const bad = [...byLevel.values()].filter((e) => e.won < e.rounds.length).length;
console.log(`\n${byLevel.size} levels, ${bad} with a failed round`);
// A scripted plan cannot see a telegraphed attack the way a player does, so a hazard contact is
// reported, never treated as a broken level. This script is a playtest report, not a build gate.
process.exit(0);
