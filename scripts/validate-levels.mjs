// Validates every level in levels.js with level-validator.js and prints a report.
// Exits with status 1 if any level has an error, so it can gate a build.
import { LEVELS } from "../levels.js";
import { validateLevels } from "../level-validator.js";

const report = validateLevels(LEVELS);
let warnings = 0;
for (const L of LEVELS) {
  const r = report.levels[L.id];
  const tag = !r.ok ? "FAIL" : r.warnings.length ? "warn" : "ok  ";
  console.log(`${tag}  level ${String(L.id).padStart(2)}  ${L.name}`);
  for (const e of r.errors) console.log(`        error: ${e}`);
  for (const w of r.warnings) console.log(`        warning: ${w}`);
  warnings += r.warnings.length;
}
for (const e of report.errors) console.log(`error: ${e}`);
const errors = LEVELS.reduce((n, L) => n + report.levels[L.id].errors.length, 0) + report.errors.length;
console.log(`\n${LEVELS.length} levels, ${errors} errors, ${warnings} warnings`);
process.exit(report.ok && errors === 0 ? 0 : 1);
