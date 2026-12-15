// Keeps what a workflow of the swarm brought back, so the roll can be called
// from it later:
//
//   node scripts/swarm/keep.mjs run <a workflow's output file>      who cooked what
//   node scripts/swarm/keep.mjs quests <a workflow's output file>   what each one's sub-agent found
//
// Each is added to what is already kept (scripts/swarm/log/run.json and
// quests.json), by the agent's number: a later answer replaces an earlier one.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const LOG = path.join(path.dirname(fileURLToPath(import.meta.url)), "log");
const [, , what, from] = process.argv;
if (!["run", "quests"].includes(what) || !from) {
  console.error("node scripts/swarm/keep.mjs run|quests <output file>");
  process.exit(2);
}
const told = JSON.parse(fs.readFileSync(from, "utf8"));
const fresh = (Array.isArray(told) ? told : told.result).filter(Boolean);
const file = path.join(LOG, `${what}.json`);
const kept = new Map(
  (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : []).map(
    (one) => [one.i, one],
  ),
);
for (const one of fresh) kept.set(one.i, { ...kept.get(one.i), ...one });
const all = [...kept.values()].sort((a, b) => a.i - b.i);
fs.writeFileSync(file, JSON.stringify(all, null, 1) + "\n");
console.log(`${fresh.length} kept, ${all.length} in ${path.basename(file)}`);
