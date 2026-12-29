// Regenerates tests/golden/physics-digest.json. Only run this when a physics change is intended.
import { writeFileSync } from "node:fs";
import { runDigests } from "./digest.mjs";
const d = runDigests();
writeFileSync(new URL("./physics-digest.json", import.meta.url), JSON.stringify(d, null, 2) + "\n");
console.log("wrote", Object.keys(d).length, "digests");
